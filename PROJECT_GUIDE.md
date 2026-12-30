# Project guide (for your presentation)

## Explain it in one minute
The browser renders responsive HTML/CSS/JS pages. JavaScript uses `fetch` to call an Express REST API. The API verifies the user's JWT, loads their live role from MySQL, checks central RBAC rules, runs parameterized SQL queries, and returns JSON that updates the dashboard.

## Files
| File | What it does | Why |
|---|---|---|
| `server.js` | Loads `.env`, schedules reminders, starts HTTP server | Clean entry point |
| `app.js` | Express middleware, security headers, Stripe webhook, error handler | Distinguishes client 400 vs server/DB 500 errors |
| `database.js` | `mysql2/promise` connection pool with `STRICT_ALL_TABLES` | Reuses connections, keeps credentials in env vars |
| `routes/index.js` | Maps public (`/health`, `/plans`, auth) and protected routes | One clear map of the API |
| `middleware/auth.js` | Verifies Bearer JWT and loads live role from MySQL | Never trusts roles from the browser |
| `middleware/rateLimit.js` | Lightweight in-memory rate limiting on auth routes | Protects login/signup/reset from brute force |
| `controllers/auth.js` | Register, login, and 30-minute one-use password reset | Strong password rules + bcrypt hashing |
| `controllers/permissions.js` | Actions, row scope, and writable fields per role | Central RBAC source of truth |
| `controllers/crud.js` | Generic CRUD with validation and 60-minute booking checks | One consistent, safe layer for all resources |
| `controllers/member.js` | Public plans list and role-scoped dashboard stats | Role-aware overview metrics |
| `controllers/payments.js` | Stripe Checkout sessions and webhook activation | Activates memberships only after verified payment |
| `utils/validate.js` | Shared email, password, date, and datetime validators | Prevents validation drift across controllers |
| `utils/notify.js` | Optional Brevo email and Twilio SMS notifications | Non-blocking; skipped cleanly if keys are unset |
| `utils/reminders.js` | Daily 08:00 UTC job for 7-day and 1-day expiry emails | Deduplicated via `membership_reminders` |
| `scripts/migrate.js` | Additive, repeat-safe migration runner | Preserves existing MySQL data safely |
| `js/dashboard.js` | Builds role tabs, overview, charts, search, tables, forms | One modular dashboard serving three roles |

## Authentication
Register: validates name, normalized email, and strong password (9+ chars, uppercase, symbol), hashes with `bcryptjs`, and always assigns the `member` role. Login: verifies the hash and signs a 2-hour JWT stored in `sessionStorage`. Password reset sends a one-time 30-minute token hashed with SHA-256 in `password_reset_tokens`.

## Role permissions (RBAC)
Example: `member: ['crud', 'member_id=?', ['weight_kg', 'recorded_on', 'note']]` means a member can create, read, update, and delete only their own progress rows and only those whitelisted columns. `?` is bound to `req.user.id` from the database, so tampering with IDs in the request cannot access another member's data.

## CRUD
| Action | HTTP | SQL |
|---|---|---|
| Create | `POST /api/progress` | `INSERT` |
| Read | `GET /api/progress` | `SELECT` |
| Update | `PUT /api/progress/3` | `UPDATE` |
| Delete | `DELETE /api/progress/3` | `DELETE` |

## Table relationships (13 tables)
- A member may have one assigned trainer (`users.trainer_id -> users.id`).
- A membership links a member to a plan; payments and reminders link to a membership.
- Workout plans and exercises are many-to-many through `workout_plan_exercises`.
- Plans and members are many-to-many through `workout_assignments`; `workout_logs` belong to an assignment.
- `training_sessions` links a member and trainer with an index for 60-minute overlap checks.
- `password_reset_tokens` links one-time reset hashes to `users`.

## Likely presentation questions
- **SQL injection?** Every user value is bound through `?` placeholders; table and column names are strictly whitelisted in `permissions.js`.
- **XSS?** `safe()` HTML-escapes all API values before rendering them into the DOM.
- **Why check roles on the backend?** Frontend code runs in the user's browser and can be modified; backend middleware enforces RBAC on every request.
- **Why use transactions?** Checkout, password reset, and 60-minute trainer conflict checks lock and update rows atomically so concurrent requests cannot double-book or leave partial state.
- **External integrations?** Brevo (email), Twilio (SMS), and Stripe Checkout are built in and fail gracefully when their environment keys are not configured.
