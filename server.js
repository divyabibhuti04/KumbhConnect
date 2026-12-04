require("dotenv").config();
const { createGeminiClient } = require("./gemini");

const express = require("express");
const Database = require("better-sqlite3");
const path = require("path");
const session = require("express-session");
const bcrypt = require("bcryptjs");

const app = express();
const PORT = process.env.PORT || 3000;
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
app.get("/api/crowd", (req, res) => {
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


 // Check the authority status of a submitted rumor
app.post("/api/rumors/check", (req, res) => {
    const rumor = req.body?.rumor;

    if (typeof rumor !== "string" || !rumor.trim()) {
        return res.status(400).json({
            message: "Please enter a rumor to check."
        });
    }

    // Ignore differences in capitalization and extra spaces
    const normalize = (text) =>
        text.trim().toLowerCase().replace(/\s+/g, " ");

    const reports = db.prepare(`
        SELECT rumor_text, status, explanation
        FROM rumor_reports
        ORDER BY id DESC
    `).all();

    const matchedReport = reports.find(
        report => normalize(report.rumor_text) === normalize(rumor)
    );

    if (!matchedReport) {
        return res.json({
            matched: false,
            message: "No matching report found. You can submit it for official review."
        });
    }

    res.json({
        matched: true,
        status: matchedReport.status,
        explanation: matchedReport.explanation || "",
        message:
            matchedReport.status === "Verified"
                ? "This claim has been verified by the authority."
                : matchedReport.status === "False"
                    ? "The authority has marked this claim as false."
                    : "This claim is awaiting authority review."
    });
});


// Serve existing KumbhConnect frontend files
// Get all submitted rumor reports
app.get("/api/rumors", requireAuthority, (req, res) => {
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

app.post("/api/assistant", async (req, res) => {
    try {
        const { question, language = "en" } = req.body;

        if (!question || typeof question !== "string" || !question.trim()) {
            return res.status(400).json({
                success: false,
                answer: "Please enter a question about KumbhConnect."
            });
        }

        if (question.length > 1000) {
            return res.status(400).json({
                success: false,
                answer: "Please keep your question under 1000 characters."
            });
        }

        if (!process.env.GEMINI_API_KEY) {
            return res.status(503).json({
                success: false,
                answer: "Ask KumbhConnect is being configured. AI answers will be available after the API key is set up."
            });
        }

        const { createGeminiClient } = require("./gemini");
        const ai = createGeminiClient();

        let response;
let lastError;

for (let attempt = 1; attempt <= 3; attempt++) {
    try {
        response = await ai.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents: question,
            config: {



systemInstruction:
    `You are Ask KumbhConnect, an assistant for the Nashik–Trimbakeshwar Simhastha Kumbh.

Answer in the language selected by the user:
- en: English
- hi: Hindi using Devanagari script
- mr: Marathi using Devanagari script

Selected language: ${
    language === "hi" ? "Hindi" :
    language === "mr" ? "Marathi" :
    "English"
}

Answer Kumbh-related questions directly and concisely, usually in 3–6 sentences. Answer the exact question asked. Do not introduce yourself again, repeat the question, or add unrelated background. Use short bullet points only when helpful. For current schedules, crowd conditions, routes, and official announcements, never guess; clearly say when information is unverified. For emergencies, direct users to official authorities. If the question is unrelated to Kumbh, politely redirect it to a Kumbh topic.`

            }
        });

        break;
    } catch (error) {
        lastError = error;

        const errorText = String(
            error.message || error
        ).toLowerCase();

        const temporaryError =
            errorText.includes("503") ||
            errorText.includes("unavailable") ||
            errorText.includes("fetch failed") ||
            errorText.includes("timeout") ||
            errorText.includes("429") ||
            errorText.includes("resource_exhausted");

        if (!temporaryError || attempt === 3) {
            throw error;
        }

        console.log(
            `Gemini attempt ${attempt} failed. Retrying...`
        );

        await new Promise(resolve =>
            setTimeout(resolve, attempt * 2000)
        );
    }
}

if (!response) {
    throw lastError || new Error("Gemini did not return a response.");
}

        return res.json({
            success: true,
            answer: response.text || "Sorry, I couldn't generate an answer. Please try again."
        });

    } catch (error) {
        console.error("Ask KumbhConnect error:", error.message);

        return res.status(500).json({
            success: false,
            answer: "Sorry, Ask KumbhConnect is temporarily unavailable. Please try again later."
        });
    }
});


// API: Generate Marathi speech using Sarvam AI
app.post("/api/tts", async (req, res) => {
    try {
        const { text } = req.body;

        if (!text || typeof text !== "string" || !text.trim()) {
            return res.status(400).json({
                success: false,
                message: "Please provide text to convert into speech."
            });
        }

        if (text.length > 2500) {
            return res.status(400).json({
                success: false,
                message: "Text must be 2500 characters or less."
            });
        }

        if (!process.env.SARVAM_API_KEY) {
            return res.status(503).json({
                success: false,
                message: "Marathi speech service is not configured."
            });
        }

        const sarvamResponse = await fetch(
            "https://api.sarvam.ai/text-to-speech",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "api-subscription-key": process.env.SARVAM_API_KEY
                },
                body: JSON.stringify({
                    text: text.trim(),
                    model: "bulbul:v3",
                    speaker: "priya",
                    language_code: "mr-IN",
                    output_audio_codec: "mp3",
                    pace: 0.95
                })
            }
        );
 const data = await sarvamResponse.json();

        if (!sarvamResponse.ok) {
            console.error("Sarvam API error:", data);

            return res.status(502).json({
                success: false,
                message: "Marathi speech generation failed. Please try again."
            });
        }

        if (!data.audios || !data.audios[0]) {
            throw new Error("Sarvam returned no audio.");
        }

        return res.json({
            success: true,
            audio: data.audios[0],
            contentType: "audio/mpeg"
        });

    } catch (error) {
        console.error("Marathi TTS error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to generate Marathi speech."
        });
    }
});
app.listen(PORT, () => {
    console.log(`KumbhConnect server running at http://localhost:${PORT}`);
    console.log("Crowd data mode: DEMO — fictional sample records");
});


