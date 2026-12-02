import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { byId, catalog } from './queries.js';
import { runQuery, runRaw, buildSchemaDigest, getSchemaDigest, hasDb, getSchemaInfo, getSample } from './db.js';
import { GROUPS } from './entities.js';

const app = express();
app.disable('x-powered-by');
app.use(express.static(path.join(path.dirname(fileURLToPath(import.meta.url)), '../public')));
app.use(express.json({ limit: '8kb' })); // for the /api/ask POST body

// ── Config ─────────────────────────────────────────────────────────────────
app.get('/api/config', (_req, res) => res.json({
  dbConnected: hasDb(),
  powerBiEmbedUrl: process.env.POWER_BI_EMBED_URL || null,
  llmEnabled: !!(process.env.LLM_API_KEY && process.env.LLM_BASE_URL && process.env.LLM_MODEL),
}));

// ── Query catalog ──────────────────────────────────────────────────────────
app.get('/api/queries', (_req, res) => res.json(catalog()));

app.get('/api/queries/:id/run', async (req, res) => {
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

app.get('/api/entities', async (_req, res) => {
  try {
    const info = await getSchemaInfo();
    if (!info) return res.status(503).json({ error: 'No database connected.' });
    res.json({ entities: buildEntities(info), tables: info });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not read the schema.' });
  }
});

app.get('/api/tables/:name/sample', async (req, res) => {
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
app.post('/api/ask', async (req, res) => {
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

// ── Boot ───────────────────────────────────────────────────────────────────
const port = process.env.PORT || 3000;
app.listen(port, async () => {
  console.log(`Meridian running on http://localhost:${port}`);
  try {
    await buildSchemaDigest();
    console.log('Schema digest built successfully.');
  } catch (e) {
    console.warn('Could not build schema digest (no DB connected). LLM features unavailable.');
  }
});