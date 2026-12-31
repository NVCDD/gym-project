# Project guide (for your presentation)

## Explain it in one minute
IronCore Pro Gear is a full-stack gym apparel, machines, and equipment e-commerce platform. The browser renders a branded storefront (Men’s Clothes, Women’s Clothes, Commercial Machines, Equipment, Footwear, Accessories) with color swatches, size selectors, and a shopping cart. JavaScript uses `fetch` to call a Node.js + Express REST API backed by MySQL. The API enforces JWT authentication, three-role RBAC (`customer`, `staff`, `admin`), transactional stock-safe checkout, and role-tailored dashboards.

## Files
| File | What it does | Why |
|---|---|---|
| `server.js` | Verifies store schema on boot, starts Express, handles graceful shutdown | Clean production entry point |
| `app.js` | Security headers, CORS, JSON limits, 404 & SQL 400-vs-500 error handler | Keeps client vs server errors accurate |
| `database.js` | `mysql2/promise` pool with keep-alive and `STRICT_ALL_TABLES` | Reuses connections; credentials stay in env |
| `utils/ensureSchema.js` | Additive, repeat-safe store schema & 16-product catalog initializer | Safe on both fresh and existing databases |
| `routes/index.js` | Public (`/health`, `/products`, `/brands`, auth) and protected routes | Clear map of the full API |
| `middleware/auth.js` | Verifies Bearer JWT and loads live role from MySQL | Never trusts browser roles |
| `middleware/rateLimit.js` | Rate-limits login, signup, and password reset routes | Protects against brute force |
| `controllers/auth.js` | Register (`customer`), login (2h JWT), 30-min password reset | Strong 9+ char password hashing with bcrypt |
| `controllers/store.js` | Catalog filters/search/sort, KPIs, itemized orders, transactional checkout & status updates | Atomic stock deduction and cancellation restore |
| `controllers/permissions.js` | Central RBAC matrix for `customer`, `staff`, and `admin` | One source of truth for access control |
| `controllers/crud.js` | Generic CRUD for users, products, orders, reviews with strict validation | Zero SQL injection; clear 400 errors |
| `utils/notify.js` | Optional Brevo email & Twilio SMS order alerts | Non-blocking; skipped safely if keys unset |
| `js/home.js` | Department showcase, brand/category filters, color/size modal, cart drawer, checkout | Full shopping experience without frameworks |
| `js/dashboard.js` | Responsive sidebar dashboard for Customer, Staff, and Admin | One portal adapting cleanly to all 3 roles |

## Relational data model (6 core store tables)
- `users` — accounts with `customer`, `staff`, or `admin` role, phone, and shipping address.
- `products` — gym clothes (Men/Women), commercial machines, equipment, footwear, and accessories with brand, price, stock, sizes/specs, available colors, and image.
- `orders` — linked to `users(id)` (`customer_id`), storing total amount, status (`Pending`, `Processing`, `Shipped`, `Delivered`, `Cancelled`), and shipping address.
- `order_items` — many-to-many join linking `orders` and `products` with quantity, snapshot `unit_price`, and chosen size + color (`selected_option`).
- `product_reviews` — 1–5 star ratings and comments linked to `products` and `users` (unique per customer/product).
- `password_reset_tokens` — SHA-256 hashed one-time 30-minute recovery links linked to `users`.

## Likely presentation questions
- **How do you prevent overselling?** `POST /api/orders` runs inside a MySQL transaction using `SELECT ... FOR UPDATE` on the ordered products, checks live stock, deducts stock, and inserts `orders` + `order_items` atomically (returning HTTP `409 Conflict` if stock is insufficient). Cancelling a pending order restores stock atomically.
- **SQL injection & XSS?** Every user value uses parameterized `?` SQL placeholders; table/column names come only from `permissions.js`; `safe()` HTML-escapes all API text on the frontend.
- **Why check roles on the backend?** Anyone can inspect or edit browser JavaScript; `middleware/auth.js` always reads the user’s live role from MySQL before enforcing `permissions.js`.
