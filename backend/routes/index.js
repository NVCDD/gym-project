const router = require('express').Router();
const db = require('../database');
const { login, only, wrap } = require('../middleware/auth');
const createRateLimiter = require('../middleware/rateLimit');
const auth = require('../controllers/auth');
const member = require('../controllers/member');
const crud = require('../controllers/crud');
const payments = require('../controllers/payments');

const authLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 40 });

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
router.get('/plans', wrap(member.plans));              // public

router.use(login);                                     // everything below needs a token

router.get('/me', wrap(async (req, res) => {
  let trainerName = null;
  if (req.user.trainer_id) {
    const [[t]] = await db.query('SELECT name FROM users WHERE id=?', [req.user.trainer_id]);
    trainerName = t ? t.name : null;
  }
  res.json({ ...req.user, trainer_name: trainerName });
}));

router.get('/stats', wrap(member.stats));
router.post('/subscribe', only('member'), wrap(member.subscribe));
router.post('/checkout', only('member'), wrap(payments.checkout));
router.get('/:resource', wrap(crud.list));
router.post('/:resource', wrap(crud.create));
router.put('/:resource/:id', wrap(crud.update));
router.delete('/:resource/:id', wrap(crud.remove));

module.exports = router;
