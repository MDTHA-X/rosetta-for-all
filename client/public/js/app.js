// Router and runtime for the web client.
// Views are plain objects: { load(route, ctx), render(model, ctx), title?, actions?, inputs?, changes? }.
// Clicks reach views through data-act="name", typing through data-in="name", selects through data-change="name".
import { Auth, Tournaments, token } from './api.js';
import { h } from './util.js';
import { header, footer, errorBlock } from './ui.js';
import views from './views/index.js';

const THEME_KEY = 'rosetta_theme';

export const ctx = {
  user: null,
  route: { view: 'main' },
  prevHash: null, // the page before this one, so login can send people back
  state: {},
  model: null,
  error: null,
  busy: false,
  go(hash) { if (location.hash === hash) load(); else location.hash = hash; },
  update() { paint(); },
  reload() { return load({ quiet: true }); },
};

function parse(hash) {
  const p = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  if (!p.length) return { view: 'main' };
  if (['login', 'register', 'password', 'admins', 'new'].includes(p[0])) return { view: p[0] === 'new' ? 'tform' : p[0] };
  if (p[0] === 't' && /^\d+$/.test(p[1] || '')) {
    const id = Number(p[1]);
    const tab = p[2] || 'pairings';
    if (tab === 'player' && p[3]) return { view: 'player', id, pid: Number(p[3]) };
    if (tab === 'edit') return { view: 'tform', id };
    if (tab === 'players') return { view: 'players', id, dialog: p[3] === 'register' ? 'new' : p[4] === 'edit' ? Number(p[3]) : null };
    if (tab === 'pairings' || tab === 'standings') return { view: tab, id, round: p[3] ? Number(p[3]) : null };
  }
  return { view: 'main' };
}

const viewFor = (route) => views[route.view] || views.main;

let seq = 0;
let loadingTimer = null;
async function load({ quiet = false } = {}) {
  const my = ++seq;
  const route = ctx.route;
  const view = viewFor(route);
  const redirect = view.guard ? view.guard(ctx, route) : null;
  if (redirect) { location.replace(redirect); return; }
  if (!quiet) {
    clearTimeout(loadingTimer);
    loadingTimer = setTimeout(() => { if (my === seq && !ctx.model) paint(); }, 150);
  }
  try {
    const model = view.load ? await view.load(route, ctx) : {};
    if (my !== seq) return;
    ctx.model = model;
    ctx.error = null;
  } catch (e) {
    if (my !== seq) return;
    ctx.model = null;
    ctx.error = e;
  }
  clearTimeout(loadingTimer);
  paint();
}

function paint() {
  const view = viewFor(ctx.route);
  const app = document.getElementById('app');
  const active = document.activeElement;
  const focusId = active && active !== document.body ? active.id : null;
  const sel = focusId && typeof active.selectionStart === 'number' ? [active.selectionStart, active.selectionEnd] : null;
  let html;
  if (ctx.error) html = h`${header(ctx)}<main>${errorBlock(ctx.error)}</main>${footer()}`;
  else if (!ctx.model) html = h`${header(ctx)}<main><p class="loading">Loading…</p></main>`;
  else html = view.render(ctx.model, ctx);
  app.innerHTML = String(html);
  const title = ctx.model && view.title ? view.title(ctx.model, ctx) : '';
  document.title = title ? `${title} · Rosetta For All` : 'Rosetta For All';
  if (focusId) {
    const el = document.getElementById(focusId);
    if (el) {
      el.focus({ preventScroll: true });
      if (sel && el.setSelectionRange) { try { el.setSelectionRange(sel[0], sel[1]); } catch { /* not a text field */ } }
    }
  }
  if (view.after) view.after(ctx);
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#1C1E1C' : '#F0F1EF');
}

const globalActions = {
  theme() {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(THEME_KEY, next); } catch { /* private mode */ }
    applyTheme(next);
  },
  async logout() {
    await Auth.logout();
    token.set(null);
    ctx.user = null;
    ctx.go('#/');
  },
  reload() { ctx.model = null; ctx.error = null; load(); },
};

async function run(fn, el, ev) {
  if (ctx.busy) return;
  ctx.busy = true;
  try {
    await fn(el, ctx, ev);
  } catch (e) {
    ctx.state.error = e.message || 'Something went wrong.';
    paint();
  } finally {
    ctx.busy = false;
  }
}

function handler(kind) {
  return (ev) => {
    const attr = { click: 'act', input: 'in', change: 'change' }[kind];
    const el = ev.target.closest(`[data-${attr}]`);
    if (!el) return;
    const name = el.dataset[attr];
    const view = viewFor(ctx.route);
    const table = kind === 'click' ? view.actions : kind === 'input' ? view.inputs : view.changes;
    const fn = (table && table[name]) || (kind === 'click' ? globalActions[name] : null);
    if (!fn) return;
    if (kind === 'click') ev.preventDefault();
    if (kind === 'input') { fn(el, ctx, ev); return; } // typing never waits on the network
    run(fn, el, ev);
  };
}

document.addEventListener('click', handler('click'));
document.addEventListener('input', handler('input'));
document.addEventListener('change', handler('change'));
document.addEventListener('submit', (ev) => {
  const form = ev.target.closest('form[data-submit]');
  if (!form) return;
  ev.preventDefault();
  const view = viewFor(ctx.route);
  const fn = view.actions && view.actions[form.dataset.submit];
  if (fn) run(fn, form, ev);
});
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Escape') return;
  const view = viewFor(ctx.route);
  if (view.actions && view.actions.escape) run(view.actions.escape, ev.target, ev);
});

window.addEventListener('hashchange', (ev) => {
  const from = (ev.oldURL || '').split('#')[1];
  if (from !== undefined) ctx.prevHash = '#' + from;
  const next = parse(location.hash);
  const prev = ctx.route;
  const samePage = prev.view === next.view && prev.id === next.id;
  ctx.route = next;
  if (!samePage) { ctx.state = {}; ctx.model = null; ctx.error = null; window.scrollTo(0, 0); }
  load({ quiet: samePage });
});

async function boot() {
  let theme = null;
  try { theme = localStorage.getItem(THEME_KEY); } catch { /* private mode */ }
  if (!theme) theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  applyTheme(theme);
  if (token.get()) {
    try {
      const me = await Auth.me();
      if (me && me.logged_in) ctx.user = { id: me.id, username: me.username, is_super: !!me.is_super };
      else token.set(null);
    } catch { /* stay logged out if the server is down */ }
  }
  const slugMatch = !location.hash && location.pathname.match(/^\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/i);
  if (slugMatch) {
    try {
      const list = await Tournaments.list();
      const found = Array.isArray(list) && list.find((t) => t.slug && t.slug.toLowerCase() === slugMatch[1].toLowerCase());
      if (found) {
        history.replaceState(null, '', `/#/t/${found.id}/pairings`);
      }
    } catch { /* fall through to home if lookup fails */ }
  }
  ctx.route = parse(location.hash);
  load();
}

boot();
