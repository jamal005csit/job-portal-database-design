import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { byId, catalog } from './queries.js';
import { runQuery, runRaw, buildSchemaDigest, getSchemaDigest, checkConnection, getSchemaInfo, getSample } from './db.js';
import { GROUPS } from './entities.js';
import { mountAuthRoutes, getSession, requireAuth, allow, sameOrigin, canOpen, HOME, PAGE_ACCESS, ROLES, adminConfigured } from './auth.js';

const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public');
const ADMIN = ROLES.ADMIN, USER = ROLES.USER;

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY) app.set('trust proxy', process.env.TRUST_PROXY); // e.g. "1" behind Render/Heroku/nginx

// Basic hardening headers for every response
app.use((_req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin' });
  next();
});
app.use(express.json({ limit: '8kb' })); // for the login and /api/ask POST bodies

// ── Authentication (/api/auth/*) ───────────────────────────────────────────
mountAuthRoutes(app);

// Everything else under /api needs a valid server-side session; each route
// below then states which roles may use it. Responses are never cached.
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (req.path.startsWith('/auth/')) return next();
  requireAuth(req, res, next);
});
app.use('/api', sameOrigin); // POSTs must be same-origin JSON

// ── Pages ──────────────────────────────────────────────────────────────────
const noStore = res => res.set('Cache-Control', 'no-store');

// Entry point: send visitors to the login flow, signed-in people to their home page.
app.get('/', (req, res) => {
  const s = getSession(req);
  noStore(res);
  res.redirect(302, s ? `/${HOME[s.role]}` : '/login');
});

// Role selection + login forms (public). Already signed in → straight to the app.
app.get(['/login', '/login/admin', '/login/user'], (req, res) => {
  const s = getSession(req);
  noStore(res);
  if (s) return res.redirect(302, `/${HOME[s.role]}`);
  res.sendFile(path.join(PUBLIC_DIR, 'login.html'));
});

// App pages: the server checks the role before serving the app shell.
// A signed-in user who types an admin URL gets HTTP 403 (and an "Access denied" view).
app.get(Object.keys(PAGE_ACCESS).map(p => `/${p}`), (req, res) => {
  const s = getSession(req);
  noStore(res);
  if (!s) return res.redirect(302, '/login');
  const page = req.path.slice(1);
  res.status(canOpen(s.role, page) ? 200 : 403).sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

// The app shell and its script are only served to signed-in sessions.
app.get(['/index.html', '/app.js'], (req, res, next) => {
  const s = getSession(req);
  noStore(res);
  if (!s) return req.path === '/app.js' ? res.status(401).type('text/plain').send('Sign in required.') : res.redirect(302, '/login');
  if (req.path === '/index.html') return res.redirect(302, `/${HOME[s.role]}`);
  next();
});

app.use(express.static(PUBLIC_DIR, { index: false }));

// ── Config ─────────────────────────────────────────────────────────────────
app.get('/api/config', allow(ADMIN, USER), async (req, res) => res.json({
  dbConnected: await checkConnection(),
  powerBiEmbedUrl: getSession(req)?.role === ADMIN ? process.env.POWER_BI_EMBED_URL || null : null,
  llmEnabled: !!(process.env.LLM_API_KEY && process.env.LLM_BASE_URL && process.env.LLM_MODEL),
}));

// ── Query catalog ──────────────────────────────────────────────────────────
app.get('/api/queries', allow(ADMIN, USER), (_req, res) => res.json(catalog()));

app.get('/api/queries/:id/run', allow(ADMIN, USER), async (req, res) => {
  const q = byId(req.params.id);
  if (!q) return res.status(404).json({ error: 'Unknown query.' });
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 25, 1), 100);
  try {
    res.json({ id: q.id, ...(await runQuery(q, limit)) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'The query could not be completed.' });
  }
});

// ── Entities (live from Postgres) ──────────────────────────────────────────
const lc = s => s.toLowerCase();

function buildEntities(info) {
  const byLower = Object.fromEntries(Object.keys(info).map(k => [lc(k), k]));
  const used = new Set();
  const cards = [];
  for (const g of GROUPS) {
    const tables = g.tables.map(t => byLower[t]).filter(Boolean);
    if (!tables.length) continue;
    tables.forEach(t => used.add(t));
    const primary = byLower[g.primary] || tables[0];
    cards.push({ id: g.id, title: g.title, icon: g.icon, description: g.description,
      primary, records: info[primary].rows, tables });
  }
  const rest = Object.keys(info).filter(t => !used.has(t));
  if (rest.length) cards.push({ id: 'other', title: 'Other', icon: 'grid',
    description: 'Tables not part of another group.', primary: rest[0],
    records: info[rest[0]].rows, tables: rest });
  return cards;
}

app.get('/api/entities', allow(ADMIN), async (_req, res) => {
  try {
    const info = await getSchemaInfo();
    if (!info) return res.status(503).json({ error: 'No database connected.' });
    res.json({ entities: buildEntities(info), tables: info });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not read the schema.' });
  }
});

app.get('/api/tables/:name/sample', allow(ADMIN), async (req, res) => {
  try {
    const rows = await getSample(req.params.name);
    if (!rows) return res.status(404).json({ error: 'Unknown table.' });
    res.json({ rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not read sample rows.' });
  }
});

// ── LLM helpers ────────────────────────────────────────────────────────────
async function callLLM(messages, { temperature = 0, max_tokens = 500 } = {}) {
  const r = await fetch(`${process.env.LLM_BASE_URL.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.LLM_API_KEY}` },
    body: JSON.stringify({ model: process.env.LLM_MODEL, temperature, max_tokens, messages }),
  });
  const data = await r.json();
  const text = data.choices?.[0]?.message?.content;
  if (!r.ok || !text) throw new Error('LLM returned no content: ' + JSON.stringify(data).slice(0, 300));
  return text;
}

// Pull SQL out of a reply and reject anything that is not a single read-only query
function cleanSql(text) {
  const fenced = text.match(/```(?:sql)?\s*([\s\S]*?)```/i);
  let s = (fenced ? fenced[1] : text).trim();
  const start = s.search(/\b(with|select)\b/i);
  if (start === -1) throw new Error('No SELECT found in reply');
  s = s.slice(start).replace(/;+\s*$/, '').trim();
  if (s.includes(';')) throw new Error('Multiple statements are not allowed');
  if (/\b(insert|update|delete|drop|alter|truncate|grant|create|copy)\b/i.test(s))
    throw new Error('Write keywords are not allowed');
  return s;
}

// ── LLM: natural-language to SQL ───────────────────────────────────────────
app.post('/api/ask', allow(ADMIN, USER), async (req, res) => {
  const { question } = req.body || {};
  if (!question || typeof question !== 'string' || question.trim().length < 3)
    return res.status(400).json({ error: 'Please provide a question (≥3 characters).' });
  if (!process.env.LLM_API_KEY || !process.env.LLM_BASE_URL || !process.env.LLM_MODEL)
    return res.status(503).json({ error: 'LLM service is not configured.' });

  const schema = getSchemaDigest();
  if (!schema) return res.status(503).json({ error: 'Schema digest not available. Connect a database first.' });

  try {
    const system = `You are a PostgreSQL query generator. The database has these tables:\n\n${schema}\n
Return ONLY one SELECT or WITH statement inside a \`\`\`sql code block. No explanation.
Use double quotes around "User". Do NOT add a LIMIT clause; one is added for you.
Domain notes: "days to hire" = employment_contract.signed_at minus application.applied_at (in days), joined on application_id. Verify column names against the schema above.`;

    const messages = [
      { role: 'system', content: system },
      { role: 'user', content: question.trim() },
    ];

    let sql, result, lastErr;
    for (let attempt = 0; attempt < 3; attempt++) {
      const reply = await callLLM(messages);
      console.log(`LLM reply (attempt ${attempt + 1}):`, JSON.stringify(reply));
      try {
        sql = cleanSql(reply);
        result = await runRaw(sql);
        lastErr = null;
        break;
      } catch (e) {
        lastErr = e.message;
        messages.push({ role: 'assistant', content: reply });
        messages.push({ role: 'user', content: `That failed: ${e.message}\nReply with ONLY the corrected SQL in a \`\`\`sql block. No prose.` });
      }
    }
    if (lastErr) return res.status(422).json({ error: 'Could not build a valid query.', detail: lastErr, sql });

    const answer = await callLLM([
      { role: 'system', content: 'Answer in 1-3 plain-English sentences using ONLY the data given. If the result is empty, say "No matching records were found." Do not mention SQL or tables.' },
      { role: 'user', content: `Question: ${question.trim()}\n\nResult (${result.rows.length} rows): ${JSON.stringify(result.rows.slice(0, 10))}` },
    ], { temperature: 0.3, max_tokens: 300 });

    res.json({ question: question.trim(), sql, answer, rows: result.rows, ms: result.ms });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'LLM pipeline error.', detail: err.message });
  }
});

// Unknown API routes → JSON 404 (never fall through to HTML)
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }));

// ── Boot ───────────────────────────────────────────────────────────────────
const port = process.env.PORT || 3000;
app.listen(port, async () => {
  console.log(`JobPortal Database Explorer running on http://localhost:${port}`);
  if (!adminConfigured()) console.warn('ADMIN_USERNAME / ADMIN_PASSWORD are not set in .env — admin login is disabled.');
  try {
    await buildSchemaDigest();
    console.log('Schema digest built successfully.');
  } catch (e) {
    console.warn('Could not build schema digest (no DB connected). LLM features unavailable.');
  }
});