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
    KeepTogether,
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
                         bottomMargin=0.62 * inch, title="IronCore Project Report",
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
        canvas.drawString(doc.leftMargin, h - 0.20 * inch, "IRONCORE  |  CSCI426 PROJECT PHASE 2")
        canvas.setStrokeColor(LINE)
        canvas.line(doc.leftMargin, 0.45 * inch, w - doc.rightMargin, 0.45 * inch)
        canvas.setFillColor(MUTED)
        canvas.setFont("Helvetica", 8)
        canvas.drawString(doc.leftMargin, 0.29 * inch, "Lebanese International University  |  Fall 2026-2027")
        canvas.drawRightString(w - doc.rightMargin, 0.29 * inch, f"Page {doc.page}")
        canvas.restoreState()


styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name="CoverTitle", parent=styles["Title"], fontName="Helvetica-Bold",
                          fontSize=26, leading=31, alignment=TA_LEFT, textColor=NAVY, spaceAfter=7))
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
story += [Spacer(1, 0.26 * inch), P("IronCore: Smart Gym Management<br/>and Fitness Platform", "CoverTitle"),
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
story += [banner, Spacer(1, 0.22 * inch), P("Project overview", "H1x"),
          P("IronCore is a web application for managing gym memberships, workout plans, progress records, and training-session requests. It provides separate tools for members, trainers, and administrators, with access rules enforced by the backend.")]
story += [P("Project goals", "H2x"),
          bullet("Build a responsive web interface that communicates with a Node.js backend."),
          bullet("Store related gym records in a relational MySQL database."),
          bullet("Protect user accounts and enforce role-based access to API operations."),
          P("Technologies", "H2x"),
          P("HTML, CSS, vanilla JavaScript, Fetch API, Node.js, Express, MySQL/MariaDB with mysql2, bcryptjs, JSON Web Tokens, Git, and GitHub Actions. Brevo email and Twilio SMS are available as optional notification integrations.")]
story += [P("Implemented features", "H2x"),
          card_table([
              [P("Members", "CodeLabel"), P("Trainers", "CodeLabel"), P("Administrators", "CodeLabel")],
              [P("Register and log in; subscribe to a plan; record progress; view workouts; request and track sessions.", "Smallx"),
               P("Create workout plans, add exercises, assign plans, and respond to session requests.", "Smallx"),
               P("Manage users and roles, membership plans, and gym records; review dashboard summaries.", "Smallx")],
          ], [2.13 * inch] * 3)]
story += [Spacer(1, 0.12 * inch), P("Individual contribution", "H2x"),
          P("This is an individual project. The individual author completed the project design, interface and backend implementation, database integration, documentation, and report preparation.")]

story += [PageBreak(), P("Architecture and database", "H1x"),
          P("The browser uses the Fetch API to call the Express REST API. Authentication middleware verifies a JWT, loads the current user and role from MySQL, and passes the request to role-aware routes and controllers.")]
flow = Table([[P("Browser UI", "CodeLabel"), P("Fetch API", "CodeLabel"), P("Express API", "CodeLabel"), P("MySQL", "CodeLabel")]],
             colWidths=[1.55 * inch, 1.55 * inch, 1.55 * inch, 1.55 * inch])
flow.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), PALE),
                          ("BOX", (0, 0), (-1, -1), 0.6, LINE),
                          ("INNERGRID", (0, 0), (-1, -1), 0.4, LINE),
                          ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                          ("TOPPADDING", (0, 0), (-1, -1), 10),
                          ("BOTTOMPADDING", (0, 0), (-1, -1), 10)]))
story += [flow, P("Relational data model", "H2x"),
          P("The schema defines 13 related tables: 11 core gym-workflow tables plus password reset-token and reminder tables. Foreign keys connect users to trainers and gym activity, plans to memberships, workout plans to exercises and members, and training sessions to members and trainers.")]
db_rows = [
    [P("Area", "CodeLabel"), P("Tables and relationships", "CodeLabel")],
    [P("Accounts", "Smallx"), P("users; a trainer may be assigned to members", "Smallx")],
    [P("Memberships", "Smallx"), P("membership_plans, memberships, payments", "Smallx")],
    [P("Workouts", "Smallx"), P("exercises, workout_plans, workout_plan_exercises, workout_assignments, workout_logs", "Smallx")],
    [P("Progress and coaching", "Smallx"), P("progress, training_sessions", "Smallx")],
    [P("Supporting", "Smallx"), P("password_reset_tokens, membership_reminders", "Smallx")],
]
story += [card_table(db_rows, [1.55 * inch, 4.85 * inch]), P("Security and validation", "H2x"),
          bullet("Passwords are hashed with bcryptjs; JWTs expire after two hours."),
          bullet("Public signup always creates a member. The API reads the user's current role from the database."),
          bullet("A central permissions map limits actions, writable fields, and visible rows by role."),
          bullet("Queries pass user values separately from SQL, and the API returns clear validation and authorization errors."),
          P("JWT verification (backend/middleware/auth.js)", "CodeLabel"),
          Preformatted("id = jwt.verify(\n  (req.headers.authorization || '').slice(7),\n  process.env.JWT_SECRET\n).id;", ParagraphStyle("Code", fontName="Courier", fontSize=7.8, leading=10.2,
                                                                               textColor=INK, backColor=PALE, borderColor=LINE,
                                                                               borderWidth=0.5, borderPadding=7)),
          P("Central RBAC & parameterized CRUD (backend/controllers/permissions.js & crud.js)", "CodeLabel"),
          Preformatted("progress: { trainer: read(MY_MEMBERS),\n  member: ['crud', 'member_id=?', ['weight_kg','recorded_on','note']] }\nconst [rows] = await db.query(\n  `SELECT ${columns}${extra} FROM ${table} WHERE ${where} ORDER BY ${order}`, ids\n);", ParagraphStyle("Code2", fontName="Courier", fontSize=7.6, leading=10.0,
                                                                               textColor=INK, backColor=PALE, borderColor=LINE,
                                                                               borderWidth=0.5, borderPadding=7)),
          P("Database access uses parameterized values and allow-listed table/field permissions in backend/controllers/crud.js and backend/controllers/permissions.js.", "Smallx")]

story += [PageBreak(), P("Application screenshots", "H1x"),
          P("The screenshots show the member, trainer, and administrator views included with the project.")]
shots = [
    ("screenshots/home.png", "Home page and membership plans"),
    ("screenshots/member-overview.png", "Member dashboard"),
    ("screenshots/trainer-plan-exercises.png", "Trainer workout-plan tools"),
    ("screenshots/admin-overview.png", "Administrator dashboard"),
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
story += [image_grid, Spacer(1, 10), P("Manual demonstration path", "H2x"),
          P("Create an account and promote it to admin in the development database; add a trainer and assign a member; create a workout plan and assign it; then sign in as the member to subscribe, log progress, and request a session.")]

story += [PageBreak(), P("Run, deployment, and next steps", "H1x"),
          P("Local setup", "H2x"),
          bullet("Start MySQL, create gym_management, and import database.sql."),
          bullet("Copy .env.example to backend/.env and set JWT_SECRET and local database credentials."),
          bullet("Run npm install and npm start from backend/; serve frontend/ locally on port 8000."),
          P("Automated testing", "H2x"),
          P("The backend includes both a standalone unit suite (npm run test:unit — 8 tests covering validation, RBAC rules, Bearer authentication, auth rate limiting, CRUD constraints, health checks, and SQL 400 vs. 500 error classification) and a MySQL integration suite (npm test) restricted to a local database ending in _test. Earlier on December 30, 2026, the five core integration groups passed against gym_management_test; test fixtures are removed after each run while preserving the seeded schema."),
          P("Project links", "H2x"),
          P("GitHub repository: <link href='https://github.com/NVCDD/gym-project' color='#16A89A'>github.com/NVCDD/gym-project</link><br/>Frontend: <link href='https://nvcdd.github.io/gym-project/' color='#16A89A'>nvcdd.github.io/gym-project</link><br/>Backend API: <link href='https://gym-project-production-7d4ac9b1.up.railway.app/api' color='#16A89A'>gym-project-production-7d4ac9b1.up.railway.app/api</link>")]
status_rows = [[P("Deployment check", "CodeLabel"), P("Verified result", "CodeLabel")],
               [P("GitHub Pages", "Smallx"), P("The frontend URL returned HTTP 200.", "Smallx")],
               [P("Railway API and database", "Smallx"), P("The API connects to the hosted Railway MySQL database. GET /api/plans returned HTTP 200 with all three seeded membership plans.", "Smallx")]]
story += [card_table(status_rows, [1.55 * inch, 4.85 * inch]),
          P("Conclusion", "H2x"),
          P("IronCore brings a browser interface, Express API, and relational database together to support common gym workflows. Authentication, role-based access, and linked records form the core of the application. The frontend and backend are deployed, and the live API can read the seeded membership plans from MySQL."),
          P("Future scope", "H2x"),
          P("Future work could expand automated coverage for appointment conflicts and concurrent requests, and add repeatable deployment smoke checks for the frontend and backend."),
          P("Additional features and configuration", "H2x"),
          P("Password recovery uses one-time links that expire after 30 minutes. Members see a weight-trend chart, and trainer bookings are checked for 60-minute overlaps. The backend schedules membership reminders at 08:00 UTC. Stripe Checkout activates memberships only after a verified webhook. Email features need Brevo credentials; paid Checkout needs Stripe keys and a webhook secret."),
          P("Group contribution statement", "H2x"),
          P("Individual project: all project design, implementation, database integration, documentation, and report preparation were completed by the individual author.")]

doc = ReportDoc(str(OUT))
doc.build(story)
print(OUT)
