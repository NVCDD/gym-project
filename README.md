# IronCore: Smart Gym Management and Fitness Platform

IronCore is a gym management web application for members, trainers, and administrators. Members can manage memberships, track progress, follow assigned workouts, and request training sessions. Trainers manage workout plans and member bookings; administrators manage users, membership plans, and gym records.

## Project links

- GitHub repository: https://github.com/NVCDD/gym-project
- Frontend: https://nvcdd.github.io/gym-project/
- Backend API base: https://gym-project-production-7d4ac9b1.up.railway.app/api

The frontend is published with GitHub Pages. The Railway backend is connected to the `gym_management` MySQL database; its public `GET /api/plans` endpoint currently returns the three seeded membership plans.

## Technologies

HTML, CSS, vanilla JavaScript, Fetch API, Node.js, Express, MySQL/MariaDB, `mysql2`, `bcryptjs`, JSON Web Tokens, Git, and GitHub Actions. Optional notification integrations use Brevo email and Twilio SMS.

## Run locally

1. Start MySQL (XAMPP is one option).
2. Create a database named `gym_management` and import [`database.sql`](database.sql).
3. Copy `.env.example` to `backend/.env` and set a strong `JWT_SECRET` and the local database credentials.
4. Install and start the API:

   ```powershell
   cd backend
   npm install
   npm start
   ```

5. For local development, set `API_URL` in `frontend/js/config.js` to `http://localhost:5000/api`.
6. Serve the frontend from the project root:

   ```powershell
   python -m http.server 8000 --directory frontend
   ```

7. Open http://localhost:8000.

## Main features

- Member registration and login with hashed passwords and two-hour JWTs.
- Role-based API access for members, trainers, and admins.
- Database-backed CRUD for gym records, with parameterized SQL and field/row permissions.
- Membership subscriptions, progress records, workout plans and logs, and training-session requests.
- Dashboards tailored to each role.
- Optional email and SMS notifications.

Public registration always creates a member account. To promote the first account to admin in a development database, run:

```sql
UPDATE users SET role='admin' WHERE email='your@email.com';
```

## Deployment

The GitHub Actions workflow at [`.github/workflows/pages.yml`](.github/workflows/pages.yml) publishes `frontend/` to GitHub Pages. The backend runs on Railway with a MySQL database. `database.sql` is imported into the hosted `gym_management` database, and `FRONTEND_URL` is set to the GitHub Pages origin.

## Individual project contribution

This is an individual project. The individual author completed the project design, implementation, database integration, documentation, and report preparation.

## Screenshots

![IronCore home page](screenshots/home.png)
![Member dashboard](screenshots/member-overview.png)
![Trainer workout tools](screenshots/trainer-plan-exercises.png)
![Admin dashboard](screenshots/admin-overview.png)
