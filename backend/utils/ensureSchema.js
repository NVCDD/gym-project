// Additive, repeat-safe store schema initializer & 36-item catalog seeder (6 items per department).
// Never drops or truncates any existing tables or user data.
const db = require('../database');

const DEFAULT_PRODUCTS = [
  // MEN'S CLOTHES (6)
  ['Dri-FIT Tech Performance Hoodie', 'Nike', 'Men', 89.99, 24, 'S / M / L / XL / XXL', 'Black, Crimson, Charcoal', 'images/prod-apparel-hoodie.jpg', 'Sweat-wicking thermal fleece zip hoodie engineered for warm-ups and heavy training days.', 1],
  ['Apex Seamless Compression Tee', 'Gymshark', 'Men', 48.00, 35, 'S / M / L / XL', 'Charcoal, Black, Navy', 'images/prod-apparel-tee.jpg', 'Second-skin breathable stretch jersey with ventilated mesh zones for lifting sessions.', 1],
  ['Vanish Woven Training Shorts', 'Under Armour', 'Men', 54.50, 28, 'S / M / L / XL', 'Black, Slate, Olive', 'images/prod-apparel-shorts.jpg', 'Ultra-lightweight 4-way stretch training shorts with secure zip pockets and quick-dry fabric.', 1],
  ['AEROREADY Training Stringer Tank', 'Adidas', 'Men', 36.00, 30, 'S / M / L / XL', 'Black, White, Crimson', 'images/prod-apparel-tee.jpg', 'Moisture-absorbing athletic tank designed for full shoulder mobility during upper-body workouts.', 0],
  ['Tech Fleece Tapered Gym Joggers', 'Nike', 'Men', 79.00, 22, 'S / M / L / XL / XXL', 'Charcoal, Black, Olive', 'images/prod-men-joggers.jpg', 'Structured athletic tapered joggers with zippered side pockets and ribbed ankle cuffs.', 1],
  ['Arrival 5-Inch Performance Shorts', 'Gymshark', 'Men', 42.00, 32, 'S / M / L / XL', 'Black, Navy, Charcoal', 'images/prod-apparel-shorts.jpg', 'Lightweight sweat-wicking 5-inch gym shorts built for leg day mobility and sprints.', 0],

  // WOMEN'S CLOTHES (6)
  ['Vital Seamless Sculpt Set (Leggings & Bra)', 'Gymshark', 'Women', 92.00, 26, 'XS / S / M / L / XL', 'Black, Rose, Sage', 'images/prod-women-set.jpg', 'High-waisted squat-proof seamless leggings paired with a supportive racerback sports bra.', 1],
  ['Define Cropped Performance Zip Jacket', 'Lululemon', 'Women', 118.00, 18, 'XS / S / M / L', 'Black, Charcoal, Cream', 'images/prod-women-jacket.jpg', 'Four-way stretch Nulu performance zip jacket with thumbholes and sculpted athletic fit.', 1],
  ['Pro Sculpt Dri-FIT Training Set', 'Nike', 'Women', 84.00, 22, 'XS / S / M / L / XL', 'Black, Crimson, Navy', 'images/prod-women-set.jpg', 'Breathable compressive workout set built for HIIT, pilates, and strength training.', 1],
  ['Airbrush High-Waist Training Jacket', 'Alo Yoga', 'Women', 96.00, 15, 'XS / S / M / L', 'Slate, Black, Rose', 'images/prod-women-jacket.jpg', 'Ultra-smooth studio-to-gym performance layer with contoured seams and zip pockets.', 0],
  ['Align Biker Shorts & Crop Tank Set', 'Lululemon', 'Women', 88.00, 24, 'XS / S / M / L / XL', 'Sage, Black, Rose', 'images/prod-women-set.jpg', 'Buttery-soft high-rise 6-inch training biker shorts matched with a supportive cropped tank.', 1],
  ['HeatGear Seamless Crop & Shorts', 'Under Armour', 'Women', 66.00, 27, 'XS / S / M / L', 'Black, Sage, Crimson', 'images/prod-women-jacket.jpg', 'Cooling anti-odor compression fabric engineered for intense studio and gym sessions.', 0],

  // COMMERCIAL GYM MACHINES (6)
  ['Monster Commercial Smith & Power Rack', 'Rogue Fitness', 'Machines', 2490.00, 4, 'Commercial 3x3 Steel', 'Matte Black, Crimson', 'images/prod-machine-smith.jpg', 'Heavy-duty commercial Smith machine and half power rack with linear bearings and plate storage.', 1],
  ['Excite Live Commercial Run Treadmill', 'Technogym', 'Machines', 3250.00, 3, '22 km/h · 15% Incline', 'Matte Black, Silver', 'images/prod-machine-treadmill.jpg', 'Club-grade cushioned running deck with shock absorption, heart-rate sensors, and sprint console.', 1],
  ['Dual-Pulley Cable Crossover Trainer', 'Life Fitness', 'Machines', 2890.00, 5, 'Dual 95 kg Stacks', 'Matte Black, Chrome', 'images/prod-machine-smith.jpg', 'Commercial dual-stack functional cable crossover machine with 20 pulley height adjustments.', 1],
  ['Plate-Loaded 45° Linear Leg Press', 'Technogym', 'Machines', 2150.00, 4, '500 kg Max Load', 'Matte Black, Crimson', 'images/prod-machine-treadmill.jpg', 'Smooth linear-bearing commercial 45-degree leg press with oversized anti-slip footplate.', 1],
  ['RowErg Commercial Indoor Rower', 'Concept2', 'Machines', 1190.00, 8, 'PM5 Performance Monitor', 'Matte Black, Silver', 'images/prod-machine-treadmill.jpg', 'The world-standard air-resistance rowing machine with Bluetooth PM5 performance monitor.', 1],
  ['Pro Multi-Angle Commercial Power Rack', 'Rogue Fitness', 'Machines', 1850.00, 5, '11-Gauge Steel Frame', 'Matte Black', 'images/prod-machine-smith.jpg', 'Full commercial squat cage with multi-grip pull-up bar, J-cups, and safety spotter straps.', 0],

  // FREE-WEIGHT EQUIPMENT (6)
  ['Rubber Hex Dumbbell Pair (20 kg)', 'Rogue Fitness', 'Equipment', 165.00, 14, '2 x 20 kg', 'Black, Chrome', 'images/prod-dumbbells.jpg', 'Commercial-grade knurled chrome steel handles with shock-absorbing anti-roll rubber hex heads.', 1],
  ['Ohio Olympic Barbell & 100 kg Bumper Set', 'Rogue Fitness', 'Equipment', 495.00, 7, '20 kg Bar + Plates', 'Matte Black', 'images/prod-barbell.jpg', '28.5 mm black zinc Olympic bar paired with precision-calibrated virgin rubber bumper plates.', 1],
  ['SelectTech Powder-Coat Kettlebell (16 kg)', 'Bowflex', 'Equipment', 79.00, 19, '16 kg Cast Iron', 'Black, Crimson', 'images/prod-kettlebell.jpg', 'Single-piece cast iron competition kettlebell with matte grip finish for swings and carries.', 0],
  ['FID Commercial Adjustable Weight Bench', 'Rogue Fitness', 'Equipment', 385.00, 11, '7 Back / 3 Seat Angles', 'Matte Black, Crimson', 'images/prod-barbell.jpg', 'Heavy-duty flat, incline, and decline gym bench with laser-cut ladder lock and transport wheels.', 1],
  ['SelectTech 552 Adjustable Dumbbells', 'Bowflex', 'Equipment', 349.00, 9, '2 - 24 kg Dial Set', 'Black, Crimson', 'images/prod-dumbbells.jpg', 'Space-saving dial-adjustable dumbbell pair replacing 15 sets of free weights in one turn.', 1],
  ['Competition Cast Iron Kettlebell (24 kg)', 'Rogue Fitness', 'Equipment', 105.00, 15, '24 kg Competition Spec', 'Matte Black, Crimson', 'images/prod-kettlebell.jpg', 'Color-banded competition kettlebell balanced for clean, jerk, snatch, and high-rep swings.', 0],

  // TRAINING FOOTWEAR (6)
  ['Metcon 9 Cross-Training Shoes', 'Nike', 'Footwear', 149.99, 16, 'EU 38 - 46', 'Black, Crimson, White', 'images/prod-shoes.jpg', 'Reinforced Hyperlift heel plate and rope-wrap outsole built for squats, deadlifts, and WODs.', 1],
  ['Dropset 3 Powerlifting Trainers', 'Adidas', 'Footwear', 135.00, 18, 'EU 38 - 46', 'Black, White, Slate', 'images/prod-shoes.jpg', 'Dual-density stable heel midsole and wide toe box engineered for heavy lifting stability.', 1],
  ['Nano X4 Performance Gym Trainers', 'Reebok', 'Footwear', 139.00, 20, 'EU 37 - 46', 'Black, Crimson, Charcoal', 'images/prod-shoes.jpg', 'Lightweight Flexweave woven upper with responsive stability clip for all-around training.', 0],
  ['Project Rock 7 Training Shoes', 'Under Armour', 'Footwear', 155.00, 14, 'EU 39 - 46', 'Black, Crimson, Olive', 'images/prod-shoes.jpg', 'UA HOVR cushioning paired with a TriBase ground-contact sole for explosive lifts.', 1],
  ['Romaleos 4 Olympic Lifting Shoes', 'Nike', 'Footwear', 199.00, 10, 'EU 39 - 46', 'Black, White, Crimson', 'images/prod-shoes.jpg', 'Rigid elevated TPU heel with dual midfoot straps engineered for snatch and clean & jerk.', 0],
  ['Rapidmove ADV HIIT Trainers', 'Adidas', 'Footwear', 124.00, 21, 'EU 37 - 45', 'Black, Charcoal, White', 'images/prod-shoes.jpg', 'Lateral torsion support and cushioned Lightstrike foam built for studio cardio and agility.', 0],

  // LIFTING & GYM ACCESSORIES (6)
  ['Pro Leather Lifting Belt & Wraps Kit', 'Gymshark', 'Accessories', 68.00, 25, 'S / M / L / XL', 'Black, Crimson', 'images/prod-accessories.jpg', '10 mm double-prong powerlifting leather belt bundled with heavy-duty wrist wraps and shaker.', 1],
  ['Undeniable 5.0 Pro Gym Duffle Bag', 'Under Armour', 'Accessories', 64.00, 22, '58L Water-Resistant', 'Black, Charcoal, Crimson', 'images/prod-accessories.jpg', 'Storm water-repellent training duffle with ventilated shoe compartment and padded strap.', 1],
  ['Complete Recovery & Mobility Kit', 'Nike', 'Accessories', 59.00, 26, '4-Piece Bundle', 'Black, Crimson, Slate', 'images/prod-accessories.jpg', 'Textured deep-tissue foam roller, speed jump rope, padded lifting straps, and glute bands.', 1],
  ['Heavy-Duty Neoprene Knee Sleeves (7 mm)', 'Rogue Fitness', 'Accessories', 54.00, 20, 'S / M / L / XL', 'Black, Crimson', 'images/prod-accessories.jpg', 'Competition-grade 7 mm neoprene compression sleeves for joint warmth during heavy squats.', 0],
  ['Everyday Training Gym Backpack (32L)', 'Gymshark', 'Accessories', 72.00, 18, '32L Laptop + Shoe Bay', 'Matte Black, Slate', 'images/prod-accessories.jpg', 'Sleek structured gym backpack with insulated bottle pockets and dedicated wet/dry storage.', 0],
  ['Fabric Glute & Pull-Up Resistance Band Set', 'Adidas', 'Accessories', 44.00, 30, 'Light / Med / Heavy', 'Black, Crimson, Sage', 'images/prod-accessories.jpg', 'Non-slip woven resistance bands + heavy latex pull-up assist loop for mobility and warm-ups.', 0]
];

async function hasColumn(table, column) {
  const [rows] = await db.query(
    'SELECT COLUMN_TYPE, IS_NULLABLE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?',
    [table, column]
  );
  return rows[0] || null;
}

async function ensureStoreSchema({ seedCatalog = true } = {}) {
  const roleCol = await hasColumn('users', 'role');
  if (roleCol && !String(roleCol.COLUMN_TYPE).includes("'customer'")) {
    await db.query("ALTER TABLE users MODIFY role ENUM('customer','staff','admin','member','trainer') NOT NULL DEFAULT 'customer'");
  }

  if (!await hasColumn('users', 'address')) {
    await db.query('ALTER TABLE users ADD COLUMN address VARCHAR(255) NULL');
  }

  await db.query(`
    CREATE TABLE IF NOT EXISTS products (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(120) NOT NULL CHECK (name <> ''),
      brand VARCHAR(60) NOT NULL CHECK (brand <> ''),
      category ENUM('Men','Women','Machines','Equipment','Footwear','Accessories') NOT NULL,
      price DECIMAL(8,2) NOT NULL CHECK (price >= 0),
      stock INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
      size_or_spec VARCHAR(60),
      available_colors VARCHAR(120),
      image_url VARCHAR(255),
      description TEXT,
      featured TINYINT(1) NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_product_brand_name (brand, name),
      INDEX idx_products_category (category),
      INDEX idx_products_brand (brand)
    )
  `);

  const catCol = await hasColumn('products', 'category');
  if (catCol && !String(catCol.COLUMN_TYPE).includes("'Machines'")) {
    await db.query("ALTER TABLE products MODIFY category ENUM('Men','Women','Machines','Equipment','Footwear','Accessories','Apparel') NOT NULL");
  }
  if (!await hasColumn('products', 'available_colors')) {
    await db.query('ALTER TABLE products ADD COLUMN available_colors VARCHAR(120) NULL AFTER size_or_spec');
  }

  await db.query(`
    CREATE TABLE IF NOT EXISTS orders (
      id INT AUTO_INCREMENT PRIMARY KEY,
      customer_id INT NULL,
      is_guest TINYINT(1) NOT NULL DEFAULT 0,
      total_amount DECIMAL(10,2) NOT NULL CHECK (total_amount >= 0),
      status ENUM('Pending','Processing','Shipped','Delivered','Cancelled') NOT NULL DEFAULT 'Pending',
      shipping_address VARCHAR(255) NOT NULL CHECK (shipping_address <> ''),
      notes VARCHAR(255),
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE SET NULL,
      INDEX idx_orders_customer (customer_id),
      INDEX idx_orders_status (status)
    )
  `);

  // Additive upgrade for existing orders table to allow guest checkout (customer_id NULL + is_guest)
  const ordCustCol = await hasColumn('orders', 'customer_id');
  if (ordCustCol && ordCustCol.IS_NULLABLE !== 'YES') {
    await db.query('ALTER TABLE orders MODIFY customer_id INT NULL');
  }
  if (!await hasColumn('orders', 'is_guest')) {
    await db.query('ALTER TABLE orders ADD COLUMN is_guest TINYINT(1) NOT NULL DEFAULT 0 AFTER customer_id');
  }

  await db.query(`
    CREATE TABLE IF NOT EXISTS order_items (
      id INT AUTO_INCREMENT PRIMARY KEY,
      order_id INT NOT NULL,
      product_id INT NOT NULL,
      quantity INT NOT NULL CHECK (quantity > 0),
      unit_price DECIMAL(8,2) NOT NULL CHECK (unit_price >= 0),
      selected_option VARCHAR(80),
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id),
      INDEX idx_order_items_order (order_id)
    )
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS product_reviews (
      id INT AUTO_INCREMENT PRIMARY KEY,
      product_id INT NOT NULL,
      customer_id INT NOT NULL,
      rating TINYINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
      comment VARCHAR(500),
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_review_product_customer (product_id, customer_id),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      token_hash CHAR(64) NOT NULL UNIQUE,
      expires_at DATETIME NOT NULL,
      used_at DATETIME,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      INDEX idx_password_reset_expiry (expires_at)
    )
  `);

  if (seedCatalog) {
    // Additive insert so all 36 catalog items (6 per department) exist without duplicating existing ones
    for (const p of DEFAULT_PRODUCTS) {
      await db.query(
        'INSERT IGNORE INTO products (name,brand,category,price,stock,size_or_spec,available_colors,image_url,description,featured) VALUES (?,?,?,?,?,?,?,?,?,?)',
        p
      );
    }
  }
}

module.exports = { ensureStoreSchema, DEFAULT_PRODUCTS };
