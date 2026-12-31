const db = require('../database');
const notify = require('../utils/notify');
const { fail } = require('../middleware/auth');

const VALID_CATEGORIES = ['Men', 'Women', 'Machines', 'Equipment', 'Footwear', 'Accessories'];
const VALID_ORDER_STATUSES = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];

function parsePositiveId(raw) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw fail(400, 'Invalid ID');
  return id;
}

exports.catalog = async (req, res) => {
  const { category, brand, q, featured, sort } = req.query || {};
  const where = [];
  const params = [];

  if (category === 'Clothes') {
    where.push("p.category IN ('Men','Women')");
  } else if (category && VALID_CATEGORIES.includes(category)) {
    where.push('p.category = ?');
    params.push(category);
  }
  if (brand && typeof brand === 'string' && brand.trim()) {
    where.push('p.brand = ?');
    params.push(brand.trim());
  }
  if (featured === '1' || featured === 'true') {
    where.push('p.featured = 1');
  }
  if (q && typeof q === 'string' && q.trim()) {
    const like = `%${q.trim()}%`;
    where.push('(p.name LIKE ? OR p.brand LIKE ? OR p.description LIKE ? OR p.category LIKE ?)');
    params.push(like, like, like, like);
  }

  const orderBy = {
    price_asc: 'p.price ASC, p.id DESC',
    price_desc: 'p.price DESC, p.id DESC',
    rating: 'avg_rating DESC, review_count DESC, p.id DESC'
  }[sort] || 'p.featured DESC, p.id DESC';

  const sql = `
    SELECT p.*,
      ROUND(COALESCE(AVG(r.rating), 0), 1) AS avg_rating,
      COUNT(r.id) AS review_count
    FROM products p
    LEFT JOIN product_reviews r ON r.product_id = p.id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    GROUP BY p.id
    ORDER BY ${orderBy}
  `;
  const [rows] = await db.query(sql, params);
  res.json(rows);
};

exports.brands = async (req, res) => {
  const [rows] = await db.query(
    'SELECT brand, COUNT(*) AS product_count FROM products GROUP BY brand ORDER BY product_count DESC, brand ASC'
  );
  res.json(rows);
};

exports.productReviews = async (req, res) => {
  const productId = parsePositiveId(req.params.id);
  const [rows] = await db.query(
    `SELECT r.id, r.product_id, r.rating, r.comment, r.created_at, u.name AS customer_name
     FROM product_reviews r
     JOIN users u ON u.id = r.customer_id
     WHERE r.product_id = ?
     ORDER BY r.created_at DESC, r.id DESC`,
    [productId]
  );
  res.json(rows);
};

const STATS = {
  admin: {
    'Total revenue ($)': "SELECT COALESCE(SUM(total_amount),0) FROM orders WHERE status <> 'Cancelled'",
    'Total orders': 'SELECT COUNT(*) FROM orders',
    'Products in catalog': 'SELECT COUNT(*) FROM products',
    'Low stock (<=10)': 'SELECT COUNT(*) FROM products WHERE stock <= 10',
    'Customers': "SELECT COUNT(*) FROM users WHERE role IN ('customer','member')"
  },
  staff: {
    'Pending orders': "SELECT COUNT(*) FROM orders WHERE status IN ('Pending','Processing')",
    'Shipped & delivered': "SELECT COUNT(*) FROM orders WHERE status IN ('Shipped','Delivered')",
    'Low stock (<=10)': 'SELECT COUNT(*) FROM products WHERE stock <= 10',
    'Total products': 'SELECT COUNT(*) FROM products'
  },
  customer: {
    'My orders': 'SELECT COUNT(*) FROM orders WHERE customer_id=?',
    'Active shipments': "SELECT COUNT(*) FROM orders WHERE customer_id=? AND status IN ('Pending','Processing','Shipped')",
    'Total spent ($)': "SELECT COALESCE(SUM(total_amount),0) FROM orders WHERE customer_id=? AND status <> 'Cancelled'",
    'My reviews': 'SELECT COUNT(*) FROM product_reviews WHERE customer_id=?'
  }
};

exports.stats = async (req, res) => {
  const queries = STATS[req.user.role] || {};
  const out = {};
  for (const [label, sql] of Object.entries(queries)) {
    const [[row]] = await db.query(sql, [req.user.id]);
    const val = row ? Object.values(row)[0] : 0;
    out[label] = val ?? 0;
  }
  res.json(out);
};

exports.listOrders = async (req, res) => {
  const isStaffOrAdmin = ['admin', 'staff'].includes(req.user.role);
  const [orders] = await db.query(
    `SELECT o.id, o.customer_id, o.is_guest,
            COALESCE(u.name, 'Guest Customer') AS customer_name,
            COALESCE(u.email, 'Guest checkout (no account saved)') AS customer_email,
            o.total_amount, o.status, o.shipping_address, o.notes, o.created_at
     FROM orders o
     LEFT JOIN users u ON u.id = o.customer_id
     ${isStaffOrAdmin ? '' : 'WHERE o.customer_id = ?'}
     ORDER BY o.created_at DESC, o.id DESC`,
    isStaffOrAdmin ? [] : [req.user.id]
  );

  if (!orders.length) return res.json([]);

  const orderIds = orders.map(o => o.id);
  const [items] = await db.query(
    `SELECT oi.id, oi.order_id, oi.product_id, oi.quantity, oi.unit_price, oi.selected_option,
            p.name AS product_name, p.brand, p.image_url
     FROM order_items oi
     JOIN products p ON p.id = oi.product_id
     WHERE oi.order_id IN (?)
     ORDER BY oi.id ASC`,
    [orderIds]
  );

  const byOrder = new Map();
  for (const it of items) {
    if (!byOrder.has(it.order_id)) byOrder.set(it.order_id, []);
    byOrder.get(it.order_id).push(it);
  }

  res.json(orders.map(o => ({ ...o, items: byOrder.get(o.id) || [] })));
};

async function placeOrderInternal({ customerId, isGuest, existingAddress, items, shipping_address, notes }) {
  const cleanAddress = typeof shipping_address === 'string' ? shipping_address.trim() : '';
  const cleanNotes = typeof notes === 'string' && notes.trim() ? notes.trim().slice(0, 255) : null;

  if (!cleanAddress || cleanAddress.length < 5) {
    throw fail(400, 'Enter a valid shipping address (at least 5 characters)');
  }
  if (!Array.isArray(items) || !items.length || items.length > 30) {
    throw fail(400, 'Add at least one item to your cart before placing an order');
  }

  const normalized = [];
  for (const raw of items) {
    const productId = Number(raw?.product_id);
    const quantity = Number(raw?.quantity);
    const selectedOption = typeof raw?.selected_option === 'string' && raw.selected_option.trim()
      ? raw.selected_option.trim().slice(0, 80)
      : null;
    if (!Number.isInteger(productId) || productId <= 0) throw fail(400, 'Invalid product in cart');
    if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 50) throw fail(400, 'Item quantity must be between 1 and 50');
    normalized.push({ product_id: productId, quantity, selected_option: selectedOption });
  }

  const qtyByProduct = new Map();
  for (const it of normalized) {
    qtyByProduct.set(it.product_id, (qtyByProduct.get(it.product_id) || 0) + it.quantity);
  }
  const productIds = [...qtyByProduct.keys()];

  const con = await db.getConnection();
  let orderId;
  let totalAmount = 0;
  try {
    await con.beginTransaction();
    const [prodRows] = await con.query(
      'SELECT id, name, brand, price, stock FROM products WHERE id IN (?) FOR UPDATE',
      [productIds]
    );
    const byId = new Map(prodRows.map(p => [p.id, p]));

    for (const [pid, need] of qtyByProduct.entries()) {
      const prod = byId.get(pid);
      if (!prod) throw fail(404, `Product #${pid} no longer exists`);
      if (prod.stock < need) {
        throw fail(409, `Only ${prod.stock} left in stock for ${prod.brand} ${prod.name}`);
      }
    }

    for (const it of normalized) {
      const prod = byId.get(it.product_id);
      totalAmount += Number(prod.price) * it.quantity;
    }
    totalAmount = Number(totalAmount.toFixed(2));

    const [orderRes] = await con.query(
      "INSERT INTO orders (customer_id, is_guest, total_amount, status, shipping_address, notes) VALUES (?, ?, ?, 'Pending', ?, ?)",
      [customerId, isGuest ? 1 : 0, totalAmount, cleanAddress.slice(0, 255), cleanNotes]
    );
    orderId = orderRes.insertId;

    for (const it of normalized) {
      const prod = byId.get(it.product_id);
      await con.query(
        'INSERT INTO order_items (order_id, product_id, quantity, unit_price, selected_option) VALUES (?, ?, ?, ?, ?)',
        [orderId, it.product_id, it.quantity, prod.price, it.selected_option]
      );
    }

    for (const [pid, need] of qtyByProduct.entries()) {
      await con.query('UPDATE products SET stock = stock - ? WHERE id = ?', [need, pid]);
    }

    if (customerId && !existingAddress) {
      await con.query('UPDATE users SET address = ? WHERE id = ? AND (address IS NULL OR address = "")', [cleanAddress.slice(0, 255), customerId]);
    }

    await con.commit();
  } catch (err) {
    await con.rollback();
    throw err;
  } finally {
    con.release();
  }

  if (customerId) {
    notify(customerId, `Order #${orderId} confirmed! Total: $${totalAmount.toFixed(2)}. Shipping to: ${cleanAddress}`);
  }
  return {
    id: orderId,
    is_guest: Boolean(isGuest),
    total_amount: totalAmount.toFixed(2),
    status: 'Pending',
    message: isGuest
      ? `Guest Order #${orderId} placed! No account or personal data was saved.`
      : `Order #${orderId} placed successfully! Track it anytime in your Dashboard.`
  };
}

exports.createOrder = async (req, res) => {
  const result = await placeOrderInternal({
    customerId: req.user.id,
    isGuest: false,
    existingAddress: req.user.address,
    ...(req.body || {})
  });
  res.status(201).json(result);
};

exports.createGuestOrder = async (req, res) => {
  const result = await placeOrderInternal({
    customerId: null,
    isGuest: true,
    existingAddress: null,
    ...(req.body || {})
  });
  res.status(201).json(result);
};

exports.updateOrderStatus = async (req, res) => {
  const orderId = parsePositiveId(req.params.id);
  const { status, notes } = req.body || {};
  if (!VALID_ORDER_STATUSES.includes(status)) {
    throw fail(400, `Choose a valid status: ${VALID_ORDER_STATUSES.join(', ')}`);
  }

  const con = await db.getConnection();
  let customerId;
  try {
    await con.beginTransaction();
    const [[order]] = await con.query('SELECT id, customer_id, status FROM orders WHERE id = ? FOR UPDATE', [orderId]);
    if (!order) throw fail(404, 'Order not found');
    customerId = order.customer_id;

    // Customers may only cancel their own Pending order
    if (req.user.role === 'customer') {
      if (order.customer_id !== req.user.id) throw fail(403, 'Not allowed');
      if (status !== 'Cancelled' || order.status !== 'Pending') {
        throw fail(400, 'Only pending orders can be cancelled');
      }
    }

    // Restore stock once when transitioning into Cancelled
    if (status === 'Cancelled' && order.status !== 'Cancelled') {
      const [items] = await con.query('SELECT product_id, quantity FROM order_items WHERE order_id = ?', [orderId]);
      for (const it of items) {
        await con.query('UPDATE products SET stock = stock + ? WHERE id = ?', [it.quantity, it.product_id]);
      }
    }

    const cleanNotes = notes !== undefined ? (String(notes).trim() || null) : undefined;
    if (cleanNotes !== undefined) {
      await con.query('UPDATE orders SET status = ?, notes = ? WHERE id = ?', [status, cleanNotes, orderId]);
    } else {
      await con.query('UPDATE orders SET status = ? WHERE id = ?', [status, orderId]);
    }
    await con.commit();
  } catch (err) {
    await con.rollback();
    throw err;
  } finally {
    con.release();
  }

  if (customerId) notify(customerId, `Your IronCore Pro Gear order #${orderId} is now ${status}.`);
  res.json({ message: `Order #${orderId} updated to ${status}` });
};
