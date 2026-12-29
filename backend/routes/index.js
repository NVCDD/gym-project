const router = require('express').Router();
const { login, only, wrap } = require('../middleware/auth');
const auth = require('../controllers/auth');
const member = require('../controllers/member');
const crud = require('../controllers/crud');
const payments = require('../controllers/payments');
router.post('/register', wrap(auth.register));
router.post('/login', wrap(auth.login));
router.post('/password-reset/request', wrap(auth.requestPasswordReset));
router.post('/password-reset/complete', wrap(auth.resetPassword));
router.get('/plans', wrap(member.plans));              // public
router.use(login);                                     // everything below needs a token
router.get('/me', wrap(async (req, res) => {
  const [[t]] = await require('../database').query('SELECT name FROM users WHERE id=?', [req.user.trainer_id]);
  res.json({ ...req.user, trainer_name: t?.name });
}));
router.get('/stats', wrap(member.stats));
router.post('/subscribe', only('member'), wrap(member.subscribe));
router.post('/checkout', only('member'), wrap(payments.checkout));
router.get('/:resource', wrap(crud.list));
router.post('/:resource', wrap(crud.create));
router.put('/:resource/:id', wrap(crud.update));
router.delete('/:resource/:id', wrap(crud.remove));
module.exports = router;
