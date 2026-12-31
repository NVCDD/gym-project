from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import (
    BaseDocTemplate,
    Frame,
    Image,
    PageTemplate,
    Paragraph,
    Preformatted,
    Spacer,
    Table,
    TableStyle,
    PageBreak,
)


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "Project_Report.pdf"
NAVY = colors.HexColor("#14243A")
TEAL = colors.HexColor("#16A89A")
INK = colors.HexColor("#263548")
MUTED = colors.HexColor("#617186")
PALE = colors.HexColor("#EEF4F7")
LINE = colors.HexColor("#D9E3E8")


class ReportDoc(BaseDocTemplate):
    def __init__(self, filename):
        super().__init__(filename, pagesize=letter, leftMargin=0.62 * inch,
                         rightMargin=0.62 * inch, topMargin=0.7 * inch,
                         bottomMargin=0.62 * inch, title="IronCore Pro Gear Project Report",
                         author="CSCI426 Individual Project")
        frame = Frame(self.leftMargin, self.bottomMargin, self.width, self.height,
                      id="main", leftPadding=0, rightPadding=0, topPadding=0,
                      bottomPadding=0)
        self.addPageTemplates(PageTemplate(id="report", frames=frame, onPage=self.page))

    def page(self, canvas, doc):
        canvas.saveState()
        w, h = letter
        canvas.setFillColor(NAVY)
        canvas.rect(0, h - 0.28 * inch, w, 0.28 * inch, fill=1, stroke=0)
        canvas.setFont("Helvetica-Bold", 8)
        canvas.setFillColor(colors.white)
        canvas.drawString(doc.leftMargin, h - 0.20 * inch, "IRONCORE PRO GEAR  |  CSCI426 PROJECT PHASE 2")
        canvas.setStrokeColor(LINE)
        canvas.line(doc.leftMargin, 0.45 * inch, w - doc.rightMargin, 0.45 * inch)
        canvas.setFillColor(MUTED)
        canvas.setFont("Helvetica", 8)
        canvas.drawString(doc.leftMargin, 0.29 * inch, "Lebanese International University  |  Fall 2026-2027")
        canvas.drawRightString(w - doc.rightMargin, 0.29 * inch, f"Page {doc.page}")
        canvas.restoreState()


styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name="CoverTitle", parent=styles["Title"], fontName="Helvetica-Bold",
                          fontSize=25, leading=30, alignment=TA_LEFT, textColor=NAVY, spaceAfter=7))
styles.add(ParagraphStyle(name="CoverSub", parent=styles["Normal"], fontSize=12, leading=17,
                          textColor=MUTED, spaceAfter=15))
styles.add(ParagraphStyle(name="H1x", parent=styles["Heading1"], fontName="Helvetica-Bold",
                          fontSize=17, leading=21, textColor=NAVY, spaceBefore=2, spaceAfter=9))
styles.add(ParagraphStyle(name="H2x", parent=styles["Heading2"], fontName="Helvetica-Bold",
                          fontSize=11, leading=14, textColor=TEAL, spaceBefore=7, spaceAfter=4))
styles.add(ParagraphStyle(name="Bodyx", parent=styles["BodyText"], fontSize=9.2, leading=13.2,
                          textColor=INK, spaceAfter=6))
styles.add(ParagraphStyle(name="Smallx", parent=styles["BodyText"], fontSize=8, leading=10.5,
                          textColor=INK, spaceAfter=2))
styles.add(ParagraphStyle(name="Captionx", parent=styles["BodyText"], fontSize=8, leading=10,
                          alignment=TA_CENTER, textColor=MUTED, spaceBefore=3, spaceAfter=4))
styles.add(ParagraphStyle(name="CodeLabel", parent=styles["BodyText"], fontName="Helvetica-Bold",
                          fontSize=8, leading=10, textColor=TEAL, spaceBefore=2, spaceAfter=3))
styles.add(ParagraphStyle(name="Bannerx", parent=styles["BodyText"], fontSize=8, leading=11,
                          textColor=colors.white, spaceAfter=0))
styles.add(ParagraphStyle(name="Tagx", parent=styles["BodyText"], fontName="Helvetica-Bold",
                          fontSize=8, leading=11, textColor=colors.HexColor("#62E1D4"), spaceAfter=0))


def P(text, style="Bodyx"):
    return Paragraph(text, styles[style])


def bullet(text):
    return Paragraph("<font color='#16A89A'>&bull;</font>  " + text, styles["Bodyx"])


def card_table(rows, widths):
    t = Table(rows, colWidths=widths, hAlign="LEFT")
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), PALE),
        ("BOX", (0, 0), (-1, -1), 0.6, LINE),
        ("INNERGRID", (0, 0), (-1, -1), 0.4, LINE),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 9),
        ("RIGHTPADDING", (0, 0), (-1, -1), 9),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
    ]))
    return t


def screenshot(path, width=244, height=137):
    img = Image(str(ROOT / path))
    scale = min(width / img.imageWidth, height / img.imageHeight)
    img.drawWidth = img.imageWidth * scale
    img.drawHeight = img.imageHeight * scale
    return img


story = []
story += [Spacer(1, 0.24 * inch), P("IronCore Pro Gear:<br/>Gym Apparel, Machines &amp; Equipment Store", "CoverTitle"),
          P("CSCI426 Advanced Web Programming  |  Project Phase 2  |  Fall 2026-2027", "CoverSub")]
banner = Table([[P("INDIVIDUAL PROJECT", "Tagx"), P("Lebanese International University<br/>Department of Computer Science", "Bannerx")]],
               colWidths=[2.1 * inch, 4.3 * inch])
banner.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), NAVY),
                            ("TEXTCOLOR", (0, 0), (-1, -1), colors.white),
                            ("TEXTCOLOR", (0, 0), (0, 0), TEAL),
                            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                            ("LEFTPADDING", (0, 0), (-1, -1), 12),
                            ("TOPPADDING", (0, 0), (-1, -1), 10),
                            ("BOTTOMPADDING", (0, 0), (-1, -1), 10)]))
story += [banner, Spacer(1, 0.14 * inch),
          card_table([[
              P("<b>GitHub:</b> <link href='https://github.com/NVCDD/gym-project' color='#16A89A'>github.com/NVCDD/gym-project</link><br/><b>Live Store:</b> <link href='https://nvcdd.github.io/gym-project/' color='#16A89A'>nvcdd.github.io/gym-project</link><br/><b>Live API:</b> <link href='https://gym-project-production-7d4ac9b1.up.railway.app/api' color='#16A89A'>gym-project-production-7d4ac9b1.up.railway.app/api</link>", "Smallx")
          ]], [6.4 * inch]),
          Spacer(1, 0.14 * inch), P("Project overview", "H1x"),
          P("IronCore Pro Gear is a full-stack e-commerce web application for gym clothes (Men’s and Women’s sections), commercial gym machines, free-weight equipment, training footwear, and lifting accessories from major fitness brands including Nike, Gymshark, Under Armour, Adidas, Rogue Fitness, Technogym, Lululemon, Alo Yoga, and Bowflex.")]
story += [P("Project goals", "H2x"),
          bullet("Deliver a responsive branded storefront with department/brand filters, size & color selectors, and a live shopping cart."),
          bullet("Persist users, products, orders, order line items, and product reviews in a relational MySQL database with atomic stock checks."),
          bullet("Enforce JWT authentication and three-role RBAC across Customer, Staff, and Administrator dashboards."),
          P("Technologies", "H2x"),
          P("HTML5, CSS3, vanilla JavaScript, Fetch API, Node.js, Express, MySQL/MariaDB with mysql2, bcryptjs, JSON Web Tokens, Git, and GitHub Actions. Brevo email and Twilio SMS provide optional order and shipping notifications.")]
story += [P("Role-based capabilities", "H2x"),
          card_table([
              [P("Customers", "CodeLabel"), P("Staff", "CodeLabel"), P("Administrators", "CodeLabel")],
              [P("Browse Men/Women/Machines/Equipment, pick sizes & colors, place stock-checked orders, track/cancel pending orders, and manage product reviews.", "Smallx"),
               P("Fulfill customer orders (Processing, Shipped, Delivered), monitor low-stock alerts, and manage product inventory and pricing.", "Smallx"),
               P("Track total revenue & order analytics, run full CRUD on catalog products, orders, users & roles, and moderate reviews.", "Smallx")],
          ], [2.13 * inch] * 3)]
story += [Spacer(1, 0.12 * inch), P("Individual contribution", "H2x"),
          P("This is an individual project. The individual author completed the storefront and dashboard design, Node.js REST API, MySQL relational schema, automated testing, deployment setup, and report preparation.")]

story += [PageBreak(), P("Architecture and database", "H1x"),
          P("The browser calls the Express REST API via Fetch. Public routes serve the catalog, brand counts, and product reviews; protected routes verify a Bearer JWT, read the live role from MySQL, enforce RBAC, and execute parameterized SQL queries.")]
flow = Table([[P("Storefront & Portals", "CodeLabel"), P("Fetch API", "CodeLabel"), P("Express REST API", "CodeLabel"), P("MySQL", "CodeLabel")]],
             colWidths=[1.55 * inch, 1.55 * inch, 1.55 * inch, 1.55 * inch])
flow.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), PALE),
                          ("BOX", (0, 0), (-1, -1), 0.6, LINE),
                          ("INNERGRID", (0, 0), (-1, -1), 0.4, LINE),
                          ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                          ("TOPPADDING", (0, 0), (-1, -1), 10),
                          ("BOTTOMPADDING", (0, 0), (-1, -1), 10)]))
story += [flow, P("Relational data model", "H2x"),
          P("The store schema connects six core relational tables with foreign keys, check constraints, and indexes, initialized safely via additive repeat-safe migrations.")]
db_rows = [
    [P("Table", "CodeLabel"), P("Purpose and relationships", "CodeLabel")],
    [P("users", "Smallx"), P("Customer, staff, and admin accounts with bcrypt password hashes, phone, and shipping address", "Smallx")],
    [P("products", "Smallx"), P("Catalog items across Men, Women, Machines, Equipment, Footwear, and Accessories with brand, price, stock, sizes, and colors", "Smallx")],
    [P("orders & order_items", "Smallx"), P("Customer orders linked to users(id) and line items linked to orders(id) & products(id) with chosen size/color", "Smallx")],
    [P("product_reviews", "Smallx"), P("1-5 star ratings & comments linked to products(id) and users(id), unique per customer/product", "Smallx")],
    [P("password_reset_tokens", "Smallx"), P("SHA-256 hashed 30-minute one-use recovery tokens linked to users(id)", "Smallx")],
]
story += [card_table(db_rows, [1.55 * inch, 4.85 * inch]), P("Security, transactions, and validation", "H2x"),
          bullet("Passwords require 9+ characters, 1 uppercase letter, and 1 symbol; hashed with bcryptjs; JWTs expire in 2 hours."),
          bullet("POST /api/orders locks product rows with FOR UPDATE inside a transaction to deduct stock atomically and prevent overselling."),
          bullet("Central RBAC rules and parameterized SQL prevent privilege escalation and SQL injection; error middleware separates 400 vs. 500 errors."),
          P("Transactional stock-checked checkout (backend/controllers/store.js)", "CodeLabel"),
          Preformatted("await con.beginTransaction();\nconst [prodRows] = await con.query(\n  'SELECT id, name, brand, price, stock FROM products WHERE id IN (?) FOR UPDATE', [productIds]\n);\n// Verify stock, insert orders + order_items, deduct stock atomically, then commit", ParagraphStyle("Code", fontName="Courier", fontSize=7.4, leading=9.8,
                                                                               textColor=INK, backColor=PALE, borderColor=LINE,
                                                                               borderWidth=0.5, borderPadding=6)),
          P("JWT & RBAC enforcement (backend/middleware/auth.js & permissions.js)", "CodeLabel"),
          Preformatted("const [[user]] = await db.query('SELECT id,name,email,role,phone,address FROM users WHERE id=?', [id]);\nproducts: { admin: all(PRODUCT_FIELDS), staff: all(PRODUCT_FIELDS), customer: read('1') }", ParagraphStyle("Code2", fontName="Courier", fontSize=7.4, leading=9.8,
                                                                               textColor=INK, backColor=PALE, borderColor=LINE,
                                                                               borderWidth=0.5, borderPadding=6))]

story += [PageBreak(), P("Application screenshots", "H1x"),
          P("Screenshots of the IronCore Pro Gear storefront, branded catalog with color swatches & sizes, customer dashboard, and administrator dashboard.")]
shots = [
    ("screenshots/home.png", "Storefront hero & departments (Men, Women, Machines, Equipment)"),
    ("screenshots/catalog.png", "Pro Gear catalog with famous brands, sizes & color swatches"),
    ("screenshots/member-overview.png", "Customer dashboard & order tracking"),
    ("screenshots/admin-overview.png", "Administrator dashboard, revenue KPIs & low-stock alerts"),
]
cells = []
for path, caption in shots:
    cells.append([screenshot(path), P(caption, "Captionx")])
image_grid = Table([[cells[0], cells[1]], [cells[2], cells[3]]], colWidths=[3.2 * inch, 3.2 * inch], rowHeights=[2.48 * inch, 2.48 * inch])
image_grid.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), PALE),
                                ("BOX", (0, 0), (-1, -1), 0.6, LINE),
                                ("INNERGRID", (0, 0), (-1, -1), 0.5, LINE),
                                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                                ("TOPPADDING", (0, 0), (-1, -1), 8),
                                ("BOTTOMPADDING", (0, 0), (-1, -1), 8)]))
story += [image_grid, Spacer(1, 10), P("How to order & demonstration path", "H2x"),
          P("Browse Men’s Clothes, Women’s Clothes, Commercial Machines, Equipment, Footwear, or Accessories (6 items per department — 36 branded items total); choose size and color swatches; add to cart before signing up; then either sign in/register for future offers &amp; order tracking or pay instantly as a guest (no account data saved). Sign in as Staff or Admin to fulfill orders and manage inventory.")]

story += [PageBreak(), P("Run, testing, deployment, and conclusion", "H1x"),
          P("Local setup", "H2x"),
          bullet("Start MySQL, create gym_management, and copy .env.example to backend/.env with JWT_SECRET and DB credentials."),
          bullet("Run npm install, npm run migrate, npm run seed, and npm start in backend/; serve frontend/ locally."),
          P("Automated testing", "H2x"),
          P("The backend includes a 7-test standalone unit suite (npm run test:unit) verifying validation, role normalization, RBAC boundaries, security headers, /api/health, product/review CRUD rules, transactional out-of-stock 409 handling, auth rate limiting, and SQL 400 vs. 500 classification, plus a MySQL integration suite (npm test) restricted to local _test databases."),
          P("Project links", "H2x"),
          P("GitHub repository: <link href='https://github.com/NVCDD/gym-project' color='#16A89A'>github.com/NVCDD/gym-project</link><br/>Frontend: <link href='https://nvcdd.github.io/gym-project/' color='#16A89A'>nvcdd.github.io/gym-project</link><br/>Backend API: <link href='https://gym-project-production-7d4ac9b1.up.railway.app/api' color='#16A89A'>gym-project-production-7d4ac9b1.up.railway.app/api</link>")]
status_rows = [[P("Deployment check", "CodeLabel"), P("Verified result", "CodeLabel")],
               [P("GitHub Pages", "Smallx"), P("Configured via .github/workflows/pages.yml to publish frontend/ automatically.", "Smallx")],
               [P("Railway API & MySQL", "Smallx"), P("Backend connects to hosted MySQL, exposes GET /api/health and GET /api/products, and runs additive repeat-safe schema setup on startup.", "Smallx")]]
story += [card_table(status_rows, [1.55 * inch, 4.85 * inch]),
          P("Conclusion", "H2x"),
          P("IronCore Pro Gear combines a modern branded gym apparel, machines, and equipment storefront with a secure Express REST API and relational MySQL database. Transactional inventory protection, three-role RBAC, order tracking, and product reviews deliver a complete real-world full-stack web application."),
          P("Future scope", "H2x"),
          P("Future enhancements could include online card payment capture, automated carrier shipping labels, promo/coupon codes, and multi-warehouse stock allocation."),
          P("Group contribution statement", "H2x"),
          P("Individual project: all design, storefront, dashboard, backend API, database schema, testing, deployment, and report work were completed by the individual author.")]

doc = ReportDoc(str(OUT))
doc.build(story)
print(OUT)
