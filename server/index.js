import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { byId, catalog } from './queries.js';
import { runQuery, runRaw, buildSchemaDigest, getSchemaDigest } from './db.js';

const app = express();
app.disable('x-powered-by');
app.use(express.static(path.join(path.dirname(fileURLToPath(import.meta.url)), '../public')));
app.use(express.json({ limit: '8kb' })); // for the /api/ask POST body

// ── Config ─────────────────────────────────────────────────────────────────
app.get('/api/config', (_req, res) => res.json({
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
    // Step 1: text-to-SQL
    const sqlResp = await fetch(`${process.env.LLM_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${process.env.LLM_API_KEY}` },
      body: JSON.stringify({
        model: process.env.LLM_MODEL,
        temperature: 0,
        max_tokens: 500,
        messages: [
          { role: 'system', content: `You are a PostgreSQL query generator. The database has these tables:\n\n${schema}\n\nReturn ONLY a single SELECT or WITH (CTE) statement—no markdown, no explanation, no INSERT/UPDATE/DELETE/DROP. Use double quotes around "User" (reserved word). The result must be one line or valid SQL. Limit rows to at most 25.` },
          { role: 'user', content: question.trim() }
        ]
      })
    });
    const sqlData = await sqlResp.json();
    if (!sqlResp.ok || !sqlData.choices?.[0]?.message?.content)
      return res.status(502).json({ error: 'LLM did not return a response.', raw: sqlData });
    let sql = sqlData.choices[0].message.content.trim().replace(/```[a-z]*\n?/g, '').replace(/```/g, '').trim();

    // Guardrail: only SELECT / WITH
    const normalized = sql.toUpperCase().replace(/\s+/g, ' ').trim();
    if (!/^(SELECT|WITH)\b/.test(normalized))
      return res.status(422).json({ error: 'The generated statement is not a SELECT query.', sql });

    // Step 2: execute (with retry on error)
    let result;
    try {
      result = await runRaw(sql);
    } catch (dbErr) {
      // One retry: send the error to the LLM
      const retryResp = await fetch(`${process.env.LLM_BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${process.env.LLM_API_KEY}` },
        body: JSON.stringify({
          model: process.env.LLM_MODEL,
          temperature: 0,
          max_tokens: 500,
          messages: [
            { role: 'system', content: `Fix this PostgreSQL error. Tables:\n\n${schema}` },
            { role: 'user', content: question.trim() },
            { role: 'assistant', content: sql },
            { role: 'user', content: `Error: ${dbErr.message}. Fix the SQL.` }
          ]
        })
      });
      const retryData = await retryResp.json();
      if (!retryResp.ok || !retryData.choices?.[0]?.message?.content)
        return res.status(502).json({ error: 'Query failed and retry also did not return a response.', sql, dbError: dbErr.message });
      sql = retryData.choices[0].message.content.trim().replace(/```[a-z]*\n?/g, '').replace(/```/g, '').trim();
      result = await runRaw(sql);
    }

    // Step 3: sql-to-text
    const explainResp = await fetch(`${process.env.LLM_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${process.env.LLM_API_KEY}` },
      body: JSON.stringify({
        model: process.env.LLM_MODEL,
        temperature: 0.3,
        max_tokens: 300,
        messages: [
          { role: 'system', content: 'You summarize SQL query results in clear, plain English. Keep it 1–3 sentences. If the result is empty, say "No matching records were found." Do not mention SQL or tables.' },
          { role: 'user', content: `Question: ${question.trim()}\n\nResult (${result.rows.length} rows): ${JSON.stringify(result.rows.slice(0, 10))}` }
        ]
      })
    });
    const explData = await explainResp.json();
    const answer = explData.choices?.[0]?.message?.content || '(No explanation generated)';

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
