/* JobPortal · Role selection & sign-in. Vanilla JS, no build step.
   Credentials are only ever POSTed to the server; nothing is stored in the browser. */
(() => {
'use strict';

const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ICONS = {
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 012-2h2a2 2 0 012 2v2"/><path d="M3 13h18"/>',
  shield: '<path d="M12 3l7 3v6c0 4.5-3 7.7-7 9-4-1.3-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4 4-6.5 8-6.5s7.2 2.5 8 6.5"/>',
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  code: '<path d="M8 8l-5 4 5 4"/><path d="M16 8l5 4-5 4"/><path d="M14 5l-4 14"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 5.1A10.8 10.8 0 0112 5c6.4 0 10 7 10 7a17.6 17.6 0 01-3.2 4.1M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7c1.9 0 3.5-.6 4.9-1.4"/><path d="M9.9 9.9a3 3 0 004.2 4.2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
  moon: '<path d="M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z"/>',
};
const ico = (n, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

// Same rule as the server (server/auth.js validateName) — the server re-checks it.
const NAME_RE = /^[\p{L}\p{N}][\p{L}\p{M}\p{N} .'_-]*$/u;
function checkName(raw) {
  const name = raw.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!name) return 'Please enter your name.';
  if ([...name].length < 2) return 'Name must be at least 2 characters.';
  if ([...name].length > 40) return 'Name must be at most 40 characters.';
  if (!NAME_RE.test(name)) return "Use letters, numbers, spaces and . ' - _ only.";
  return '';
}

async function post(url, body) {
  const r = await fetch(url, {
    method: 'POST', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  let data = null;
  try { data = await r.json(); } catch { /* ignore */ }
  if (!r.ok) throw new Error(data?.error || `Request failed (${r.status})`);
  return data;
}

// ── Decoration & theme ─────────────────────────────────────────────────────
function paintIcons(root = document) {
  root.querySelectorAll('[data-ico]').forEach(el => {
    const big = el.classList.contains('ico');
    el.innerHTML = ico(el.dataset.ico, big ? 26 : el.tagName === 'LI' ? 16 : 15) + (el.tagName === 'LI' ? `<span>${esc(el.textContent)}</span>` : '');
  });
}
function skyline() {
  let x = 0, seed = 7, r = '';
  while (x < 520) {
    seed = (seed * 9301 + 49297) % 233280; const w = 16 + (seed % 26);
    seed = (seed * 9301 + 49297) % 233280; const h = 24 + (seed % 100);
    r += `<rect x="${x}" y="${140 - h}" width="${w}" height="${h}" fill="none" stroke="currentColor" stroke-width="1"/>`;
    x += w + 4;
  }
  $('#sky').innerHTML = r;
}
function setTheme(t) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('theme', t); } catch { /* ignore */ }
  $('#themeBtn').innerHTML = ico(t === 'dark' ? 'sun' : 'moon', 20);
}

// ── Views & transitions ────────────────────────────────────────────────────
const VIEW_OF = { '/login': 'role', '/login/admin': 'admin', '/login/user': 'user' };
const PATH_OF = { role: '/login', admin: '/login/admin', user: '/login/user' };
let current = null;

function show(view, { push = false, instant = false } = {}) {
  if (push && location.pathname !== PATH_OF[view]) history.pushState({ view }, '', PATH_OF[view]);
  if (view === current) return;
  const prev = current && $(`[data-view="${current}"]`);
  const next = $(`[data-view="${view}"]`);
  current = view;
  const enter = () => {
    next.hidden = false;
    if (!instant) { next.classList.add('enter'); requestAnimationFrame(() => requestAnimationFrame(() => next.classList.remove('enter'))); }
    const f = next.querySelector('input'); if (f) setTimeout(() => f.focus({ preventScroll: true }), instant ? 0 : 160);
  };
  document.querySelectorAll('.auth-view').forEach(v => { if (v !== prev && v !== next) v.hidden = true; });
  if (prev && !instant) {
    prev.classList.add('leave');
    setTimeout(() => { prev.hidden = true; prev.classList.remove('leave'); enter(); }, 170);
  } else { if (prev) prev.hidden = true; enter(); }
  document.title = (view === 'admin' ? 'Admin sign in' : view === 'user' ? 'Enter as User' : 'Choose your role') + ' · JobPortal';
}

function notice(text) { const n = $('#notice'); n.textContent = text; n.hidden = !text; }

// Fade the page out, then let the server send us to the right home page.
function enterApp(home) {
  document.body.classList.add('auth-exit');
  setTimeout(() => location.replace(`/${home}`), 260);
}

function busy(btn, on, label) { btn.disabled = on; btn.textContent = on ? 'Please wait…' : label; }

// ── Admin form ─────────────────────────────────────────────────────────────
function wireAdmin() {
  const form = $('#adminForm'), err = $('#adminErr'), btn = $('#adminBtn');
  const u = $('#adminUser'), p = $('#adminPass'), tg = $('#pwToggle');
  const setTg = vis => { tg.innerHTML = ico(vis ? 'eyeOff' : 'eye', 18); tg.setAttribute('aria-pressed', String(vis)); tg.setAttribute('aria-label', vis ? 'Hide password' : 'Show password'); };
  setTg(false);
  tg.onclick = () => { const vis = p.type === 'password'; p.type = vis ? 'text' : 'password'; setTg(vis); p.focus(); };
  [u, p].forEach(i => i.addEventListener('input', () => { err.textContent = ''; i.classList.remove('bad'); }));

  form.addEventListener('submit', async e => {
    e.preventDefault();
    err.textContent = '';
    if (!u.value.trim() || !p.value) {
      err.textContent = 'Please enter both username and password.';
      (!u.value.trim() ? u : p).classList.add('bad'); (!u.value.trim() ? u : p).focus();
      return;
    }
    busy(btn, true, 'Login');
    try {
      const s = await post('/api/auth/admin/login', { username: u.value, password: p.value });
      p.value = '';
      enterApp(s.home);
    } catch (ex) {
      err.textContent = ex.message;
      p.value = ''; p.classList.add('bad'); p.focus();
      form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake');
      busy(btn, false, 'Login');
    }
  });
}

// ── User form ──────────────────────────────────────────────────────────────
function wireUser() {
  const form = $('#userForm'), err = $('#userErr'), btn = $('#userBtn'), n = $('#userName');
  n.addEventListener('input', () => { err.textContent = ''; n.classList.remove('bad'); });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const problem = checkName(n.value);
    if (problem) { err.textContent = problem; n.classList.add('bad'); n.focus(); return; }
    busy(btn, true, 'Enter');
    try {
      const s = await post('/api/auth/user/enter', { name: n.value });
      enterApp(s.home);
    } catch (ex) {
      err.textContent = ex.message; n.classList.add('bad'); n.focus();
      busy(btn, false, 'Enter');
    }
  });
}

// ── Boot ───────────────────────────────────────────────────────────────────
(function init() {
  $('#brandIco').innerHTML = ico('briefcase', 24);
  paintIcons();
  skyline();
  let t = 'dark'; try { t = localStorage.getItem('theme') || 'dark'; } catch { /* ignore */ }
  setTheme(t);
  $('#themeBtn').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');

  const params = new URLSearchParams(location.search);
  if (params.has('signed_out')) notice('You have been signed out.');
  else if (params.has('expired')) notice('Your session has ended. Please sign in again.');
  if (location.search) history.replaceState(history.state, '', location.pathname);

  document.addEventListener('click', e => {
    const a = e.target.closest('[data-go]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault(); notice(''); show(a.dataset.go, { push: true });
  });
  window.addEventListener('popstate', () => show(VIEW_OF[location.pathname] || 'role'));

  wireAdmin(); wireUser();
  show(VIEW_OF[location.pathname] || 'role', { instant: true });

  // Tell the visitor up front if the server has no admin credentials configured.
  fetch('/api/auth/status').then(r => r.json()).then(s => {
    if (!s.adminLoginEnabled) $('#adminErr').textContent = 'Admin login is not configured on the server (ADMIN_USERNAME / ADMIN_PASSWORD).';
  }).catch(() => { /* ignore */ });

  // Coming back via the browser's back button after signing in → re-check.
  window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
})();
})();
