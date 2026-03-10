/* ═══════════════════════════════════════════════════════
   CareerCompass – script.js
   Handles: Auth (login/register), Career Prediction, Dashboard
   Talks to: server.js (Express API on port 3000)
═══════════════════════════════════════════════════════ */

const API = '';   // same origin – server.js serves /public and handles /api/*

/* ──────────────────────────────────────────
   TAB SWITCHER (index.html)
────────────────────────────────────────── */
function switchTab(tab) {
    document.querySelectorAll('.tab-btn').forEach((b, i) => {
        b.classList.toggle('active', (i === 0 && tab === 'login') || (i === 1 && tab === 'register'));
    });
    document.getElementById('loginForm').classList.toggle('active', tab === 'login');
    document.getElementById('registerForm').classList.toggle('active', tab === 'register');
    clearMessages();
}

function clearMessages() {
    ['loginMsg', 'registerMsg'].forEach(id => {
        const el = document.getElementById(id);
        if (el) { el.className = 'msg-box'; el.textContent = ''; }
    });
}

function showMsg(id, text, type) {
    const el = document.getElementById(id);
    if (!el) return;
    el.className = `msg-box ${type}`;
    el.textContent = text;
}

/* ──────────────────────────────────────────
   REGISTER
────────────────────────────────────────── */
async function handleRegister(e) {
    e.preventDefault();
    const email = document.getElementById('regEmail').value.trim();
    const password = document.getElementById('regPassword').value;
    const confirm = document.getElementById('regConfirm').value;
    const btn = document.getElementById('registerBtn');

    if (password !== confirm) {
        showMsg('registerMsg', '❌ Passwords do not match.', 'error');
        return;
    }

    btn.disabled = true;
    btn.textContent = 'Creating account...';

    try {
        const res = await fetch('/api/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const data = await res.json();

        if (res.ok) {
            showMsg('registerMsg', '✅ Account created! You can now sign in.', 'success');
            document.getElementById('registerForm').reset();
            setTimeout(() => switchTab('login'), 1800);
        } else {
            showMsg('registerMsg', `❌ ${data.error || 'Registration failed.'}`, 'error');
        }
    } catch (err) {
        showMsg('registerMsg', '❌ Cannot reach server. Is it running?', 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = 'Create Account →';
    }
}

/* ──────────────────────────────────────────
   LOGIN
────────────────────────────────────────── */
async function handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    const btn = document.getElementById('loginBtn');

    btn.disabled = true;
    btn.textContent = 'Signing in...';

    try {
        const res = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const data = await res.json();

        if (res.ok) {
            showMsg('loginMsg', '✅ Welcome back! Redirecting...', 'success');
            sessionStorage.setItem('userEmail', email);
            sessionStorage.setItem('userID', data.userID);
            setTimeout(() => { window.location.href = 'dashboard.html'; }, 1000);
        } else {
            showMsg('loginMsg', `❌ ${data.error || 'Invalid credentials.'}`, 'error');
        }
    } catch (err) {
        showMsg('loginMsg', '❌ Cannot reach server. Is it running?', 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = 'Sign In →';
    }
}

/* ══════════════════════════════════════════════════════
   DASHBOARD LOGIC (dashboard.html functions)
══════════════════════════════════════════════════════ */

/* Called on dashboard load */
function initDashboard() {
    const email = sessionStorage.getItem('userEmail');
    const userEl = document.getElementById('userEmail');
    if (userEl && email) userEl.textContent = email;

    // Load saved prediction history
    renderHistory();
}

/* Show / hide the career form card */
function openCareerForm() {
    const form = document.getElementById('careerForm');
    if (!form) return;
    form.style.display = form.style.display === 'none' ? 'block' : 'none';
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

/* Show the trends modal */
function showTrends() {
    const modal = document.getElementById('trendsModal');
    if (modal) modal.style.display = 'flex';
}

function closeTrends() {
    const modal = document.getElementById('trendsModal');
    if (modal) modal.style.display = 'none';
}

/* ──────────────────────────────────────────
   GET PREDICTION
────────────────────────────────────────── */
async function getPrediction() {
    const percentage = parseFloat(document.getElementById('percentage')?.value || 0);
    const interest = (document.getElementById('interest')?.value || '').trim();
    const resultDiv = document.getElementById('result');
    const btn = document.querySelector('[onclick="getPrediction()"]');

    if (!percentage || percentage < 1 || percentage > 100) {
        showResult('error', '⚠️ Please enter a valid percentage between 1 and 100.');
        return;
    }
    if (!interest) {
        showResult('error', '⚠️ Please enter your area of interest.');
        return;
    }

    if (btn) { btn.disabled = true; btn.textContent = '🔍 Analysing...'; }
    showResult('loading', '⏳ Consulting the ML model...');

    try {
        const res = await fetch('/predict', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ percentage, interest })
        });
        const data = await res.json();

        if (res.ok && data.careerPath) {
            const parts = data.careerPath.split('|');
            // parts: [degree, specialization, url, confidence, jobs, model]
            const degree = parts[0] || 'B.Tech';
            const spec = parts[1] || 'Software Engineering';
            const url = parts[2] || 'https://coursera.org';
            const confidence = parts[3] || '70';
            const jobs = (parts[4] || '').split(',').filter(Boolean);
            const model = parts[5] || 'ML';

            const card = buildResultCard({ degree, spec, url, confidence, jobs, model, percentage, interest });
            if (resultDiv) resultDiv.innerHTML = card;

            // Save to DB
            saveProfile(percentage, interest, degree);
            // Save to local history
            saveHistory({ degree, spec, url, confidence, jobs, interest, percentage });

        } else {
            showResult('error', `❌ ${data.error || 'Prediction failed. Please try again.'}`);
        }
    } catch (err) {
        showResult('error', '❌ Server error. Make sure the backend is running.');
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = '🚀 Discover My Path'; }
    }
}

/* ──────────────────────────────────────────
   RESULT CARD BUILDER
────────────────────────────────────────── */
function buildResultCard({ degree, spec, url, confidence, jobs, model, percentage, interest }) {
    const conf = parseFloat(confidence).toFixed(1);
    const color = conf >= 70 ? '#6effa3' : conf >= 50 ? '#ffc96e' : '#ff9090';
    const jobBadges = jobs.map(j => `<span class="job-badge">${j}</span>`).join('');

    return `
    <div class="result-card">
      <div class="result-header">
        <span class="result-emoji">🎓</span>
        <div>
          <h3>${degree}</h3>
          <p class="spec-label">Specialization: <strong>${spec}</strong></p>
        </div>
      </div>

      <div class="confidence-bar-wrap">
        <div class="conf-label">
          <span>ML Confidence</span>
          <span style="color:${color}; font-weight:700">${conf}%</span>
        </div>
        <div class="conf-track">
          <div class="conf-fill" style="width:${conf}%; background:${color};"></div>
        </div>
      </div>

      <div class="result-meta">
        <div class="meta-item">
          <span class="meta-icon">📊</span>
          <span>Your Score: <strong>${percentage}%</strong></span>
        </div>
        <div class="meta-item">
          <span class="meta-icon">🎯</span>
          <span>Interest: <strong>${interest}</strong></span>
        </div>
        <div class="meta-item">
          <span class="meta-icon">🤖</span>
          <span>Model: <strong>${model}</strong></span>
        </div>
      </div>

      <div class="jobs-section">
        <p class="jobs-label">💼 Career Paths</p>
        <div class="job-badges">${jobBadges}</div>
      </div>

      <a href="${url}" target="_blank" class="course-btn">
        📚 Start Learning – Recommended Course →
      </a>
    </div>
  `;
}

function showResult(type, msg) {
    const el = document.getElementById('result');
    if (!el) return;
    if (type === 'error') {
        el.innerHTML = `<div class="error-msg">${msg}</div>`;
    } else {
        el.innerHTML = `<div class="loading-msg">${msg}</div>`;
    }
}

/* ──────────────────────────────────────────
   SAVE PROFILE TO DATABASE
────────────────────────────────────────── */
async function saveProfile(percentage, interest, degree) {
    const userID = sessionStorage.getItem('userID');
    if (!userID) return;
    try {
        await fetch('/api/profile', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userID, percentage, interest, recommendedDegree: degree })
        });
    } catch (_) { /* non-critical */ }
}

/* ──────────────────────────────────────────
   LOCAL PREDICTION HISTORY
────────────────────────────────────────── */
function saveHistory(entry) {
    const history = JSON.parse(localStorage.getItem('cc_history') || '[]');
    history.unshift({ ...entry, date: new Date().toLocaleString() });
    localStorage.setItem('cc_history', JSON.stringify(history.slice(0, 10)));
    renderHistory();
}

function renderHistory() {
    const el = document.getElementById('historyList');
    if (!el) return;
    const history = JSON.parse(localStorage.getItem('cc_history') || '[]');
    if (!history.length) {
        el.innerHTML = '<p class="no-history">No predictions yet. Try the Career Path tool!</p>';
        return;
    }
    el.innerHTML = history.map(h => `
    <div class="history-item">
      <div class="history-left">
        <strong>${h.degree}</strong>
        <span>${h.interest} · ${h.percentage}%</span>
      </div>
      <div class="history-right">
        <span class="hist-conf">${parseFloat(h.confidence).toFixed(0)}%</span>
        <span class="hist-date">${h.date}</span>
      </div>
    </div>
  `).join('');
}

/* ──────────────────────────────────────────
   LOGOUT
────────────────────────────────────────── */
function logout() {
    sessionStorage.clear();
    window.location.href = 'index.html';
}

/* ──────────────────────────────────────────
   INIT
────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
    // Dashboard page
    if (document.getElementById('dashboardPage')) {
        // Guard: redirect to login if not authenticated
        if (!sessionStorage.getItem('userEmail')) {
            window.location.href = 'index.html';
            return;
        }
        initDashboard();
    }

    // Close trends modal when clicking outside
    const modal = document.getElementById('trendsModal');
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeTrends();
        });
    }
});