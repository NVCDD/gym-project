# IronCore: Smart Gym Management and Fitness Platform

IronCore is a gym management web application for members, trainers, and administrators. Members can manage memberships, track progress with a weight-trend chart, follow assigned workouts, and request training sessions. Trainers manage workout plans, exercises, and member bookings; administrators manage users, roles, membership plans, memberships, payments, and training sessions.

## Project links

- GitHub repository: https://github.com/NVCDD/gym-project
- Frontend: https://nvcdd.github.io/gym-project/
- Backend API base: https://gym-project-production-7d4ac9b1.up.railway.app/api

The frontend is published with GitHub Pages. The Railway backend connects to the hosted MySQL database configured via `DB_NAME`; its public `GET /api/plans` endpoint returns the three seeded membership plans.

## Technologies

HTML, CSS, vanilla JavaScript, Fetch API, Node.js, Express, MySQL/MariaDB, `mysql2`, `bcryptjs`, JSON Web Tokens, Stripe Checkout, Git, and GitHub Actions. Optional notification integrations use Brevo email and Twilio SMS.

## Run locally

1. Start MySQL (XAMPP is one option).
2. Create an empty database (for example, `gym_management`) and import [`database.sql`](database.sql).
3. Copy `.env.example` to `backend/.env` and set a strong `JWT_SECRET` and your local database credentials.
4. Install and start the API:

   ```powershell
   cd backend
   npm install
   npm start
   ```

5. For local development, point `API_URL` in `frontend/js/config.js` to `http://localhost:5000/api`.
6. Serve the frontend from the project root:

   ```powershell
   python -m http.server 8000 --directory frontend
   ```

7. Open http://localhost:8000.

## Tests

### Unit tests (no database required)

Run validation, RBAC, health-check, and SQL error-classification tests directly:

```powershell
cd backend
npm run test:unit
```

### Integration tests (local `_test` MySQL database)

The backend integration suite uses Node's built-in test runner and a dedicated local MySQL database. Create a separate database whose name ends in `_test`, import `database.sql` into it, then copy `backend/.env.test.example` to `backend/.env.test` and set the local test database credentials and a test-only `JWT_SECRET`. Do not use production credentials or a production database. The test runner refuses database names without the `_test` suffix and non-local hosts.

Run the suite from the backend directory:

```powershell
cd backend
npm test
```

The suite covers signup and login, token validation, member/trainer/admin permissions, CRUD, ownership restrictions, relationships, validation, health checks, 60-minute trainer conflict detection, and error responses. It removes only the rows created by its own run.

## Main features

- Member registration and login with strong password validation (9+ characters, uppercase letter, symbol), bcrypt password hashing, and two-hour JWTs.
- Role-based API access (RBAC) for members, trainers, and admins with server-side row and field filtering.
- Database-backed CRUD across 13 related tables with parameterized SQL, explicit input validation, and clear error responses.
- Public health endpoint (`GET /api/health`) verifying database connectivity without exposing credentials.
- Membership subscriptions, progress records with an SVG weight-trend chart, workout plans and logs, and training-session requests with transactional 60-minute trainer overlap checks.
- Expiring, one-use password recovery links sent through Brevo.
- Stripe Checkout payments with webhook-confirmed membership activation.
- A daily reminder job for memberships expiring in seven days or one day.
- Responsive sidebar dashboard (desktop sidebar + mobile drawer) tailored to each role, with rich overviews, one-click trainer appointment actions, role-filtered dropdowns, live search, in-app delete confirmation dialogs, show/hide password controls, and live password-strength checklists.
- Auth endpoint rate limiting, security headers, strict record ID and integer validation, and graceful `SIGTERM`/`SIGINT` server shutdown.
- Optional Brevo email and Twilio SMS notifications on bookings, workout assignments, payment confirmations, and reminders.

Public registration always creates a member account. To promote the first account to admin in a development database, run:

```sql
UPDATE users SET role='admin' WHERE email='your@email.com';
```

## Deployment & migrations

The GitHub Actions workflow at [`.github/workflows/pages.yml`](.github/workflows/pages.yml) publishes `frontend/` to GitHub Pages. The backend runs on Railway with a MySQL database (root directory `/backend`).

- `database.sql` is for **fresh empty databases only**. Do not run it blindly on a populated database.
- For existing databases (such as Railway's `railway` database), apply the additive, repeat-safe migration [`backend/migrations/001_optional_features.sql`](backend/migrations/001_optional_features.sql) or run:

  ```powershell
  cd backend
  npm run migrate
  ```

Set `FRONTEND_URL` to the GitHub Pages origin and `FRONTEND_BASE_URL` to `https://nvcdd.github.io/gym-project`. Password recovery and reminders require `BREVO_API_KEY` and `EMAIL_FROM`. SMS notifications require `TWILIO_SID`, `TWILIO_TOKEN`, and `TWILIO_FROM`. Stripe Checkout requires `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and `STRIPE_CURRENCY`; configure a Stripe webhook for `checkout.session.completed` and `checkout.session.expired` at `<backend URL>/api/stripe/webhook`. The running API schedules reminders daily at 08:00 UTC; run `cd backend && npm run reminders` for a manual run.

Provider credentials are intentionally not committed. Password recovery, email/SMS notifications, and paid Checkout remain safely disabled until their environment variables are configured.

## Individual project contribution

This is an individual project. The individual author completed the project design, implementation, database integration, documentation, and report preparation.

## Screenshots

![IronCore home page](screenshots/home.png)
![Member dashboard](screenshots/member-overview.png)
![Trainer workout tools](screenshots/trainer-plan-exercises.png)
![Admin dashboard](screenshots/admin-overview.png)
