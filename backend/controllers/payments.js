const Stripe = require('stripe');
const db = require('../database');
const notify = require('../utils/notify');
const { fail } = require('../middleware/auth');

function stripeClient() {
  if (!process.env.STRIPE_SECRET_KEY) throw fail(503, 'Online payments are not configured');
  return new Stripe(process.env.STRIPE_SECRET_KEY);
}

exports.checkout = async (req, res) => {
  const stripe = stripeClient();
  const planId = Number((req.body || {}).plan_id);
  if (!Number.isInteger(planId) || planId <= 0) throw fail(400, 'Choose a valid membership plan');
  const [[plan]] = await db.query('SELECT id,name,price,duration_days FROM membership_plans WHERE id=?', [planId]);
  if (!plan) throw fail(404, 'Plan not found');

  const con = await db.getConnection();
  let membershipId, paymentId;
  try {
    await con.beginTransaction();
    await con.query('SELECT id FROM users WHERE id=? FOR UPDATE', [req.user.id]);
    const [[active]] = await con.query(
      "SELECT id FROM memberships WHERE member_id=? AND status='Active' AND end_date>=CURDATE() LIMIT 1",
      [req.user.id]
    );
    if (active) throw fail(400, 'You already have an active membership');
    await con.query(
      "UPDATE payments p JOIN memberships m ON m.id=p.membership_id SET p.status='Cancelled' WHERE m.member_id=? AND m.status='Pending' AND p.status='Pending'",
      [req.user.id]
    );
    await con.query("UPDATE memberships SET status='Cancelled' WHERE member_id=? AND status='Pending'", [req.user.id]);
    const [m] = await con.query(
      "INSERT INTO memberships (member_id,plan_id,start_date,end_date,status) VALUES (?,?,CURDATE(),CURDATE()+INTERVAL ? DAY,'Pending')",
      [req.user.id, plan.id, plan.duration_days]
    );
    membershipId = m.insertId;
    const [p] = await con.query(
      "INSERT INTO payments (membership_id,amount,paid_on,status) VALUES (?,?,NULL,'Pending')",
      [membershipId, plan.price]
    );
    paymentId = p.insertId;
    await con.commit();
  } catch (err) {
    await con.rollback();
    throw err;
  } finally {
    con.release();
  }

  try {
    const origin = (process.env.FRONTEND_BASE_URL || process.env.FRONTEND_URL || 'http://localhost:8000').replace(/\/$/, '');
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{
        quantity: 1,
        price_data: {
          currency: (process.env.STRIPE_CURRENCY || 'usd').toLowerCase(),
          unit_amount: Math.round(Number(plan.price) * 100),
          product_data: { name: `${plan.name} gym membership` }
        }
      }],
      success_url: `${origin}/dashboard.html?payment=success`,
      cancel_url: `${origin}/dashboard.html?payment=cancelled`,
      client_reference_id: String(paymentId),
      metadata: { payment_id: String(paymentId), membership_id: String(membershipId), member_id: String(req.user.id) }
    });
    await db.query('UPDATE payments SET stripe_checkout_session_id=? WHERE id=?', [session.id, paymentId]);
    res.json({ url: session.url });
  } catch (err) {
    await db.query("UPDATE payments SET status='Cancelled' WHERE id=?", [paymentId]);
    await db.query("UPDATE memberships SET status='Cancelled' WHERE id=?", [membershipId]);
    throw err;
  }
};

exports.webhook = async (req, res) => {
  if (!process.env.STRIPE_WEBHOOK_SECRET) throw fail(503, 'Payment webhook is not configured');
  let event;
  try {
    event = stripeClient().webhooks.constructEvent(req.body, req.headers['stripe-signature'], process.env.STRIPE_WEBHOOK_SECRET);
  } catch {
    throw fail(400, 'Invalid payment webhook signature');
  }
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    if (session.payment_status === 'paid') {
      const con = await db.getConnection();
      let activated = false;
      try {
        await con.beginTransaction();
        const [result] = await con.query(
          "UPDATE payments SET status='Paid',paid_on=CURDATE(),stripe_checkout_session_id=? WHERE id=? AND status='Pending' AND (stripe_checkout_session_id IS NULL OR stripe_checkout_session_id=?)",
          [session.id, session.metadata.payment_id, session.id]
        );
        if (result.affectedRows) {
          await con.query("UPDATE memberships SET status='Active' WHERE id=? AND status='Pending'", [session.metadata.membership_id]);
          activated = true;
        }
        await con.commit();
      } catch (err) {
        await con.rollback();
        throw err;
      } finally {
        con.release();
      }
      if (activated && session.metadata && session.metadata.member_id) {
        notify(Number(session.metadata.member_id), 'Your IronCore membership payment is confirmed and your plan is now active.');
      }
    }
  } else if (event.type === 'checkout.session.expired') {
    const session = event.data.object;
    await db.query(
      "UPDATE payments SET status='Cancelled',stripe_checkout_session_id=? WHERE id=? AND status='Pending' AND (stripe_checkout_session_id IS NULL OR stripe_checkout_session_id=?)",
      [session.id, session.metadata.payment_id, session.id]
    );
    await db.query("UPDATE memberships SET status='Cancelled' WHERE id=? AND status='Pending'", [session.metadata.membership_id]);
  }
  res.json({ received: true });
};
