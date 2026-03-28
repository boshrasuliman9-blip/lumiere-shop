const API_URL = 'http://localhost:7000';

// ===== STATE =====
let products = [];
let activeCategory = 'all';
let authToken = localStorage.getItem('shopToken');
let currentUser = JSON.parse(localStorage.getItem('shopUser') || 'null');
let serverCart = null;   // cart from backend (when logged in)
let guestCart = JSON.parse(localStorage.getItem('shopCart') || '[]'); // cart for guests

// ===== API HELPER =====
async function api(method, path, body = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
  const opts = { method, headers };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(API_URL + path, opts);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Request failed' }));
    throw new Error(err.detail || 'Request failed');
  }
  return res.json();
}

// ===== LOAD PRODUCTS =====
async function loadProducts() {
  try {
    products = await api('GET', '/products');
    renderProducts();
  } catch (e) {
    document.getElementById('productGrid').innerHTML =
      `<p style="color:#ef4444;padding:20px;grid-column:1/-1">
        Could not load products. Make sure the backend is running at ${API_URL}
      </p>`;
  }
}

// ===== RENDER PRODUCTS =====
function renderProducts() {
  const grid = document.getElementById('productGrid');
  const filtered = activeCategory === 'all'
    ? products
    : products.filter(p => p.category === activeCategory);

  if (filtered.length === 0) {
    grid.innerHTML = '<p style="color:var(--text-muted);padding:20px;grid-column:1/-1">No products found.</p>';
    return;
  }

  grid.innerHTML = filtered.map(p => {
    const img = p.image_url
      ? `<img src="${API_URL}${p.image_url}" alt="${p.name}" style="width:100%;height:200px;object-fit:cover;" />`
      : `<div class="product-card__img">🕯️</div>`;
    return `
      <div class="product-card" data-id="${p.id}">
        ${p.is_sale ? '<span class="badge--sale">Sale</span>' : ''}
        ${img}
        <div class="product-card__body">
          <div class="product-card__tag">${p.category}</div>
          <div class="product-card__name">${p.name}</div>
          <div class="product-card__desc">${p.description}</div>
          <div class="product-card__footer">
            <div>
              <span class="product-card__price">$${p.price.toFixed(2)}</span>
              ${p.old_price ? `<span class="product-card__old-price">$${p.old_price.toFixed(2)}</span>` : ''}
            </div>
            <button class="add-to-cart" data-id="${p.id}" title="Add to cart">+</button>
          </div>
        </div>
      </div>`;
  }).join('');

  grid.querySelectorAll('.product-card').forEach(card => {
    card.addEventListener('click', e => {
      if (e.target.classList.contains('add-to-cart')) return;
      openModal(parseInt(card.dataset.id));
    });
  });

  grid.querySelectorAll('.add-to-cart').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      addToCart(parseInt(btn.dataset.id));
    });
  });
}

// ===== AUTH =====
function isLoggedIn() { return !!authToken && !!currentUser; }

function updateAuthUI() {
  const area = document.getElementById('authArea');
  if (isLoggedIn()) {
    area.innerHTML = `
      <span class="user-greeting">Hi, <strong>${currentUser.name.split(' ')[0]}</strong></span>
      <button class="btn--logout" onclick="doLogout()">Logout</button>`;
  } else {
    area.innerHTML = `<button class="btn btn--outline btn--sm" id="loginBtn">Sign In</button>`;
    document.getElementById('loginBtn').addEventListener('click', openAuthModal);
  }
}

async function doLogin() {
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const errEl = document.getElementById('loginError');
  errEl.textContent = '';
  try {
    const data = await api('POST', '/auth/login', { email, password });
    authToken = data.access_token;
    currentUser = data.user;
    localStorage.setItem('shopToken', authToken);
    localStorage.setItem('shopUser', JSON.stringify(currentUser));
    await migrateGuestCart();
    closeAuthModal();
    updateAuthUI();
    await syncCart();
    showToast(`Welcome back, ${currentUser.name.split(' ')[0]}!`);
  } catch (e) {
    errEl.textContent = e.message;
  }
}

async function doRegister() {
  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const password = document.getElementById('regPassword').value;
  const errEl = document.getElementById('registerError');
  errEl.textContent = '';
  if (!name || !email || !password) { errEl.textContent = 'All fields are required.'; return; }
  try {
    const data = await api('POST', '/auth/register', { name, email, password });
    authToken = data.access_token;
    currentUser = data.user;
    localStorage.setItem('shopToken', authToken);
    localStorage.setItem('shopUser', JSON.stringify(currentUser));
    await migrateGuestCart();
    closeAuthModal();
    updateAuthUI();
    await syncCart();
    showToast(`Welcome to Lumière, ${currentUser.name.split(' ')[0]}!`);
  } catch (e) {
    errEl.textContent = e.message;
  }
}

function doLogout() {
  authToken = null;
  currentUser = null;
  serverCart = null;
  guestCart = [];
  localStorage.removeItem('shopToken');
  localStorage.removeItem('shopUser');
  localStorage.removeItem('shopCart');
  updateAuthUI();
  renderCart();
  updateCartCount();
  showToast('You have been logged out.');
}

async function migrateGuestCart() {
  if (guestCart.length === 0) return;
  for (const item of guestCart) {
    try { await api('POST', '/cart/items', { product_id: item.id, quantity: item.qty }); } catch (e) {}
  }
  guestCart = [];
  localStorage.removeItem('shopCart');
}

// ===== AUTH MODAL =====
function openAuthModal() {
  document.getElementById('authModal').classList.add('open');
  document.getElementById('overlay').classList.add('visible');
  document.body.style.overflow = 'hidden';
}

function closeAuthModal() {
  document.getElementById('authModal').classList.remove('open');
  document.getElementById('overlay').classList.remove('visible');
  document.body.style.overflow = '';
}

function switchTab(tab) {
  document.getElementById('formLogin').style.display = tab === 'login' ? 'block' : 'none';
  document.getElementById('formRegister').style.display = tab === 'register' ? 'block' : 'none';
  document.getElementById('tabLogin').classList.toggle('auth-tab--active', tab === 'login');
  document.getElementById('tabRegister').classList.toggle('auth-tab--active', tab === 'register');
}

document.getElementById('authModalClose').addEventListener('click', closeAuthModal);

// ===== CART (BACKEND) =====
async function syncCart() {
  if (!isLoggedIn()) return;
  try {
    serverCart = await api('GET', '/cart');
    renderCart();
    updateCartCount();
  } catch (e) { console.error('Cart sync failed', e); }
}

async function addToCart(id, fromModal = false) {
  const product = products.find(p => p.id === id);
  if (!product) return;

  if (isLoggedIn()) {
    try {
      serverCart = await api('POST', '/cart/items', { product_id: id, quantity: 1 });
      renderCart();
      updateCartCount();
    } catch (e) { showToast('Failed to add to cart'); return; }
  } else {
    const existing = guestCart.find(i => i.id === id);
    if (existing) existing.qty++;
    else guestCart.push({ id, qty: 1 });
    localStorage.setItem('shopCart', JSON.stringify(guestCart));
    renderCart();
    updateCartCount();
  }

  showToast(`🕯️ ${product.name} added to cart!`);
  if (fromModal) closeModal();
}

async function updateQty(cartItemId, productId, delta) {
  if (isLoggedIn()) {
    const item = serverCart?.items.find(i => i.id === cartItemId);
    if (!item) return;
    const newQty = item.quantity + delta;
    try {
      serverCart = await api('PUT', `/cart/items/${cartItemId}?quantity=${newQty}`);
      renderCart();
      updateCartCount();
    } catch (e) {}
  } else {
    const item = guestCart.find(i => i.id === productId);
    if (!item) return;
    item.qty += delta;
    if (item.qty <= 0) guestCart = guestCart.filter(i => i.id !== productId);
    localStorage.setItem('shopCart', JSON.stringify(guestCart));
    renderCart();
    updateCartCount();
  }
}

async function removeFromCart(cartItemId, productId) {
  if (isLoggedIn()) {
    try {
      serverCart = await api('DELETE', `/cart/items/${cartItemId}`);
      renderCart();
      updateCartCount();
    } catch (e) {}
  } else {
    guestCart = guestCart.filter(i => i.id !== productId);
    localStorage.setItem('shopCart', JSON.stringify(guestCart));
    renderCart();
    updateCartCount();
  }
}

// ===== RENDER CART =====
function renderCart() {
  const container = document.getElementById('cartItems');
  const footer = document.getElementById('cartFooter');
  const totalEl = document.getElementById('cartTotal');

  if (isLoggedIn()) {
    const items = serverCart?.items || [];
    if (items.length === 0) {
      container.innerHTML = '<p class="cart-empty">Your cart is empty.</p>';
      footer.style.display = 'none';
      return;
    }
    const total = serverCart?.total || 0;
    footer.style.display = 'block';
    totalEl.textContent = `$${total.toFixed(2)}`;
    container.innerHTML = items.map(item => {
      const img = item.product?.image_url
        ? `<img src="${API_URL}${item.product.image_url}" style="width:56px;height:56px;border-radius:10px;object-fit:cover">`
        : `<div class="cart-item__emoji">🕯️</div>`;
      return `
        <div class="cart-item">
          ${img}
          <div class="cart-item__info">
            <div class="cart-item__name">${item.product?.name || 'Product'}</div>
            <div class="cart-item__price">$${(item.product?.price * item.quantity).toFixed(2)}</div>
            <div class="cart-item__controls">
              <button class="qty-btn" data-item="${item.id}" data-product="${item.product?.id}" data-delta="-1">−</button>
              <span class="qty-val">${item.quantity}</span>
              <button class="qty-btn" data-item="${item.id}" data-product="${item.product?.id}" data-delta="1">+</button>
            </div>
          </div>
          <button class="cart-item__remove" data-item="${item.id}" data-product="${item.product?.id}">✕</button>
        </div>`;
    }).join('');
  } else {
    if (guestCart.length === 0) {
      container.innerHTML = '<p class="cart-empty">Your cart is empty.</p>';
      footer.style.display = 'none';
      return;
    }
    const total = guestCart.reduce((s, i) => {
      const p = products.find(p => p.id === i.id);
      return s + (p ? p.price * i.qty : 0);
    }, 0);
    footer.style.display = 'block';
    totalEl.textContent = `$${total.toFixed(2)}`;
    container.innerHTML = guestCart.map(item => {
      const p = products.find(p => p.id === item.id);
      if (!p) return '';
      const img = p.image_url
        ? `<img src="${API_URL}${p.image_url}" style="width:56px;height:56px;border-radius:10px;object-fit:cover">`
        : `<div class="cart-item__emoji">🕯️</div>`;
      return `
        <div class="cart-item">
          ${img}
          <div class="cart-item__info">
            <div class="cart-item__name">${p.name}</div>
            <div class="cart-item__price">$${(p.price * item.qty).toFixed(2)}</div>
            <div class="cart-item__controls">
              <button class="qty-btn" data-item="" data-product="${p.id}" data-delta="-1">−</button>
              <span class="qty-val">${item.qty}</span>
              <button class="qty-btn" data-item="" data-product="${p.id}" data-delta="1">+</button>
            </div>
          </div>
          <button class="cart-item__remove" data-item="" data-product="${p.id}">✕</button>
        </div>`;
    }).join('');
  }

  container.querySelectorAll('.qty-btn').forEach(btn => {
    btn.addEventListener('click', () =>
      updateQty(parseInt(btn.dataset.item) || null, parseInt(btn.dataset.product), parseInt(btn.dataset.delta))
    );
  });
  container.querySelectorAll('.cart-item__remove').forEach(btn => {
    btn.addEventListener('click', () =>
      removeFromCart(parseInt(btn.dataset.item) || null, parseInt(btn.dataset.product))
    );
  });
}

// ===== CART COUNT =====
function updateCartCount() {
  let count = 0;
  if (isLoggedIn()) {
    count = serverCart?.items?.reduce((s, i) => s + i.quantity, 0) || 0;
  } else {
    count = guestCart.reduce((s, i) => s + i.qty, 0);
  }
  const el = document.getElementById('cartCount');
  el.textContent = count;
  el.classList.toggle('visible', count > 0);
}

// ===== CART DRAWER =====
const cartDrawer = document.getElementById('cartDrawer');
const overlay = document.getElementById('overlay');

document.getElementById('cartToggle').addEventListener('click', openCart);
document.getElementById('cartClose').addEventListener('click', closeCart);
overlay.addEventListener('click', () => { closeCart(); closeModal(); closeAuthModal(); });

function openCart() { cartDrawer.classList.add('open'); overlay.classList.add('visible'); }
function closeCart() { cartDrawer.classList.remove('open'); overlay.classList.remove('visible'); }

// ===== CHECKOUT =====
document.getElementById('checkoutBtn').addEventListener('click', async () => {
  if (!isLoggedIn()) {
    closeCart();
    openAuthModal();
    showToast('Please sign in to checkout');
    return;
  }
  try {
    await api('POST', '/orders/checkout');
    serverCart = null;
    renderCart();
    updateCartCount();
    closeCart();
    showToast('🎉 Order placed! Thank you for choosing Lumière.');
  } catch (e) {
    showToast('Checkout failed: ' + e.message);
  }
});

// ===== PRODUCT MODAL =====
const modal = document.getElementById('productModal');

function openModal(id) {
  const p = products.find(p => p.id === id);
  if (!p) return;
  const img = p.image_url
    ? `<img src="${API_URL}${p.image_url}" alt="${p.name}" style="width:100%;height:220px;object-fit:cover;border-radius:12px;" />`
    : `<div class="modal__emoji">🕯️</div>`;
  document.getElementById('modalContent').innerHTML = `
    ${img}
    <div class="modal__tag">${p.category}</div>
    <div class="modal__name">${p.name}</div>
    <div class="modal__desc">${p.description}</div>
    <div class="modal__price-row">
      <span class="modal__price">$${p.price.toFixed(2)}</span>
      ${p.old_price ? `<span class="modal__old">$${p.old_price.toFixed(2)}</span>` : ''}
    </div>
    <div class="modal__actions">
      <button class="btn btn--primary" onclick="addToCart(${p.id}, true)">Add to Cart</button>
      <button class="btn btn--outline" onclick="closeModal()">Back</button>
    </div>`;
  modal.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  modal.classList.remove('open');
  document.body.style.overflow = '';
}

document.getElementById('modalClose').addEventListener('click', closeModal);

// ===== CATEGORY PILLS =====
document.getElementById('categoryPills').addEventListener('click', e => {
  const pill = e.target.closest('.pill');
  if (!pill) return;
  document.querySelectorAll('.pill').forEach(p => p.classList.remove('pill--active'));
  pill.classList.add('pill--active');
  activeCategory = pill.dataset.cat;
  renderProducts();
});

// ===== TOAST =====
let toastTimer;
function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
}

// ===== CONTACT FORM =====
document.getElementById('contactForm').addEventListener('submit', e => {
  e.preventDefault();
  showToast('✉️ Message sent! We\'ll get back to you soon.');
  e.target.reset();
});

// ===== ENTER KEY FOR AUTH =====
document.getElementById('loginPassword').addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); });
document.getElementById('regPassword').addEventListener('keydown', e => { if (e.key === 'Enter') doRegister(); });

// ===== INIT =====
async function init() {
  updateAuthUI();

  // Verify stored token is still valid
  if (authToken) {
    try {
      currentUser = await api('GET', '/auth/me');
      localStorage.setItem('shopUser', JSON.stringify(currentUser));
      updateAuthUI();
      await syncCart();
    } catch (e) {
      // Token expired
      authToken = null;
      currentUser = null;
      localStorage.removeItem('shopToken');
      localStorage.removeItem('shopUser');
      updateAuthUI();
    }
  }

  await loadProducts();
  renderCart();
  updateCartCount();
}

init();
