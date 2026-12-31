const router = require('express').Router();
const db = require('../database');
const { login, only, wrap } = require('../middleware/auth');
const createRateLimiter = require('../middleware/rateLimit');
const auth = require('../controllers/auth');
const store = require('../controllers/store');
const crud = require('../controllers/crud');

const authLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 40 });

// Public endpoints
router.get('/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    console.error('Health check failed:', err.code || err.message);
    res.status(503).json({ status: 'error', database: 'disconnected' });
  }
});

router.post('/register', authLimiter, wrap(auth.register));
router.post('/login', authLimiter, wrap(auth.login));
router.post('/password-reset/request', authLimiter, wrap(auth.requestPasswordReset));
router.post('/password-reset/complete', authLimiter, wrap(auth.resetPassword));

router.get('/products', wrap(store.catalog));
router.get('/brands', wrap(store.brands));
router.get('/products/:id/reviews', wrap(store.productReviews));
router.post('/orders/guest', authLimiter, wrap(store.createGuestOrder));

// Protected endpoints (JWT required)
router.use(login);

router.get('/me', (req, res) => res.json(req.user));
router.get('/stats', wrap(store.stats));

router.get('/orders', wrap(store.listOrders));
router.post('/orders', only('customer', 'admin', 'staff'), wrap(store.createOrder));
router.put('/orders/:id/status', wrap(store.updateOrderStatus));

router.get('/:resource', wrap(crud.list));
router.post('/:resource', wrap(crud.create));
router.put('/:resource/:id', wrap(crud.update));
router.delete('/:resource/:id', wrap(crud.remove));

module.exports = router;
