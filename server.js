const express = require('express');
const crypto = require('crypto');
const path = require('path');
const db = require('./db');
require('./seed')(db);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '300kb' }));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});

// ---------- secrets / admin bootstrap ----------
const SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
if (!process.env.SESSION_SECRET) console.warn('[warn] SESSION_SECRET not set - sessions reset on restart. Set it in Render.');
const IS_PROD = process.env.NODE_ENV === 'production';

const sha = (s) => crypto.createHash('sha256').update(String(s).trim()).digest('hex');
function hashPw(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  return salt + ':' + crypto.scryptSync(pw, salt, 64).toString('hex');
}
function checkPw(pw, stored) {
  const [salt, hash] = stored.split(':');
  const h = crypto.scryptSync(pw, salt, 64);
  const b = Buffer.from(hash, 'hex');
  return b.length === h.length && crypto.timingSafeEqual(h, b);
}

if (!db.prepare('SELECT 1 FROM admins LIMIT 1').get()) {
  const u = process.env.ADMIN_USER || 'admin';
  let p = process.env.ADMIN_PASS;
  if (!p) { p = crypto.randomBytes(9).toString('base64url'); console.log(`\n[ADMIN CREATED] username: ${u}  password: ${p}  (change it in the admin panel; set ADMIN_PASS env to choose your own)\n`); }
  db.prepare('INSERT INTO admins (username,pass_hash) VALUES (?,?)').run(u, hashPw(p));
}

// ---------- tokens (HMAC signed cookies) ----------
function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return body + '.' + crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
}
function verify(tok) {
  if (!tok || !tok.includes('.')) return null;
  const [body, sig] = tok.split('.');
  const exp = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  if (sig.length !== exp.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(exp))) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString());
    return p.exp > Date.now() ? p : null;
  } catch { return null; }
}
function cookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach((c) => { const i = c.indexOf('='); if (i > 0) out[c.slice(0, i).trim()] = decodeURIComponent(c.slice(i + 1).trim()); });
  return out;
}
function setCookie(res, name, val, days) {
  res.append('Set-Cookie', `${name}=${encodeURIComponent(val)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${days * 86400}${IS_PROD ? '; Secure' : ''}`);
}
const clearCookie = (res, name) => res.append('Set-Cookie', `${name}=; Path=/; HttpOnly; Max-Age=0`);

// ---------- rate limit ----------
const hits = new Map();
function limit(max, windowMs) {
  return (req, res, next) => {
    const k = req.ip + req.path; const now = Date.now();
    const arr = (hits.get(k) || []).filter((t) => now - t < windowMs);
    if (arr.length >= max) return res.status(429).json({ error: 'Too many attempts. Slow down.' });
    arr.push(now); hits.set(k, arr); next();
  };
}
setInterval(() => hits.clear(), 3600e3).unref();

// ---------- auth middleware ----------
function userAuth(req, res, next) {
  const p = verify(cookies(req).nca_u);
  const u = p && db.prepare('SELECT * FROM users WHERE id=?').get(p.id);
  if (!u) return res.status(401).json({ error: 'Please log in.' });
  req.user = u; next();
}
function adminAuth(req, res, next) {
  const p = verify(cookies(req).nca_a);
  const a = p && p.admin && db.prepare('SELECT * FROM admins WHERE id=?').get(p.id);
  if (!a) return res.status(401).json({ error: 'Admin login required.' });
  req.admin = a; next();
}

const publicUser = (u) => ({ id: u.id, username: u.username, track: u.track, country: u.country, points: u.points, streak: u.streak, best_streak: u.best_streak, created_at: u.created_at });
const award = (uid, pts) => db.prepare('UPDATE users SET points = points + ? WHERE id=?').run(pts, uid);
const today = () => new Date().toISOString().slice(0, 10);
const TRACKS = ['phone', 'pc', 'both'];
const trackFilter = (track) => (track === 'both' ? ['phone', 'pc', 'both'] : [track, 'both']);

// ================= USER AUTH =================
app.post('/api/register', limit(10, 3600e3), (req, res) => {
  const { username, password, email = '', track = 'both', country = '' } = req.body || {};
  if (!/^[A-Za-z0-9_]{3,20}$/.test(username || '')) return res.status(400).json({ error: 'Username: 3-20 letters, numbers, underscore.' });
  if (!password || password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  if (!TRACKS.includes(track)) return res.status(400).json({ error: 'Invalid track.' });
  if (db.prepare('SELECT 1 FROM users WHERE username=?').get(username)) return res.status(409).json({ error: 'Username taken.' });
  const r = db.prepare('INSERT INTO users (username,email,pass_hash,track,country) VALUES (?,?,?,?,?)').run(username, String(email).slice(0, 100), hashPw(password), track, String(country).slice(0, 40));
  setCookie(res, 'nca_u', sign({ id: Number(r.lastInsertRowid), exp: Date.now() + 30 * 864e5 }), 30);
  res.json({ ok: true });
});
app.post('/api/login', limit(15, 600e3), (req, res) => {
  const { username, password, track } = req.body || {};
  const u = db.prepare('SELECT * FROM users WHERE username=?').get(username || '');
  if (!u || !checkPw(password || '', u.pass_hash)) return res.status(401).json({ error: 'Wrong username or password.' });
  if (TRACKS.includes(track) && track !== u.track) db.prepare('UPDATE users SET track=? WHERE id=?').run(track, u.id);
  setCookie(res, 'nca_u', sign({ id: u.id, exp: Date.now() + 30 * 864e5 }), 30);
  res.json({ ok: true });
});
app.post('/api/logout', (req, res) => { clearCookie(res, 'nca_u'); res.json({ ok: true }); });
app.get('/api/me', userAuth, (req, res) => {
  const rank = db.prepare('SELECT COUNT(*)+1 r FROM users WHERE points > ?').get(req.user.points).r;
  const done = db.prepare('SELECT kind, COUNT(*) c FROM progress WHERE user_id=? GROUP BY kind').all(req.user.id);
  res.json({ ...publicUser(req.user), rank, done, checkedInToday: !!db.prepare('SELECT 1 FROM attendance WHERE user_id=? AND day=?').get(req.user.id, today()) });
});
app.post('/api/me/track', userAuth, (req, res) => {
  if (!TRACKS.includes(req.body.track)) return res.status(400).json({ error: 'Invalid track.' });
  db.prepare('UPDATE users SET track=? WHERE id=?').run(req.body.track, req.user.id); res.json({ ok: true });
});
app.post('/api/me/password', userAuth, limit(10, 600e3), (req, res) => {
  const { current, next } = req.body || {};
  if (!checkPw(current || '', req.user.pass_hash)) return res.status(403).json({ error: 'Current password wrong.' });
  if (!next || next.length < 8) return res.status(400).json({ error: 'New password min 8 chars.' });
  db.prepare('UPDATE users SET pass_hash=? WHERE id=?').run(hashPw(next), req.user.id); res.json({ ok: true });
});

// ================= LEARNING =================
app.get('/api/levels', userAuth, (req, res) => {
  const plats = trackFilter(req.user.track);
  const ph = plats.map(() => '?').join(',');
  const levels = db.prepare('SELECT * FROM levels WHERE published=1 ORDER BY num').all();
  const prog = db.prepare('SELECT kind, ref_id FROM progress WHERE user_id=?').all(req.user.id);
  const has = (k, id) => prog.some((p) => p.kind === k && p.ref_id === id);
  res.json(levels.map((l) => {
    const modules = db.prepare(`SELECT id,platform,kind,title,points FROM modules WHERE level_id=? AND published=1 AND platform IN (${ph}) ORDER BY position,id`).all(l.id, ...plats).map((m) => ({ ...m, done: has('module', m.id) }));
    const challenges = db.prepare(`SELECT id,platform,title,points,weekly FROM challenges WHERE level_id=? AND published=1 AND platform IN (${ph}) ORDER BY id`).all(l.id, ...plats).map((c) => ({ ...c, done: has('challenge', c.id) }));
    const quizzes = db.prepare("SELECT id,title FROM quizzes WHERE level_id=? AND kind='quiz' AND published=1").all(l.id).map((q) => ({ ...q, done: has('quiz', q.id) }));
    return { ...l, modules, challenges, quizzes };
  }));
});
app.get('/api/modules/:id', userAuth, (req, res) => {
  const m = db.prepare('SELECT * FROM modules WHERE id=? AND published=1').get(req.params.id);
  if (!m) return res.status(404).json({ error: 'Not found' });
  m.done = !!db.prepare("SELECT 1 FROM progress WHERE user_id=? AND kind='module' AND ref_id=?").get(req.user.id, m.id);
  res.json(m);
});
app.post('/api/modules/:id/complete', userAuth, (req, res) => {
  const m = db.prepare('SELECT * FROM modules WHERE id=?').get(req.params.id);
  if (!m) return res.status(404).json({ error: 'Not found' });
  const r = db.prepare("INSERT OR IGNORE INTO progress (user_id,kind,ref_id,score) VALUES (?,'module',?,?)").run(req.user.id, m.id, m.points);
  if (r.changes) award(req.user.id, m.points);
  res.json({ ok: true, awarded: r.changes ? m.points : 0 });
});
app.get('/api/challenges/:id', userAuth, (req, res) => {
  const c = db.prepare('SELECT id,level_id,platform,title,description,hint,points,weekly FROM challenges WHERE id=? AND published=1').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Not found' });
  c.done = !!db.prepare("SELECT 1 FROM progress WHERE user_id=? AND kind='challenge' AND ref_id=?").get(req.user.id, c.id);
  res.json(c);
});
app.get('/api/weekly', userAuth, (req, res) => {
  res.json(db.prepare('SELECT id,title,points,level_id FROM challenges WHERE weekly=1 AND published=1').all());
});
app.post('/api/challenges/:id/submit', userAuth, limit(40, 600e3), (req, res) => {
  const c = db.prepare('SELECT * FROM challenges WHERE id=?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Not found' });
  const ok = crypto.timingSafeEqual(Buffer.from(sha(req.body.flag || '')), Buffer.from(c.flag_hash));
  if (!ok) return res.json({ correct: false });
  const r = db.prepare("INSERT OR IGNORE INTO progress (user_id,kind,ref_id,score) VALUES (?,'challenge',?,?)").run(req.user.id, c.id, c.points);
  if (r.changes) award(req.user.id, c.points);
  res.json({ correct: true, awarded: r.changes ? c.points : 0 });
});

// quizzes & assessments
function quizWindowOpen(q) {
  const now = Date.now();
  return (!q.starts_at || now >= Date.parse(q.starts_at)) && (!q.ends_at || now <= Date.parse(q.ends_at));
}
app.get('/api/assessments', userAuth, (req, res) => {
  const rows = db.prepare("SELECT id,kind,title,starts_at,ends_at,points_each FROM quizzes WHERE kind IN ('weekly','monthly') AND published=1 ORDER BY ends_at DESC").all();
  res.json(rows.map((q) => {
    const p = db.prepare("SELECT score FROM progress WHERE user_id=? AND kind='quiz' AND ref_id=?").get(req.user.id, q.id);
    return { ...q, open: quizWindowOpen(q), taken: !!p, score: p ? p.score : null };
  }));
});
app.get('/api/quizzes/:id', userAuth, (req, res) => {
  const q = db.prepare('SELECT * FROM quizzes WHERE id=? AND published=1').get(req.params.id);
  if (!q) return res.status(404).json({ error: 'Not found' });
  if (q.kind !== 'quiz' && !quizWindowOpen(q)) return res.status(403).json({ error: 'This assessment is not open right now.' });
  if (q.kind !== 'quiz' && db.prepare("SELECT 1 FROM progress WHERE user_id=? AND kind='quiz' AND ref_id=?").get(req.user.id, q.id)) return res.status(403).json({ error: 'You already took this assessment.' });
  const qs = db.prepare('SELECT id,prompt,options FROM questions WHERE quiz_id=?').all(q.id).map((x) => ({ ...x, options: JSON.parse(x.options) }));
  res.json({ ...q, questions: qs });
});
app.post('/api/quizzes/:id/submit', userAuth, (req, res) => {
  const q = db.prepare('SELECT * FROM quizzes WHERE id=? AND published=1').get(req.params.id);
  if (!q) return res.status(404).json({ error: 'Not found' });
  const prev = db.prepare("SELECT score FROM progress WHERE user_id=? AND kind='quiz' AND ref_id=?").get(req.user.id, q.id);
  if (q.kind !== 'quiz') {
    if (!quizWindowOpen(q)) return res.status(403).json({ error: 'Assessment closed.' });
    if (prev) return res.status(403).json({ error: 'Already taken.' });
  }
  const qs = db.prepare('SELECT * FROM questions WHERE quiz_id=?').all(q.id);
  const answers = req.body.answers || {};
  let correct = 0; const review = [];
  for (const x of qs) {
    const ok = Number(answers[x.id]) === x.answer; if (ok) correct++;
    review.push({ id: x.id, correct: ok, answer: x.answer, explain: x.explain });
  }
  const score = correct * q.points_each;
  const gain = Math.max(0, score - (prev ? prev.score : 0));
  db.prepare("INSERT INTO progress (user_id,kind,ref_id,score) VALUES (?,'quiz',?,?) ON CONFLICT(user_id,kind,ref_id) DO UPDATE SET score=MAX(score,excluded.score)").run(req.user.id, q.id, score);
  if (gain) award(req.user.id, gain);
  res.json({ correct, total: qs.length, score, awarded: gain, review });
});

app.get('/api/labs', userAuth, (req, res) => {
  res.json(db.prepare('SELECT l.id,l.title,l.url,l.description,l.difficulty,lv.num level_num FROM labs l LEFT JOIN levels lv ON lv.id=l.level_id WHERE l.published=1 ORDER BY lv.num,l.id').all());
});
app.get('/api/announcements', (req, res) => res.json(db.prepare('SELECT * FROM announcements ORDER BY id DESC LIMIT 10').all()));

// attendance
app.post('/api/checkin', userAuth, (req, res) => {
  const d = today();
  const r = db.prepare('INSERT OR IGNORE INTO attendance (user_id,day) VALUES (?,?)').run(req.user.id, d);
  if (!r.changes) return res.json({ already: true, streak: req.user.streak });
  const y = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  const streak = req.user.last_checkin === y ? req.user.streak + 1 : 1;
  const bonus = 5 + Math.min(streak, 30);
  db.prepare('UPDATE users SET streak=?, best_streak=MAX(best_streak,?), last_checkin=? WHERE id=?').run(streak, streak, d, req.user.id);
  award(req.user.id, bonus);
  res.json({ ok: true, streak, awarded: bonus });
});
app.get('/api/attendance', userAuth, (req, res) => {
  res.json(db.prepare('SELECT day FROM attendance WHERE user_id=? ORDER BY day DESC LIMIT 60').all(req.user.id).map((r) => r.day));
});

// leaderboard
app.get('/api/leaderboard', userAuth, (req, res) => {
  const country = (req.query.country || '').trim();
  const rows = country
    ? db.prepare('SELECT id,username,country,points,streak FROM users WHERE country=? COLLATE NOCASE ORDER BY points DESC, id LIMIT 100').all(country)
    : db.prepare('SELECT id,username,country,points,streak FROM users ORDER BY points DESC, id LIMIT 100').all();
  res.json(rows.map((r, i) => ({ ...r, rank: i + 1 })));
});

// ================= SOCIAL =================
app.get('/api/users/search', userAuth, (req, res) => {
  const q = String(req.query.q || '').replace(/[%_]/g, '').slice(0, 20);
  if (q.length < 2) return res.json([]);
  res.json(db.prepare('SELECT id,username,country,points FROM users WHERE username LIKE ? AND id != ? LIMIT 15').all(q + '%', req.user.id));
});
app.post('/api/friends/request', userAuth, (req, res) => {
  const t = db.prepare('SELECT id FROM users WHERE username=?').get(req.body.username || '');
  if (!t || t.id === req.user.id) return res.status(404).json({ error: 'User not found.' });
  const ex = db.prepare('SELECT * FROM friends WHERE (from_id=? AND to_id=?) OR (from_id=? AND to_id=?)').get(req.user.id, t.id, t.id, req.user.id);
  if (ex) return res.status(409).json({ error: ex.status === 'accepted' ? 'Already friends.' : 'Request already exists.' });
  db.prepare('INSERT INTO friends (from_id,to_id) VALUES (?,?)').run(req.user.id, t.id);
  res.json({ ok: true });
});
app.get('/api/friends', userAuth, (req, res) => {
  const id = req.user.id;
  const friends = db.prepare(`SELECT u.id,u.username,u.points,u.country FROM friends f JOIN users u ON u.id = CASE WHEN f.from_id=? THEN f.to_id ELSE f.from_id END WHERE (f.from_id=? OR f.to_id=?) AND f.status='accepted'`).all(id, id, id);
  const incoming = db.prepare("SELECT f.id request_id,u.id,u.username,u.points FROM friends f JOIN users u ON u.id=f.from_id WHERE f.to_id=? AND f.status='pending'").all(id);
  const outgoing = db.prepare("SELECT u.username FROM friends f JOIN users u ON u.id=f.to_id WHERE f.from_id=? AND f.status='pending'").all(id);
  res.json({ friends, incoming, outgoing });
});
app.post('/api/friends/:rid/:action', userAuth, (req, res) => {
  const f = db.prepare("SELECT * FROM friends WHERE id=? AND to_id=? AND status='pending'").get(req.params.rid, req.user.id);
  if (!f) return res.status(404).json({ error: 'Request not found.' });
  if (req.params.action === 'accept') db.prepare("UPDATE friends SET status='accepted' WHERE id=?").run(f.id);
  else db.prepare('DELETE FROM friends WHERE id=?').run(f.id);
  res.json({ ok: true });
});
function areFriends(a, b) {
  return !!db.prepare("SELECT 1 FROM friends WHERE status='accepted' AND ((from_id=? AND to_id=?) OR (from_id=? AND to_id=?))").get(a, b, b, a);
}
app.get('/api/messages/:uid', userAuth, (req, res) => {
  const o = Number(req.params.uid);
  if (!areFriends(req.user.id, o)) return res.status(403).json({ error: 'Only friends can chat.' });
  const after = Number(req.query.after || 0);
  res.json(db.prepare('SELECT id,from_id,body,created_at FROM messages WHERE id>? AND ((from_id=? AND to_id=?) OR (from_id=? AND to_id=?)) ORDER BY id DESC LIMIT 200').all(after, req.user.id, o, o, req.user.id).reverse());
});
app.post('/api/messages/:uid', userAuth, limit(60, 60e3), (req, res) => {
  const o = Number(req.params.uid); const body = String(req.body.body || '').trim().slice(0, 1000);
  if (!body) return res.status(400).json({ error: 'Empty message.' });
  if (!areFriends(req.user.id, o)) return res.status(403).json({ error: 'Only friends can chat.' });
  db.prepare('INSERT INTO messages (from_id,to_id,body) VALUES (?,?,?)').run(req.user.id, o, body);
  res.json({ ok: true });
});

// ================= ADMIN =================
app.post('/api/admin/login', limit(8, 600e3), (req, res) => {
  const a = db.prepare('SELECT * FROM admins WHERE username=?').get((req.body || {}).username || '');
  if (!a || !checkPw((req.body || {}).password || '', a.pass_hash)) return res.status(401).json({ error: 'Invalid admin credentials.' });
  setCookie(res, 'nca_a', sign({ id: a.id, admin: true, exp: Date.now() + 8 * 3600e3 }), 1);
  res.json({ ok: true });
});
app.post('/api/admin/logout', (req, res) => { clearCookie(res, 'nca_a'); res.json({ ok: true }); });
app.get('/api/admin/me', adminAuth, (req, res) => res.json({ username: req.admin.username }));
app.post('/api/admin/password', adminAuth, limit(10, 600e3), (req, res) => {
  const { current, next, username } = req.body || {};
  if (!checkPw(current || '', req.admin.pass_hash)) return res.status(403).json({ error: 'Current password wrong.' });
  if (!next || next.length < 10) return res.status(400).json({ error: 'New admin password: min 10 chars.' });
  db.prepare('UPDATE admins SET pass_hash=?, username=COALESCE(?,username) WHERE id=?').run(hashPw(next), username || null, req.admin.id);
  res.json({ ok: true });
});
app.get('/api/admin/stats', adminAuth, (req, res) => {
  const c = (t) => db.prepare(`SELECT COUNT(*) c FROM ${t}`).get().c;
  res.json({ users: c('users'), levels: c('levels'), modules: c('modules'), challenges: c('challenges'), quizzes: c('quizzes'), labs: c('labs'), messages: c('messages'),
    today_active: db.prepare('SELECT COUNT(*) c FROM attendance WHERE day=?').get(today()).c,
    by_track: db.prepare('SELECT track, COUNT(*) c FROM users GROUP BY track').all() });
});
app.get('/api/admin/users', adminAuth, (req, res) => {
  res.json(db.prepare('SELECT id,username,email,track,country,points,streak,created_at FROM users ORDER BY id DESC LIMIT 500').all());
});
app.delete('/api/admin/users/:id', adminAuth, (req, res) => { db.prepare('DELETE FROM users WHERE id=?').run(req.params.id); res.json({ ok: true }); });
app.post('/api/admin/users/:id/reset', adminAuth, (req, res) => {
  const np = (req.body || {}).password; if (!np || np.length < 8) return res.status(400).json({ error: 'Min 8 chars.' });
  db.prepare('UPDATE users SET pass_hash=? WHERE id=?').run(hashPw(np), req.params.id); res.json({ ok: true });
});
app.get('/api/admin/results', adminAuth, (req, res) => {
  res.json(db.prepare("SELECT p.ref_id quiz_id, q.title, q.kind, u.username, p.score, p.done_at FROM progress p JOIN quizzes q ON q.id=p.ref_id JOIN users u ON u.id=p.user_id WHERE p.kind='quiz' ORDER BY p.done_at DESC LIMIT 300").all());
});

// generic CRUD for content tables
const TABLES = {
  levels: ['num', 'title', 'summary', 'published'],
  modules: ['level_id', 'platform', 'kind', 'title', 'body', 'points', 'position', 'published'],
  challenges: ['level_id', 'platform', 'title', 'description', 'hint', 'points', 'weekly', 'published'],
  quizzes: ['level_id', 'kind', 'title', 'starts_at', 'ends_at', 'points_each', 'published'],
  questions: ['quiz_id', 'prompt', 'options', 'answer', 'explain'],
  labs: ['level_id', 'title', 'url', 'description', 'difficulty', 'published'],
  announcements: ['title', 'body'],
};
function pick(table, body) {
  const out = {};
  for (const k of TABLES[table]) if (body[k] !== undefined) out[k] = Array.isArray(body[k]) ? JSON.stringify(body[k]) : body[k];
  return out;
}
app.get('/api/admin/:table', adminAuth, (req, res, next) => {
  const t = req.params.table; if (!TABLES[t]) return next();
  const where = req.query.parent ? ` WHERE ${t === 'questions' ? 'quiz_id' : 'level_id'}=${Number(req.query.parent)}` : '';
  res.json(db.prepare(`SELECT * FROM ${t}${where} ORDER BY id DESC LIMIT 1000`).all());
});
app.post('/api/admin/:table', adminAuth, (req, res, next) => {
  const t = req.params.table; if (!TABLES[t]) return next();
  const d = pick(t, req.body || {});
  if (t === 'challenges') {
    if (!req.body.flag) return res.status(400).json({ error: 'Flag required.' });
    d.flag_hash = sha(req.body.flag);
  }
  try {
    const keys = Object.keys(d);
    const r = db.prepare(`INSERT INTO ${t} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`).run(...Object.values(d));
    res.json({ ok: true, id: Number(r.lastInsertRowid) });
  } catch (e) { res.status(400).json({ error: e.message }); }
});
app.put('/api/admin/:table/:id', adminAuth, (req, res, next) => {
  const t = req.params.table; if (!TABLES[t]) return next();
  const d = pick(t, req.body || {});
  if (t === 'challenges' && req.body.flag) d.flag_hash = sha(req.body.flag);
  const keys = Object.keys(d); if (!keys.length) return res.status(400).json({ error: 'Nothing to update.' });
  try {
    db.prepare(`UPDATE ${t} SET ${keys.map((k) => k + '=?').join(',')} WHERE id=?`).run(...Object.values(d), req.params.id);
    res.json({ ok: true });
  } catch (e) { res.status(400).json({ error: e.message }); }
});
app.delete('/api/admin/:table/:id', adminAuth, (req, res, next) => {
  const t = req.params.table; if (!TABLES[t]) return next();
  db.prepare(`DELETE FROM ${t} WHERE id=?`).run(req.params.id); res.json({ ok: true });
});

app.get('/healthz', (req, res) => res.send('ok'));
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
app.use(express.static(path.join(__dirname, 'public')));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Nighters Cyber Academy running on :' + PORT));
