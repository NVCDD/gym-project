// Central RBAC rules: [actions (c,r,u,d), row filter (? = logged-in user id), writable fields]
const all = fields => ['crud', '1', fields];
const read = where => ['r', where || '1', []];

const PRODUCT_FIELDS = ['name', 'brand', 'category', 'price', 'stock', 'size_or_spec', 'available_colors', 'image_url', 'description', 'featured'];

module.exports = {
  users: {
    admin: all(['name', 'email', 'password', 'role', 'phone', 'address']),
    staff: read('1'),
    customer: ['ru', 'id=?', ['name', 'phone', 'address', 'password']]
  },
  products: {
    admin: all(PRODUCT_FIELDS),
    staff: all(PRODUCT_FIELDS),
    customer: read('1')
  },
  orders: {
    admin: ['rud', '1', ['status', 'shipping_address', 'notes']],
    staff: ['ru', '1', ['status', 'notes']],
    customer: read('customer_id=?')
  },
  order_items: {
    admin: read('1'),
    staff: read('1'),
    customer: read('order_id IN (SELECT id FROM orders WHERE customer_id=?)')
  },
  product_reviews: {
    admin: ['rd', '1', []],
    staff: read('1'),
    customer: ['crud', 'customer_id=?', ['product_id', 'rating', 'comment']]
  }
};
