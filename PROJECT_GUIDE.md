# Project guide (for your presentation)

## Explain it in one minute
The browser shows HTML pages. JavaScript uses `fetch` to call an Express API. The API checks who you are and what your role may do, runs SQL on MySQL, and returns JSON that the page draws.

## Files
| File | What it does | Why |
|---|---|---|
| `server.js` | Starts Express, handles errors | One place for error messages |
| `database.js` | Connection pool using `.env` | Reuses connections, keeps passwords out of code |
| `routes/index.js` | Maps URLs to functions | Easy to see the whole API |
| `controllers/auth.js` | Register and login | |
| `middleware/auth.js` | Checks token and role | Runs before protected routes |
| `controllers/permissions.js` | Actions, rows and fields per role | All access rules in one place |
| `controllers/crud.js` | Create, read, update, delete | One set of code for all tables |
| `controllers/member.js` | Plans, subscribe, dashboard numbers | |
| `utils/notify.js` | Email and SMS | A failed message never breaks the request |
| `js/dashboard.js` | Builds tabs, tables, forms | One page serves three roles |

## Authentication
Register: the password is hashed with bcrypt, and the role is always member. Login: bcrypt compares the password, then the server signs a JWT that lasts 2 hours. The browser keeps it in `sessionStorage` and sends it with each request. Logout deletes it from the browser.

## Role permissions
Example: `member: ['crud', 'member_id=?', ['weight_kg', ...]]` means a member can create, read, update and delete, only their own rows, and only those fields. `?` is filled with the logged-in id, so changing an id in the request does not reach another member's data.

## CRUD
| Action | HTTP | SQL |
|---|---|---|
| Create | POST /api/progress | INSERT |
| Read | GET /api/progress | SELECT |
| Update | PUT /api/progress/3 | UPDATE |
| Delete | DELETE /api/progress/3 | DELETE |

## Table relationships
- A user (member) may have one trainer (`users.trainer_id`).
- A membership links a member to a plan; a payment belongs to a membership.
- Workout plans and exercises are many-to-many through `workout_plan_exercises`.
- Plans and members are many-to-many through `workout_assignments`; logs belong to an assignment.
- A training session links a member and a trainer.

## Likely questions
- **SQL injection?** Values go through `?` placeholders; table and field names come only from `permissions.js`.
- **XSS?** `safe()` escapes user text before it is shown.
- **Why check roles on the backend?** Anyone can edit frontend code.
- **Why a transaction in subscribe?** Membership and payment must be saved together or not at all.
- **Limitations?** No real payments, no password reset, and bookings do not check trainer availability.

## Deployment, step by step
1. Create a GitHub repository. In the project folder: `git init`, `git add .`, `git commit -m "First version"`, `git branch -M main`, `git remote add origin URL`, `git push -u origin main`.
2. On Railway, add a MySQL database. Using its public host, port, user and password, import `database.sql` with MySQL Workbench or the `mysql` command.
3. Create the backend service from your repository, root directory `backend`. Add the variables from `.env.example`.
4. Put its public address plus `/api` into `frontend/js/config.js`, commit and push.
5. GitHub > Settings > Pages > Source: GitHub Actions. Set `FRONTEND_URL` on the backend to `https://USERNAME.github.io`.
6. Register on the live site, then make yourself admin in the hosted database.
