require("dotenv").config();

const express = require("express");
const Database = require("better-sqlite3");
const path = require("path");
const session = require("express-session");
const bcrypt = require("bcryptjs");

const app = express();
const PORT = 3000;
app.use(express.json({ limit: "20kb" }));
// Configure authority login sessions
app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: false,
        maxAge: 30 * 60 * 1000
    }
}));

// Create or open the sample crowd database
const db = new Database("crowd.db");

// Create the table
db.exec(`
    CREATE TABLE IF NOT EXISTS crowd_data (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        place_id TEXT NOT NULL,
        place_name TEXT NOT NULL,
        people_count INTEGER NOT NULL,
        capacity INTEGER NOT NULL,
        updated_at TEXT NOT NULL
    )
`);
// Store user-submitted rumor reports separately
db.exec(`
    CREATE TABLE IF NOT EXISTS rumor_reports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        rumor_text TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'Pending Review',
        submitted_at TEXT NOT NULL
        )
`);

        // Add explanation column if it does not already exist
const rumorColumns = db.prepare(
    "PRAGMA table_info(rumor_reports)"
).all();

if (!rumorColumns.some(column => column.name === "explanation")) {
    db.exec(
        "ALTER TABLE rumor_reports ADD COLUMN explanation TEXT"
    );
}


// Insert fictional demonstration records only when the table is empty
const row = db.prepare(
    "SELECT COUNT(*) AS total FROM crowd_data"
).get();

if (row.total === 0) {
    const insert = db.prepare(`
        INSERT INTO crowd_data
        (place_id, place_name, people_count, capacity, updated_at)
        VALUES (?, ?, ?, ?, ?)
    `);

    const samplePlaces = [
        ["ramkund", "Ram Kund", 800, 1000],
        ["godavari", "Godavari Ghat", 350, 1000],
        ["panchavati", "Panchavati", 650, 1000],
        ["tapovan", "Tapovan", 180, 600],
        ["station", "Nashik Road Railway Station", 420, 1200]
    ];

    const now = new Date().toISOString();

    for (const place of samplePlaces) {
        insert.run(...place, now);
    }
}

// API: return all sample crowd records
app.get("/api/crowd",requireAuthority, (req, res) => {
    const records = db.prepare(
        "SELECT * FROM crowd_data ORDER BY place_name"
    ).all();

    const results = records.map((record) => ({
        ...record,
        occupancy: Math.round(
            (record.people_count / record.capacity) * 100
        ),
        crowdLevel:
            record.people_count / record.capacity >= 0.75
                ? "High"
                : record.people_count / record.capacity >= 0.40
                ? "Moderate"
                : "Low",
        isDemo: true,
        source: "Simulated demonstration data"
    }));

    res.json({
        mode: "DEMO",
        message: "These are fictional sample counts, not live crowd data.",
        locations: results
    });
});
// Submit a rumor for official review
app.post("/api/rumors", (req, res) => {
    const rumor = req.body?.rumor;

    if (typeof rumor !== "string" || !rumor.trim()) {
        return res.status(400).json({
            message: "Please enter a rumor before submitting."
        });
    }

    if (rumor.trim().length > 5000) {
        return res.status(400).json({
            message: "The rumor must be 5000 characters or fewer."
        });
    }

    const result = db.prepare(`
        INSERT INTO rumor_reports (rumor_text, status, submitted_at)
        VALUES (?, ?, ?)
    `).run(
        rumor.trim(),
        "Pending Review",
        new Date().toISOString()
    );

    res.status(201).json({
        success: true,
        reportId: result.lastInsertRowid,
        status: "Pending Review",
        message: "Your report has been saved for review."
    });
});


 // Check whether a pilgrim's rumor has already been reviewed

// Check whether a pilgrim's rumor has already been reviewed
app.post("/api/rumors/check", (req, res) => {
    const rumor = req.body?.rumor;

    if (typeof rumor !== "string" || !rumor.trim()) {
        return res.status(400).json({
            matched: false,
            message: "Please enter a rumor to check."
        });
    }

    const reports = db.prepare(`
        SELECT id, rumor_text, status, submitted_at
        FROM rumor_reports
        ORDER BY id DESC
    `).all();

    const normalize = text =>
        text.trim().replace(/\s+/g, " ").toLowerCase();

    const match = reports.find(report =>
        normalize(report.rumor_text) === normalize(rumor)
    );

    if (!match) {
        return res.json({
            matched: false,
            status: "Not yet reported",
            message: "This exact rumor has not been found in our reports. Please submit it for verification."
        });
    }

    const messages = {
        "Pending Review": "This rumor has been submitted and is awaiting authority verification.",
        "Verified": "The authority has marked this rumor as verified.",
        "False": "The authority has marked this rumor as false."
    };

    res.json({
        matched: true,
        reportId: match.id,
        status: match.status,
        message: messages[match.status] || "Status unavailable.",
        submittedAt: match.submitted_at
    });
});

// Serve existing KumbhConnect frontend files
// Get all submitted rumor reports
app.get("/api/rumors", (req, res) => {
    const reports = db.prepare(`
        SELECT id, rumor_text, status, submitted_at
        FROM rumor_reports
        ORDER BY id DESC
    `).all();

    res.json({ reports });
});

// Update a rumor report's review status
app.patch("/api/rumors/:id",requireAuthority ,(req, res) => {
    const id = Number(req.params.id);
    const { status } = req.body || {};

    const allowedStatuses = [
        "Pending Review",
        "Verified",
        "False"
    ];

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            message: "Invalid report ID."
        });
    }

    if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
            message: "Invalid report status."
        });
    }

    const result = db.prepare(`
        UPDATE rumor_reports
        SET status = ?
        WHERE id = ?
    `).run(status, id);

    if (result.changes === 0) {
        return res.status(404).json({
            message: "Report not found."
        });
    }

    res.json({
        success: true,
        reportId: id,
        status
    });
});



// Authority login
app.post("/api/authority/login", async (req, res) => {
    const { username, password } = req.body || {};

    const authorityUsername = process.env.AUTHORITY_USERNAME;
    const authorityPasswordHash = process.env.AUTHORITY_PASSWORD_HASH;

    if (!authorityUsername || !authorityPasswordHash) {
        return res.status(500).json({
            message: "Authority login is not configured."
        });
    }

    if (
        typeof username !== "string" ||
        typeof password !== "string" ||
        username !== authorityUsername
    ) {
        return res.status(401).json({
            message: "Invalid username or password."
        });
    }

    const passwordMatches = await bcrypt.compare(
        password,
        authorityPasswordHash
    );

    if (!passwordMatches) {
        return res.status(401).json({
            message: "Invalid username or password."
        });
    }

    req.session.authority = {
        username: authorityUsername
    };

    res.json({
        success: true,
        message: "Authority login successful."
    });
});

// Check whether an authority is logged in
app.get("/api/authority/session", (req, res) => {
    if (!req.session.authority) {
        return res.status(401).json({
            authenticated: false
        });
    }

    res.json({
        authenticated: true,
        username: req.session.authority.username
    });
});

// Authority logout
app.post("/api/authority/logout", (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            return res.status(500).json({
                message: "Could not log out."
            });
        }

        res.clearCookie("connect.sid");
        res.json({
            success: true,
            message: "Logged out successfully."
        });
    });
});

function requireAuthority(req, res, next) {
    if (!req.session.authority) {
        return res.status(401).json({
            message: "Authority login required."
        });
    }

    next();
}

const publicFiles = [
    "index.html",
    "crowd.html",
    "verify.html",
    "authority-login.html",
    "style.css",
    "script.js"
];

app.get("/rumor-dashboard.html", (req, res) => {
    if (!req.session.authority) {
        return res.redirect("/authority-login.html");
    }

    res.sendFile(path.join(__dirname, "rumor-dashboard.html"));
});

app.use(express.static(__dirname));

app.use((req, res, next) => {
    const requestedFile = req.path.replace(/^\/+/, "");

    if (publicFiles.includes(requestedFile)) {
        return express.static(__dirname, {
            index: false,
            dotfiles: "ignore"
        })(req, res, next);
    }

    next();
});


app.listen(PORT, () => {
    console.log(`KumbhConnect server running at http://localhost:${PORT}`);
    console.log("Crowd data mode: DEMO — fictional sample records");
});
