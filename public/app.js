const $ = (s, el = document) => el.querySelector(s);
const api = async path => {
  const r = await fetch('/api' + path);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body.error || 'Request failed.');
  return body;
};

/* ── Router ─────────────────────────────────────────── */
const routes = ['dashboard', 'explorer', 'soon'];
const loaded = {};
function route() {
  const name = routes.find(r => location.hash === `#/${r}`) || 'dashboard';
  for (const r of routes) $(`#view-${r}`).hidden = r !== name;
  document.querySelectorAll('[data-route]').forEach(a =>
    a.dataset.route === name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  document.body.classList.toggle('is-soon', name === 'soon');
  document.title = { dashboard: 'Meridian', explorer: 'Explorer · Meridian', soon: 'Coming Soon · Meridian' }[name];
  window.scrollTo(0, 0);
  if (!loaded[name]) { loaded[name] = true; ({ dashboard: initDashboard, explorer: initExplorer }[name] || (() => {}))(); }
}
addEventListener('hashchange', route);

/* ── Dashboard · Power BI embed ─────────────────────── */
async function initDashboard() {
  const stage = $('#bi');
  try {
    const { powerBiEmbedUrl } = await api('/config');
    if (!powerBiEmbedUrl) throw 0;
    const f = document.createElement('iframe');
    f.title = 'Power BI dashboard';
    f.allowFullscreen = true;
    f.referrerPolicy = 'no-referrer';
    f.src = powerBiEmbedUrl;
    f.onload = () => { f.classList.add('on'); $('#bi-loading').remove(); stage.setAttribute('aria-busy', 'false'); };
    stage.prepend(f);
  } catch {
    $('#bi-loading').remove(); $('#bi-empty').hidden = false; stage.setAttribute('aria-busy', 'false');
  }
}

/* ── Explorer ───────────────────────────────────────── */
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const KW = 'SELECT|FROM|WHERE|GROUP BY|ORDER BY|LIMIT|LEFT JOIN|JOIN|ON|AS|AND|OR|DESC|ASC|COUNT|SUM|AVG|ROUND|DISTINCT|INTERVAL|NOW|UNION ALL|HAVING';
const TOKEN = new RegExp(`(--.*$)|('[^']*')|(\\$\\d+)|\\b(${KW})\\b|\\b(\\d+(?:\\.\\d+)?)\\b`, 'gim');
const highlight = sql => esc(sql).replace(TOKEN, (m, c, s, p, k, n) =>
  `<span class="${c ? 'c' : s ? 's' : p ? 'p' : k ? 'k' : 'n'}">${m}</span>`);

const fmt = v => typeof v === 'number' ? v.toLocaleString(undefined, { maximumFractionDigits: 2 }) : String(v ?? '—');
let queries = [], active = null, token = 0;

async function initExplorer() {
  const lib = $('#library');
  try {
    queries = await api('/queries');
  } catch (e) { return show(`<p class="msg err">${esc(e.message)}</p>`); }
  lib.innerHTML = '';
  queries.forEach((q, i) => {
    const b = document.createElement('button');
    b.className = 'q'; b.role = 'tab'; b.dataset.id = q.id; b.tabIndex = i ? -1 : 0;
    b.setAttribute('aria-selected', 'false');
    b.innerHTML = `<b></b><span></span>`;
    b.firstChild.textContent = q.title; b.lastChild.textContent = q.description;
    b.onclick = () => select(q.id);
    lib.append(b);
  });
  lib.onkeydown = e => {
    const i = [...lib.children].indexOf(document.activeElement);
    const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (i < 0 || !d) return;
    e.preventDefault();
    const next = lib.children[(i + d + lib.children.length) % lib.children.length];
    next.focus(); select(next.dataset.id);
  };
}

const show = html => { $('#results').innerHTML = html; };

async function select(id) {
  if (id === active) return;
  active = id;
  const q = queries.find(x => x.id === id), my = ++token;
  document.querySelectorAll('.q').forEach(b => {
    const on = b.dataset.id === id;
    b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1;
  });
  $('#sql-pane').hidden = false;
  $('#sql-title').textContent = q.title;
  $('#sql-code').innerHTML = highlight(q.sql);
  show('<div class="load" role="status"><span class="sr">Running query</span><i></i><i></i><i></i><i></i></div>');
  try {
    const r = await api(`/queries/${id}/run`);
    if (my !== token) return; // a newer selection won
    render(r);
  } catch (e) {
    if (my !== token) return;
    show(`<p class="msg err" role="alert">${esc(e.message)}</p>`);
  }
}

function render({ rows, ms, source }) {
  if (!rows.length) return show('<p class="msg">This query returned no rows.</p>');
  const cols = Object.keys(rows[0]);
  const t = document.createElement('table');
  const head = t.createTHead().insertRow();
  cols.forEach(c => { const th = document.createElement('th'); th.scope = 'col'; th.textContent = c.replace(/_/g, ' ');
    if (typeof rows[0][c] === 'number') th.className = 'num'; head.append(th); });
  const body = t.createTBody();
  rows.forEach(r => { const tr = body.insertRow();
    cols.forEach(c => { const td = tr.insertCell(); td.textContent = fmt(r[c]); if (typeof r[c] === 'number') td.className = 'num'; }); });
  show(`<div class="status"><span>${rows.length} row${rows.length > 1 ? 's' : ''} · ${ms} ms</span>
        <span><em>${source === 'mock' ? 'Sample data' : 'PostgreSQL'}</em></span></div><div class="tw"></div>`);
  $('#results .tw').append(t);
}

route();
