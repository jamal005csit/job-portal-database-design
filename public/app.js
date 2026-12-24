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
  speed: '<path d="M4 18a9 9 0 1116 0"/><path d="M12 14l4-5"/><circle cx="12" cy="14" r="1.5"/>',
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
let session = { role: null, name: '', pages: [], home: 'insights' };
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
  ['dashboard', 'Dashboard', 'home'], ['insights', 'Market Insights', 'chart'], ['entities', 'Entities', 'grid'], ['playground', 'SQL Playground', 'code'],
  ['ask', 'NL2SQL Assistant', 'spark'], ['reports', 'Smart SQL Reports', 'file'], ['performance', 'Performance Lab', 'speed'],
  ['quality', 'Data Quality', 'check'], ['security', 'Security & Audit', 'shield'], ['powerbi', 'Power BI', 'pie'], ['about', 'About', 'info'],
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
  $('#menuRole').textContent = isAdmin() ? 'Admin · full access' : 'User · anonymous, read-only';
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
const ROUTES = { dashboard: renderDashboard, insights: renderInsights, entities: renderEntitiesPage, playground: renderPlayground, ask: renderAsk, reports: renderReports,
  performance: renderPerformance, quality: renderQuality, security: renderSecurity, powerbi: renderPowerBi, about: renderAbout };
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
  return `<div class="donut-wrap"><svg width="180" height="180" viewBox="0 0 180 180" role="group" aria-label="Applications by source">${segs}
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

// ── Shared pieces for the analytics, report and admin pages ────────────────
const pretty = k => { const s = String(k).replace(/_pct$/, ' %').replace(/_/g, ' '); return s[0].toUpperCase() + s.slice(1); };
/** Table with readable headers; empty values show as a dash with an explanation for screen readers. */
function dataTable(rows, empty = 'No rows for this selection.') {
  if (!rows?.length) return `<div class="empty">${esc(empty)}</div>`;
  const keys = Object.keys(rows[0]);
  const isNum = k => rows.some(r => r[k] !== null) && rows.every(r => r[k] === null || typeof r[k] === 'number' || (typeof r[k] === 'string' && /^-?\d+(\.\d+)?$/.test(r[k])));
  const num = new Set(keys.filter(isNum));
  const val = (k, v) => v === null || v === undefined ? '<span class="muted" title="No value">–</span>' : num.has(k) ? fmtNum(v) : cell(v);
  return `<div class="tbl-wrap" tabindex="0"><table class="t"><thead><tr>${keys.map(k => `<th scope="col" class="${num.has(k) ? 'n' : ''}">${esc(pretty(k))}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(r => `<tr>${keys.map(k => `<td class="${num.has(k) ? 'n' : ''}">${val(k, r[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
const fmtNum = v => Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
const asTable = rows => `<details class="as-table"><summary>Show as table</summary>${dataTable(rows)}</details>`;
const sourcePill = d => `<span class="pill" title="Read from the connected database">PostgreSQL · ${fmt(d.ms)} ms</span>`;
const badge = (tone, text) => `<span class="badge ${tone}">${esc(text)}</span>`;
const loading = text => `<div class="loading" role="status">${esc(text)}</div>`;
const problem = e => `<div class="empty" role="alert">${esc(e.message)}</div>`;
const panel = (icon, title, help, body, extra = '') => `<section class="panel ${extra}"><header><h3>${ico(icon)} ${esc(title)}</h3></header>
  <div class="body">${help ? `<p class="help">${esc(help)}</p>` : ''}${body}</div></section>`;
const kpi = (icon, value, label, note = '') => `<div class="panel kpi"><span class="ico">${ico(icon, 24)}</span>
  <div><div class="num">${value === null || value === undefined ? '–' : fmtNum(value)}</div><div class="lbl">${esc(label)}</div>${note ? `<div class="note">${esc(note)}</div>` : ''}</div></div>`;
const postJson = (url, body) => api(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const when = iso => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Horizontal bars. The value is printed next to each bar, so nothing depends on seeing its length. */
function bars(rows, label, value, { suffix = '', empty = 'No data for this selection.' } = {}) {
  const max = Math.max(0, ...rows.map(r => Number(r[value]) || 0));
  if (!rows.length || !max) return `<div class="empty">${esc(empty)}</div>`;
  return `<ul class="bars">${rows.map(r => `<li><span class="bl" title="${esc(r[label])}">${esc(r[label])}</span>
    <span class="bt"><i style="width:${(100 * (Number(r[value]) || 0) / max).toFixed(1)}%"></i></span><b>${r[value] === null ? '–' : fmtNum(r[value]) + suffix}</b></li>`).join('')}</ul>`;
}
/** Small column chart for one series over time, on its own scale. */
function columns(rows, label, value, title) {
  if (!rows.length) return '<div class="empty">No data for this selection.</div>';
  const W = 360, H = 128, T = 18, B = 20, gw = W / rows.length, bw = Math.min(34, gw * .62);
  const max = Math.max(1, ...rows.map(r => Number(r[value]))), every = Math.ceil(rows.length / 8);
  const s = rows.map((r, i) => {
    const v = Number(r[value]), h = v / max * (H - T - B), cx = gw * i + gw / 2, tip = `${esc(r[label])}: ${fmtNum(v)} ${esc(title.toLowerCase())}`;
    return `<rect x="${cx - bw / 2}" y="${H - B - h}" width="${bw}" height="${Math.max(h, v ? 1.5 : 0)}" rx="2" fill="var(--c1)"/>
      ${rows.length <= 12 ? `<text x="${cx}" y="${H - B - h - 5}" text-anchor="middle">${fmtNum(v)}</text>` : ''}
      ${i % every ? '' : `<text x="${cx}" y="${H - 5}" text-anchor="middle" class="ax">${esc(String(r[label]).replace(/ 20(\d\d)$/, ' $1'))}</text>`}
      <rect x="${gw * i}" y="0" width="${gw}" height="${H}" fill="transparent" tabindex="0" role="img" aria-label="${tip}" data-tip="${tip}"/>`;
  }).join('');
  return `<figure class="cols"><figcaption>${esc(title)}</figcaption><svg viewBox="0 0 ${W} ${H}" width="100%" role="group" aria-label="${esc(title)} per month">${s}<line x1="0" x2="${W}" y1="${H - B}" y2="${H - B}" stroke="var(--line)"/></svg></figure>`;
}

const FILTER_NAMES = { company: 'Company', industry: 'Industry', city: 'City', type: 'Employment type', level: 'Experience level', category: 'Job category' };
let filterOptionsP = null;
const getFilterOptions = () => (filterOptionsP ??= api('/api/filters').catch(e => { filterOptionsP = null; throw e; }));
const isoDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Filter fields for the given keys. `onChange` receives only the filters that are set. */
function mountFilters(el, keys, options, onChange, dateLabel = '') {
  const dates = keys.includes('from');
  el.innerHTML = `<div class="filters">${dates ? `
    <label>Period${dateLabel ? ` (${esc(dateLabel)})` : ''}<select data-preset><option value="">All dates</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="180">Last 180 days</option><option value="custom">Custom…</option></select></label>
    <label data-custom hidden>From<input class="field" type="date" data-f="from"></label><label data-custom hidden>To<input class="field" type="date" data-f="to"></label>` : ''}
    ${keys.filter(k => FILTER_NAMES[k]).map(k => `<label>${FILTER_NAMES[k]}<select data-f="${k}"><option value="">All</option>${(options[k] || []).map(o => `<option value="${o.id}">${esc(o.name)}</option>`).join('')}</select></label>`).join('')}
    <button type="button" class="btn ghost" data-clear>Clear</button></div>`;
  const fields = [...el.querySelectorAll('[data-f]')], preset = $('[data-preset]', el);
  const emit = () => onChange(Object.fromEntries(fields.filter(f => f.value).map(f => [f.dataset.f, f.value])));
  const showCustom = on => el.querySelectorAll('[data-custom]').forEach(l => { l.hidden = !on; });
  fields.forEach(f => { f.onchange = emit; });
  if (preset) preset.onchange = () => {
    showCustom(preset.value === 'custom');
    if (preset.value === 'custom') { $('[data-f=from]', el).focus(); return; }
    const start = new Date(); start.setDate(start.getDate() - Number(preset.value));
    $('[data-f=from]', el).value = preset.value ? isoDay(start) : '';
    $('[data-f=to]', el).value = '';
    emit();
  };
  $('[data-clear]', el).onclick = () => { fields.forEach(f => { f.value = ''; }); if (preset) { preset.value = ''; showCustom(false); } emit(); };
}

/** Filter bar + results that reload together. A slow answer never overwrites a newer one. */
async function mountAnalytics(el, url, keys, draw) {
  const bar = $('[data-filters]', el), out = $('[data-results]', el);
  let latest = 0;
  const load = async filters => {
    const mine = ++latest;
    out.classList.add('stale');
    if (!out.innerHTML) out.innerHTML = loading('Loading figures from PostgreSQL…');
    try {
      const d = await api(`${url}?${new URLSearchParams(filters)}`);
      if (mine === latest && out.isConnected) out.innerHTML = draw(d);
    } catch (e) { if (mine === latest && out.isConnected) out.innerHTML = problem(e); }
    if (mine === latest) out.classList.remove('stale');
  };
  try { mountFilters(bar, keys, await getFilterOptions(), load); bar.hidden = false; } catch (e) { if (out.isConnected) out.innerHTML = problem(e); return; }
  load({});
}

// ── Dashboard (admin) ──────────────────────────────────────────────────────
function renderDashboard(el) {
  el.innerHTML = hero('Job Portal', 'Explore. Analyze. Query.') + `
    <section class="panel filter-panel" data-filters hidden aria-label="Filters"></section><div data-results aria-live="polite"></div>
    <div class="grid2 lower"><section class="panel" id="nlPanel"></section></div><div id="entSection"></div>`;
  mountMiniNl($('#nlPanel'));
  if (config.dbConnected) mountEntities($('#entSection'), { limit: 6 });
  mountAnalytics(el, '/api/analytics/admin', ['from', ...Object.keys(FILTER_NAMES)], drawDashboard);
}

function drawDashboard({ data, ms }) {
  const k = data.kpis[0], f = data.funnel[0];
  const steps = [['Job views', f.views], ['Applications', f.applications], ['Interviewed', f.interviewed], ['Offered', f.offered], ['Hired', f.hired]].map(([l, v]) => [l, Number(v)]);
  const top = Math.max(1, ...steps.map(s => s[1]));
  const funnel = `<ol class="funnel">${steps.map(([l, v], i) => {
    const before = i ? steps[i - 1][1] : 0;
    return `<li><span>${l}</span><span class="bt"><i style="width:${(100 * v / top).toFixed(1)}%"></i></span><b>${fmtNum(v)}</b><small>${i ? (before ? `${(100 * v / before).toFixed(1)}% of ${steps[i - 1][0].toLowerCase()}` : 'no earlier step') : ''}</small></li>`;
  }).join('')}</ol>`;
  const buckets = ['0-14 days', '15-30 days', '31-60 days', '61+ days'], most = Math.max(1, ...data.aging.flatMap(r => buckets.map(b => Number(r[b]))));
  const aging = data.aging.length ? `<div class="tbl-wrap"><table class="t heat"><thead><tr><th scope="col">Status</th>${buckets.map(b => `<th scope="col" class="n">${b}</th>`).join('')}<th scope="col" class="n">Total</th></tr></thead>
    <tbody>${data.aging.map(r => `<tr><td>${esc(r.status)}</td>${buckets.map(b => `<td class="n" style="--heat:${Math.round(38 * r[b] / most)}%">${fmtNum(r[b])}</td>`).join('')}<td class="n"><b>${fmtNum(r.waiting)}</b></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No applications are waiting.</div>';
  const overdue = k.interviews_scheduled - k.interviews_upcoming;
  return `<div class="kpis kpis4">
      ${kpi('users', k.registered_users, 'Registered users', 'Whole platform')}
      ${kpi('building', k.companies, 'Companies', 'Whole platform')}
      ${kpi('briefcase', k.published_jobs, 'Published jobs', `${fmtNum(k.open_jobs)} still open for applications`)}
      ${kpi('file', k.applications, 'Applications', 'In the selected period')}
      ${kpi('calendar', k.interviews_upcoming, 'Upcoming interviews', overdue ? `${fmtNum(overdue)} more marked scheduled, date passed` : 'Scheduled for later')}
      ${kpi('file', k.offers_issued, 'Offers issued', `${fmtNum(k.offers_pending)} waiting for an answer`)}
      ${kpi('check', k.hires, 'Hires', 'Signed contracts')}
      ${kpi('chart', k.avg_days_to_hire, 'Average days to hire', k.median_days_to_hire === null ? 'No signed contracts' : `Median ${fmtNum(k.median_days_to_hire)} days`)}
    </div>
    <div class="grid2">
      ${panel('chart', 'Hiring funnel', 'Views are counted in the period. Every later step counts the applications received in the period that got at least that far, once each.', funnel)}
      ${panel('grid', 'Applications by current status', 'Where the applications of the period are now.', bars(data.pipeline, 'status', 'applications') + asTable(data.pipeline))}
      ${panel('calendar', 'Per month', 'Each chart has its own scale. Hires are shown in the month the contract was signed.',
        `<div class="cols3">${columns(data.monthly, 'month', 'job_postings', 'Job postings')}${columns(data.monthly, 'month', 'applications', 'Applications')}${columns(data.monthly, 'month', 'hires', 'Hires')}</div>${asTable(data.monthly)}`, 'wide')}
      ${panel('calendar', 'Waiting for a decision', 'Applications that are not hired, rejected or withdrawn, by days since they arrived.', aging)}
      ${panel('check', 'Time to hire', 'Calendar days from application to signed contract, by month of signature. Hires without a signature date are left out.', dataTable(data.timeToHire, 'No signed contracts in this selection.'))}
      ${panel('pie', 'Applications by source', 'Hire rate is signed contracts divided by applications from that source.', `<div class="side"><div>${donut(data.sources)}</div>${dataTable(data.sources)}</div>`, 'wide')}
      ${panel('star', 'Skills: demand and supply', 'Published jobs asking for the skill, next to all candidates who list it.', `<div class="side">${bars(data.skills, 'skill', 'jobs_asking', { suffix: ' jobs' })}${dataTable(data.skills)}</div>`, 'wide')}
      ${panel('building', 'Companies', 'The 15 companies with the most applications in the period.', dataTable(data.companies), 'wide')}
      ${panel('users', 'Recruiter workload', 'The 15 recruiters with the most open applications. Shown by number; names and contacts are not loaded.', dataTable(data.recruiters), 'wide')}
    </div><p class="panel foot-note">Source: PostgreSQL, read in ${fmt(ms)} ms as one consistent snapshot.</p>`;
}

// ── Market Insights (users) ────────────────────────────────────────────────
function renderInsights(el) {
  el.innerHTML = hero('Market Insights', 'What the job market is asking for') + `
    <section class="panel filter-panel" data-filters hidden aria-label="Filters"></section><div data-results aria-live="polite"></div>`;
  mountAnalytics(el, '/api/analytics/public', ['industry', 'city', 'type', 'level', 'category'], ({ data, ms, minGroupSize: n }) => {
    const t = data.totals[0], months = data.trend.slice().reverse();
    const share = (icon, title, rows) => panel(icon, title, '', bars(rows, 'name', 'jobs') + asTable(rows));
    return `<div class="kpis kpis4">${kpi('briefcase', t.published_jobs, 'Published jobs')}${kpi('check', t.open_jobs, 'Open for applications', 'Deadline not passed')}
        ${kpi('users', t.vacancies, 'Vacancies', 'Positions in those jobs')}${kpi('building', t.hiring_companies, 'Companies hiring', `In ${fmtNum(t.cities)} cities`)}</div>
      <div class="grid2">
        ${share('chart', 'Jobs by industry', data.industries)}
        ${panel('star', 'Most requested skills', `Published jobs that list the skill. Skills in fewer than ${n} jobs are left out.`, bars(data.skills, 'skill', 'jobs', { empty: `No skill is requested by ${n} or more of these jobs.` }) + asTable(data.skills))}
        ${share('grid', 'Jobs by category', data.categories)}
        ${share('pin', 'Jobs by city', data.cities)}
        ${share('file', 'Jobs by employment type', data.types)}
        ${panel('calendar', 'New jobs per month', 'Published jobs by posting date.', `<div class="cols1">${columns(months, 'month', 'job_postings', 'Job postings')}</div>` + asTable(months))}
        ${panel('chart', 'Advertised salaries', `Average monthly range in the job's own currency. Amounts in different currencies are never combined, and groups with fewer than ${n} jobs are left out.`, dataTable(data.salaries, `No currency and level has ${n} or more jobs here.`), 'wide')}
      </div><p class="panel foot-note">Source: PostgreSQL, read in ${fmt(ms)} ms. Only published job postings are used. Groups with fewer than ${n} jobs are added up as “Other” or left out.</p>`;
  });
}

// ── Smart SQL Reports ──────────────────────────────────────────────────────
const MAX_METRICS = 4;
async function renderReports(el) {
  el.innerHTML = hero('Smart SQL Reports', 'Pick what to measure. The server writes the SQL.', false) + `<div class="pg"><section class="panel"><div id="builder">${loading('Loading reports…')}</div></section>
    <section class="panel" id="report"><div class="empty">Choose a report on the left and run it.</div></section></div>`;
  let catalog, options;
  try { [catalog, options] = await Promise.all([api('/api/reports/catalog'), getFilterOptions()]); } catch (e) { if (el.isConnected && $('#builder')) $('#builder').innerHTML = problem(e); return; }
  const box = $('#builder'), out = $('#report'); if (!box) return;
  const domains = [...new Set(catalog.map(r => r.domain))];
  let chosen, filters;

  const pick = id => {
    chosen = catalog.find(r => r.id === id); filters = {};
    box.innerHTML = `<form class="steps">
      <fieldset><legend><i>1</i> Report</legend><select id="rep" aria-label="Report">${domains.map(d => `<optgroup label="${esc(d)}">${catalog.filter(r => r.domain === d).map(r => `<option value="${r.id}" ${r.id === id ? 'selected' : ''}>${esc(r.title)}</option>`).join('')}</optgroup>`).join('')}</select><p class="help">${esc(chosen.description)}</p></fieldset>
      <fieldset><legend><i>2</i> Measure <small>up to ${MAX_METRICS}</small></legend>${chosen.metrics.map((m, i) => `<label class="opt" title="${esc(m.help)}"><input type="checkbox" name="m" value="${m.id}" ${i < 2 ? 'checked' : ''}><span>${esc(m.label)}<small>${esc(m.help)}</small></span></label>`).join('')}</fieldset>
      <fieldset><legend><i>3</i> Group by</legend><select id="dim" aria-label="Group by">${chosen.dimensions.map(d => `<option value="${d.id}">${esc(d.label)}</option>`).join('')}</select></fieldset>
      ${chosen.filters.length ? '<fieldset><legend><i>4</i> Filter</legend><div id="repFilters"></div></fieldset>' : ''}
      <button class="btn wide" type="submit">${ico('play', 14)} Run report</button></form>`;
    if (chosen.filters.length) mountFilters($('#repFilters'), chosen.filters.map(f => f.id), options, f => { filters = f; }, chosen.dateLabel);
    $('#rep').onchange = e => { pick(e.target.value); $('#rep').focus(); };
    const boxes = [...box.querySelectorAll('[name=m]')], limit = () => {
      const on = boxes.filter(b => b.checked).length;
      boxes.forEach(b => { b.disabled = !b.checked && on >= MAX_METRICS; });
      $('[type=submit]', box).disabled = !on;
    };
    boxes.forEach(b => { b.onchange = limit; }); limit();
    $('form', box).onsubmit = e => { e.preventDefault(); run({ report: chosen.id, metrics: boxes.filter(b => b.checked).map(b => b.value), dimension: $('#dim').value, filters }); };
  };

  const run = async request => {
    const btn = $('[type=submit]', box); btn.disabled = true; out.innerHTML = loading('Running…');
    try {
      const r = await postJson('/api/reports/run', request); if (!out.isConnected) return;
      const [dim, first] = r.columns;
      out.innerHTML = `<header><h3>${ico('chart')} ${esc(r.title)}</h3><span class="row-end"><span class="pill">PostgreSQL · ${r.rowCount} rows · ${r.ms} ms</span><button class="btn ghost small" id="csv" ${r.rowCount ? '' : 'disabled'}>Download CSV</button></span></header><div class="body">
        <p class="help">${Object.keys(r.filters).length ? `Filters: ${Object.entries(r.filters).map(([k, v]) => `${esc(FILTER_NAMES[k] || pretty(k))} = ${esc(options[k]?.find(o => o.id === v)?.name ?? v)}`).join(', ')}.` : 'No filters.'} ${esc(r.note || '')} ${r.rowCount === r.maxRows ? `Only the first ${r.maxRows} rows are shown.` : ''}</p>
        ${r.rowCount && r.chart ? `<h4>${esc(first)}</h4>${r.time && r.rows.length > 1 ? `<div class="cols1">${columns(r.rows, dim, first, first)}</div>` : bars(r.rows.slice(0, 15), dim, first, { empty: 'All values are zero.' })}${r.rows.length > 15 && !r.time ? '<p class="help">The chart shows the first 15 groups; the table has all of them.</p>' : ''}<h4>Result</h4>` : ''}
        ${dataTable(r.rows)}
        <h4>SQL that ran</h4>${sqlBox('repSql', r.sql)}
        <p class="help">${r.params.length ? `Values sent separately: ${r.params.map((p, i) => `<code>$${i + 1} = ${esc(p)}</code>`).join(' ')}. ` : ''}Values never become part of the SQL text, so they cannot change what it does.</p></div>`;
      wireCopy($('#repSql'));
      $('#csv').onclick = () => download(request);
    } catch (e) { if (out.isConnected) out.innerHTML = problem(e); }
    btn.disabled = false;
  };
  const download = async request => {
    try {
      const res = await fetch('/api/reports/export', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request) });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'Download failed.');
      const a = document.createElement('a'); a.href = URL.createObjectURL(await res.blob()); a.download = `${request.report}.csv`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch (e) { toast(e.message); }
  };
  pick(catalog[0].id);
}

// ── Performance Lab ────────────────────────────────────────────────────────
const msText = v => `${Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ms`;
async function renderPerformance(el) {
  el.innerHTML = hero('Performance Lab', 'Real execution plans from PostgreSQL', false) + `<section class="panel"><div class="tabs" role="group" aria-label="Section"></div><div class="body" id="lab">${loading('Loading…')}</div></section>`;
  let lab; try { lab = await api('/api/performance/queries'); } catch (e) { if ($('#lab')) $('#lab').innerHTML = problem(e); return; }
  if (!$('#lab')) return;
  tabs(el, [['plan', 'Execution plan', planTab], ['history', 'Measured runs', historyTab], ['indexes', 'Indexes', indexTab]]);

  function planTab(box) {
    if (!config.dbConnected) { box.innerHTML = '<div class="empty">PostgreSQL is not connected. The lab only shows real measurements, so there is nothing to display.</div>'; return; }
    const groups = [...new Set(lab.queries.map(q => q.group))];
    box.innerHTML = `<p class="help">EXPLAIN (ANALYZE, BUFFERS) runs the query for real, in a read-only transaction with a 10-second limit. Only the approved queries below can be chosen.</p>
      <div class="filters"><label class="grow">Query<select id="lq">${groups.map(g => `<optgroup label="${esc(g)}">${lab.queries.filter(q => q.group === g).map(q => `<option value="${q.id}">${esc(q.title)}</option>`).join('')}</optgroup>`).join('')}</select></label>
      <label>Row limit<select id="ll"><option>25</option><option selected>100</option><option>1000</option></select></label>
      <label>Runs<select id="lr"><option>1</option><option selected>3</option><option>5</option></select></label>
      <button class="btn" id="lgo">${ico('play', 14)} Run EXPLAIN ANALYZE</button><button class="btn ghost" id="lcmp">Compare both versions</button></div>
      <p class="help" id="ld"></p><div id="lout" aria-live="polite"></div>`;
    const sel = $('#lq'), current = () => lab.queries.find(q => q.id === sel.value);
    const sync = () => { const q = current(); $('#ld').textContent = q.description; $('#lcmp').hidden = !q.compareWith; $('#ll').disabled = q.fixedLimit; $('#lout').innerHTML = sqlBox('labSql', q.sql); wireCopy($('#labSql')); };
    sel.onchange = sync; sync();
    const measure = id => postJson('/api/performance/explain', { id, limit: +$('#ll').value, runs: +$('#lr').value });
    const work = async fn => {
      const out = $('#lout'); $('#lgo').disabled = $('#lcmp').disabled = true; out.innerHTML = loading('PostgreSQL is running the query…');
      try { const html = await fn(); if (out.isConnected) { out.innerHTML = html; out.querySelectorAll('.sqlbox').forEach(wireCopy); } } catch (e) { if (out.isConnected) out.innerHTML = problem(e); }
      if (out.isConnected) $('#lgo').disabled = $('#lcmp').disabled = false;
    };
    $('#lgo').onclick = () => work(async () => { const r = await measure(sel.value); lab.history = r.history; return planHtml(r); });
    $('#lcmp').onclick = () => work(async () => {
      const a = await measure(sel.value), b = await measure(current().compareWith); lab.history = b.history;
      const [slow, fast] = a.medianMs >= b.medianMs ? [a, b] : [b, a];
      return `<p class="answer"><b>${esc(fast.title)}</b> took ${msText(fast.medianMs)}, <b>${esc(slow.title)}</b> ${msText(slow.medianMs)} (${(slow.medianMs / Math.max(fast.medianMs, .001)).toFixed(1)} times as long). Median of ${a.runs} run${a.runs > 1 ? 's' : ''} each, just now, on the same data.</p>
        ${dataTable([a, b].map(r => ({ Version: r.title, 'Median ms': r.medianMs, 'Fastest ms': r.fastestMs, 'Slowest ms': r.slowestMs, 'Rows in largest step': r.largestStepRows, 'Pages read': r.sharedHit + r.sharedRead })))}
        ${[a, b].map(r => `<h4 class="plan-title">${esc(r.title)}</h4>${planHtml(r, true)}`).join('')}`;
    });
  }
  function planHtml(r, brief) {
    const p = r.plan, slowest = Math.max(.001, ...p.nodes.map(n => n.selfMs));
    return `${brief ? '' : `<div class="facts"><div><b>${msText(r.medianMs)}</b>Execution, median of ${r.runs}</div><div><b>${msText(p.planningMs)}</b>Planning</div><div><b>${fmtNum(p.returnedRows)}</b>Rows returned</div><div><b>${fmtNum(p.largestStepRows)}</b>Rows in largest step</div><div><b>${fmtNum(p.sharedHit)} / ${fmtNum(p.sharedRead)}</b>Pages from memory / disk</div></div>`}
      ${p.notes.length ? `<ul class="notes">${p.notes.map(n => `<li>${badge(n.level === 'warn' ? 'warn' : 'info', n.level === 'warn' ? 'Look here' : 'Fine')} ${esc(n.text)}</li>`).join('')}</ul>` : ''}
      <p class="help">Read from the most indented step outwards. “Expected” is the planner's estimate; “actual”, time and pages were measured. Time is spent in that step alone.${p.indexesUsed.length ? ` Indexes used: ${esc(p.indexesUsed.join(', '))}.` : ' No index was used.'}</p>
      <div class="tbl-wrap plan" tabindex="0"><table class="t"><thead><tr><th scope="col">Step</th><th scope="col" class="n">Expected rows</th><th scope="col" class="n">Actual rows</th><th scope="col" class="n">Repeats</th><th scope="col">Time</th><th scope="col" class="n">Pages: memory / disk</th></tr></thead><tbody>
      ${p.nodes.map(n => `<tr><td style="padding-left:${12 + Math.min(n.depth, 14) * 14}px"><b>${esc(n.type)}</b>${n.joinType && !/^Inner$/.test(n.joinType) ? ` <span class="muted">${esc(n.joinType)}</span>` : ''}${n.relation ? ` on ${esc(n.relation)}` : ''}${n.index ? ` <span class="muted">using ${esc(n.index)}</span>` : ''}
        ${n.condition || n.filter ? `<small title="${esc(n.condition || n.filter)}">${esc(clip(n.condition || n.filter, 90))}</small>` : ''}</td><td class="n">${fmtNum(n.estimatedRows)}</td><td class="n">${n.loops ? fmtNum(n.actualRows) : 'not run'}</td><td class="n">${fmtNum(n.loops)}</td>
        <td class="time"><i style="width:${(70 * n.selfMs / slowest).toFixed(1)}px"></i> ${msText(n.selfMs)}</td><td class="n">${fmtNum(n.sharedHit)} / ${fmtNum(n.sharedRead)}</td></tr>`).join('')}</tbody></table></div>
      ${brief ? '' : `<h4>SQL</h4>${sqlBox('labSql', r.sql)}`}`;
  }
  function historyTab(box) {
    box.innerHTML = `<p class="help">Measurements taken here since the server started. They are not saved. Compare only runs with the same row limit.</p>` + dataTable(lab.history.map(h => ({ Time: when(h.at), Query: h.title, 'Row limit': h.limit ?? 'default', Runs: h.runs, 'Median ms': h.medianMs, 'Fastest ms': h.fastestMs, 'Slowest ms': h.slowestMs, 'Rows in largest step': h.largestStepRows, 'Pages from disk': h.sharedRead })), 'Nothing measured yet. Run a query on the first tab.');
  }
  async function indexTab(box) {
    box.innerHTML = loading('Reading the index catalog…');
    let d; try { d = await api('/api/performance/indexes'); } catch (e) { box.innerHTML = problem(e); return; }
    box.innerHTML = `<p class="help">Suggestions to review, not advice to follow blindly. An index speeds up some reads, slows down every write, and does nothing for small tables. This page cannot create or drop one.</p>
      <h4>Foreign keys without an index, largest tables first</h4>${dataTable(d.unindexed.map(u => ({ Table: u.table, Column: u.column, Rows: u.rows, 'Statement to test': u.suggestion })))}
      <h4>Indexes another index already covers</h4>${dataTable(d.redundant.map(u => ({ Index: u.index, Table: u.table, 'Covered by': u.covered_by })), 'None.')}
      <h4>All ${d.indexes.length} indexes</h4><p class="help">“Uses” counts index scans since PostgreSQL last reset its statistics.</p>${dataTable(d.indexes.map(i => ({ Table: i.table, Index: i.index, Uses: i.scans, Size: i.size, Unique: i.unique ? 'yes' : 'no', Definition: i.definition })))}`;
  }
}

/** Tab strip; each tab renders into the panel body when opened. */
function tabs(el, list, first = list[0][0]) {
  const strip = $('.tabs', el), box = strip.nextElementSibling;
  const open = id => {
    strip.innerHTML = list.map(([k, l]) => `<button aria-pressed="${k === id}" class="${k === id ? 'on' : ''}" data-t="${k}">${l}</button>`).join('');
    strip.querySelectorAll('button').forEach(b => { b.onclick = () => { open(b.dataset.t); $('.on', strip).focus({ preventScroll: true }); }; });
    const pane = document.createElement('div'); box.replaceChildren(pane);   // a late answer for a closed tab lands in a detached node
    list.find(t => t[0] === id)[2](pane);
  };
  open(first);
}

// ── Data Quality ───────────────────────────────────────────────────────────
const KINDS = [['business', 'Business rules', 'Rules from the requirements that the schema does not enforce by itself.'],
  ['schema', 'Schema', 'What the connected database should contain according to schema.sql. PostgreSQL enforces these constraints itself.'],
  ['completeness', 'Completeness', 'Optional information. Missing values are allowed and never count as errors.']];
async function renderQuality(el) {
  el.innerHTML = hero('Data Quality', 'Read-only checks on the connected database', false) + `<div id="dq">${loading('Loading checks…')}</div>`;
  const box = $('#dq'), note = { passed: ['ok', 'Passed'], warning: ['warn', 'Warning'], error: ['bad', 'Error'], failed: ['bad', 'Could not run'] };
  const draw = d => {
    const s = d.summary, ran = d.checks.length - s.notRun;
    box.innerHTML = `<div class="kpis kpis4">${kpi('check', ran ? s.passed : null, 'Checks passed', `of ${d.checks.length}`)}${kpi('info', ran ? s.warnings : null, 'Warnings', 'Unusual or out of date')}
        ${kpi('shield', ran ? s.errors : null, 'Errors', 'Data contradicts a rule')}${kpi('grid', s.notRun + s.failed, 'Without a result', s.failed ? `${s.failed} could not run` : s.notRun ? 'Not run yet' : 'Every check has run')}</div>
      <section class="panel"><header><h3>${ico('check')} Checks</h3><span class="row-end"><span class="pill">${d.lastFullScan ? `Last full scan ${when(d.lastFullScan)}` : 'No full scan yet'}</span><button class="btn" data-run="">${ico('play', 14)} Run all checks</button></span></header>
      <div class="body"><p class="help">Nothing here changes data. Each check lists what to fix by hand, and shows record numbers only. Results are kept until the server restarts.</p>
      ${KINDS.map(([kind, title, help]) => `<h4>${title}</h4><p class="help">${help}</p><ul class="checks">${d.checks.filter(c => c.kind === kind).map(c => {
        const r = d.results[c.id], [tone, text] = r ? note[r.status] : ['none', 'Not run'];
        const label = r?.status === 'passed' && kind !== 'schema' ? 'None found' : text;   // titles name the problem, so "passed" would read the wrong way round
        const open = r && r.status !== 'passed';
        return `<li><details ${open ? 'open' : ''}><summary>${badge(tone, label)}<span>${esc(c.title)}</span><b>${r?.affected ? (kind === 'schema' ? `differs by ${fmt(r.affected)}` : `${fmt(r.affected)} affected`) : ''}</b></summary>
          <dl><dt>Rule</dt><dd>${esc(c.basis)}</dd><dt>Tables</dt><dd>${esc(c.tables.join(', '))}</dd><dt>If it fails</dt><dd>${c.severity === 'error' ? 'Error: the data contradicts a rule.' : c.kind === 'completeness' ? 'Warning: allowed, but useful to have.' : 'Warning: allowed by the database, but someone should look.'}</dd>
          ${r?.examples?.length ? `<dt>Examples</dt><dd>${esc(c.idLabel || c.tables[0])} ${r.examples.map(i => `#${i}`).join(', ')}</dd>` : ''}<dt>To fix</dt><dd>${esc(c.fix)}</dd></dl>
          <button class="btn ghost small" data-run="${c.id}">Run this check</button>${r ? ` <span class="muted">${when(r.at)} · ${r.ms} ms</span>` : ''}</details></li>`; }).join('')}</ul>`).join('')}</div></section>`;
    box.querySelectorAll('[data-run]').forEach(b => { b.onclick = async () => {
      box.querySelectorAll('[data-run]').forEach(x => { x.disabled = true; }); b.textContent = 'Running…';
      try { const next = await postJson('/api/quality/run', b.dataset.run ? { id: b.dataset.run } : {}); if (box.isConnected) draw(next); }
      catch (e) { if (box.isConnected) box.innerHTML = problem(e); }
    }; });
  };
  if (!config.dbConnected) { box.innerHTML = '<div class="empty">PostgreSQL is not connected, so no check can run. No score is shown.</div>'; return; }
  try { const d = await api('/api/quality/summary'); if (box.isConnected) draw(d); } catch (e) { if (box.isConnected) box.innerHTML = problem(e); }
}

// ── Security & Audit ───────────────────────────────────────────────────────
async function renderSecurity(el) {
  el.innerHTML = hero('Security & Audit', 'Who may see what, and what happened', false) + `<section class="panel"><div class="tabs" role="group" aria-label="Section"></div><div class="body">${loading('Loading…')}</div></section>`;
  let d; try { d = await api('/api/security/overview'); } catch (e) { const b = $('.panel .body', el); if (b) b.innerHTML = problem(e); return; }
  if (!el.contains($('.tabs', el))) return;
  const mark = on => on ? '<span class="yes">✓<span class="sr"> allowed</span></span>' : '<span class="no">–<span class="sr"> not allowed</span></span>';
  const matrix = (first, rows) => `<div class="tbl-wrap"><table class="t"><thead><tr><th scope="col">${first}</th>${d.roles.map(r => `<th scope="col">${esc(ROLE_LABEL[r] || r)}</th>`).join('')}</tr></thead><tbody>${rows.map(([name, access]) => `<tr><td>${name}</td>${d.roles.map(r => `<td>${mark(access === 'public' || access.includes(r))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const list = items => items === null ? '<span class="muted">Not available without a database connection</span>' : `<div class="chips">${items.map(i => `<span class="chip">${esc(i)}</span>`).join('')}</div>`;
  const auditNote = `<p class="answer">${badge(d.audit.tone, d.audit.state === 'active' ? 'Active' : 'Off')} ${esc(d.audit.message)}${d.audit.failed ? ` ${d.audit.failed} write${d.audit.failed > 1 ? 's' : ''} failed since the server started; see the server log.` : ''}</p>`;

  const pagedTab = (url, note, columnsOf) => async box => {
    const load = async page => {
      box.innerHTML = loading('Loading…');
      try {
        const r = await api(`${url}?page=${page}`);
        box.innerHTML = `${note(r)}${dataTable(r.rows.map(columnsOf), 'No entries.')}<div class="bar-row"><button class="btn ghost small" data-p="${page - 1}" ${page > 1 ? '' : 'disabled'}>Newer</button><span class="muted">Page ${page}</span><button class="btn ghost small" data-p="${page + 1}" ${r.hasMore ? '' : 'disabled'}>Older</button></div>`;
        box.querySelectorAll('[data-p]').forEach(b => { b.onclick = () => load(+b.dataset.p); });
      } catch (e) { box.innerHTML = problem(e); }
    };
    load(1);
  };

  tabs(el, [
    ['access', 'Access matrix', box => { box.innerHTML = `<p class="help">Read from the rules the server enforces on every request. “User” sessions are anonymous: anyone can enter with any name.</p>
      <h4>Pages</h4>${matrix('Page', d.pages.map(p => [esc((NAV.find(n => n[0] === p.page) || [, p.page])[1]), p.access]))}
      <h4>API</h4>${matrix('Endpoint', d.api.map(a => [`<code>${a.method} ${esc(a.path)}</code>${a.access === 'public' ? ' <span class="muted">open, needed to sign in and out</span>' : ''}`, a.access]))}`; }],
    ['policy', 'Assistant data', box => { box.innerHTML = `<p class="help">What the NL2SQL assistant can reach. The list is an allowlist: a new table or column stays hidden until someone adds it. Column names are listed, never values.</p>
      ${d.chatbot.policy.map(p => `<h4>${esc(ROLE_LABEL[p.role])}: ${p.allowedTables.length} tables readable${p.blockedTables ? `, ${p.blockedTables.length} blocked` : ''}</h4>
      <details><summary>Readable tables</summary>${list(p.allowedTables)}</details><details><summary>Blocked tables</summary>${list(p.blockedTables)}</details><details><summary>Columns this role can see nowhere</summary>${list(p.hiddenColumns)}</details>`).join('')}`; }],
    ['audit', 'Audit log', pagedTab('/api/security/audit', () => `${auditNote}<p class="help">Table Audit_Log, newest first. People appear by role and number only.</p>`, r => ({ Time: r.occurred_at, Actor: r.actor, Action: r.action.replace(/_/g, ' '), Resource: r.resource, Record: r.record_id === null ? null : `#${r.record_id}` }))],
    ['logins', 'Admin sign-ins', pagedTab('/api/security/logins', r => `<p class="help">Table Login_History, administrators only; the last part of each address is removed. All accounts together: ${fmt(r.totals.sign_ins)} sign-ins by ${fmt(r.totals.accounts)} accounts, ${fmt(r.totals.admin_sign_ins)} of them by administrators.</p>`, r => ({ Time: r.login_time, Account: r.account, Address: r.ip, Device: r.device }))],
    ['refused', 'Refused requests', box => { box.innerHTML = `<p class="help">${esc(d.activity.note)} Questions, SQL and data are never recorded.</p><div class="facts">${d.activity.counts.map(c => `<div><b>${fmt(c.count)}</b>${esc(c.label)}</div>`).join('')}</div>
      ${dataTable(d.activity.recent.map(e => ({ Time: when(e.at), Role: ROLE_LABEL[e.role] || 'Not signed in', Event: e.action.replace(/_/g, ' '), Resource: e.resource, Reason: e.reason })), 'Nothing was refused since the server started.')}`; }],
    ['logins-db', 'Database logins', box => { box.innerHTML = d.databaseRoles.available ? `<p class="help">Rights as PostgreSQL evaluates them. Created by db/duckdb/roles.sql and roles_chatbot.sql; logins that do not exist are not listed.</p>${dataTable(d.databaseRoles.rows.map(r => ({ Login: r.name + (r.is_app_login ? ' (this website)' : ''), Superuser: r.superuser ? 'yes' : 'no', 'Tables readable': r.tables_readable, 'Some columns only': r.tables_partly_readable, 'Views readable': r.views_readable, 'Tables writable': r.tables_writable, 'Reads password hashes': r.reads_password_hash ? 'yes' : 'no', 'Reads email or phone': r.reads_contacts ? 'yes' : 'no' })))}` : '<div class="empty">Not available. The database is not connected or does not let this login read the grants.</div>'; }],
    ['settings', 'Settings', box => { box.innerHTML = `<p class="help">Whether something is set, never its value. Groups smaller than ${d.minGroupSize} are hidden from users.</p><ul class="checks">${d.settings.map(s => `<li class="setting">${badge(s.tone, s.on ? 'Yes' : 'No')}<div><b>${esc(s.label)}</b><small>${esc(s.help)}</small></div></li>`).join('')}</ul>`; }],
  ]);
}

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
    <p>${isAdmin() ? `<b>Dashboard</b> shows the hiring funnel, waiting applications, time to hire, sources, skills, companies and recruiter workload, with filters. <b>Entities</b> groups the tables into domains and draws each ERD from the database catalog, so it always matches the real schema. <b>Performance Lab</b> runs approved queries through EXPLAIN ANALYZE. <b>Data Quality</b> compares the data with the documented rules. <b>Security &amp; Audit</b> shows the access rules in force, the audit log and refused requests. ` : `<b>Market Insights</b> shows published jobs, requested skills and advertised salaries as totals. `}<b>SQL Playground</b> runs ready-made analytical queries. <b>NL2SQL Assistant</b> turns a question into a read-only SELECT using an LLM, runs it and explains the result. <b>Smart SQL Reports</b> builds a report from approved measures and shows the SQL it ran.</p>
    <h3>Safety</h3>
    <p>Everything runs in read-only transactions with a time limit. The assistant accepts one SELECT, checked with PostgreSQL's own parser against a list of permitted tables and columns. Reports are put together on the server from fixed building blocks; what you choose is sent as values, never as SQL. Figures always come from the connected database. If it is not reachable, pages say so instead of showing sample numbers.</p>
    ${isAdmin() ? `<h3>Configuration</h3>
    <p><code>DATABASE_URL</code> or <code>POSTGRES_HOST/PORT/DB/USER/PASSWORD</code>, <code>POSTGRES_SSL</code>, <code>LLM_API_KEY</code>, <code>LLM_BASE_URL</code>, <code>LLM_MODEL</code>, optional <code>POWER_BI_EMBED_URL</code>, <code>CHATBOT_DATABASE_URL</code>, <code>REPORTING_DATABASE_URL</code>, <code>ADMIN_AUDIT_USER_ID</code>, <code>PUBLIC_MIN_GROUP_SIZE</code>.</p>` : ''}
    <h3>Access</h3>
    <p>Two roles are available. <b>Admin</b> signs in with the credentials configured on the server and can use every admin page. <b>User</b> enters with a name only. That name is not an account: user sessions are anonymous and read-only, and never show a person's name, contact details or pay. Permissions are checked by the server on every page load and API request.</p>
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
