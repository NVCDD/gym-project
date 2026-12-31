const $ = id => document.getElementById(id);

// Tabs for each role: [title, resource, actions (c,u,d), form fields, optional user-role filter, nav group]
const TABS = {
  customer: [
    ['Overview', 'stats', '', '', null, 'Workspace'],
    ['My orders', 'orders', '', '', null, 'Shopping'],
    ['My reviews', 'product_reviews', 'cud', 'product_id rating comment', null, 'Shopping'],
    ['My profile', 'users', 'u', 'name phone address password', null, 'Account']
  ],
  staff: [
    ['Overview', 'stats', '', '', null, 'Workspace'],
    ['Order fulfillment', 'orders', '', '', null, 'Operations'],
    ['Products & stock', 'products', 'cud', 'name brand category price stock size_or_spec available_colors featured description', null, 'Operations'],
    ['Customer reviews', 'product_reviews', '', '', null, 'Feedback']
  ],
  admin: [
    ['Overview', 'stats', '', '', null, 'Workspace'],
    ['Orders management', 'orders', 'd', '', null, 'Store Operations'],
    ['Products & catalog', 'products', 'cud', 'name brand category price stock size_or_spec available_colors featured description', null, 'Store Operations'],
    ['Customers', 'users', 'cud', 'name email password phone address', 'customer', 'People'],
    ['Staff & admins', 'users', 'cud', 'name email password role phone address', null, 'People'],
    ['Product reviews', 'product_reviews', 'd', '', null, 'Feedback']
  ]
};

const QUICK_ACTIONS = {
  customer: ['My orders', 'My reviews', 'My profile'],
  staff: ['Order fulfillment', 'Products & stock', 'Customer reviews'],
  admin: ['Orders management', 'Products & catalog', 'Customers', 'Staff & admins']
};

const TYPES = {
  password: 'password',
  email: 'email',
  price: 'number',
  stock: 'number',
  rating: 'number'
};

const REQUIRED_FIELDS = new Set([
  'name', 'email', 'role', 'brand', 'category', 'price', 'stock', 'product_id', 'rating'
]);

const CATEGORIES = ['Men', 'Women', 'Machines', 'Equipment', 'Footwear', 'Accessories'];
const ORDER_STATUSES = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
const CURRENCY_FIELDS = new Set(['price', 'total_amount', 'unit_price']);

const title = f => f.replace(/_id$/, '').replace(/_/g, ' ');
const badgeClass = val => 'badge badge-' + String(val ?? '').trim().toLowerCase().replace(/\s+/g, '-');

let me;
let productMap = {};
let userMap = {};

function confirmDelete(message = 'Are you sure you want to delete this record? This action cannot be undone.') {
  const dialog = $('confirm-dialog');
  if (!dialog || typeof dialog.showModal !== 'function') {
    return Promise.resolve(window.confirm(message));
  }
  $('confirm-text').textContent = message;
  return new Promise(resolve => {
    const finish = ok => { dialog.close(); resolve(ok); };
    $('confirm-cancel').onclick = () => finish(false);
    $('confirm-ok').onclick = () => finish(true);
    dialog.oncancel = e => { e.preventDefault(); finish(false); };
    dialog.showModal();
  });
}

function setDrawer(openState) {
  const sidebar = $('sidebar');
  const backdrop = $('drawer-backdrop');
  const toggle = $('menu-toggle');
  if (!sidebar || !backdrop || !toggle) return;
  sidebar.classList.toggle('open', openState);
  backdrop.hidden = !openState;
  toggle.setAttribute('aria-expanded', String(openState));
}

function syncUserHeader() {
  $('who').textContent = me.name;
  $('role-badge').textContent = me.role;
  const mobilePill = $('who-mobile');
  if (mobilePill) mobilePill.textContent = `${me.name} (${me.role})`;
}

async function loadLookups() {
  const [products, users] = await Promise.all([
    api('/products').catch(() => []),
    me.role === 'customer' ? Promise.resolve([]) : api('/users').catch(() => [])
  ]);
  productMap = {};
  products.forEach(p => { productMap[p.id] = `${p.brand} — ${p.name}`; });
  userMap = {};
  users.forEach(u => { userMap[u.id] = u.name; });
  userMap[me.id] = me.name;
}

function formatCell(col, val) {
  if (col === 'product_id') return productMap[val] || `#${val}`;
  if (col === 'customer_id') return userMap[val] || `#${val}`;
  if (col === 'featured') return Number(val) ? 'Featured' : 'Standard';
  if (col === 'rating') return '★'.repeat(Number(val) || 0) + ` (${val}/5)`;
  if (col === 'image_url') return val ? `<img src="${safe(val)}" alt="" class="table-thumb">` : '—';
  if (CURRENCY_FIELDS.has(col) && val !== null && val !== undefined && val !== '') {
    const n = Number(val);
    return Number.isFinite(n) ? `$${n.toFixed(2)}` : safe(val);
  }
  return val === null || val === undefined || val === '' ? '—' : safe(val);
}

function fieldInput(resource, f, value = '', isEditing = false) {
  const required = REQUIRED_FIELDS.has(f) || (f === 'password' && !isEditing);

  if (f === 'category') {
    return `<label>Department / Category
      <select name="category" required>
        <option value="">Choose category</option>
        ${CATEGORIES.map(c => `<option value="${c}" ${c === value ? 'selected' : ''}>${c === 'Men' ? "Men's Clothes" : c === 'Women' ? "Women's Clothes" : c}</option>`).join('')}
      </select>
    </label>`;
  }

  if (f === 'role') {
    return `<label>Role
      <select name="role" required>
        ${['customer', 'staff', 'admin'].map(r => `<option value="${r}" ${r === (value || 'customer') ? 'selected' : ''}>${r}</option>`).join('')}
      </select>
    </label>`;
  }

  if (f === 'featured') {
    return `<label>Highlight on Storefront
      <select name="featured">
        <option value="0" ${Number(value) === 0 ? 'selected' : ''}>Standard</option>
        <option value="1" ${Number(value) === 1 ? 'selected' : ''}>Featured</option>
      </select>
    </label>`;
  }

  if (f === 'product_id') {
    const opts = Object.entries(productMap);
    return `<label>Product
      <select name="product_id" required>
        <option value="">Choose product</option>
        ${opts.map(([id, label]) => `<option value="${safe(id)}" ${String(id) === String(value) ? 'selected' : ''}>${safe(label)}</option>`).join('')}
      </select>
    </label>`;
  }

  if (f === 'rating') {
    return `<label>Rating (1-5)
      <select name="rating" required>
        ${[5, 4, 3, 2, 1].map(n => `<option value="${n}" ${Number(value || 5) === n ? 'selected' : ''}>${'★'.repeat(n)} (${n}/5)</option>`).join('')}
      </select>
    </label>`;
  }

  if (f === 'password') {
    const reqAttr = required ? 'required' : '';
    return `<label>Password
      <div class="password-wrap">
        <input name="password" type="password" autocomplete="new-password" minlength="9" pattern="(?=.*[A-Z])(?=.*[^A-Za-z0-9\\s]).{9,}" title="Use at least 9 characters, including an uppercase letter and a symbol" placeholder="${isEditing ? 'Leave blank to keep current password' : 'Min 9 chars, 1 uppercase, 1 symbol'}" ${reqAttr}>
        <button type="button" class="pwd-toggle" aria-label="Show password" aria-pressed="false">Show</button>
      </div>
      <small class="field-hint">${isEditing ? 'Leave blank to keep current password.' : 'At least 9 characters, 1 uppercase letter, and 1 symbol.'}</small>
    </label>`;
  }

  const placeholders = {
    brand: 'Nike, Gymshark, Rogue Fitness, Technogym...',
    size_or_spec: 'S / M / L / XL or 2 x 20 kg',
    available_colors: 'Black, Crimson, Charcoal'
  };
  const type = TYPES[f] || 'text';
  const attrs = [`name="${f}"`, `type="${type}"`, `value="${safe(value)}"`];
  if (placeholders[f]) attrs.push(`placeholder="${placeholders[f]}"`);
  if (f === 'price') attrs.push('step="0.01" min="0"');
  if (f === 'stock') attrs.push('step="1" min="0"');
  if (required) attrs.push('required');
  return `<label>${title(f)}<input ${attrs.join(' ')}></label>`;
}

function renderOrderCards(orders, allowDelete) {
  if (!orders.length) {
    return `<div class="card empty-state">
      <p class="muted-text">No orders placed yet.</p>
      <a href="index.html#shop" class="btn">Browse Pro Gear Catalog</a>
    </div>`;
  }
  const canFulfill = ['admin', 'staff'].includes(me.role);
  return `<div class="orders-list">
    ${orders.map(o => `
      <article class="card order-card">
        <div class="order-card-head">
          <div>
            <strong>Order #${safe(o.id)}</strong>
            <span class="muted-text"> &middot; ${safe(String(o.created_at || '').slice(0, 16))}</span>
            ${canFulfill ? `<div class="muted-text">Customer: <strong>${safe(o.customer_name)}</strong> (${safe(o.customer_email)})</div>` : ''}
          </div>
          <div class="order-head-right">
            <span class="${badgeClass(o.status)}">${safe(o.status)}</span>
            <strong class="order-total">$${Number(o.total_amount).toFixed(2)}</strong>
          </div>
        </div>

        <ul class="order-items-list">
          ${(o.items || []).map(it => `
            <li>
              <img src="${safe(it.image_url || 'images/prod-dumbbells.jpg')}" alt="${safe(it.product_name)}" class="table-thumb">
              <div class="order-item-text">
                <strong>${safe(it.brand)} ${safe(it.product_name)}</strong>
                <span class="muted-text">${safe(it.selected_option || 'Standard')} &middot; Qty ${safe(it.quantity)} &times; $${Number(it.unit_price).toFixed(2)}</span>
              </div>
            </li>`).join('')}
        </ul>

        <div class="order-card-foot">
          <div class="muted-text">
            <strong>Ship to:</strong> ${safe(o.shipping_address)}
            ${o.notes ? ` &middot; <strong>Note:</strong> ${safe(o.notes)}` : ''}
          </div>
          <div class="btn-row" style="margin-top:0">
            ${canFulfill && o.status === 'Pending' ? `<button type="button" class="btn-sm btn-secondary" data-ostatus="Processing" data-oid="${o.id}">Mark Processing</button>` : ''}
            ${canFulfill && ['Pending', 'Processing'].includes(o.status) ? `<button type="button" class="btn-sm btn-success" data-ostatus="Shipped" data-oid="${o.id}">Mark Shipped</button>` : ''}
            ${canFulfill && o.status === 'Shipped' ? `<button type="button" class="btn-sm btn-success" data-ostatus="Delivered" data-oid="${o.id}">Mark Delivered</button>` : ''}
            ${((canFulfill && !['Delivered', 'Cancelled'].includes(o.status)) || (me.role === 'customer' && o.status === 'Pending'))
              ? `<button type="button" class="btn-sm btn-danger" data-ostatus="Cancelled" data-oid="${o.id}">Cancel Order</button>` : ''}
            ${allowDelete ? `<button type="button" class="btn-sm btn-secondary" data-del-order="${o.id}">Delete</button>` : ''}
          </div>
        </div>
      </article>
    `).join('')}
  </div>`;
}

function renderTable(resource, rows, columns, actions) {
  if (!rows.length) {
    return '<div class="card empty-state"><p class="muted-text">No records found yet.</p></div>';
  }
  const hasActions = Boolean(actions.includes('u') || actions.includes('d'));
  return `<div class="scroll"><table>
    <thead>
      <tr>${columns.map(c => `<th scope="col">${title(c)}</th>`).join('')}${hasActions ? '<th scope="col">Actions</th>' : ''}</tr>
    </thead>
    <tbody>
      ${rows.map(r => `<tr>
        ${columns.map(c => `<td>${['status', 'role'].includes(c)
          ? `<span class="${badgeClass(r[c])}">${safe(r[c])}</span>`
          : formatCell(c, r[c])}</td>`).join('')}
        ${hasActions ? `<td class="actions-cell">
          ${actions.includes('u') ? `<button type="button" class="btn-secondary" data-edit="${r.id}">Edit</button>` : ''}
          ${actions.includes('d') && !(resource === 'users' && r.id === me.id) ? `<button type="button" class="btn-danger" data-del="${r.id}">Delete</button>` : ''}
        </td>` : ''}
      </tr>`).join('')}
    </tbody>
  </table></div>`;
}

async function renderOverview(tab) {
  const [stats, orders, products] = await Promise.all([
    api('/stats'),
    api('/orders').catch(() => []),
    api('/products').catch(() => [])
  ]);

  const shortcuts = (QUICK_ACTIONS[me.role] || [])
    .map(label => `<button type="button" class="btn-secondary" data-goto="${safe(label)}">${safe(label)}</button>`)
    .join('');

  const lowStock = products.filter(p => Number(p.stock) <= 10).slice(0, 5);
  const recentOrders = orders.slice(0, 5);

  const ordersPanel = `
    <section class="card">
      <h3>${me.role === 'customer' ? 'Recent orders' : 'Latest customer orders'}</h3>
      ${recentOrders.length
        ? `<ul class="mini-list">${recentOrders.map(o => `
            <li>
              <span><strong>#${o.id}</strong> ${me.role !== 'customer' ? safe(o.customer_name) + ' &middot; ' : ''}$${Number(o.total_amount).toFixed(2)}</span>
              <span class="btn-row" style="margin-top:0">
                <span class="${badgeClass(o.status)}">${safe(o.status)}</span>
                ${['admin', 'staff'].includes(me.role) && o.status === 'Pending'
                  ? `<button type="button" class="btn-sm btn-success" data-ostatus="Shipped" data-oid="${o.id}">Ship</button>` : ''}
              </span>
            </li>`).join('')}</ul>`
        : '<p class="muted-text">No orders yet. Visit the storefront to place your first order!</p>'}
    </section>`;

  const secondPanel = me.role === 'customer'
    ? `<section class="card">
        <h3>Featured gear ready to ship</h3>
        <ul class="mini-list">
          ${products.slice(0, 4).map(p => `
            <li>
              <span><strong>${safe(p.brand)}</strong> ${safe(p.name)}</span>
              <strong>$${Number(p.price).toFixed(2)}</strong>
            </li>`).join('')}
        </ul>
        <div class="btn-row"><a href="index.html#shop" class="btn btn-sm">Shop All Gear</a></div>
      </section>`
    : `<section class="card">
        <h3>Low-stock inventory alerts (&le; 10 units)</h3>
        ${lowStock.length
          ? `<ul class="mini-list">${lowStock.map(p => `
              <li>
                <span><strong>${safe(p.brand)}</strong> ${safe(p.name)}</span>
                <span class="badge ${Number(p.stock) === 0 ? 'badge-cancelled' : 'badge-pending'}">${safe(p.stock)} left</span>
              </li>`).join('')}</ul>`
          : '<p class="muted-text">All catalog items are well stocked.</p>'}
      </section>`;

  $('view').innerHTML = `
    <div class="view-header">
      <div>
        <h2>Welcome back, ${safe(me.name)}</h2>
        <p class="muted-text" style="margin:0">IronCore Pro Gear &middot; ${safe(me.role)} dashboard</p>
      </div>
      <div class="btn-row" style="margin-top:0">${shortcuts}</div>
    </div>
    <div class="cards">
      ${Object.entries(stats).map(([k, v]) => `<div class="card stat-card"><span class="kicker">${safe(k)}</span><strong class="metric">${safe(v)}</strong></div>`).join('')}
    </div>
    <div class="overview-grid">
      ${ordersPanel}
      ${secondPanel}
    </div>
  `;

  $('view').onclick = async e => {
    const gotoBtn = e.target.closest('button[data-goto]');
    if (gotoBtn) {
      const next = TABS[me.role].find(t => t[0] === gotoBtn.dataset.goto);
      if (next) open(next);
      return;
    }
    const statusBtn = e.target.closest('button[data-ostatus]');
    if (statusBtn) {
      statusBtn.disabled = true;
      try {
        const res = await api(`/orders/${statusBtn.dataset.oid}/status`, 'PUT', { status: statusBtn.dataset.ostatus });
        say(res.message);
        await open(tab);
      } catch (err) {
        say(err.message, 'error');
        statusBtn.disabled = false;
      }
    }
  };
}

async function open(tab) {
  const [heading, resource, actions = '', fieldText = '', only] = tab;
  const fields = fieldText.split(' ').filter(Boolean);
  setDrawer(false);

  document.querySelectorAll('#tabs button').forEach(b => {
    const active = b.textContent === heading;
    b.classList.toggle('on', active);
    b.setAttribute('aria-selected', String(active));
  });

  $('view').innerHTML = `<div class="card muted-text">Loading ${safe(heading)}...</div>`;

  try {
    if (resource === 'stats') {
      await renderOverview(tab);
      return;
    }

    if (resource === 'orders') {
      const orders = await api('/orders');
      const allowDelete = actions.includes('d');
      $('view').innerHTML = `
        <div class="view-header">
          <h2>${safe(heading)}</h2>
          <div class="view-header-right">
            <span class="count-pill" id="row-count">${orders.length} order${orders.length === 1 ? '' : 's'}</span>
            <select id="order-status-filter" aria-label="Filter by order status" style="width:auto;margin-top:0">
              <option value="">All statuses</option>
              ${ORDER_STATUSES.map(s => `<option value="${s}">${s}</option>`).join('')}
            </select>
          </div>
        </div>
        <div id="orders-host">${renderOrderCards(orders, allowDelete)}</div>
      `;

      $('order-status-filter').onchange = e => {
        const f = e.target.value;
        const list = f ? orders.filter(o => o.status === f) : orders;
        $('orders-host').innerHTML = renderOrderCards(list, allowDelete);
        $('row-count').textContent = `${list.length} of ${orders.length} orders`;
      };

      $('view').onclick = async e => {
        const stBtn = e.target.closest('button[data-ostatus]');
        if (stBtn) {
          stBtn.disabled = true;
          try {
            const res = await api(`/orders/${stBtn.dataset.oid}/status`, 'PUT', { status: stBtn.dataset.ostatus });
            say(res.message);
            await open(tab);
          } catch (err) {
            say(err.message, 'error');
            stBtn.disabled = false;
          }
          return;
        }
        const delBtn = e.target.closest('button[data-del-order]');
        if (delBtn) {
          const ok = await confirmDelete('Delete this order permanently?');
          if (!ok) return;
          try {
            await api(`/orders/${delBtn.dataset.delOrder}`, 'DELETE');
            say('Order deleted');
            await open(tab);
          } catch (err) {
            say(err.message, 'error');
          }
        }
      };
      return;
    }

    await loadLookups();
    const rows = (await api('/' + resource)).filter(r => !only || r.role === only);
    const hideCols = new Set(['id', 'created_at', 'avg_rating', 'review_count']);
    const columns = Object.keys(rows[0] || {}).filter(c => !hideCols.has(c));
    const canCreate = actions.includes('c');
    const startExpanded = canCreate && rows.length === 0;

    $('view').innerHTML = `
      <div class="view-header">
        <h2>${safe(heading)}</h2>
        <div class="view-header-right">
          <span class="count-pill" id="row-count">${rows.length} record${rows.length === 1 ? '' : 's'}</span>
          ${canCreate ? `<button type="button" id="toggle-add">${startExpanded ? 'Close form' : '+ Add new'}</button>` : ''}
        </div>
      </div>
      <form class="card" id="crud-form" style="margin-bottom:18px" ${startExpanded ? '' : 'hidden'}></form>
      ${rows.length > 1 ? '<div class="toolbar"><input type="search" id="table-filter" placeholder="Search records..." aria-label="Search records"></div>' : ''}
      <div id="table-host">${renderTable(resource, rows, columns, actions)}</div>
    `;

    const filterInput = $('table-filter');
    if (filterInput) {
      filterInput.oninput = () => {
        const q = filterInput.value.trim().toLowerCase();
        const filtered = !q ? rows : rows.filter(r => columns.some(c => String(r[c] ?? '').toLowerCase().includes(q)));
        $('table-host').innerHTML = renderTable(resource, filtered, columns, actions);
        $('row-count').textContent = `${filtered.length} of ${rows.length} records`;
      };
    }

    const form = $('crud-form');
    const toggleAddBtn = $('toggle-add');
    let editing = null;

    const fill = (row = {}, isEditing = false) => {
      form.innerHTML = `
        <h3>${safe(isEditing ? `Edit ${heading}` : `Add to ${heading}`)}</h3>
        <div class="form-grid">
          ${fields.map(f => fieldInput(resource, f, row[f] ?? '', isEditing)).join('')}
        </div>
        <div class="btn-row">
          <button type="submit">${isEditing ? 'Save changes' : 'Save'}</button>
          <button type="button" class="btn-secondary" id="cancel-edit">Cancel</button>
        </div>
      `;
      wirePasswordTools(form);
      form.querySelector('#cancel-edit').onclick = () => {
        editing = null;
        form.hidden = true;
        if (toggleAddBtn) toggleAddBtn.textContent = '+ Add new';
      };
    };
    fill({}, false);

    if (toggleAddBtn) {
      toggleAddBtn.onclick = () => {
        const opening = form.hidden || Boolean(editing);
        editing = null;
        fill({}, false);
        form.hidden = !opening;
        toggleAddBtn.textContent = opening ? 'Close form' : '+ Add new';
        if (opening) form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      };
    }

    form.onsubmit = async e => {
      e.preventDefault();
      await withBusyButton(form, async () => {
        const payload = { ...Object.fromEntries(new FormData(form)), ...(only && { role: only }) };
        if (editing && payload.password === '') delete payload.password;
        await api('/' + resource + (editing ? '/' + editing : ''), editing ? 'PUT' : 'POST', payload);
        if (resource === 'users') {
          const refreshed = await api('/me').catch(() => null);
          if (refreshed) { me = refreshed; syncUserHeader(); }
        }
        say('Saved successfully');
        await open(tab);
      }, 'Saving...');
    };

    $('view').onclick = async e => {
      const btn = e.target.closest('button[data-edit], button[data-del]');
      if (!btn) return;
      const { edit, del } = btn.dataset;
      if (edit) {
        editing = edit;
        fill(rows.find(r => r.id == edit) || {}, true);
        form.hidden = false;
        if (toggleAddBtn) toggleAddBtn.textContent = '+ Add new';
        form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      if (del) {
        const ok = await confirmDelete('Delete this record permanently?');
        if (!ok) return;
        btn.disabled = true;
        try {
          await api(`/${resource}/${del}`, 'DELETE');
          say('Record deleted');
          await open(tab);
        } catch (err) {
          say(err.message, 'error');
          btn.disabled = false;
        }
      }
    };
  } catch (err) {
    $('view').innerHTML = `<div class="card"><p class="muted-text">Could not load ${safe(heading)}: ${safe(err.message)}</p></div>`;
    say(err.message, 'error');
  }
}

(async () => {
  const menuBtn = $('menu-toggle');
  const backdrop = $('drawer-backdrop');
  if (menuBtn) menuBtn.onclick = () => setDrawer(!$('sidebar').classList.contains('open'));
  if (backdrop) backdrop.onclick = () => setDrawer(false);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setDrawer(false); });

  me = await api('/me').catch(() => null);
  if (!me) return (location.href = 'index.html#account');
  syncUserHeader();

  let currentGroup = '';
  (TABS[me.role] || TABS.customer).forEach(tab => {
    const group = tab[5] || '';
    if (group && group !== currentGroup) {
      currentGroup = group;
      const headingEl = document.createElement('div');
      headingEl.className = 'nav-group-label';
      headingEl.textContent = group;
      $('tabs').append(headingEl);
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.textContent = tab[0];
    b.onclick = () => open(tab);
    $('tabs').append(b);
  });
  open((TABS[me.role] || TABS.customer)[0]);
})();

$('logout').onclick = () => {
  sessionStorage.clear();
  location.href = 'index.html';
};
