import { constants as fsConstants, promises as fs } from 'node:fs';
import path from 'node:path';
import { storageDir, storePath, storeTempPath, uploadsDir } from './paths.js';

const defaultStore = {
  settings: {
    shopName: 'Овочева крамниця',
    subtitle: 'Свіжі овочі щодня',
    heroText: 'Обирайте товари та замовляйте телефоном або в Telegram.',
    phone: '',
    telegram: '',
    address: '',
    latitude: 50.4501,
    longitude: 30.5234,
    deliveryText: 'Самовивіз і доставка за домовленістю',
    currency: '₴'
  },
  products: []
};


const legacyRussianDefaults = {
  shopName: 'Овощная лавка',
  subtitle: 'Свежие овощи каждый день',
  heroText: 'Выбирайте товары и заказывайте звонком или в Telegram.',
  deliveryText: 'Самовывоз и доставка по договорённости'
};

function migrateLegacyDefaults(settings = {}) {
  const migrated = { ...settings };
  let changed = false;

  for (const [key, oldValue] of Object.entries(legacyRussianDefaults)) {
    if (migrated[key] === oldValue) {
      migrated[key] = defaultStore.settings[key];
      changed = true;
    }
  }

  return { settings: migrated, changed };
}

let writeQueue = Promise.resolve();

export async function ensureStore() {
  await fs.mkdir(uploadsDir, { recursive: true });

  try {
    await fs.access(storePath);
  } catch {
    await writeStore(structuredClone(defaultStore));
  }
}

export async function readStore() {
  await ensureStore();
  const raw = await fs.readFile(storePath, 'utf8');
  const parsed = JSON.parse(raw);

  const mergedSettings = { ...defaultStore.settings, ...(parsed.settings || {}) };
  const migration = migrateLegacyDefaults(mergedSettings);
  const result = {
    settings: migration.settings,
    products: Array.isArray(parsed.products) ? parsed.products : []
  };

  if (migration.changed) {
    await writeStore(result);
  }

  return result;
}

export function writeStore(nextStore) {
  writeQueue = writeQueue.then(async () => {
    await fs.mkdir(storageDir, { recursive: true });
    const serialized = `${JSON.stringify(nextStore, null, 2)}\n`;
    await fs.writeFile(storeTempPath, serialized, 'utf8');
    await fs.rename(storeTempPath, storePath);
  });

  return writeQueue;
}

export async function mutateStore(mutator) {
  const current = await readStore();
  const next = await mutator(structuredClone(current));
  await writeStore(next);
  return next;
}

export async function checkStorage() {
  await ensureStore();
  await fs.access(storageDir, fsConstants.R_OK | fsConstants.W_OK);

  const probePath = path.join(storageDir, `.health-${process.pid}-${Date.now()}`);
  await fs.writeFile(probePath, 'ok', 'utf8');
  await fs.unlink(probePath);

  return {
    storageDir,
    storeReadable: true,
    storageWritable: true
  };
}
