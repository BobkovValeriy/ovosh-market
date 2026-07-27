import crypto from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import {
  clearSessionCookie,
  createSessionToken,
  isValidSession,
  requireAdmin,
  setSessionCookie,
  verifyPassword
} from './auth.js';
import { checkStorage, ensureStore, mutateStore, readStore } from './store.js';
import { clientDistDir, storageDir, uploadsDir } from './paths.js';

const port = Number(process.env.PORT || 3001);

const missingSecrets = ['ADMIN_PASSWORD', 'SESSION_SECRET'].filter((name) => !process.env[name]);
if (missingSecrets.length) {
  const message = `Не заданы обязательные переменные: ${missingSecrets.join(', ')}`;
  console.warn(`ВНИМАНИЕ: ${message}. Админка не будет работать, пока вы их не добавите.`);
}

if ((process.env.ADMIN_PASSWORD || '').length > 0 && process.env.ADMIN_PASSWORD.length < 12) {
  console.warn('ВНИМАНИЕ: ADMIN_PASSWORD короче 12 символов. Лучше задать более длинный пароль.');
}

if ((process.env.SESSION_SECRET || '').length > 0 && process.env.SESSION_SECRET.length < 32) {
  console.warn('ВНИМАНИЕ: SESSION_SECRET короче 32 символов. Лучше заменить его случайной строкой.');
}

await ensureStore();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:', 'https://*.tile.openstreetmap.org'],
        connectSrc: ["'self'"],
        fontSrc: ["'self'", 'data:'],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"]
      }
    },
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);
app.use(express.json({ limit: '200kb' }));
app.use('/uploads', express.static(uploadsDir, { maxAge: '7d', immutable: false }));


app.get('/health', async (_req, res) => {
  try {
    await checkStorage();
    res.status(200).json({
      status: 'ok',
      uptimeSeconds: Math.round(process.uptime()),
      storage: 'ready'
    });
  } catch (error) {
    console.error('Healthcheck failed:', error);
    res.status(503).json({ status: 'error', storage: 'unavailable' });
  }
});


const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Слишком много попыток. Попробуйте позже.' }
});

const allowedImageTypes = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp']
]);

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadsDir,
    filename: (_req, file, callback) => {
      const extension = allowedImageTypes.get(file.mimetype) || '';
      callback(null, `${Date.now()}-${crypto.randomUUID()}${extension}`);
    }
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!allowedImageTypes.has(file.mimetype)) {
      return callback(new Error('Разрешены только JPG, PNG и WEBP'));
    }
    callback(null, true);
  }
});

function cleanText(value, maxLength = 200) {
  return String(value ?? '').trim().slice(0, maxLength);
}

function numberOr(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function booleanFrom(value) {
  return value === true || value === 'true' || value === '1' || value === 1;
}

function publicProduct(product) {
  return {
    id: product.id,
    name: product.name,
    variety: product.variety,
    description: product.description,
    price: product.price,
    unit: product.unit,
    available: product.available,
    imageUrl: product.imageUrl,
    sortOrder: product.sortOrder
  };
}

async function removeUploadedImage(imageUrl) {
  if (!imageUrl || !imageUrl.startsWith('/uploads/')) return;
  const filename = path.basename(imageUrl);
  try {
    await fs.unlink(path.join(uploadsDir, filename));
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('Не удалось удалить фото:', error);
  }
}

function buildProduct(body, existing = {}) {
  const now = new Date().toISOString();
  return {
    id: existing.id || crypto.randomUUID(),
    name: cleanText(body.name, 80),
    variety: cleanText(body.variety, 80),
    description: cleanText(body.description, 240),
    price: Math.max(0, numberOr(body.price, 0)),
    unit: cleanText(body.unit, 20) || 'кг',
    available: booleanFrom(body.available),
    imageUrl: existing.imageUrl || null,
    sortOrder: Math.round(numberOr(body.sortOrder, 100)),
    createdAt: existing.createdAt || now,
    updatedAt: now
  };
}

app.get('/api/public', async (_req, res, next) => {
  try {
    const store = await readStore();
    const products = store.products
      .filter((product) => product.available)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'ru'))
      .map(publicProduct);
    res.json({ settings: store.settings, products });
  } catch (error) {
    next(error);
  }
});

app.post('/api/auth/login', loginLimiter, (req, res) => {
  if (!verifyPassword(req.body?.password)) {
    return res.status(401).json({ error: 'Неверный пароль' });
  }
  setSessionCookie(res, createSessionToken());
  res.json({ ok: true });
});

app.post('/api/auth/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  res.json({ authenticated: isValidSession(req) });
});

app.get('/api/admin/store', requireAdmin, async (_req, res, next) => {
  try {
    res.json(await readStore());
  } catch (error) {
    next(error);
  }
});

app.post('/api/admin/products', requireAdmin, upload.single('image'), async (req, res, next) => {
  try {
    const product = buildProduct(req.body);
    if (!product.name) {
      if (req.file) await fs.unlink(req.file.path).catch(() => {});
      return res.status(400).json({ error: 'Укажите название товара' });
    }
    if (req.file) product.imageUrl = `/uploads/${req.file.filename}`;

    await mutateStore((store) => {
      store.products.push(product);
      return store;
    });
    res.status(201).json(product);
  } catch (error) {
    next(error);
  }
});

app.put('/api/admin/products/:id', requireAdmin, upload.single('image'), async (req, res, next) => {
  let oldImage = null;
  try {
    if (!cleanText(req.body.name, 80)) {
      if (req.file) await fs.unlink(req.file.path).catch(() => {});
      return res.status(400).json({ error: 'Укажите название товара' });
    }

    let updated = null;
    await mutateStore((store) => {
      const index = store.products.findIndex((product) => product.id === req.params.id);
      if (index === -1) return store;

      const current = store.products[index];
      updated = buildProduct(req.body, current);
      if (req.file) {
        oldImage = current.imageUrl;
        updated.imageUrl = `/uploads/${req.file.filename}`;
      } else if (booleanFrom(req.body.removeImage)) {
        oldImage = current.imageUrl;
        updated.imageUrl = null;
      }
      store.products[index] = updated;
      return store;
    });

    if (!updated) {
      if (req.file) await fs.unlink(req.file.path).catch(() => {});
      return res.status(404).json({ error: 'Товар не найден' });
    }
    if (oldImage) await removeUploadedImage(oldImage);
    res.json(updated);
  } catch (error) {
    next(error);
  }
});

app.delete('/api/admin/products/:id', requireAdmin, async (req, res, next) => {
  try {
    let removed = null;
    await mutateStore((store) => {
      const index = store.products.findIndex((product) => product.id === req.params.id);
      if (index !== -1) {
        [removed] = store.products.splice(index, 1);
      }
      return store;
    });
    if (!removed) return res.status(404).json({ error: 'Товар не найден' });
    await removeUploadedImage(removed.imageUrl);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

app.put('/api/admin/settings', requireAdmin, async (req, res, next) => {
  try {
    const settings = {
      shopName: cleanText(req.body.shopName, 80),
      subtitle: cleanText(req.body.subtitle, 160),
      heroText: cleanText(req.body.heroText, 500),
      phone: cleanText(req.body.phone, 40),
      telegram: cleanText(req.body.telegram, 120),
      address: cleanText(req.body.address, 240),
      latitude: numberOr(req.body.latitude, 50.4501),
      longitude: numberOr(req.body.longitude, 30.5234),
      deliveryText: cleanText(req.body.deliveryText, 240),
      currency: cleanText(req.body.currency, 8) || '₴'
    };
    await mutateStore((store) => {
      store.settings = settings;
      return store;
    });
    res.json(settings);
  } catch (error) {
    next(error);
  }
});

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(clientDistDir, { maxAge: '1h' }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
      return next();
    }
    res.sendFile(path.join(clientDistDir, 'index.html'));
  });
}

app.use((error, _req, res, _next) => {
  console.error(error);
  if (error instanceof multer.MulterError) {
    return res.status(400).json({ error: 'Ошибка загрузки файла: максимум 5 МБ' });
  }
  if (error?.message?.includes('JPG')) {
    return res.status(400).json({ error: error.message });
  }
  res.status(500).json({ error: 'Внутренняя ошибка сервера' });
});

app.listen(port, '0.0.0.0', () => {
  console.log(`Овощная лавка запущена на 0.0.0.0:${port}`);
  console.log(`Постоянное хранилище: ${storageDir}`);
});
