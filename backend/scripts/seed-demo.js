// Additive, repeat-safe demo data seeder for IronCore Pro Gear Store (local development & demos).
// Never drops or truncates existing rows. Refuses non-local hosts unless --allow-remote is passed.
require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('../database');
const { ensureStoreSchema } = require('../utils/ensureSchema');

const DEMO_PASSWORD = process.env.DEMO_USER_PASSWORD || 'DemoPass!2026';

async function ensureUser({ name, email, role, phone, address }, hash) {
  const [[existing]] = await db.query('SELECT id FROM users WHERE email=?', [email]);
  if (existing) return existing.id;
  const [res] = await db.query(
    'INSERT INTO users (name,email,password_hash,role,phone,address) VALUES (?,?,?,?,?,?)',
    [name, email, hash, role, phone, address]
  );
  return res.insertId;
}

async function seed() {
  const host = (process.env.DB_HOST || '127.0.0.1').toLowerCase();
  const isLocal = ['127.0.0.1', 'localhost', '::1'].includes(host);
  if (!isLocal && !process.argv.includes('--allow-remote')) {
    throw new Error(`Refusing to seed non-local host "${host}" without --allow-remote`);
  }

  await ensureStoreSchema({ seedCatalog: true });
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);

  await ensureUser({
    name: 'Admin User',
    email: 'admin@ironcore.demo',
    role: 'admin',
    phone: '+961-70-000100',
    address: 'IronCore HQ, Hamra St, Beirut'
  }, hash);

  await ensureUser({
    name: 'Maya Fulfillment',
    email: 'staff@ironcore.demo',
    role: 'staff',
    phone: '+961-70-000201',
    address: 'IronCore Warehouse, Sin El Fil, Beirut'
  }, hash);

  const saraId = await ensureUser({
    name: 'Sara Haddad',
    email: 'sara@ironcore.demo',
    role: 'customer',
    phone: '+961-71-100301',
    address: 'Verdun Plaza, Bldg 14, Apt 5, Beirut'
  }, hash);

  const omarId = await ensureUser({
    name: 'Omar Khalil',
    email: 'omar@ironcore.demo',
    role: 'customer',
    phone: '+961-71-100302',
    address: 'Mar Mikhael, Armenia St, Bldg 8, Beirut'
  }, hash);

  const [products] = await db.query('SELECT id, name, brand, price FROM products ORDER BY id');
  if (products.length < 6) throw new Error('Expected seeded catalog products.');

  // Seed sample orders for demo customers and any existing customer with 0 orders
  const [customers] = await db.query("SELECT id, name, address FROM users WHERE role IN ('customer','member') ORDER BY id");
  const sampleStatuses = ['Delivered', 'Shipped', 'Processing', 'Pending'];

  for (let i = 0; i < customers.length; i++) {
    const c = customers[i];
    const [[{ n }]] = await db.query('SELECT COUNT(*) AS n FROM orders WHERE customer_id=?', [c.id]);
    if (n > 0) continue;

    const p1 = products[i % products.length];
    const p2 = products[(i + 3) % products.length];
    const total1 = Number((Number(p1.price) + Number(p2.price)).toFixed(2));
    const addr = c.address || 'Bliss Street, Bldg 22, Beirut';

    const [o1] = await db.query(
      'INSERT INTO orders (customer_id, total_amount, status, shipping_address, notes) VALUES (?,?,?,?,?)',
      [c.id, total1, sampleStatuses[i % sampleStatuses.length], addr, 'Leave at reception']
    );
    await db.query(
      'INSERT INTO order_items (order_id, product_id, quantity, unit_price, selected_option) VALUES (?,?,?,?,?), (?,?,?,?,?)',
      [o1.insertId, p1.id, 1, p1.price, 'L', o1.insertId, p2.id, 1, p2.price, 'Standard']
    );

    if (c.id === saraId || c.id === omarId || i === customers.length - 1) {
      const p3 = products[(i + 5) % products.length];
      const [o2] = await db.query(
        "INSERT INTO orders (customer_id, total_amount, status, shipping_address, notes) VALUES (?,?,'Pending',?,?)",
        [c.id, Number(p3.price).toFixed(2), addr, 'Call on arrival']
      );
      await db.query(
        'INSERT INTO order_items (order_id, product_id, quantity, unit_price, selected_option) VALUES (?,?,?,?,?)',
        [o2.insertId, p3.id, 1, p3.price, 'US 10']
      );
    }
  }

  // Seed realistic product reviews
  const reviews = [
    [products[0].id, saraId, 5, 'Super soft fleece and keeps me warm walking to the gym without overheating.'],
    [products[1].id, saraId, 5, 'Best compression fit I have owned. True to size and zero seam chafing.'],
    [products[2].id, omarId, 4, 'Zip pockets easily hold my phone and keys during box jumps.'],
    [products[5].id, omarId, 5, 'Rock-solid heel stability for heavy back squats and clean pulls.'],
    [products[8].id, saraId, 5, 'Knurling feels great and the rubber hex heads protect my home gym floor.'],
    [products[9].id, omarId, 5, 'Competition-grade spin and bumper plates bounce cleanly.'],
    [products[11].id, saraId, 5, 'Thick leather belt broke in quickly and the wrist wraps feel very supportive.']
  ];
  for (const [pid, cid, rating, comment] of reviews) {
    await db.query(
      'INSERT IGNORE INTO product_reviews (product_id, customer_id, rating, comment) VALUES (?,?,?,?)',
      [pid, cid, rating, comment]
    );
  }

  console.log(`Store demo seed complete: ${products.length} products, ${customers.length} customers with sample orders & reviews.`);
}

seed()
  .catch(err => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => db.end());
