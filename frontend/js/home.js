const $ = id => document.getElementById(id);

const CART_KEY = 'ironcore_cart_v1';
let allProducts = [];
let currentCategory = '';
let currentBrand = '';
let currentUser = null;

const COLOR_HEX = {
  black: '#111317',
  'matte black': '#1b1e24',
  crimson: '#d62f33',
  charcoal: '#434a54',
  navy: '#1e3557',
  slate: '#5e6b7a',
  olive: '#4e5b3c',
  white: '#eef1f6',
  rose: '#c46c7e',
  sage: '#6d8a75',
  cream: '#e5dcc8',
  chrome: '#b8c0cc',
  silver: '#aeb6c2'
};

function colorHex(label) {
  return COLOR_HEX[String(label || '').trim().toLowerCase()] || '#6c7587';
}

function parseColors(raw) {
  if (!raw) return [];
  return String(raw).split(',').map(s => s.trim()).filter(Boolean);
}

function parseSizes(specText) {
  if (!specText) return ['Standard'];
  if (specText.includes('/')) {
    return specText.split('/').map(s => s.trim()).filter(Boolean);
  }
  if (/^(EU|US)\s*\d+\s*-\s*\d+$/i.test(specText.trim())) {
    const [, prefix, start, end] = specText.match(/^(EU|US)\s*(\d+)\s*-\s*(\d+)$/i);
    const out = [];
    for (let s = Number(start); s <= Number(end); s++) out.push(`${prefix.toUpperCase()} ${s}`);
    return out;
  }
  return [specText.trim()];
}

function readCart() {
  try {
    const raw = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  renderCart();
}

function addToCart(product, selectedSize, selectedColor) {
  if (!product || product.stock <= 0) {
    say('This item is currently out of stock', 'error');
    return;
  }
  const size = selectedSize || parseSizes(product.size_or_spec)[0];
  const color = selectedColor || parseColors(product.available_colors)[0] || '';
  const optionLabel = color ? `${size} · ${color}` : size;

  const cart = readCart();
  const existing = cart.find(c => c.product_id === product.id && c.selected_option === optionLabel);
  const currentTotalForProduct = cart.filter(c => c.product_id === product.id).reduce((s, c) => s + c.quantity, 0);
  if (currentTotalForProduct >= product.stock) {
    say(`Only ${product.stock} available in stock for ${product.name}`, 'error');
    return;
  }
  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({
      product_id: product.id,
      name: product.name,
      brand: product.brand,
      price: Number(product.price),
      image_url: product.image_url,
      selected_option: optionLabel,
      quantity: 1,
      max_stock: product.stock
    });
  }
  saveCart(cart);
  say(`Added ${product.brand} ${product.name} (${optionLabel}) to cart`);
}

function openCart(state) {
  const drawer = $('cart-drawer');
  const backdrop = $('cart-backdrop');
  if (!drawer || !backdrop) return;
  drawer.classList.toggle('open', state);
  drawer.setAttribute('aria-hidden', String(!state));
  backdrop.hidden = !state;
}

function renderCart() {
  const cart = readCart();
  const totalQty = cart.reduce((s, i) => s + i.quantity, 0);
  const subtotal = cart.reduce((s, i) => s + Number(i.price) * i.quantity, 0);
  $('cart-badge').textContent = String(totalQty);
  $('cart-total').textContent = `$${subtotal.toFixed(2)}`;

  const freeLimit = 150;
  const remaining = Math.max(0, freeLimit - subtotal);
  const pct = Math.min(100, Math.round((subtotal / freeLimit) * 100));
  $('shipping-meter').innerHTML = `
    <div class="shipping-text">
      ${remaining === 0
        ? '<strong>Unlocked!</strong> Free Express Delivery applied.'
        : `Add <strong>$${remaining.toFixed(2)}</strong> more for Free Express Delivery`}
    </div>
    <div class="shipping-bar"><span style="width:${pct}%"></span></div>
  `;

  const loggedIn = Boolean(sessionStorage.getItem('token') && currentUser);
  const banner = $('checkout-auth-banner');
  const actionsHost = $('checkout-actions');
  if (banner && actionsHost) {
    if (loggedIn) {
      banner.innerHTML = `<div class="member-perk-note ok">Signed in as <strong>${safe(currentUser.name)}</strong> &middot; Order tracking &amp; future offers active.</div>`;
      actionsHost.innerHTML = `<button type="submit" id="place-order-btn" class="btn-full" ${cart.length ? '' : 'disabled'}>Place Order</button>`;
    } else {
      banner.innerHTML = `<div class="member-perk-note"><strong>Want future offers &amp; order tracking?</strong> Sign up or log in before buying — or pay fast as a guest (no account data saved).</div>`;
      actionsHost.innerHTML = `
        <button type="button" id="cart-signup-btn" class="btn-full" ${cart.length ? '' : 'disabled'}>Sign in / Sign up for Offers</button>
        <button type="submit" id="place-order-btn" class="btn-secondary btn-full" ${cart.length ? '' : 'disabled'}>Pay as Guest (No data saved)</button>
      `;
      const goAuth = $('cart-signup-btn');
      if (goAuth) {
        goAuth.onclick = () => {
          openCart(false);
          say('Sign in or create an account — your cart stays saved!');
          $('account').scrollIntoView({ behavior: 'smooth' });
        };
      }
    }
  }

  if (!cart.length) {
    $('cart-items').innerHTML = '<div class="cart-empty"><p class="muted-text">Your cart is empty.</p><p class="muted-text">Browse Men’s &amp; Women’s clothes, commercial machines, and pro equipment.</p></div>';
    return;
  }
  $('cart-items').innerHTML = cart.map((item, idx) => `
    <div class="cart-item">
      <img src="${safe(item.image_url || 'images/prod-dumbbells.jpg')}" alt="${safe(item.name)}" class="cart-thumb">
      <div class="cart-item-info">
        <span class="brand-chip-sm">${safe(item.brand)}</span>
        <strong>${safe(item.name)}</strong>
        <span class="muted-text">${safe(item.selected_option)} &middot; $${Number(item.price).toFixed(2)}</span>
        <div class="qty-row">
          <button type="button" class="qty-btn" data-qty-idx="${idx}" data-delta="-1" aria-label="Decrease quantity">-</button>
          <span>${item.quantity}</span>
          <button type="button" class="qty-btn" data-qty-idx="${idx}" data-delta="1" aria-label="Increase quantity">+</button>
          <button type="button" class="link-danger" data-rm-idx="${idx}">Remove</button>
        </div>
      </div>
    </div>
  `).join('');
}

function renderStars(avg, count) {
  if (!count) return '<span class="rating-muted">New arrival</span>';
  return `<span class="rating-pill">&#9733; ${safe(Number(avg).toFixed(1))} <small>(${safe(count)})</small></span>`;
}

function renderSwatches(colors) {
  if (!colors.length) return '';
  return `<div class="swatch-row" aria-label="Available colors">
    ${colors.map(c => `<span class="swatch-dot" title="${safe(c)}" style="background:${colorHex(c)}"></span>`).join('')}
    <small class="swatch-count">${colors.length} color${colors.length === 1 ? '' : 's'}</small>
  </div>`;
}

function renderProducts(list) {
  const grid = $('product-grid');
  const catText = currentCategory === 'Clothes' ? 'All Clothes (Men & Women)' : currentCategory;
  $('catalog-summary').textContent = `Showing ${list.length} item${list.length === 1 ? '' : 's'}${catText ? ' in ' + catText : ''}${currentBrand ? ' by ' + currentBrand : ''}.`;

  if (!list.length) {
    grid.innerHTML = '<div class="card empty-state"><p class="muted-text">No gear matches your current filters.</p><button type="button" class="btn-secondary" id="reset-filters-btn">Reset filters</button></div>';
    const resetBtn = $('reset-filters-btn');
    if (resetBtn) {
      resetBtn.onclick = () => {
        currentCategory = '';
        currentBrand = '';
        $('store-search').value = '';
        $('store-sort').value = 'featured';
        syncPills();
        loadCatalog();
      };
    }
    return;
  }

  grid.innerHTML = list.map(p => {
    const out = Number(p.stock) <= 0;
    const low = !out && Number(p.stock) <= 10;
    const colors = parseColors(p.available_colors);
    return `
      <article class="product-card" data-pid="${p.id}">
        <div class="product-media">
          <img src="${safe(p.image_url || 'images/prod-dumbbells.jpg')}" alt="${safe(p.brand + ' ' + p.name)}" loading="lazy">
          <span class="product-brand-tag">${safe(p.brand)}</span>
          ${out
            ? '<span class="stock-tag out">Out of stock</span>'
            : low
              ? `<span class="stock-tag low">Only ${safe(p.stock)} left</span>`
              : p.featured ? '<span class="stock-tag feat">Featured</span>' : ''}
        </div>
        <div class="product-body">
          <div class="product-meta">
            <span class="cat-label">${safe(p.category === 'Men' ? "Men's Clothes" : p.category === 'Women' ? "Women's Clothes" : p.category)}</span>
            ${renderStars(p.avg_rating, p.review_count)}
          </div>
          <h3 class="product-title">${safe(p.name)}</h3>
          <p class="product-spec">${safe(p.size_or_spec || 'Standard')} &middot; ${out ? 'Restocking soon' : `${safe(p.stock)} in stock`}</p>
          ${renderSwatches(colors)}
          <div class="product-foot">
            <strong class="product-price">$${Number(p.price).toFixed(2)}</strong>
            <div class="product-actions">
              <button type="button" class="btn-secondary btn-sm" data-view-id="${p.id}">Sizes &amp; Info</button>
              <button type="button" class="btn-sm" data-add-id="${p.id}" ${out ? 'disabled' : ''}>${out ? 'Sold out' : '+ Cart'}</button>
            </div>
          </div>
        </div>
      </article>
    `;
  }).join('');
}

async function openProductModal(productId) {
  const p = allProducts.find(x => x.id === Number(productId));
  if (!p) return;
  const dialog = $('product-modal');
  const sizes = parseSizes(p.size_or_spec);
  const colors = parseColors(p.available_colors);
  const reviews = await api(`/products/${p.id}/reviews`).catch(() => []);
  const out = Number(p.stock) <= 0;
  let pickedSize = sizes[0];
  let pickedColor = colors[0] || '';

  $('product-modal-body').innerHTML = `
    <div class="modal-layout">
      <div class="modal-img-wrap">
        <img src="${safe(p.image_url || 'images/prod-dumbbells.jpg')}" alt="${safe(p.brand + ' ' + p.name)}">
      </div>
      <div class="modal-info">
        <div class="modal-top">
          <span class="kicker">${safe(p.brand)} &middot; ${safe(p.category)}</span>
          <button type="button" class="btn-secondary btn-sm" id="close-modal-btn" aria-label="Close modal">&times;</button>
        </div>
        <h2 id="modal-title">${safe(p.name)}</h2>
        <div class="modal-price-row">
          <strong class="product-price">$${Number(p.price).toFixed(2)}</strong>
          ${renderStars(p.avg_rating, p.review_count)}
          <span class="badge ${out ? 'badge-cancelled' : 'badge-active'}">${out ? 'Out of stock' : `${safe(p.stock)} in stock`}</span>
        </div>
        <p class="muted-text">${safe(p.description || 'Authentic commercial-grade training gear.')}</p>

        <div class="picker-block">
          <span class="picker-label">Size / Spec: <strong id="picked-size-label">${safe(pickedSize)}</strong></span>
          <div class="size-pills" id="modal-size-pills">
            ${sizes.map((s, idx) => `<button type="button" class="size-pill ${idx === 0 ? 'on' : ''}" data-size="${safe(s)}">${safe(s)}</button>`).join('')}
          </div>
        </div>

        ${colors.length ? `
          <div class="picker-block">
            <span class="picker-label">Color: <strong id="picked-color-label">${safe(pickedColor)}</strong></span>
            <div class="color-picker" id="modal-color-pills">
              ${colors.map((c, idx) => `
                <button type="button" class="color-chip ${idx === 0 ? 'on' : ''}" data-color="${safe(c)}">
                  <span class="swatch-dot" style="background:${colorHex(c)}"></span>
                  <span>${safe(c)}</span>
                </button>`).join('')}
            </div>
          </div>` : ''}

        <div class="btn-row">
          <button type="button" id="modal-add-btn" class="btn-full" ${out ? 'disabled' : ''}>${out ? 'Out of stock' : 'Add to Cart'}</button>
        </div>

        <div class="modal-reviews">
          <h3>Customer reviews (${reviews.length})</h3>
          ${reviews.length
            ? reviews.slice(0, 4).map(r => `
                <div class="review-row">
                  <div class="review-head">
                    <strong>${safe(r.customer_name)}</strong>
                    <span class="rating-pill">${'&#9733;'.repeat(r.rating)}</span>
                  </div>
                  <p class="muted-text">${safe(r.comment || '')}</p>
                </div>`).join('')
            : '<p class="muted-text">No reviews yet. Sign in to write the first review from your dashboard.</p>'}
        </div>
      </div>
    </div>
  `;

  const sizeHost = $('modal-size-pills');
  if (sizeHost) {
    sizeHost.onclick = e => {
      const btn = e.target.closest('button[data-size]');
      if (!btn) return;
      pickedSize = btn.dataset.size;
      $('picked-size-label').textContent = pickedSize;
      sizeHost.querySelectorAll('.size-pill').forEach(b => b.classList.toggle('on', b === btn));
    };
  }

  const colorHost = $('modal-color-pills');
  if (colorHost) {
    colorHost.onclick = e => {
      const btn = e.target.closest('button[data-color]');
      if (!btn) return;
      pickedColor = btn.dataset.color;
      $('picked-color-label').textContent = pickedColor;
      colorHost.querySelectorAll('.color-chip').forEach(b => b.classList.toggle('on', b === btn));
    };
  }

  $('close-modal-btn').onclick = () => dialog.close();
  $('modal-add-btn').onclick = () => {
    addToCart(p, pickedSize, pickedColor);
    dialog.close();
    openCart(true);
  };
  dialog.showModal();
}

function syncPills() {
  document.querySelectorAll('#category-pills .pill').forEach(btn => {
    btn.classList.toggle('on', (btn.dataset.cat || '') === currentCategory);
  });
  document.querySelectorAll('#brand-pills .pill').forEach(btn => {
    btn.classList.toggle('on', (btn.dataset.brand || '') === currentBrand);
  });
}

async function loadCatalog() {
  const params = new URLSearchParams();
  if (currentCategory) params.set('category', currentCategory);
  if (currentBrand) params.set('brand', currentBrand);
  const q = $('store-search').value.trim();
  if (q) params.set('q', q);
  const sort = $('store-sort').value;
  if (sort && sort !== 'featured') params.set('sort', sort);

  try {
    allProducts = await api('/products' + (params.toString() ? '?' + params.toString() : ''));
    renderProducts(allProducts);
  } catch {
    $('product-grid').innerHTML = '<div class="card muted-text">Unable to load products right now. Please refresh in a moment.</div>';
  }
}

async function loadBrands() {
  const brands = await api('/brands').catch(() => []);
  $('brand-pills').innerHTML = [
    `<button type="button" class="pill ${currentBrand === '' ? 'on' : ''}" data-brand="">All Brands</button>`,
    ...brands.map(b => `<button type="button" class="pill ${currentBrand === b.brand ? 'on' : ''}" data-brand="${safe(b.brand)}">${safe(b.brand)} <small>(${b.product_count})</small></button>`)
  ].join('');
}

async function syncSession() {
  if (!sessionStorage.getItem('token')) return;
  currentUser = await api('/me').catch(() => null);
  if (currentUser) {
    const link = $('nav-auth-link');
    link.href = 'dashboard.html';
    link.textContent = `Dashboard (${currentUser.name.split(' ')[0]})`;
    if (currentUser.address && !$('checkout-address').value) {
      $('checkout-address').value = currentUser.address;
    }
    renderCart();
  }
}

wirePasswordTools(document);
renderCart();

$('open-cart-btn').onclick = () => openCart(true);
$('close-cart-btn').onclick = () => openCart(false);
$('cart-backdrop').onclick = () => openCart(false);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') openCart(false);
});

document.querySelectorAll('[data-cat-jump]').forEach(el => {
  el.addEventListener('click', () => {
    currentCategory = el.dataset.catJump || '';
    syncPills();
    loadCatalog();
  });
});

$('category-pills').onclick = e => {
  const btn = e.target.closest('button[data-cat]');
  if (!btn) return;
  currentCategory = btn.dataset.cat || '';
  syncPills();
  loadCatalog();
};

$('brand-pills').onclick = e => {
  const btn = e.target.closest('button[data-brand]');
  if (!btn) return;
  currentBrand = btn.dataset.brand || '';
  syncPills();
  loadCatalog();
};

let searchTimer;
$('store-search').oninput = () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadCatalog, 220);
};
$('store-sort').onchange = loadCatalog;

$('product-grid').onclick = e => {
  const addBtn = e.target.closest('button[data-add-id]');
  if (addBtn) {
    const p = allProducts.find(x => x.id === Number(addBtn.dataset.addId));
    if (p) addToCart(p);
    return;
  }
  const viewBtn = e.target.closest('button[data-view-id]');
  if (viewBtn) {
    openProductModal(viewBtn.dataset.viewId);
    return;
  }
  const card = e.target.closest('.product-card');
  if (card && !e.target.closest('button')) {
    openProductModal(card.dataset.pid);
  }
};

$('cart-items').onclick = e => {
  const qtyBtn = e.target.closest('button[data-qty-idx]');
  if (qtyBtn) {
    const cart = readCart();
    const idx = Number(qtyBtn.dataset.qtyIdx);
    const delta = Number(qtyBtn.dataset.delta);
    const item = cart[idx];
    if (!item) return;
    const nextQty = item.quantity + delta;
    if (nextQty <= 0) cart.splice(idx, 1);
    else if (item.max_stock && nextQty > item.max_stock) return say(`Only ${item.max_stock} available in stock`, 'error');
    else item.quantity = nextQty;
    saveCart(cart);
    return;
  }
  const rmBtn = e.target.closest('button[data-rm-idx]');
  if (rmBtn) {
    const cart = readCart();
    cart.splice(Number(rmBtn.dataset.rmIdx), 1);
    saveCart(cart);
  }
};

$('checkout-form').onsubmit = e => {
  e.preventDefault();
  const cart = readCart();
  if (!cart.length) return say('Your cart is empty', 'error');
  const isLoggedIn = Boolean(sessionStorage.getItem('token') && currentUser);
  const endpoint = isLoggedIn ? '/orders' : '/orders/guest';
  const busyText = isLoggedIn ? 'Placing order...' : 'Placing guest order...';

  withBusyButton($('checkout-form'), async () => {
    const formData = Object.fromEntries(new FormData($('checkout-form')));
    const res = await api(endpoint, 'POST', {
      shipping_address: formData.shipping_address,
      notes: formData.notes,
      items: cart.map(c => ({
        product_id: c.product_id,
        quantity: c.quantity,
        selected_option: c.selected_option
      }))
    });
    saveCart([]);
    openCart(false);
    say(`${res.message} Total: $${res.total_amount}.`);
    await loadCatalog();
  }, busyText);
};

$('signup').onsubmit = e => {
  e.preventDefault();
  withBusyButton(e.target, async () => {
    const payload = Object.fromEntries(new FormData(e.target));
    payload.email = String(payload.email || '').trim().toLowerCase();
    const res = await api('/register', 'POST', payload);
    say(res.message);
    e.target.reset();
    e.target.querySelectorAll('.pwd-rules li').forEach(li => li.classList.remove('ok'));
  }, 'Creating account...');
};

$('login').onsubmit = e => {
  e.preventDefault();
  withBusyButton(e.target, async () => {
    const payload = Object.fromEntries(new FormData(e.target));
    payload.email = String(payload.email || '').trim().toLowerCase();
    const { token } = await api('/login', 'POST', payload);
    sessionStorage.setItem('token', token);
    if (readCart().length) {
      await syncSession();
      say('Signed in! Complete your order in the cart or visit your Dashboard.');
      openCart(true);
    } else {
      location.href = 'dashboard.html';
    }
  }, 'Signing in...');
};

$('signup').querySelector('input[name="email"]').addEventListener('change', e => {
  e.target.value = e.target.value.trim().toLowerCase();
});

loadBrands();
loadCatalog();
syncSession();
