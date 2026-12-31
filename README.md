# IronCore Pro Gear: Gym Clothes, Machines & Equipment Store

IronCore Pro Gear is a full-stack athletic e-commerce and store-management web application for gym clothes, commercial gym machines, free-weight equipment, training footwear, and lifting accessories from top fitness brands (Nike, Gymshark, Under Armour, Adidas, Rogue Fitness, Technogym, Lululemon, Alo Yoga, and Bowflex).

Customers browse by department (**Men’s Clothes**, **Women’s Clothes**, **Gym Machines**, **Equipment**, **Footwear**, **Accessories**) and brand, choose sizes and available color swatches, manage a shopping cart, place stock-validated orders, track deliveries, and write product reviews. Staff fulfill orders and manage inventory; Administrators manage the catalog, orders, users/roles, and reviews.

## Project links

- GitHub repository: https://github.com/NVCDD/gym-project
- Frontend: https://nvcdd.github.io/gym-project/
- Backend API base: https://gym-project-production-7d4ac9b1.up.railway.app/api

## Technologies

HTML, CSS, vanilla JavaScript, Fetch API, Node.js, Express, MySQL/MariaDB (`mysql2`), `bcryptjs`, JSON Web Tokens, Git, and GitHub Actions. Optional Brevo email and Twilio SMS integrations send order confirmations and shipping status updates.

## Main features

- **Branded Storefront:** Dedicated visual departments for Men’s Clothes, Women’s Clothes, Commercial Machines, Equipment, Footwear, and Accessories, with studio product photography, brand filter pills, live search, sort options, interactive color swatches, size selectors, and a How to Order & Contact Us section (`+961 70 842 910`).
- **Shopping Cart, Member Offers & Guest Checkout:** Add items to your cart before signing up, then either **Sign in / Sign up** for future member offers & saved order tracking (`POST /api/orders`) or choose **Pay as Guest** (`POST /api/orders/guest`) for fast checkout without saving account data — both backed by atomic MySQL `FOR UPDATE` stock deduction.
- **Authentication & RBAC:** Strong password rules (9+ chars, 1 uppercase, 1 symbol), bcrypt hashing, 2-hour JWTs, auth rate limiting, 30-minute one-use password recovery, and server-side RBAC for `customer`, `staff`, and `admin`.
- **Role-Based Dashboards:**
  - **Customer Dashboard:** Order KPIs, itemized order tracking with one-click cancellation on pending orders (automatically restoring stock), product reviews CRUD, and profile/address editor.
  - **Staff Dashboard:** Pending fulfillment queue with one-click Processing / Shipped / Delivered actions, low-stock alerts, and full inventory CRUD.
  - **Admin Dashboard:** Live revenue & order analytics, full catalog CRUD (with sizes, colors, brand, category, stock), order management, users & roles CRUD, and review moderation.
- **Notifications (Optional):** Brevo email and Twilio SMS alerts on order confirmation and order status changes (`Processing`, `Shipped`, `Delivered`, `Cancelled`).

## Run locally

1. Start MySQL (XAMPP is one option) and create an empty database named `gym_management`.
2. Copy `.env.example` to `backend/.env` and set a strong `JWT_SECRET` and your local MySQL credentials.
3. Install dependencies, run the repeat-safe migration + demo seeder, and start the API:

   ```powershell
   cd backend
   npm install
   npm run migrate
   npm run seed
   npm start
   ```

4. For local development, point `API_URL` in `frontend/js/config.js` to `http://localhost:5000/api` (or keep it pointed to Railway for GitHub Pages).
5. Serve the frontend from the project root:

   ```powershell
   python -m http.server 8000 --directory frontend
   ```

6. Open http://localhost:8000.

### Local demo accounts (created by `npm run seed`, password `DemoPass!2026`)
- **Admin:** `admin@ironcore.demo`
- **Staff:** `staff@ironcore.demo`
- **Customer:** `sara@ironcore.demo`

## Automated tests

- **Unit tests (no database required):**
  ```powershell
  cd backend
  npm run test:unit
  ```
- **Integration tests (dedicated local `_test` database configured in `backend/.env.test`):**
  ```powershell
  cd backend
  npm test
  ```

## Deployment & migrations

The GitHub Actions workflow at [`.github/workflows/pages.yml`](.github/workflows/pages.yml) publishes `frontend/` to GitHub Pages. The backend runs on Railway (root directory `/backend`) and runs `ensureStoreSchema()` on startup so additive store tables (`products`, `orders`, `order_items`, `product_reviews`, `password_reset_tokens`) and the 36 famous-brand catalog items (6 per department) initialize safely without ever dropping existing tables or user data.

## Individual project contribution

This is an individual project. The individual author completed the project design, storefront and dashboard UI, backend API, relational database schema, testing, deployment, and report preparation.

## Screenshots

![IronCore Pro Gear storefront](screenshots/home.png)
![Branded catalog with colors and sizes](screenshots/catalog.png)
![Customer dashboard](screenshots/member-overview.png)
![Admin dashboard](screenshots/admin-overview.png)
