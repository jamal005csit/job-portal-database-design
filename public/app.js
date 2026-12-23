/* JobPortal · Database Explorer — vanilla JS, no build step. */
(() => {
'use strict';

// ── helpers ────────────────────────────────────────────────────────────────
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Number(n).toLocaleString('en-US');
const compact = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'K' : fmt(n);

const ICONS = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  code: '<path d="M8 8l-5 4 5 4"/><path d="M16 8l5 4-5 4"/><path d="M14 5l-4 14"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 012-2h2a2 2 0 012 2v2"/><path d="M3 13h18"/>',
  building: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.5 3.2-5.5 6.5-5.5s5.9 2 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M17.5 14.5c2.3.3 3.7 2 4 4.5"/>',
  file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M9 12h6M9 16h6"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  pin: '<path d="M12 21s7-6.2 7-11.5A7 7 0 005 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
  moon: '<path d="M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 012-2h9"/>',
  play: '<path d="M7 4l13 8-13 8z" fill="currentColor"/>',
  db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>',
  pie: '<path d="M12 3v9h9"/><path d="M20 15a9 9 0 11-11-11"/>',
  shield: '<path d="M12 3l7 3v6c0 4.5-3 7.7-7 9-4-1.3-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4 4-6.5 8-6.5s7.2 2.5 8 6.5"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>',
  logout: '<path d="M15 4h3a2 2 0 012 2v12a2 2 0 01-2 2h-3"/><path d="M10 17l-5-5 5-5"/><path d="M5 12h11"/>',
};
const ico = (n, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ICONS.grid}</svg>`;

async function api(url, opts) {
  const r = await fetch(url, { credentials: 'same-origin', ...opts });
  let data = null;
  try { data = await r.json(); } catch { /* non-JSON */ }
  if (r.status === 401) { location.replace('/login?expired=1'); throw new Error('Session expired.'); }
  if (!r.ok) {
    const e = new Error(data?.error || `Request failed (${r.status})`);
    e.code = data?.code; throw e;
  }
  return data;
}
async function runSaved(id, limit = 25) {
  const result = await api(`/api/queries/${id}/run?limit=${limit}`);
  if (result.source !== 'postgres') throw new Error('Connect PostgreSQL to run this query.');
  return result;
}

let toastT;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600);
}
async function copyText(txt) {
  try { await navigator.clipboard.writeText(txt); toast('Copied to clipboard'); } catch { toast('Copy failed'); }
}

function cell(v) {
  if (v === null || v === undefined) return '<span class="muted">null</span>';
  if (typeof v === 'object') return esc(JSON.stringify(v));
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) return esc(v.replace('T', ' ').slice(0, 16));
  return esc(v);
}
function tableHtml(rows) {
  if (!rows?.length) return '<div class="empty">No rows returned.</div>';
  const keys = Object.keys(rows[0]);
  const isNum = k => rows.every(r => r[k] === null || (typeof r[k] === 'number') || (typeof r[k] === 'string' && r[k] !== '' && !isNaN(r[k]) && !/^0\d/.test(r[k])));
  const num = Object.fromEntries(keys.map(k => [k, isNum(k)]));
  return `<div class="tbl-wrap"><table class="t"><thead><tr>${keys.map(k => `<th class="${num[k] ? 'n' : ''}">${esc(k)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(r => `<tr>${keys.map(k => `<td class="${num[k] ? 'n' : ''}">${cell(r[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

// ── app state ──────────────────────────────────────────────────────────────
let config = { llmEnabled: false, dbConnected: false, powerBiEmbedUrl: null };
// Who is signed in. Comes from the server (/api/auth/session); the server also
// enforces every permission, so changing this object in dev tools unlocks nothing.
let session = { role: null, name: '', pages: [], home: 'playground' };
const isAdmin = () => session.role === 'admin';
const ROLE_LABEL = { admin: 'Admin', user: 'User' };
let entitiesP = null;
let entitiesAt = 0;
const getEntities = () => {
  if (Date.now() - entitiesAt > 60000) { entitiesAt = Date.now(); entitiesP = null; }
  return (entitiesP ??= api('/api/entities').catch(e => { entitiesP = null; throw e; }));
};
let pendingQuestion = null;
let selected = null; // currently selected entity id

// ── shell ──────────────────────────────────────────────────────────────────
const NAV = [
  ['dashboard', 'Dashboard', 'home'], ['entities', 'Entities', 'grid'], ['playground', 'SQL Playground', 'code'],
  ['ask', 'NL2SQL Assistant', 'spark'], ['powerbi', 'Power BI', 'chart'], ['about', 'About', 'info'],
];
function buildShell() {
  $('#brandIco').innerHTML = ico('briefcase', 24);
  $('#brandLink').setAttribute('href', `/${session.home}`);
  $('#searchIco').innerHTML = ico('search', 18);
  // Sidebar is built only from the pages the server says this role may open.
  $('#nav').innerHTML = NAV.filter(n => session.pages.includes(n[0]) && (n[0] !== 'powerbi' || config.powerBiEmbedUrl))
    .map(([id, label, i]) => `<a href="/${id}" data-r="${id}">${ico(i, 20)}<span>${label}</span></a>`).join('');
  if (!isAdmin()) $('#globalSearch').placeholder = config.llmEnabled ? 'Ask a question about the job portal data…' : 'Ask a question (LLM not configured)…';
  buildProfile();
  $('#conn').classList.toggle('live',config.dbConnected);
  const now = new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  $('#conn').innerHTML = `<div class="row">${ico('db', 24)}<span>${config.dbConnected ? 'Connected to<br><b>PostgreSQL</b>' : 'PostgreSQL<br><b>Not connected</b>'}</span></div>
    <hr><div class="muted">Last refreshed<br><span style="color:var(--text)">${esc(now)}</span></div>`;
  let saved = 'light'; try { saved = localStorage.getItem('theme') || 'light'; } catch { /* ignore */ }
  setTheme(saved);
  $('#themeBtn').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
}
function buildProfile() {
  const role = ROLE_LABEL[session.role] || '';
  const initial = ([...session.name.trim()][0] || '?').toUpperCase();
  $('#avatar').textContent = initial;
  $('#profileName').textContent = session.name;
  $('#profileRole').className = `role-badge ${session.role}`;
  $('#profileRole').innerHTML = `<i></i>${esc(role)}`;
  $('#menuName').textContent = session.name;
  $('#menuRole').textContent = isAdmin() ? 'Admin · full access' : 'User · SQL Playground, NL2SQL, About';
  $('#logoutBtn').innerHTML = `${ico('logout', 18)} Log out`;
  $('#profileBtn').title = `${session.name} (${role})`;

  const btn = $('#profileBtn'), menu = $('#profileMenu');
  const setOpen = open => { menu.classList.toggle('open', open); btn.setAttribute('aria-expanded', String(open)); };
  btn.onclick = e => { e.stopPropagation(); setOpen(!menu.classList.contains('open')); };
  document.addEventListener('click', e => { if (!e.target.closest('#profile')) setOpen(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setOpen(false); });
  $('#logoutBtn').onclick = logout;
}
async function logout() {
  const b = $('#logoutBtn'); b.disabled = true;
  try {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  } catch { /* the server session will still expire */ }
  document.body.style.transition = 'opacity .2s'; document.body.style.opacity = '0';
  setTimeout(() => location.replace('/login?signed_out=1'), 200);
}
function setTheme(t) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('theme', t); } catch { /* ignore */ }
  $('#themeBtn').innerHTML = ico(t === 'dark' ? 'sun' : 'moon', 20);
}

// ── router ─────────────────────────────────────────────────────────────────
const ROUTES = { dashboard: renderDashboard, entities: renderEntitiesPage, playground: renderPlayground, ask: renderAsk, powerbi: renderPowerBi, about: renderAbout };
// Pages are real paths (/dashboard, /playground, …). The server checks the role
// before serving them; the client checks again so in-app navigation matches.
const pageId = () => location.pathname.replace(/^\/+/, '').split('/')[0];
function navigate(path, { replace = false } = {}) {
  if (path !== location.pathname) history[replace ? 'replaceState' : 'pushState'](null, '', path);
  route();
}
function route() {
  let id = pageId();
  if (!ROUTES[id]) { history.replaceState(null, '', `/${session.home}`); id = session.home; }
  const allowed = session.pages.includes(id);
  document.querySelectorAll('#nav a').forEach(a => {
    const active = a.dataset.r === id;
    a.classList.toggle('active', active);
    if (active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  $('#view').innerHTML = '';
  window.scrollTo(0, 0);
  document.title = `${(NAV.find(n => n[0] === id) || [, 'JobPortal'])[1]} · JobPortal Database Explorer`;
  (allowed ? ROUTES[id] : renderDenied)($('#view'));
}
function renderDenied(el) {
  document.title = 'Access denied · JobPortal Database Explorer';
  el.innerHTML = hero('Access denied', 'This page is not available in your role.', false) + `
    <section class="panel denied" role="alert"><span class="ico">${ico('lock', 26)}</span>
      <h3>You don't have permission to view this page</h3>
      <p>You're signed in as <b>${esc(session.name)}</b> (${esc(ROLE_LABEL[session.role])}). This area is reserved for administrators.</p>
      <a class="btn" href="/${session.home}">${ico('arrow', 14)} Go to ${esc((NAV.find(n => n[0] === session.home) || [, 'home'])[1])}</a></section>`;
}

function hero(title, sub, withSky = true) {
  let sky = '';
  if (withSky) {
    let x = 0, seed = 7, r = '';
    while (x < 520) {
      seed = (seed * 9301 + 49297) % 233280; const w = 16 + (seed % 26);
      seed = (seed * 9301 + 49297) % 233280; const h = 24 + (seed % 100);
      r += `<rect x="${x}" y="${140 - h}" width="${w}" height="${h}" fill="currentColor"/>`;
      x += w + 4;
    }
    sky = `<svg aria-hidden="true" class="sky" width="520" height="140" viewBox="0 0 520 140" style="color:var(--muted)">${r}</svg>`;
  }
  return `<section class="hero">${sky}<h1>${esc(title)}</h1><p>${esc(sub)}</p></section>`;
}

// ── Dashboard ──────────────────────────────────────────────────────────────
const KPI_ICON = { 'Published Jobs': 'briefcase', Companies: 'building', 'Registered Users': 'users', Applications: 'file', 'Interviews Scheduled': 'calendar', 'Offers Made': 'check' };
const KPI_ORDER = ['Published Jobs', 'Companies', 'Registered Users', 'Applications', 'Interviews Scheduled', 'Offers Made'];

function renderDashboard(el) {
  el.innerHTML = hero('Job Portal', 'Explore. Analyze. Query.') + `
    <div class="kpis" id="kpis" aria-live="polite"><div class="panel pad">Loading metrics…</div></div>
    <div class="grid3">
      <section class="panel"><header><h3>${ico('chart')} Job Trends</h3><select class="range" id="period" aria-label="Job trends period"><option value="6">Last 6 months</option><option value="3">Last 3 months</option></select></header><div class="body" id="trend"><div class="muted">Loading…</div></div></section>
      <section class="panel"><header><h3>${ico('pie')} Applications by Source</h3></header><div class="body" id="donut"><div class="muted">Loading…</div></div></section>
      <section class="panel" id="nlPanel"></section>
    </div>
    <div id="entSection"></div>`;
  mountMiniNl($('#nlPanel'));
  if (!config.dbConnected) {
    $('#kpis').innerHTML = '<div class="empty">PostgreSQL is unavailable. Connect the database and reload to see live analytics.</div>';
    $('#trend').innerHTML = $('#donut').innerHTML = '<div class="empty">Waiting for PostgreSQL.</div>';
    $('#period').disabled = true;
    return;
  }
  mountEntities($('#entSection'), { limit: 6 });

  const metrics = $('#kpis'), trend = $('#trend'), source = $('#donut'), period = $('#period');
  async function load(target, query, render) {
    try {
      const { rows } = await runSaved(query, 100);
      target.innerHTML = rows.length ? render(rows) : '<div class="empty">No rows returned.</div>';
    } catch (error) {
      target.innerHTML = `<div role="status" class="empty">${esc(error.message)}</div>`;
    }
  }
  load(metrics, 'core-metrics', rows => {
    const by = Object.fromEntries(rows.map(r => [r.metric, Number(r.value)]));
    return KPI_ORDER.filter(k => k in by).map(k => `
      <div class="panel kpi"><span class="ico">${ico(KPI_ICON[k], 26)}</span>
      <div><div class="num">${fmt(by[k])}</div><div class="lbl">${esc(k)}</div></div></div>`).join('');
  });
  load(trend, 'monthly-trend', rows => {
    const chart = () => barChart(rows.slice(-Number(period.value)));
    period.onchange = () => { trend.innerHTML = chart(); };
    return chart();
  });
  load(source, 'source-effectiveness', donut);
}

function barChart(rows) {
  const data = rows.map(r => ({ l: r.label, a: Number(r.applications), h: Number(r.hires) }));
  const max = Math.max(1, ...data.flatMap(d => [d.a, d.h]));
  const step = Math.ceil(max / 4), top = step * 4;
  const W = 520, H = 250, L = Math.max(38, String(top).length * 10 + 10), B = 26, T = 10, R = 6;
  const iw = W - L - R, ih = H - B - T, gw = iw / data.length, bw = Math.min(22, gw / 3);
  const y = v => T + ih - (v / top) * ih;
  let s = '';
  for (let i = 0; i <= 4; i++) {
    const v = i * step;
    s += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
  }
  data.forEach((d, i) => {
    const cx = L + gw * i + gw / 2;
    s += `<rect x="${cx - bw - 1}" y="${y(d.a)}" width="${bw}" height="${ih - (y(d.a) - T)}" rx="2" fill="var(--c1)"><title>${esc(d.l)}: ${d.a} applications</title></rect>`;
    s += `<rect x="${cx + 1}" y="${y(d.h)}" width="${bw}" height="${ih - (y(d.h) - T)}" rx="2" fill="var(--c2)"><title>${esc(d.l)}: ${d.h} hires</title></rect>`;
    const tip = `${esc(d.l)}: ${fmt(d.a)} applications · ${fmt(d.h)} hires`;
    s += `<rect class="hit" x="${cx-gw/2}" y="${T}" width="${gw}" height="${ih}" fill="transparent" tabindex="0" role="img" aria-label="${tip}" data-tip="${tip}"/>`;
    s += `<text x="${cx}" y="${H - 8}" text-anchor="middle">${esc(d.l)}</text>`;
  });
  return `<div class="legend"><span><i style="background:var(--c1)"></i>Applications</span><span><i style="background:var(--c2)"></i>Hires (contracts signed)</span></div>
    <svg class="chart" viewBox="0 0 ${W} ${H}" width="100%" role="group" aria-label="Applications and hires per month">${s}</svg>`;
}

function donut(rows) {
  let items = rows.map(r => ({ name: r.source, v: Number(r.applications) })).filter(i => i.v > 0).sort((a, b) => b.v - a.v);
  if (items.length > 5) { const rest = items.slice(4).reduce((a, b) => a + b.v, 0); items = [...items.slice(0, 4), { name: 'Others', v: rest }]; }
  const total = items.reduce((a, b) => a + b.v, 0);
  if (!total) return '<div class="empty">No applications yet.</div>';
  const R = 62, C = 2 * Math.PI * R; let acc = 0, segs = '';
  items.forEach((it, i) => {
    const len = (it.v / total) * C;
    const tip = `${esc(it.name)}: ${fmt(it.v)} applications (${(100 * it.v / total).toFixed(1)}%)`;
    segs += `<circle tabindex="0" role="img" aria-label="${tip}" data-tip="${tip}" cx="90" cy="90" r="${R}" fill="none" stroke="var(--d${i + 1})" stroke-width="26" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-acc}" transform="rotate(-90 90 90)"></circle>`;
    acc += len;
  });
  const pct = v => (100 * v / total).toFixed(1) + '%';
  return `<div class="donut-wrap"><svg width="180" height="180" viewBox="0 0 180 180">${segs}
    <text x="90" y="92" text-anchor="middle" style="fill:var(--strong);font:600 20px var(--sans)">${pct(items[0].v)}</text>
    <text x="90" y="110" text-anchor="middle" style="fill:var(--muted);font:12px var(--sans)">${esc(clip(items[0].name, 13))}</text></svg>
    <ul class="donut-legend">${items.map((it, i) => `<li><i style="background:var(--d${i + 1})"></i><span>${esc(it.name)}</span><span>${pct(it.v)}</span></li>`).join('')}</ul></div>`;
}

// One tooltip for both charts, available by pointer, touch or keyboard.
const tooltip = document.createElement('div');
tooltip.className = 'chart-tip';
tooltip.hidden = true;
tooltip.setAttribute('aria-hidden','true');
document.body.append(tooltip);
function showTip(event) {
  const item = event.target.closest('[data-tip]');
  tooltip.hidden = !item;
  if (!item) return;
  tooltip.textContent = item.dataset.tip;
  const rect = item.getBoundingClientRect();
  const x = event.clientX || rect.left + rect.width / 2;
  const y = event.clientY || rect.top;
  tooltip.style.left = `${Math.max(6,Math.min(x - tooltip.offsetWidth/2, innerWidth-tooltip.offsetWidth-6))}px`;
  tooltip.style.top = `${Math.max(6,y-tooltip.offsetHeight-12)}px`;
}
for (const type of ['pointermove','pointerdown','focusin']) document.addEventListener(type,showTip);
for (const type of ['scroll','focusout','pointerleave','keydown']) document.addEventListener(type,()=>{ tooltip.hidden = true; });

// ── NL2SQL ─────────────────────────────────────────────────────────────────
// A refusal for privacy reasons is a normal answer, not a fault, so it is not shown in red.
const askError = e => e.code === 'restricted'
  ? `<div class="answer" role="status">${ico('lock', 14)} ${esc(e.message)}</div>`
  : `<div class="err" role="alert">${esc(e.message)}</div>`;

async function ask(question) {
  return api('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question }) });
}
function sqlBox(id, text) {
  return `<pre class="sqlbox" id="${id}"><button class="copy" title="Copy SQL">${ico('copy', 16)}</button><code>${esc(text)}</code></pre>`;
}
function wireCopy(box) { const b = $('.copy', box); if (b) b.onclick = () => copyText($('code', box).textContent); }

function mountMiniNl(el) {
  el.innerHTML = `<header><h3>${ico('spark')} NL2SQL Assistant</h3><span class="pill">${config.llmEnabled ? 'Powered by LLM' : 'LLM not configured'}</span></header>
    <div class="body"><div class="nlrow">${ico('search', 16)}<input aria-label="Ask a database question" id="miniQ" placeholder="Ask me anything in natural language…" ${config.llmEnabled ? '' : 'disabled'}></div>
    <button class="btn wide" id="miniGo" ${config.llmEnabled ? '' : 'disabled'}>${ico('play', 14)} Generate SQL</button>
    ${sqlBox('miniSql', '-- Generated SQL will appear here')}<div id="miniAns"></div>
    <div style="margin-top:10px"><a class="link" href="/ask">Open full assistant ${ico('arrow', 14)}</a></div></div>`;
  wireCopy($('#miniSql'));
  $('#miniSql .copy').disabled = true;
  const go = async () => {
    if ($('#miniGo').disabled) return;
    const q = $('#miniQ').value.trim(); if (q.length < 3) return;
    const btn = $('#miniGo'); btn.disabled = true; btn.textContent = 'Generating…'; $('#miniAns').innerHTML = '';
    try {
      const d = await ask(q); if (!btn.isConnected) return;
      $('#miniSql .copy').disabled = false;
      $('#miniSql code').textContent = d.sql; $('#miniAns').innerHTML = `<div class="answer">${esc(d.answer)}</div>`;
    } catch (e) {
      if (!btn.isConnected) return;
      $('#miniSql .copy').disabled = true;
      $('#miniSql code').textContent = '-- Generated SQL will appear here';
      $('#miniAns').innerHTML = askError(e);
    }
    btn.disabled = false; btn.innerHTML = `${ico('play', 14)} Generate SQL`;
  };
  $('#miniGo').onclick = go; $('#miniQ').onkeydown = e => { if (e.key === 'Enter') go(); };
}

const EXAMPLES = ['How many applications did each published job receive?', 'What is the average number of days to hire?',
  'Top 5 skills by number of jobs requiring them', 'Which companies have the most published jobs?', 'How many candidates applied from each source?'];

function renderAsk(el) {
  el.innerHTML = hero('NL2SQL Assistant', 'Ask in plain English. Get SQL and an answer.', false) + `
    <section class="panel"><div class="body">
      <div class="nlrow" style="height:auto;padding:10px 12px;align-items:flex-start">${ico('spark', 16)}<textarea aria-label="Ask a database question" id="q" rows="2" placeholder="e.g. Which companies have the most published jobs?" ${config.llmEnabled ? '' : 'disabled'}></textarea></div>
      <div class="sugs">${EXAMPLES.map(e => `<button>${esc(e)}</button>`).join('')}</div>
      <button class="btn" id="go" ${config.llmEnabled ? '' : 'disabled'}>${ico('play', 14)} Generate &amp; run</button>
      ${config.llmEnabled ? '' : '<div class="err">LLM_API_KEY, LLM_BASE_URL and LLM_MODEL must be set on the server.</div>'}
      <div id="out"></div></div></section>`;
  const q = $('#q');
  el.querySelectorAll('.sugs button').forEach(b => b.onclick = () => { q.value = b.textContent; q.focus(); });
  const go = async () => {
    if ($('#go').disabled) return;
    const text = q.value.trim(); if (text.length < 3) return;
    const btn = $('#go'); btn.disabled = true; btn.textContent = 'Working…'; $('#out').innerHTML = '';
    try {
      const d = await ask(text); if (!btn.isConnected) return;
      $('#out').innerHTML = `<div class="answer">${esc(d.answer)}</div><h4 style="margin:16px 0 8px">Generated SQL <span class="muted" style="font:12px var(--sans)">· ${d.rows.length} rows · ${d.ms} ms</span></h4>
        ${sqlBox('sqlOut', d.sql)}<div style="margin-top:12px">${tableHtml(d.rows)}</div>`;
      wireCopy($('#sqlOut'));
    } catch (e) {
      if (!btn.isConnected) return;
      $('#out').innerHTML = askError(e);
    }
    btn.disabled = false; btn.innerHTML = `${ico('play', 14)} Generate &amp; run`;
  };
  $('#go').onclick = go;
  q.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(); } };
  if (pendingQuestion) { q.value = pendingQuestion; pendingQuestion = null; if (config.llmEnabled) go(); }
}

// ── Playground (saved queries) ─────────────────────────────────────────────
async function renderPlayground(el) {
  el.innerHTML = hero('SQL Playground', 'Run the ready-made analytical queries against your data.', false) +
    `<div class="pg"><section class="panel"><div class="qlist" id="qlist"><div class="muted pad">Loading…</div></div></section>
     <section class="panel" id="qdetail"><div class="empty">Pick a query on the left.</div></section></div>`;
  const queryList = $('#qlist');
  let list;
  try { list = await api('/api/queries'); } catch (e) { queryList.innerHTML = `<div class="err pad">${esc(e.message)}</div>`; return; }
  if (!queryList.isConnected) return;
  queryList.innerHTML = list.map((q, i) => `<button data-i="${i}"><b>${i + 1}. ${esc(q.title)}</b><small>${esc(q.description)}</small></button>`).join('');
  const show = i => {
    const q = list[i];
    el.querySelectorAll('#qlist button').forEach((b, j) => b.classList.toggle('on', i === j));
    $('#qdetail').innerHTML = `<header><h3>${esc(q.title)}</h3></header><div class="body"><p class="muted" style="margin:0 0 10px">${esc(q.description)}</p>
      ${sqlBox('qsql', q.sql.replace(/LIMIT \$1;?/, 'LIMIT :limit;'))}
      <div class="bar-row"><button class="btn" id="run">${ico('play', 14)} Run query</button>
      <label class="muted">Limit <select id="lim"><option>10</option><option selected>25</option><option>50</option><option>100</option></select></label>
      <span class="pill" id="meta" hidden></span></div><div id="res"></div></div>`;
    wireCopy($('#qsql'));
    if (!config.dbConnected) {
      $('#run').disabled = true;
      $('#res').innerHTML = '<div class="muted">Connect PostgreSQL and reload to run queries.</div>';
    }
    $('#run').onclick = async () => {
      const btn = $('#run'); btn.disabled = true; $('#res').innerHTML = '<div class="muted">Running…</div>';
      try {
        const r = await runSaved(q.id, $('#lim').value);
        if (!btn.isConnected) return;
        $('#res').innerHTML = tableHtml(r.rows);
        const m = $('#meta'); m.hidden = false; m.textContent = `${r.rows.length} rows · ${r.ms} ms · ${r.source === 'postgres' ? 'PostgreSQL' : 'demo data'}`;
      } catch (e) { if (btn.isConnected) $('#res').innerHTML = `<div class="err">${esc(e.message)}</div>`; }
      btn.disabled = false;
    };
  };
  $('#qlist').onclick = e => { const b = e.target.closest('button'); if (b) show(+b.dataset.i); };
  show(0);
}

// ── Entities ───────────────────────────────────────────────────────────────
function renderEntitiesPage(el) {
  el.innerHTML = hero('Entities', 'Browse the tables behind the portal, their relationships and data.', false) + '<div id="entSection"></div>';
  mountEntities($('#entSection'), { limit: Infinity });
}

async function mountEntities(el, { limit }) {
  el.innerHTML = `<div class="split"><section class="panel"><header><h3>${ico('db')} Entities Overview</h3></header><div class="muted pad">Loading…</div></section><section class="panel"></section></div>`;
  let data;
  try { data = await getEntities(); } catch (e) {
    el.innerHTML = `<section class="panel"><div class="empty">${esc(e.message)}${config.dbConnected ? '' : '<br>Set DATABASE_URL (or POSTGRES_HOST…) to browse your real schema.'}</div></section>`;
    return;
  }
  const { entities, tables } = data;
  if (!entities.length) { el.innerHTML = '<div class="panel empty">No public tables found.</div>'; return; }
  const shown = entities.slice(0, limit);
  el.innerHTML = `<div class="split">
    <section class="panel"><header><h3>${ico('db')} Entities Overview</h3>
      ${limit < entities.length ? `<a class="link" href="/entities">View All ${ico('arrow', 14)}</a>` : `<span class="pill">${entities.length} groups · ${Object.keys(tables).length} tables</span>`}</header>
      <div class="cards">${shown.map(e => `<button class="card" data-id="${e.id}">
        <h4>${ico(e.icon, 22)} ${esc(e.title)}</h4><p>${esc(e.description)}</p>
        <div class="foot"><span>${compact(e.records)} records<small>${e.tables.length} table${e.tables.length > 1 ? 's' : ''}</small></span><span class="go">${ico('arrow', 13)}</span></div></button>`).join('')}</div></section>
    <section class="panel" id="detail"></section></div>`;
  const pick = (id, tab) => {
    selected = id;
    el.querySelectorAll('.card').forEach(c => c.classList.toggle('sel', c.dataset.id === id));
    renderDetail($('#detail', el), entities.find(e => e.id === id), tables, tab);
  };
  el.querySelectorAll('.card').forEach(c => c.onclick = () => {
    pick(c.dataset.id);
    if (matchMedia('(max-width: 1220px)').matches) $('#detail',el).scrollIntoView({block:'start'});
  });
  const start = shown.find(e => e.id === selected) || shown[0];
  if (start) pick(start.id);
}

function renderDetail(el, ent, info, tab = 'overview') {
  const TABS = [['overview', 'Overview'], ['erd', 'ERD'], ['sample', 'Sample Data'], ['stats', 'Statistics']];
  el.innerHTML = `<header><h3>${ico('db')} Entity Details</h3></header>
    <div class="tabs">${TABS.map(([k, l]) => `<button aria-pressed="${k === tab}" data-t="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</div><div id="tabBody"></div>`;
  el.querySelectorAll('.tabs button').forEach(b => b.onclick = () => {
    renderDetail(el, ent, info, b.dataset.t);
    $('.tabs .on', el).focus({preventScroll:true});
  });
  const body = $('#tabBody', el), main = info[ent.primary];

  if (tab === 'overview') {
    const keyCols = main.columns.slice(0, 10).map(c => `<span class="chip">${esc(c.name)}</span>`).join('');
    body.innerHTML = `<div class="ov"><div>
        <h4 style="font-size:19px">${esc(ent.title)}</h4><p class="muted" style="margin:4px 0 16px">${esc(ent.description)}</p>
        <b>Key Attributes</b><div class="chips">${keyCols}${main.columns.length > 10 ? `<span class="chip">+${main.columns.length - 10}</span>` : ''}</div>
        <b>Total Records</b><div class="big">${fmt(ent.records)}</div>
        <div class="muted" style="margin-top:2px">in <code>${esc(ent.primary)}</code></div>
        <div style="margin-top:16px"><b>Tables</b><div class="chips">${ent.tables.map(t => `<span class="chip">${esc(t)} · ${compact(info[t].rows)}</span>`).join('')}</div></div></div>
      <div><b style="font-family:var(--sans)">Entity Relationship Diagram</b><div class="erd-box" style="margin-top:8px">${erdSvg(ent.tables, info)}</div></div></div>`;
  } else if (tab === 'erd') {
    body.innerHTML = `<div class="sec"><div class="erd-box">${erdSvg(ent.tables, info)}</div>
      <p class="muted" style="margin:10px 0 0;font-size:12px">Solid boxes belong to this group; dashed boxes are directly related tables. Lines run from a foreign key (N) to the key it references (1).</p></div>`;
  } else if (tab === 'sample') {
    body.innerHTML = `<div class="sec"><label class="muted">Table <select id="smp">${ent.tables.map(t => `<option>${esc(t)}</option>`).join('')}</select></label>
      <div id="smpOut" style="margin-top:12px"></div></div>`;
    const output = $('#smpOut',body), select = $('#smp',body);
    const load = async () => {
      const table = select.value;
      output.innerHTML = '<div class="muted">Loading…</div>';
      try {
        const d = await api(`/api/tables/${encodeURIComponent(table)}/sample`);
        if (select.value === table) output.innerHTML = tableHtml(d.rows);
      } catch (e) { if (select.value === table) output.innerHTML = `<div class="err">${esc(e.message)}</div>`; }
    };
    $('#smp').onchange = load; load();
  } else {
    const incoming = t => Object.values(info).reduce((n, x) => n + x.fks.filter(f => f.refTable === t).length, 0);
    const max = Math.max(1, ...ent.tables.map(t => info[t].rows));
    body.innerHTML = `<div class="sec"><div class="tbl-wrap"><table class="t"><thead><tr><th>Table</th><th class="n">Rows</th><th class="n">Columns</th><th class="n">Nullable</th><th>Primary key</th><th class="n">FK out</th><th class="n">Referenced by</th></tr></thead><tbody>
      ${ent.tables.map(t => { const x = info[t]; return `<tr><td><b>${esc(t)}</b></td><td class="n">${fmt(x.rows)}<span class="bar" style="width:${Math.round(60 * x.rows / max)}px"></span></td>
        <td class="n">${x.columns.length}</td><td class="n">${x.columns.filter(c => c.nullable).length}</td><td>${esc(x.pk.join(', ') || '—')}</td><td class="n">${x.fks.length}</td><td class="n">${incoming(t)}</td></tr>`; }).join('')}
      </tbody></table></div></div>`;
  }
}

// ── ERD (SVG) ──────────────────────────────────────────────────────────────
const SHORT = { integer: 'int', bigint: 'bigint', smallint: 'smallint', 'character varying': 'varchar', character: 'char', text: 'text', boolean: 'bool',
  'timestamp with time zone': 'timestamptz', 'timestamp without time zone': 'timestamp', date: 'date', numeric: 'numeric', 'double precision': 'float8', uuid: 'uuid', jsonb: 'jsonb' };
const clip = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;

function erdSvg(tables, info) {
  const inGroup = new Set(tables);
  const edges = [], seen = new Set();
  const addEdge = (from, fcol, to, tcol) => {
    const k = [from, fcol, to, tcol].join('|');
    if (from !== to && !seen.has(k)) { seen.add(k); edges.push({ from, fcol, to, tcol }); }
  };
  for (const t of tables) for (const f of info[t].fks) addEdge(t, f.column, f.refTable, f.refColumn);
  for (const [name, x] of Object.entries(info)) if (!inGroup.has(name)) for (const f of x.fks) if (inGroup.has(f.refTable)) addEdge(name, f.column, f.refTable, f.refColumn);

  // limit external neighbours to keep the diagram readable
  const ext = []; const keep = [];
  for (const e of edges) {
    const outsiders = [e.from, e.to].filter(n => !inGroup.has(n));
    if (outsiders.every(n => ext.includes(n) || ext.length < 6)) { outsiders.forEach(n => { if (!ext.includes(n)) ext.push(n); }); keep.push(e); }
  }

  const nodes = [...tables, ...ext].map(name => {
    const x = info[name], isExt = !inGroup.has(name);
    const fkCols = new Set(x.fks.map(f => f.column)), pk = new Set(x.pk);
    let cols;
    if (isExt) {
      const need = new Set(keep.flatMap(e => [e.from === name ? e.fcol : null, e.to === name ? e.tcol : null]).filter(Boolean));
      cols = x.columns.filter(c => need.has(c.name));
    } else {
      const rank = c => pk.has(c.name) ? 0 : fkCols.has(c.name) ? 1 : 2;
      cols = [...x.columns].sort((a, b) => rank(a) - rank(b)).slice(0, 9);
    }
    const more = isExt ? 0 : Math.max(0, x.columns.length - cols.length);
    return { name, isExt, cols: cols.map(c => ({ ...c, pk: pk.has(c.name), fk: fkCols.has(c.name) })), more };
  });

  const W = 200, HEAD = 28, ROW = 18, GX = 90, GY = 34;
  const nc = nodes.length <= 2 ? nodes.length : nodes.length <= 4 ? 2 : 3;
  const pos = {}; let yCursor = 12, totalW = 0;
  for (let r = 0; r * nc < nodes.length; r++) {
    const row = nodes.slice(r * nc, r * nc + nc);
    const hs = row.map(n => HEAD + (n.cols.length + (n.more ? 1 : 0)) * ROW + 8);
    row.forEach((n, i) => { pos[n.name] = { x: 12 + i * (W + GX), y: yCursor, h: hs[i], col: i, n }; totalW = Math.max(totalW, 12 + (i + 1) * W + i * GX); });
    yCursor += Math.max(...hs) + GY;
  }
  const VW = totalW + 12, VH = yCursor - GY + 12;

  const rowY = (name, col) => { const p = pos[name]; const i = p.n.cols.findIndex(c => c.name === col); return p.y + HEAD + Math.max(0, i) * ROW + ROW / 2; };
  let g = '';
  for (const e of keep) {
    const a = pos[e.from], b = pos[e.to]; if (!a || !b) continue;
    const y1 = rowY(e.from, e.fcol), y2 = rowY(e.to, e.tcol);
    let x1, x2, d, s1, s2;
    if (a.col < b.col) { x1 = a.x + W; x2 = b.x; s1 = 1; s2 = -1; const m = (x2 - x1) / 2; d = `M${x1} ${y1} C${x1 + m} ${y1} ${x2 - m} ${y2} ${x2} ${y2}`; }
    else if (a.col > b.col) { x1 = a.x; x2 = b.x + W; s1 = -1; s2 = 1; const m = (x1 - x2) / 2; d = `M${x1} ${y1} C${x1 - m} ${y1} ${x2 + m} ${y2} ${x2} ${y2}`; }
    else { x1 = a.x; x2 = b.x; s1 = -1; s2 = -1; d = `M${x1} ${y1} C${x1 - 46} ${y1} ${x2 - 46} ${y2} ${x2} ${y2}`; }
    g += `<path class="edge" d="${d}"/>`;
    g += `<text class="card-n" x="${x1 + s1 * 5}" y="${y1 - 4}" text-anchor="${s1 > 0 ? 'start' : 'end'}">N</text>`;
    g += `<text class="card-n" x="${x2 + s2 * 5}" y="${y2 - 4}" text-anchor="${s2 > 0 ? 'start' : 'end'}">1</text>`;
  }
  for (const n of nodes) {
    const p = pos[n.name];
    g += `<rect class="box${n.isExt ? ' ext' : ''}" x="${p.x}" y="${p.y}" width="${W}" height="${p.h}" rx="6"/>
      <path class="head" d="M${p.x} ${p.y + HEAD} V${p.y + 6} a6 6 0 0 1 6 -6 H${p.x + W - 6} a6 6 0 0 1 6 6 V${p.y + HEAD} Z"/>
      <text class="t" x="${p.x + 10}" y="${p.y + 18}">${esc(clip(n.name, 24))}</text>`;
    n.cols.forEach((c, i) => {
      const cy = p.y + HEAD + i * ROW + 13;
      g += `<text class="key" x="${p.x + 8}" y="${cy}">${c.pk ? 'PK' : c.fk ? 'FK' : ''}</text>
        <text class="c" x="${p.x + 28}" y="${cy}">${esc(clip(c.name, 18))}</text>
        <text class="ty" x="${p.x + W - 8}" y="${cy}" text-anchor="end">${esc(SHORT[c.type] || clip(c.type, 10))}</text>`;
    });
    if (n.more) g += `<text class="ty" x="${p.x + 28}" y="${p.y + HEAD + n.cols.length * ROW + 13}">+${n.more} more column${n.more > 1 ? 's' : ''}</text>`;
  }
  return `<svg class="erd" viewBox="0 0 ${VW} ${VH}" role="img" aria-label="Entity relationship diagram">${g}</svg>`;
}

// ── Power BI / About ───────────────────────────────────────────────────────
function renderPowerBi(el) {
  el.innerHTML = hero('Power BI', 'Interactive report', false) +
    (config.powerBiEmbedUrl ? `<iframe class="bi" src="${esc(config.powerBiEmbedUrl)}" allowfullscreen title="Power BI report"></iframe>` : '<div class="empty">Set POWER_BI_EMBED_URL to embed your report.</div>');
}
function renderAbout(el) {
  el.innerHTML = hero('About', 'How this explorer works', false) + `<div class="prose panel">
    <p>This site is a read-only window onto the Job Portal database that was designed in DuckDB and now runs on PostgreSQL.</p>
    <h3>Pages</h3>
    <p><b>Dashboard</b> shows live KPIs and charts from the saved queries. <b>Entities</b> groups the tables into domains and draws each ERD straight from the database catalog, so it always matches the real schema. <b>SQL Playground</b> runs the ${'ready-made'} analytical queries (aggregates, joins, CTEs, window functions, set operations). <b>NL2SQL Assistant</b> turns a question into a read-only SELECT using your LLM, runs it, and explains the result.</p>
    <h3>Safety</h3>
    <p>The assistant only accepts a single SELECT/WITH statement, blocks write keywords, wraps it in a row limit, and every query has an 8-second timeout.</p>
    <h3>Configuration</h3>
    <p><code>DATABASE_URL</code> or <code>POSTGRES_HOST/PORT/DB/USER/PASSWORD</code>, <code>POSTGRES_SSL</code>, <code>LLM_API_KEY</code>, <code>LLM_BASE_URL</code>, <code>LLM_MODEL</code>, optional <code>POWER_BI_EMBED_URL</code>.</p>
    <h3>Access</h3>
    <p>Two roles are available. <b>Admin</b> signs in with the credentials configured on the server and can use every page. <b>User</b> enters with a name only and can use the SQL Playground, the NL2SQL Assistant and this page. Permissions are checked by the server on every page load and API request.</p>
    <p class="muted">Signed in as ${esc(session.name)} (${esc(ROLE_LABEL[session.role])}) · database ${config.dbConnected ? 'connected' : 'not connected'} · LLM ${config.llmEnabled ? 'enabled' : 'not configured'}.</p></div>`;
}

// ── global search ──────────────────────────────────────────────────────────
async function onSearch(text) {
  const q = text.trim(); if (!q) return;
  if (isAdmin()) try {
    const { entities, tables } = await getEntities();
    const lq = q.toLowerCase();
    const hit = entities.find(e => e.title.toLowerCase() === lq || e.tables.some(t => t.toLowerCase() === lq.replace(/\s+/g, '_')))
      || entities.find(e => e.title.toLowerCase().includes(lq) || e.tables.some(t => t.toLowerCase().includes(lq.replace(/\s+/g, '_'))));
    if (hit && q.split(/\s+/).length <= 2) { selected = hit.id; navigate('/entities'); return; }
  } catch { /* fall through to NL2SQL */ }
  if (config.llmEnabled) { pendingQuestion = q; navigate('/ask'); }
  else toast(isAdmin() ? 'No matching entity. Configure the LLM to ask questions.' : 'The NL2SQL assistant is not configured on the server.');
}

// ── boot ───────────────────────────────────────────────────────────────────
(async function init() {
  // 1) Who am I? (server-side session; 401 → back to the login page)
  try { session = await api('/api/auth/session'); } catch { return; }
  try { config = await api('/api/config'); } catch { /* keep defaults */ }

  // Old bookmarks like /#/entities → /entities
  const legacy = location.hash.match(/^#\/?([a-z]+)/);
  if (legacy) history.replaceState(null, '', `/${legacy[1]}`);

  buildShell();
  $('#globalSearch').addEventListener('keydown', e => { if (e.key === 'Enter') { onSearch(e.target.value); e.target.value = ''; } });

  // In-app links → client-side navigation (no full reload)
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="/"]');
    if (!a || a.target || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const id = a.getAttribute('href').slice(1).split(/[/?#]/)[0];
    if (!ROUTES[id]) return;
    e.preventDefault(); navigate(`/${id}`);
  });
  window.addEventListener('popstate', route);
  // Restored from the back/forward cache (e.g. after logging out) → re-check the session.
  window.addEventListener('pageshow', e => { if (e.persisted) api('/api/auth/session').then(() => {}, () => {}); });
  route();
})();
})();
