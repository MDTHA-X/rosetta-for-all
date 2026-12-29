// Main: Rosetta For All tournament directory landing page (list-first, no pre-opened event).
import { Tournaments, Rounds } from '../api.js';
import { h, category, typeLabel, fmtDate, progressLabel, pips } from '../util.js';
import { header, footer, icons } from '../ui.js';
import { KING } from './auth.js';

async function load() {
  const list = await Tournaments.list();
  const rounds = await Promise.all(list.map((t) => Rounds.list(t.id).catch(() => [])));
  list.forEach((t, i) => { t.rounds = rounds[i]; });
  const activeCount = list.filter((t) => t.status !== 'completed').length;
  const intraCount = list.filter((t) => t.type === 'intradept').length;
  const openCount = list.length - intraCount;
  return { list, activeCount, intraCount, openCount };
}

function dirHeader(m, ctx) {
  const isSuper = !!(ctx.user && ctx.user.is_super);
  return h`<section class="dir-hero">
    <div class="dir-main">
      <div class="dir-title-wrap">
        <p class="lh-eye"><span class="sq-mark" aria-hidden="true"></span><span>Tournament Directory</span></p>
        <h1 class="dir-title">Tournaments</h1>
      </div>
      <div class="dir-right">
        <dl class="dir-counts">
          <div><dt>Total</dt><dd><span class="dig">${m.list.length}</span></dd></div>
          <div><dt>Active</dt><dd><span class="dig">${m.activeCount}</span></dd></div>
          <div><dt>Intra</dt><dd><span class="dig">${m.intraCount}</span></dd></div>
          <div><dt>Open</dt><dd><span class="dig">${m.openCount}</span></dd></div>
        </dl>
        ${isSuper ? h`<a class="btn btn-ink" href="#/new">New tournament</a>` : ''}
      </div>
    </div>
    <div class="dir-crest" aria-hidden="true">
      <div class="lh-split-bg"><span class="lh-half-dark"></span><span class="lh-half-light"></span></div>
      <div class="lh-checks"></div>
      <div class="lh-king">${KING}</div>
    </div>
  </section>`;
}

function row(t, ctx) {
  const s = ctx.state;
  const isSuper = !!(ctx.user && ctx.user.is_super);
  const label = progressLabel(t, t.rounds);
  const cat = category(t.time_control);
  const href = `#/t/${t.id}`;
  const asking = s.del === t.id;
  return h`<div class="tr">
    <div class="tr-name dk"><a href="${href}">${t.name}</a><div>Created ${fmtDate(t.created_at)}</div></div>
    <div class="dk"><strong>${t.time_control}</strong> <span class="mute">${cat}</span></div>
    <div class="o dk mute">${typeLabel(t.type)}</div>
    <div class="o dk prog"><span>${label}</span><span class="pips" aria-hidden="true">${pips(t, t.rounds).map((k) => h`<span class="pip ${k}"></span>`)}</span></div>
    <a class="tr-ph" href="${href}"><strong>${t.name}</strong><br><span>${t.time_control}${cat ? ` ${cat}` : ''} · ${label.charAt(0).toLowerCase() + label.slice(1)}</span></a>
    <div class="tr-act">
      ${isSuper && !asking ? h`<a class="ghost" href="#/t/${t.id}/edit">Edit</a><button type="button" class="ghost danger" data-act="ask-delete" data-id="${t.id}">Delete</button>` : ''}
      ${asking ? h`<button type="button" class="btn btn-red btn-sm" data-act="delete" data-id="${t.id}">Delete ${t.name}</button><button type="button" class="btn btn-line btn-sm" data-act="keep">Keep</button>` : ''}
      <a class="arrow dk" href="${href}" aria-label="Open ${t.name}">${icons.arrow}</a>
    </div>
  </div>`;
}

function render(m, ctx) {
  const s = ctx.state;
  const q = (s.q || '').trim().toLowerCase();
  const f = s.f || 'all';
  const isSuper = !!(ctx.user && ctx.user.is_super);
  const rows = m.list.filter((t) => (f === 'all' || (f === 'completed' ? t.status === 'completed' : t.status !== 'completed')) && t.name.toLowerCase().includes(q));
  const seg = (k, label) => h`<button type="button" id="flt-${k}" data-act="filter" data-f="${k}" aria-pressed="${String(f === k)}">${label}</button>`;
  return h`${header(ctx)}
  <main class="landing-page">
    ${dirHeader(m, ctx)}
    <section id="hall-directory" class="list">
      <div class="list-bar">
        <label class="sr" for="find-t">Search tournaments</label>
        <input id="find-t" class="search" type="search" placeholder="Search tournaments" value="${s.q || ''}" data-in="q" autocomplete="off">
        <div class="seg" role="group" aria-label="Status">${seg('all', 'All')}${seg('active', 'Active')}${seg('completed', 'Completed')}</div>
      </div>
      ${s.error ? h`<p class="err" role="alert">${s.error}</p>` : ''}
      <div class="rows">
        ${rows.map((t) => row(t, ctx))}
        ${!rows.length && m.list.length ? h`<div class="empty"><span>No tournament matches that search.</span><button type="button" class="btn btn-line" data-act="clear">Clear search</button></div>` : ''}
        ${!m.list.length ? h`<div class="empty"><span>There are no tournaments yet.</span>${isSuper ? h`<a class="btn btn-ink" href="#/new">Create the first tournament</a>` : ''}</div>` : ''}
      </div>
    </section>
  </main>
  ${footer()}`;
}

export default {
  load,
  render,
  title: () => 'Tournaments',
  inputs: {
    q(el, ctx) { ctx.state.q = el.value; ctx.update(); },
  },
  actions: {
    filter(el, ctx) { ctx.state.f = el.dataset.f; ctx.update(); },
    clear(el, ctx) { ctx.state.q = ''; ctx.state.f = 'all'; ctx.update(); },
    'ask-delete'(el, ctx) { ctx.state.del = Number(el.dataset.id); ctx.state.error = null; ctx.update(); },
    keep(el, ctx) { ctx.state.del = null; ctx.update(); },
    async delete(el, ctx) {
      await Tournaments.remove(Number(el.dataset.id));
      ctx.state.del = null;
      await ctx.reload();
    },
  },
};
