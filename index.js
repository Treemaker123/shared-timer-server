/**
 * Shared Timer + Note backend
 *
 * Endpoints:
 *   POST /pair/create   { userId }                → { success, pairId, code }
 *   POST /pair/join     { userId, code }           → { success, pairId, code }
 *   GET  /timer/:pairId                            → SharedTimer JSON
 *   PUT  /timer/:pairId  { ...timer }              → saved timer JSON
 *   GET  /note/:pairId                             → Note JSON
 *   PUT  /note/:pairId   { ...note }               → saved note JSON
 *
 * Data is stored in-memory (resets on restart).
 * For persistence, swap the Maps below with a database (e.g. free PostgreSQL on Render).
 */

const express = require('express');
const cors = require('cors');
const crypto = require('crypto');

const app = express();
app.use(cors());
app.use(express.json());

// ── In-memory stores ──
const pairs  = new Map();   // code  → { pairId, userA, userB }
const timers = new Map();   // pairId → timer object
const notes  = new Map();   // pairId → note object

// ── Helpers ──
function genCode() {
    return crypto.randomInt(100000, 999999).toString();
}
function genId() {
    return crypto.randomUUID().substring(0, 12);
}

// ══════════════ Pairing ══════════════

app.post('/pair/create', (req, res) => {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ success: false, message: 'userId required' });

    const code = genCode();
    const pairId = genId();
    pairs.set(code, { pairId, userA: userId, userB: null });

    // Initialise empty timer & note for this pair
    timers.set(pairId, {
        id: pairId,
        pairId,
        durationMs: 0,
        startTimestampUtc: 0,
        status: 'idle',
        lastModifiedBy: userId,
        version: 0,
        shared: true,
        alarmEnabled: true,
        startCountA: 0,
        startCountB: 0,
        resetCountA: 0,
        resetCountB: 0,
        _userA: userId   // remember who is "A"
    });
    notes.set(pairId, { id: 'shared', content: '', lastModified: Date.now() });

    console.log(`Pair created: code=${code} pairId=${pairId}`);
    res.json({ success: true, pairId, code });
});

app.post('/pair/join', (req, res) => {
    const { userId, code } = req.body;
    if (!userId || !code) return res.status(400).json({ success: false, message: 'userId and code required' });

    const pair = pairs.get(code);
    if (!pair) return res.status(404).json({ success: false, message: 'Invalid code' });
    if (pair.userB && pair.userB !== userId) {
        return res.status(409).json({ success: false, message: 'Pair already full' });
    }

    pair.userB = userId;

    // Mark userB in timer record too
    const timer = timers.get(pair.pairId);
    if (timer) timer._userB = userId;

    console.log(`User ${userId} joined pair ${pair.pairId}`);
    res.json({ success: true, pairId: pair.pairId, code });
});

// ══════════════ Timer ══════════════

app.get('/timer/:pairId', (req, res) => {
    const timer = timers.get(req.params.pairId);
    if (!timer) return res.status(404).json({ error: 'not found' });
    res.json(timer);
});

app.put('/timer/:pairId', (req, res) => {
    const pairId = req.params.pairId;
    const incoming = req.body;

    let existing = timers.get(pairId);
    if (!existing) {
        existing = { id: pairId, pairId, startCountA: 0, startCountB: 0, resetCountA: 0, resetCountB: 0 };
    }

    const userId = incoming.lastModifiedBy;
    const isUserA = (existing._userA === userId);

    // Track start/reset counts based on who triggered the action
    if (incoming.status === 'running' && existing.status !== 'running') {
        // This is a START action
        incoming.startTimestampUtc = Date.now();
        if (isUserA) {
            incoming.startCountA = (existing.startCountA || 0) + 1;
            incoming.startCountB = existing.startCountB || 0;
        } else {
            incoming.startCountA = existing.startCountA || 0;
            incoming.startCountB = (existing.startCountB || 0) + 1;
        }
        incoming.resetCountA = existing.resetCountA || 0;
        incoming.resetCountB = existing.resetCountB || 0;
    } else if (incoming.status === 'idle' && existing.status !== 'idle') {
        // This is a RESET action
        if (isUserA) {
            incoming.resetCountA = (existing.resetCountA || 0) + 1;
            incoming.resetCountB = existing.resetCountB || 0;
        } else {
            incoming.resetCountA = existing.resetCountA || 0;
            incoming.resetCountB = (existing.resetCountB || 0) + 1;
        }
        incoming.startCountA = existing.startCountA || 0;
        incoming.startCountB = existing.startCountB || 0;
    }

    const merged = {
        ...existing,
        ...incoming,
        pairId,
        version: (existing.version || 0) + 1,
        _userA: existing._userA,
        _userB: existing._userB
    };

    timers.set(pairId, merged);
    res.json(merged);
});

// ══════════════ Note ══════════════

app.get('/note/:pairId', (req, res) => {
    const note = notes.get(req.params.pairId);
    if (!note) return res.status(404).json({ error: 'not found' });
    res.json(note);
});

app.put('/note/:pairId', (req, res) => {
    const pairId = req.params.pairId;
    const incoming = req.body;
    incoming.lastModified = Date.now(); // server timestamp
    notes.set(pairId, incoming);
    res.json(incoming);
});

// ══════════════ Health ══════════════

app.get('/', (req, res) => {
    res.json({ status: 'ok', pairs: pairs.size, timers: timers.size, notes: notes.size });
});

// ── Start ──
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Shared-timer server listening on port ${PORT}`);
});
