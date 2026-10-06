import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { byId, catalog } from './queries.js';
import { runQuery } from './db.js';

const app = express();
app.disable('x-powered-by');
app.use(express.static(path.join(path.dirname(fileURLToPath(import.meta.url)), '../public')));

app.get('/api/config', (_req, res) => res.json({ powerBiEmbedUrl: process.env.POWER_BI_EMBED_URL || null }));
app.get('/api/queries', (_req, res) => res.json(catalog()));

app.get('/api/queries/:id/run', async (req, res) => {
  const q = byId(req.params.id);
  if (!q) return res.status(404).json({ error: 'Unknown query.' });
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 25, 1), 100);
  try {
    res.json({ id: q.id, ...(await runQuery(q, limit)) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'The query could not be completed.' }); // internals never leave the server
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Meridian running on http://localhost:${port}`));
