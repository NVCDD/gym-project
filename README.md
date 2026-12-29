# IronCore: Smart Gym Management and Fitness Platform
CSCI426 Phase 2. Members, trainers and admins manage memberships, workouts, progress and bookings.
Stack: HTML, CSS, JavaScript, Node.js, Express, MySQL, bcrypt, JWT.

## Setup (XAMPP)
1. Start MySQL (and Apache for phpMyAdmin).
2. In phpMyAdmin create `gym_management`, select it, choose Import, pick `database.sql`.
3. Copy `.env.example` to `backend/.env` and set `JWT_SECRET`.
4. In `backend/`: `npm install`, then `npm start`.
5. Open `frontend/index.html` (VS Code Live Server works well).

## First admin
Register on the site, then in phpMyAdmin > SQL run:
`UPDATE users SET role='admin' WHERE email='your@email.com';`
Then log in, add trainers in "Users and roles", and edit each member to choose a trainer.

## Notifications (bonus)
Email uses Brevo and SMS uses Twilio. Add your keys and verified sender to `backend/.env`. Phone numbers need the country code (+961...). Messages go out on subscribe, booking and accept/reject.

## Test checklist
- Admin: add a trainer, assign a member, add and edit a plan.
- Member: subscribe, record weight, book a session.
- Trainer: create a plan, add exercises, assign it, accept the booking.
- Member: see the workout and log it as completed.
- A member must get "Not allowed" when creating an exercise through the API.

## How it works
Page > `fetch` (js/api.js) > route > login middleware > controller > MySQL.
`controllers/permissions.js` lists what each role may do and which rows it sees.

## Deployment
1. Push to GitHub.
2. Create a hosted MySQL database (for example on Railway) and import `database.sql`.
3. Deploy `backend/` on Railway or Render (root `backend`, start `npm start`) with the `.env` values.
4. Put the API address ending in `/api` in `frontend/js/config.js`.
5. In GitHub Settings > Pages choose GitHub Actions; `.github/workflows/pages.yml` publishes `frontend/`. Set `FRONTEND_URL` to the origin only, e.g. `https://name.github.io`.

## Still to add
Live links and group contribution statement.

## Screenshots
![Home](screenshots/home.png)
![Member](screenshots/member-overview.png)
![Trainer](screenshots/trainer-plan-exercises.png)
![Admin](screenshots/admin-overview.png)
