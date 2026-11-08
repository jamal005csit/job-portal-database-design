const $ = (s, el = document) => el.querySelector(s);
const api = async (path, opts) => {
  const r = await fetch('/api' + path, opts);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body.error || 'Request failed.');
  return body;
};

/* ── Router ─────────────────────────────────────────── */
const routes = ['dashboard', 'explorer', 'ask'];
const loaded = {};
function route() {
  const name = routes.find(r => location.hash === `#/${r}`) || 'dashboard';
  for (const r of routes) $(`#view-${r}`).hidden = r !== name;
  document.querySelectorAll('[data-route]').forEach(a =>
    a.dataset.route === name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  document.title = { dashboard: 'Job Portal', explorer: 'Explorer · Job Portal', ask: 'Ask · Job Portal' }[name];
  window.scrollTo(0, 0);
  if (!loaded[name]) { loaded[name] = true; ({ dashboard: initDashboard, explorer: initExplorer, ask: initAsk }[name] || (() => {}))(); }
}
addEventListener('hashchange', route);

/* ── Dashboard · Power BI embed ─────────────────────── */
async function initDashboard() {
  const stage = $('#bi');
  const msg = $('#bi-empty');
  try {
    const { powerBiEmbedUrl } = await api('/config');
    if (!powerBiEmbedUrl) throw 0;
    const f = document.createElement('iframe');
    f.title = 'Power BI dashboard'; f.allowFullscreen = true; f.referrerPolicy = 'no-referrer';
    f.src = powerBiEmbedUrl;
    f.onload = () => { f.classList.add('on'); $('#bi-loading').remove(); stage.setAttribute('aria-busy', 'false'); };
    stage.prepend(f);
  } catch {
    $('#bi-loading').remove(); if (msg) msg.hidden = false; stage.setAttribute('aria-busy', 'false');
  }
}

/* ── Explorer ───────────────────────────────────────── */
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const KW = 'SELECT|FROM|WHERE|GROUP BY|ORDER BY|LIMIT|LEFT JOIN|JOIN|ON|AS|AND|OR|DESC|ASC|COUNT|SUM|AVG|ROUND|DISTINCT|INTERVAL|NOW|UNION ALL|HAVING|WITH';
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
    if (my !== token) return;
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

/* ── Ask (Page 3) ───────────────────────────────────── */
let llmEnabled = false, askConversation = [];

async function initAsk() {
  try {
    const cfg = await api('/config');
    llmEnabled = cfg.llmEnabled;
    if (!llmEnabled) {
      $('#ask-chat').innerHTML = '';

      $('#ask-chat').insertAdjacentHTML('beforeend',
        '<p class="msg hint">LLM service is not configured. Set <code>LLM_API_KEY</code>, <code>LLM_BASE_URL</code>, and <code>LLM_MODEL</code> in <code>.env</code> to enable natural-language querying.<br><br>Example question: <em>"How many published jobs are there?"</em></p>');
    }
  } catch { /* whatever config returns is fine */ }
  $('#ask-input').addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submitAsk(); }
  });
  $('#ask-send').addEventListener('click', submitAsk);
}

function addBubble(role, html) {
  const d = document.createElement('div'); d.className = `bubble ${role}`; d.innerHTML = html;
  $('#ask-chat').append(d);
  d.scrollIntoView({ behavior: 'smooth', block: 'end' });
  return d;
}

async function submitAsk() {
  const input = $('#ask-input');
  const q = input.value.trim();
  if (!q || q.length < 3) return;
  if (!llmEnabled) { addBubble('system', '<p>LLM not configured. Check your <code>.env</code>.</p>'); return; }
  input.value = ''; input.disabled = true; $('#ask-send').disabled = true;

  addBubble('user', `<p>${esc(q)}</p>`);
  const loadDiv = addBubble('assistant', '<div class="load small" role="status"><span class="sr">Thinking</span><i></i><i></i><i></i></div>');

  try {
    const result = await api('/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: q }) });
    loadDiv.remove();

    const html = [];
    // SQL block (collapsible)
    const sqlEsc = esc(result.sql);
    html.push(`<details class="sql-detail"><summary>SQL</summary><pre><code>${highlight(result.sql)}</code></pre></details>`);
    // Answer text
    html.push(`<p class="answer">${esc(result.answer)}</p>`);
    // Result table if any rows
    if (result.rows && result.rows.length) {
      const cols = Object.keys(result.rows[0]);
      html.push('<div class="tw"><table>');
      html.push(`<thead><tr>${cols.map(c => `<th${typeof result.rows[0][c] === 'number' ? ' class="num"' : ''}>${esc(c.replace(/_/g, ' '))}</th>`).join('')}</tr></thead>`);
      html.push('<tbody>');
      result.rows.forEach(r => {
        html.push(`<tr>${cols.map(c => `<td${typeof r[c] === 'number' ? ' class="num"' : ''}>${fmt(r[c])}</td>`).join('')}</tr>`);
      });
      html.push('</tbody></table></div>');
      html.push(`<p class="status"><span>${result.rows.length} row${result.rows.length > 1 ? 's' : ''} · ${result.ms} ms</span></p>`);
    }
    addBubble('assistant', html.join(''));
  } catch (e) {
    loadDiv.remove();
    addBubble('system', `<p class="msg err">${esc(e.message)}</p>`);
  } finally {
    input.disabled = false; $('#ask-send').disabled = false; input.focus();
  }
}

/* ── Boot ───────────────────────────────────────────── */
route();
