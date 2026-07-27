import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  CirclePlus,
  Clock3,
  Copy,
  Edit3,
  ImagePlus,
  Leaf,
  LoaderCircle,
  LogOut,
  MapPin,
  Menu,
  Minus,
  PackageOpen,
  Phone,
  Plus,
  Save,
  Settings,
  ShoppingBasket,
  Sprout,
  Store,
  Trash2,
  X
} from 'lucide-react';
import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';

const ADMIN_PATH = import.meta.env.VITE_ADMIN_PATH || '/tihaya-kladochka';

const emptySettings = {
  shopName: 'Овощная лавка',
  subtitle: 'Свежие овощи каждый день',
  heroText: 'Выбирайте товары и заказывайте звонком или в Telegram.',
  phone: '',
  telegram: '',
  address: '',
  latitude: 50.4501,
  longitude: 30.5234,
  deliveryText: 'Самовывоз и доставка по договорённости',
  currency: '₴'
};

const emptyProduct = {
  name: '',
  variety: '',
  description: '',
  price: '',
  unit: 'кг',
  available: true,
  sortOrder: 100,
  imageUrl: null
};

function api(path, options = {}) {
  return fetch(path, {
    credentials: 'same-origin',
    ...options,
    headers: options.body instanceof FormData
      ? options.headers
      : { 'Content-Type': 'application/json', ...(options.headers || {}) }
  }).then(async (response) => {
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || 'Ошибка запроса');
    return payload;
  });
}

function normalizePhone(phone) {
  return String(phone || '').replace(/[^+\d]/g, '');
}

function telegramUrl(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) return raw;
  return `https://t.me/${raw.replace(/^@/, '')}`;
}

function formatPrice(value, currency = '₴') {
  const amount = Number(value || 0);
  return `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(amount)} ${currency}`;
}

function vegetableEmoji(name = '') {
  const value = name.toLowerCase();
  if (value.includes('помид') || value.includes('томат')) return '🍅';
  if (value.includes('огур')) return '🥒';
  if (value.includes('карто')) return '🥔';
  if (value.includes('морк')) return '🥕';
  if (value.includes('перец')) return '🫑';
  if (value.includes('баклаж')) return '🍆';
  if (value.includes('лук')) return '🧅';
  if (value.includes('капуст')) return '🥬';
  if (value.includes('чеснок')) return '🧄';
  if (value.includes('кукуруз')) return '🌽';
  if (value.includes('гриб')) return '🍄';
  if (value.includes('яблок')) return '🍎';
  return '🥦';
}

function Logo({ compact = false }) {
  return (
    <div className={`logo ${compact ? 'logo--compact' : ''}`}>
      <span className="logo__mark"><Leaf size={compact ? 18 : 23} /></span>
      <span>Овощная лавка</span>
    </div>
  );
}

function LoadingScreen({ label = 'Загружаем витрину…' }) {
  return (
    <div className="loading-screen">
      <LoaderCircle className="spin" size={34} />
      <p>{label}</p>
    </div>
  );
}

function EmptyImage({ name, compact = false }) {
  return (
    <div className={`empty-image ${compact ? 'empty-image--compact' : ''}`}>
      <span>{vegetableEmoji(name)}</span>
      {!compact && <small>Фото можно добавить позже</small>}
    </div>
  );
}

function ProductCard({ product, currency, quantity, onAdd, onDecrease }) {
  return (
    <article className="product-card">
      <div className="product-card__image">
        {product.imageUrl ? (
          <img src={product.imageUrl} alt={`${product.name} ${product.variety || ''}`} loading="lazy" />
        ) : (
          <EmptyImage name={product.name} />
        )}
        <span className="product-card__badge">В наличии</span>
      </div>
      <div className="product-card__body">
        <div>
          <p className="eyebrow">{product.variety || 'Свежий урожай'}</p>
          <h3>{product.name}</h3>
          {product.description && <p className="product-card__description">{product.description}</p>}
        </div>
        <div className="product-card__footer">
          <div className="price">
            <strong>{formatPrice(product.price, currency)}</strong>
            <span>за {product.unit}</span>
          </div>
          {quantity > 0 ? (
            <div className="quantity-control" aria-label={`Количество ${product.name}`}>
              <button onClick={() => onDecrease(product.id)} aria-label="Уменьшить количество"><Minus size={17} /></button>
              <span>{quantity}</span>
              <button onClick={() => onAdd(product.id)} aria-label="Увеличить количество"><Plus size={17} /></button>
            </div>
          ) : (
            <button className="button button--primary button--small" onClick={() => onAdd(product.id)}>
              <ShoppingBasket size={17} /> Добавить
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function MapBlock({ settings }) {
  const latitude = Number(settings.latitude) || 50.4501;
  const longitude = Number(settings.longitude) || 30.5234;
  const position = [latitude, longitude];
  const markerIcon = useMemo(
    () => L.divIcon({
      className: 'custom-map-marker',
      html: '<div class="custom-map-marker__pin"><span>🥕</span></div>',
      iconSize: [48, 48],
      iconAnchor: [24, 44],
      popupAnchor: [0, -42]
    }),
    []
  );

  return (
    <div className="map-card">
      <MapContainer key={`${latitude}:${longitude}`} center={position} zoom={15} scrollWheelZoom={false}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker position={position} icon={markerIcon}>
          <Popup>
            <strong>{settings.shopName}</strong><br />
            {settings.address}
          </Popup>
        </Marker>
      </MapContainer>
      <div className="map-card__info">
        <span className="icon-box"><MapPin size={20} /></span>
        <div>
          <strong>Где нас найти</strong>
          <p>{settings.address || 'Адрес будет указан позже'}</p>
        </div>
      </div>
    </div>
  );
}

function CartDrawer({ open, onClose, items, settings, onAdd, onDecrease, onClear, showToast }) {
  const total = items.reduce((sum, item) => sum + Number(item.product.price) * item.quantity, 0);

  const orderText = useMemo(() => {
    const rows = items.map(({ product, quantity }) =>
      `• ${product.name}${product.variety ? ` (${product.variety})` : ''} — ${quantity} ${product.unit} × ${formatPrice(product.price, settings.currency)}`
    );
    return [
      `Здравствуйте! Хочу заказать в «${settings.shopName}»:`,
      '',
      ...rows,
      '',
      `Итого: ${formatPrice(total, settings.currency)}`,
      '',
      'Подскажите, пожалуйста, по наличию и получению заказа.'
    ].join('\n');
  }, [items, settings, total]);

  async function copyOrder() {
    try {
      await navigator.clipboard.writeText(orderText);
      showToast('Текст заказа скопирован');
      return true;
    } catch {
      showToast('Не удалось скопировать. Выделите текст вручную.');
      return false;
    }
  }

  async function openTelegram() {
    const url = telegramUrl(settings.telegram);
    await copyOrder();
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
  }

  return (
    <>
      <div className={`drawer-backdrop ${open ? 'is-open' : ''}`} onClick={onClose} />
      <aside className={`cart-drawer ${open ? 'is-open' : ''}`} aria-hidden={!open}>
        <div className="cart-drawer__header">
          <div>
            <p className="eyebrow">Ваш заказ</p>
            <h2>Корзина</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Закрыть корзину"><X /></button>
        </div>

        {items.length === 0 ? (
          <div className="cart-empty">
            <ShoppingBasket size={44} />
            <h3>Корзина пока пустая</h3>
            <p>Добавьте овощи с витрины, а затем отправьте список продавцу.</p>
          </div>
        ) : (
          <>
            <div className="cart-list">
              {items.map(({ product, quantity }) => (
                <div className="cart-line" key={product.id}>
                  <div className="cart-line__image">
                    {product.imageUrl ? <img src={product.imageUrl} alt="" /> : <EmptyImage name={product.name} compact />}
                  </div>
                  <div className="cart-line__content">
                    <strong>{product.name}</strong>
                    <span>{product.variety}</span>
                    <small>{formatPrice(product.price, settings.currency)} / {product.unit}</small>
                  </div>
                  <div className="quantity-control quantity-control--vertical">
                    <button onClick={() => onAdd(product.id)} aria-label="Добавить"><Plus size={15} /></button>
                    <span>{quantity}</span>
                    <button onClick={() => onDecrease(product.id)} aria-label="Убрать"><Minus size={15} /></button>
                  </div>
                </div>
              ))}
            </div>

            <div className="order-preview">
              <div className="order-preview__top">
                <strong>Текст для сообщения</strong>
                <button className="text-button" onClick={copyOrder}><Copy size={15} /> Копировать</button>
              </div>
              <pre>{orderText}</pre>
            </div>

            <div className="cart-drawer__footer">
              <div className="cart-total">
                <span>Ориентировочная сумма</span>
                <strong>{formatPrice(total, settings.currency)}</strong>
              </div>
              <div className="cart-actions">
                {settings.telegram && (
                  <button className="button button--telegram" onClick={openTelegram}>
                    <ArrowRight size={18} /> Написать в Telegram
                  </button>
                )}
                {settings.phone && (
                  <a className="button button--outline" href={`tel:${normalizePhone(settings.phone)}`}>
                    <Phone size={18} /> Позвонить
                  </a>
                )}
              </div>
              <button className="text-button text-button--danger" onClick={onClear}>Очистить корзину</button>
            </div>
          </>
        )}
      </aside>
    </>
  );
}

function HomePage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [cart, setCart] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('ovosh-cart') || '{}');
    } catch {
      return {};
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    api('/api/public')
      .then((payload) => {
        setData(payload);
        document.title = payload.settings?.shopName || 'Овощная лавка';
      })
      .catch((requestError) => setError(requestError.message));
  }, []);

  useEffect(() => {
    localStorage.setItem('ovosh-cart', JSON.stringify(cart));
  }, [cart]);

  function showToast(message) {
    setToast(message);
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => setToast(''), 2400);
  }

  if (error) {
    return <div className="fatal-error"><h1>Не удалось открыть витрину</h1><p>{error}</p></div>;
  }
  if (!data) return <LoadingScreen />;

  const settings = { ...emptySettings, ...data.settings };
  const products = data.products || [];
  const cartItems = products
    .filter((product) => cart[product.id] > 0)
    .map((product) => ({ product, quantity: cart[product.id] }));
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  function add(productId) {
    setCart((current) => ({ ...current, [productId]: (current[productId] || 0) + 1 }));
  }

  function decrease(productId) {
    setCart((current) => {
      const next = { ...current };
      const value = (next[productId] || 0) - 1;
      if (value <= 0) delete next[productId];
      else next[productId] = value;
      return next;
    });
  }

  return (
    <div className="site-shell">
      <header className="site-header">
        <div className="container site-header__inner">
          <a href="#top" aria-label="На главную"><Logo /></a>
          <nav className={`site-nav ${mobileOpen ? 'is-open' : ''}`}>
            <a href="#catalog" onClick={() => setMobileOpen(false)}>Каталог</a>
            <a href="#about" onClick={() => setMobileOpen(false)}>О нас</a>
            <a href="#location" onClick={() => setMobileOpen(false)}>Где забрать</a>
          </nav>
          <div className="site-header__actions">
            {settings.phone && (
              <a className="header-phone" href={`tel:${normalizePhone(settings.phone)}`}>
                <Phone size={17} /> {settings.phone}
              </a>
            )}
            <button className="cart-button" onClick={() => setCartOpen(true)}>
              <ShoppingBasket size={19} />
              <span>Корзина</span>
              {cartCount > 0 && <b>{cartCount}</b>}
            </button>
            <button className="mobile-menu" onClick={() => setMobileOpen((value) => !value)} aria-label="Меню">
              {mobileOpen ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero__blob hero__blob--one" />
          <div className="hero__blob hero__blob--two" />
          <div className="container hero__grid">
            <div className="hero__content">
              <div className="hero__label"><Sprout size={17} /> Свежий товар на витрине</div>
              <h1>{settings.shopName}</h1>
              <p className="hero__subtitle">{settings.subtitle}</p>
              <p className="hero__text">{settings.heroText}</p>
              <div className="hero__buttons">
                <a className="button button--primary" href="#catalog">Смотреть овощи <ArrowRight size={18} /></a>
                {settings.phone && (
                  <a className="button button--ghost" href={`tel:${normalizePhone(settings.phone)}`}><Phone size={18} /> Позвонить</a>
                )}
              </div>
              <div className="hero__facts">
                <div><Check size={17} /><span>Актуальные цены</span></div>
                <div><Clock3 size={17} /><span>{settings.deliveryText}</span></div>
              </div>
            </div>
            <div className="hero-visual" aria-hidden="true">
              <div className="hero-visual__circle">
                <span className="veg veg--tomato">🍅</span>
                <span className="veg veg--cucumber">🥒</span>
                <span className="veg veg--carrot">🥕</span>
                <span className="veg veg--pepper">🫑</span>
                <span className="veg veg--potato">🥔</span>
                <div className="hero-basket">🧺</div>
              </div>
              <div className="floating-card floating-card--top"><Leaf size={17} /><strong>Свежий урожай</strong></div>
              <div className="floating-card floating-card--bottom"><MapPin size={17} /><strong>Рядом и удобно</strong></div>
            </div>
          </div>
        </section>

        <section className="section" id="catalog">
          <div className="container">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Сегодня в продаже</p>
                <h2>Выбирайте свежие овощи</h2>
              </div>
              <p>Цена и наличие обновляются продавцом через закрытую админку.</p>
            </div>

            {products.length === 0 ? (
              <div className="public-empty">
                <PackageOpen size={48} />
                <h3>Товары скоро появятся</h3>
                <p>Продавец ещё наполняет витрину.</p>
              </div>
            ) : (
              <div className="products-grid">
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    currency={settings.currency}
                    quantity={cart[product.id] || 0}
                    onAdd={add}
                    onDecrease={decrease}
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="section section--tinted" id="about">
          <div className="container benefits-grid">
            <div className="benefit-card">
              <span className="benefit-card__number">01</span>
              <Sprout size={27} />
              <h3>Понятная витрина</h3>
              <p>Сорт, цена, единица продажи и наличие — всё видно сразу.</p>
            </div>
            <div className="benefit-card">
              <span className="benefit-card__number">02</span>
              <ShoppingBasket size={27} />
              <h3>Заказ без регистрации</h3>
              <p>Соберите список и отправьте его продавцу в Telegram либо позвоните.</p>
            </div>
            <div className="benefit-card">
              <span className="benefit-card__number">03</span>
              <MapPin size={27} />
              <h3>Удобный самовывоз</h3>
              <p>{settings.deliveryText}</p>
            </div>
          </div>
        </section>

        <section className="section" id="location">
          <div className="container location-grid">
            <div className="location-copy">
              <p className="eyebrow">Контакты</p>
              <h2>Забрать заказ просто</h2>
              <p>Согласуйте наличие и время с продавцом, после чего приезжайте по указанной точке.</p>
              <div className="contact-list">
                {settings.phone && (
                  <a href={`tel:${normalizePhone(settings.phone)}`}><span className="icon-box"><Phone size={19} /></span><div><small>Телефон</small><strong>{settings.phone}</strong></div></a>
                )}
                {settings.telegram && (
                  <a href={telegramUrl(settings.telegram)} target="_blank" rel="noreferrer"><span className="icon-box"><ArrowRight size={19} /></span><div><small>Telegram</small><strong>Написать продавцу</strong></div></a>
                )}
                <div><span className="icon-box"><Clock3 size={19} /></span><div><small>Получение</small><strong>{settings.deliveryText}</strong></div></div>
              </div>
            </div>
            <MapBlock settings={settings} />
          </div>
        </section>

        <section className="cta-section">
          <div className="container cta-card">
            <div>
              <p className="eyebrow">Нужны овощи?</p>
              <h2>Соберите заказ за пару минут</h2>
              <p>Добавьте нужные позиции в корзину — сайт подготовит готовый текст сообщения.</p>
            </div>
            <button className="button button--light" onClick={() => setCartOpen(true)}>
              <ShoppingBasket size={19} /> Открыть корзину {cartCount > 0 && `(${cartCount})`}
            </button>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container site-footer__inner">
          <Logo compact />
          <p>© {new Date().getFullYear()} {settings.shopName}. Свежие овощи рядом.</p>
        </div>
      </footer>

      <button className={`floating-cart ${cartCount ? 'is-visible' : ''}`} onClick={() => setCartOpen(true)}>
        <ShoppingBasket size={20} /><span>{cartCount}</span>
      </button>

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cartItems}
        settings={settings}
        onAdd={add}
        onDecrease={decrease}
        onClear={() => setCart({})}
        showToast={showToast}
      />
      {toast && <div className="toast"><Check size={17} /> {toast}</div>}
    </div>
  );
}

function LoginPage({ onSuccess }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ password }) });
      onSuccess();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <Logo />
        <div>
          <p className="eyebrow">Закрытый раздел</p>
          <h1>Вход в админку</h1>
          <p>Введите пароль продавца, чтобы изменить товары и контакты.</p>
        </div>
        <form onSubmit={submit}>
          <label>
            Пароль
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoFocus required />
          </label>
          {error && <div className="form-error">{error}</div>}
          <button className="button button--primary button--wide" disabled={loading}>
            {loading ? <LoaderCircle className="spin" size={18} /> : <ArrowRight size={18} />}
            Войти
          </button>
        </form>
        <a className="back-link" href="/">← Вернуться на витрину</a>
      </div>
    </div>
  );
}

function ProductEditor({ product, onClose, onSaved }) {
  const [form, setForm] = useState(product ? { ...product } : { ...emptyProduct });
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState(product?.imageUrl || '');
  const [removeImage, setRemoveImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!image) return undefined;
    const url = URL.createObjectURL(image);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  function change(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    const body = new FormData();
    Object.entries(form).forEach(([key, value]) => {
      if (key !== 'imageUrl' && key !== 'id' && key !== 'createdAt' && key !== 'updatedAt') {
        body.append(key, String(value ?? ''));
      }
    });
    if (image) body.append('image', image);
    if (removeImage) body.append('removeImage', 'true');

    try {
      const url = product ? `/api/admin/products/${product.id}` : '/api/admin/products';
      const method = product ? 'PUT' : 'POST';
      await api(url, { method, body });
      onSaved();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop">
      <div className="admin-modal">
        <div className="admin-modal__header">
          <div>
            <p className="eyebrow">{product ? 'Редактирование' : 'Новая позиция'}</p>
            <h2>{product ? product.name : 'Добавить товар'}</h2>
          </div>
          <button className="icon-button" onClick={onClose}><X /></button>
        </div>
        <form className="admin-form" onSubmit={submit}>
          <div className="image-uploader">
            <div className="image-uploader__preview">
              {preview && !removeImage ? <img src={preview} alt="Предпросмотр" /> : <EmptyImage name={form.name} />}
            </div>
            <div>
              <label className="button button--outline button--small file-button">
                <ImagePlus size={17} /> Выбрать фото
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => {
                    setImage(event.target.files?.[0] || null);
                    setRemoveImage(false);
                  }}
                />
              </label>
              <p className="field-help">JPG, PNG или WEBP, максимум 5 МБ.</p>
              {(preview || product?.imageUrl) && (
                <button type="button" className="text-button text-button--danger" onClick={() => { setImage(null); setPreview(''); setRemoveImage(true); }}>
                  <Trash2 size={15} /> Удалить фото
                </button>
              )}
            </div>
          </div>

          <div className="form-grid">
            <label>Название<input value={form.name} onChange={(event) => change('name', event.target.value)} placeholder="Например, помидоры" required /></label>
            <label>Сорт<input value={form.variety || ''} onChange={(event) => change('variety', event.target.value)} placeholder="Розовые, сливка…" /></label>
            <label className="form-grid__wide">Описание<textarea value={form.description || ''} onChange={(event) => change('description', event.target.value)} placeholder="Коротко о товаре" rows="3" /></label>
            <label>Цена<input type="number" min="0" step="0.01" value={form.price} onChange={(event) => change('price', event.target.value)} required /></label>
            <label>Единица<select value={form.unit} onChange={(event) => change('unit', event.target.value)}><option>кг</option><option>шт</option><option>пучок</option><option>ящик</option><option>мешок</option></select></label>
            <label>Порядок<input type="number" value={form.sortOrder} onChange={(event) => change('sortOrder', event.target.value)} /></label>
            <label className="switch-row"><input type="checkbox" checked={Boolean(form.available)} onChange={(event) => change('available', event.target.checked)} /><span className="switch" /><span>Показывать на витрине</span></label>
          </div>

          {error && <div className="form-error">{error}</div>}
          <div className="admin-modal__actions">
            <button type="button" className="button button--ghost" onClick={onClose}>Отмена</button>
            <button className="button button--primary" disabled={saving}>{saving ? <LoaderCircle className="spin" size={18} /> : <Save size={18} />} Сохранить</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function AdminProducts({ products, currency, reload, showToast }) {
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState('');

  async function remove(product) {
    if (!window.confirm(`Удалить «${product.name}»?`)) return;
    setDeleting(product.id);
    try {
      await api(`/api/admin/products/${product.id}`, { method: 'DELETE' });
      showToast('Товар удалён');
      reload();
    } catch (error) {
      window.alert(error.message);
    } finally {
      setDeleting('');
    }
  }

  return (
    <section className="admin-panel">
      <div className="admin-panel__heading">
        <div><p className="eyebrow">Каталог</p><h2>Товары</h2><p>Добавляйте позиции, меняйте цену и временно скрывайте отсутствующие овощи.</p></div>
        <button className="button button--primary" onClick={() => setCreating(true)}><CirclePlus size={18} /> Добавить товар</button>
      </div>

      <div className="admin-products">
        {products.length === 0 ? (
          <div className="admin-empty"><PackageOpen size={44} /><h3>Товаров пока нет</h3><p>Добавьте первую позицию на витрину.</p></div>
        ) : products
          .slice()
          .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'ru'))
          .map((product) => (
            <article className={`admin-product ${!product.available ? 'is-hidden' : ''}`} key={product.id}>
              <div className="admin-product__image">{product.imageUrl ? <img src={product.imageUrl} alt="" /> : <EmptyImage name={product.name} compact />}</div>
              <div className="admin-product__main"><div className="admin-product__title"><h3>{product.name}</h3><span className={`status-pill ${product.available ? 'status-pill--active' : ''}`}>{product.available ? 'На витрине' : 'Скрыт'}</span></div><p>{product.variety || 'Без указанного сорта'}</p><small>{product.description}</small></div>
              <div className="admin-product__price"><strong>{formatPrice(product.price, currency)}</strong><span>за {product.unit}</span></div>
              <div className="admin-product__actions">
                <button className="icon-button" onClick={() => setEditing(product)} title="Изменить"><Edit3 size={18} /></button>
                <button className="icon-button icon-button--danger" disabled={deleting === product.id} onClick={() => remove(product)} title="Удалить">{deleting === product.id ? <LoaderCircle className="spin" size={18} /> : <Trash2 size={18} />}</button>
              </div>
            </article>
          ))}
      </div>

      {(creating || editing) && (
        <ProductEditor
          product={editing}
          onClose={() => { setCreating(false); setEditing(null); }}
          onSaved={() => { setCreating(false); setEditing(null); showToast('Товар сохранён'); reload(); }}
        />
      )}
    </section>
  );
}

function AdminSettings({ initial, reload, showToast }) {
  const [form, setForm] = useState({ ...emptySettings, ...initial });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => setForm({ ...emptySettings, ...initial }), [initial]);

  function change(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api('/api/admin/settings', { method: 'PUT', body: JSON.stringify(form) });
      showToast('Настройки сохранены');
      reload();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="admin-panel">
      <div className="admin-panel__heading"><div><p className="eyebrow">Витрина</p><h2>Настройки магазина</h2><p>Контакты, тексты и координаты метки на карте.</p></div></div>
      <form className="settings-form" onSubmit={submit}>
        <div className="settings-card">
          <h3><Store size={20} /> Название и описание</h3>
          <div className="form-grid">
            <label>Название магазина<input value={form.shopName} onChange={(event) => change('shopName', event.target.value)} required /></label>
            <label>Подзаголовок<input value={form.subtitle} onChange={(event) => change('subtitle', event.target.value)} /></label>
            <label className="form-grid__wide">Текст на первом экране<textarea rows="4" value={form.heroText} onChange={(event) => change('heroText', event.target.value)} /></label>
            <label>Валюта<input value={form.currency} onChange={(event) => change('currency', event.target.value)} placeholder="₴" /></label>
            <label>Получение заказа<input value={form.deliveryText} onChange={(event) => change('deliveryText', event.target.value)} /></label>
          </div>
        </div>

        <div className="settings-card">
          <h3><Phone size={20} /> Контакты</h3>
          <div className="form-grid">
            <label>Телефон<input value={form.phone} onChange={(event) => change('phone', event.target.value)} placeholder="+380…" /></label>
            <label>Telegram<input value={form.telegram} onChange={(event) => change('telegram', event.target.value)} placeholder="username или https://t.me/username" /></label>
            <label className="form-grid__wide">Адрес<input value={form.address} onChange={(event) => change('address', event.target.value)} /></label>
          </div>
        </div>

        <div className="settings-card">
          <h3><MapPin size={20} /> Метка на карте</h3>
          <p className="field-help">Координаты можно взять обычным правым кликом по нужному месту на любой карте.</p>
          <div className="form-grid">
            <label>Широта<input type="number" step="0.000001" value={form.latitude} onChange={(event) => change('latitude', event.target.value)} /></label>
            <label>Долгота<input type="number" step="0.000001" value={form.longitude} onChange={(event) => change('longitude', event.target.value)} /></label>
          </div>
          <div className="settings-map-preview"><MapBlock settings={form} /></div>
        </div>

        {error && <div className="form-error">{error}</div>}
        <button className="button button--primary" disabled={saving}>{saving ? <LoaderCircle className="spin" size={18} /> : <Save size={18} />} Сохранить настройки</button>
      </form>
    </section>
  );
}

function AdminPage() {
  const [authenticated, setAuthenticated] = useState(null);
  const [store, setStore] = useState(null);
  const [tab, setTab] = useState('products');
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  function showToast(message) {
    setToast(message);
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => setToast(''), 2200);
  }

  async function check() {
    try {
      const result = await api('/api/auth/me');
      setAuthenticated(result.authenticated);
      if (result.authenticated) await loadStore();
    } catch {
      setAuthenticated(false);
    }
  }

  async function loadStore() {
    try {
      const payload = await api('/api/admin/store');
      setStore(payload);
      setError('');
    } catch (requestError) {
      if (requestError.message.includes('вход')) setAuthenticated(false);
      else setError(requestError.message);
    }
  }

  useEffect(() => { check(); }, []);

  async function logout() {
    await api('/api/auth/logout', { method: 'POST', body: '{}' }).catch(() => {});
    setAuthenticated(false);
    setStore(null);
  }

  if (authenticated === null) return <LoadingScreen label="Проверяем доступ…" />;
  if (!authenticated) return <LoginPage onSuccess={() => { setAuthenticated(true); loadStore(); }} />;
  if (!store) return error ? <div className="fatal-error"><h1>Ошибка админки</h1><p>{error}</p></div> : <LoadingScreen label="Загружаем товары…" />;

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div><Logo /><p>Управление витриной</p></div>
        <nav>
          <button className={tab === 'products' ? 'is-active' : ''} onClick={() => setTab('products')}><ShoppingBasket size={19} /> Товары</button>
          <button className={tab === 'settings' ? 'is-active' : ''} onClick={() => setTab('settings')}><Settings size={19} /> Настройки</button>
        </nav>
        <div className="admin-sidebar__bottom">
          <a href="/" target="_blank" rel="noreferrer"><ArrowRight size={18} /> Открыть витрину</a>
          <button onClick={logout}><LogOut size={18} /> Выйти</button>
        </div>
      </aside>
      <main className="admin-main">
        <div className="admin-mobile-header">
          <Logo compact />
          <select value={tab} onChange={(event) => setTab(event.target.value)}><option value="products">Товары</option><option value="settings">Настройки</option></select>
          <button className="icon-button" onClick={logout}><LogOut size={18} /></button>
        </div>
        {tab === 'products' ? (
          <AdminProducts products={store.products} currency={store.settings.currency} reload={loadStore} showToast={showToast} />
        ) : (
          <AdminSettings initial={store.settings} reload={loadStore} showToast={showToast} />
        )}
      </main>
      {toast && <div className="toast"><Check size={17} /> {toast}</div>}
    </div>
  );
}

export default function App() {
  const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';
  const adminPath = ADMIN_PATH.replace(/\/+$/, '') || '/';
  return currentPath === adminPath ? <AdminPage /> : <HomePage />;
}
