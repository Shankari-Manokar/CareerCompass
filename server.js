/**
 * CareerCompass – server.js
 * Storage: db.json (no SQL connection needed)
 */

const express = require('express');
const { spawn } = require('child_process');
const bodyParser = require('body-parser');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const app = express();
app.use(express.static(path.join(__dirname, 'public')));
app.use(bodyParser.json());

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'landing.html'));
});

// ── JSON File Database ───────────────────────────────
const DB_FILE = path.join(__dirname, 'db.json');

function readDB() {
    if (!fs.existsSync(DB_FILE)) {
        fs.writeFileSync(DB_FILE, JSON.stringify({ users: [], profiles: [] }, null, 2));
    }
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}

function writeDB(data) {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

function hashPassword(p) {
    return crypto.createHmac('sha256', 'careercompass2024').update(p).digest('hex');
}

console.log('[DB] JSON file storage ready → db.json ✓');

// ═══════════════════════════════════════════════════
//  AUTH ROUTES
// ═══════════════════════════════════════════════════

/* POST /api/register */
app.post('/api/register', (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password required.' });
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });

    const db = readDB();
    if (db.users.find(u => u.email === email))
        return res.status(409).json({ error: 'This email is already registered.' });

    const newUser = {
        userID: db.users.length + 1,
        email: email,
        password: hashPassword(password),
        createdAt: new Date().toISOString()
    };
    db.users.push(newUser);
    writeDB(db);

    console.log('[Register]', email);
    res.status(201).json({ message: 'Account created successfully.' });
});

/* POST /api/login */
app.post('/api/login', (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password required.' });

    const db = readDB();
    const user = db.users.find(u => u.email === email && u.password === hashPassword(password));
    if (!user) return res.status(401).json({ error: 'Incorrect email or password.' });

    console.log('[Login]', email);
    res.json({ userID: user.userID, email: user.email });
});

// ═══════════════════════════════════════════════════
//  PROFILE / PREDICTION ROUTES
// ═══════════════════════════════════════════════════

/* POST /api/profile  — save a career prediction */
app.post('/api/profile', (req, res) => {
    const {
        userID, stream11, stream12, subjects, personality,
        overallPercent, recommendedDeg, specialization,
        jobOpportunities, courseURL, confidence
    } = req.body;

    if (!userID) return res.status(400).json({ error: 'userID required.' });

    const db = readDB();

    const prediction = {
        predictionID: Date.now(),
        userID: userID,
        stream11: stream11 || '',
        stream12: stream12 || '',
        subjects: subjects || {},
        personality: personality || '',
        overallPercent: overallPercent || 0,
        recommendedDeg: recommendedDeg || '',
        specialization: specialization || '',
        jobOpportunities: jobOpportunities || '',
        courseURL: courseURL || '',
        confidence: confidence || 0,
        predictedAt: new Date().toISOString()
    };

    db.profiles.push(prediction);
    writeDB(db);

    console.log('[Profile saved] userID:', userID, '→', recommendedDeg);
    res.json({ message: 'Prediction saved.', predictionID: prediction.predictionID });
});

/* GET /api/history/:userID — get all predictions for a user */
app.get('/api/history/:userID', (req, res) => {
    const db = readDB();
    const userID = parseInt(req.params.userID);
    const history = db.profiles
        .filter(p => p.userID === userID)
        .sort((a, b) => new Date(b.predictedAt) - new Date(a.predictedAt));
    res.json({ history });
});

/* GET /api/users — for demo/admin viewing */
app.get('/api/users', (req, res) => {
    const db = readDB();
    const safe = db.users.map(u => ({
        userID: u.userID, email: u.email, createdAt: u.createdAt
    }));
    res.json({ users: safe, total: safe.length });
});

// ═══════════════════════════════════════════════════
//  ML PREDICTION ROUTE
// ═══════════════════════════════════════════════════

/* POST /predict */
app.post('/predict', (req, res) => {
    const { percentage, stream, personality } = req.body;

    if (percentage == null || !stream || !personality)
        return res.status(400).json({ error: 'percentage, stream and personality are required.' });

    const scriptPath = path.join(__dirname, 'scripts', 'predict.py');
    const python = spawn('python', [
        scriptPath,
        String(percentage),
        stream,
        personality
    ]);

    let output = '', errOut = '';
    python.stdout.on('data', d => output += d.toString());
    python.stderr.on('data', d => errOut += d.toString());

    python.on('close', code => {
        if (code !== 0 || !output.trim()) {
            console.error('[Predict Error]', errOut);
            return res.status(500).json({ error: 'ML prediction failed: ' + errOut });
        }
        console.log('[Predict]', stream, '+', personality, '@', percentage + '%');
        res.json({ careerPath: output.trim() });
    });

    python.on('error', err => {
        res.status(500).json({ error: 'Python not found: ' + err.message });
    });
});

/* GET /api/health */
app.get('/api/health', (req, res) => {
    const db = readDB();
    res.json({
        status: 'ok',
        users: db.users.length,
        profiles: db.profiles.length,
        time: new Date().toISOString()
    });
});

// ── Start ────────────────────────────────────────────
app.listen(3000, () => {
    console.log('\n🧭 CareerCompass → http://localhost:3000');
    console.log('   Landing  : http://localhost:3000/landing.html');
    console.log('   Login    : http://localhost:3000/index.html');
    console.log('   Dashboard: http://localhost:3000/dashboard.html\n');
});