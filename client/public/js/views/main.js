// Main: the tournament being played, its boards, and every tournament.
import { Tournaments, Rounds, Players } from '../api.js';
import { h, raw, category, typeLabel, fmtDate, sides, roundState, progressLabel, pips, games } from '../util.js';
import { header, footer, icons } from '../ui.js';

async function load() {
  const list = await Tournaments.list();
  const rounds = await Promise.all(list.map((t) => Rounds.list(t.id).catch(() => [])));
  list.forEach((t, i) => { t.rounds = rounds[i]; });
  const active = list.filter((t) => t.status !== 'completed');
  const feat = active.find((t) => roundState(t, t.rounds).live) || active.find((t) => t.rounds.length) || active[0] || null;
  const players = feat ? await Players.list(feat.id) : [];
  const byId = {};
  for (const p of players) byId[p.id] = p;
  return { list, feat, players, byId };
}

function tile(p, byId, href) {
  if (p.is_bye) {
    const P = byId[p.bye_for_id];
    return h`<a class="bd" href="${href}" aria-label="${P ? P.name : 'A player'} has a bye">
      <span class="sq w"><span class="sq-top"><span class="sq-num">${p.board}</span><span class="dig">½</span></span><span class="sq-name"><b>${P ? P.name : '—'}</b><span>${P ? P.rating : ''}</span></span></span>
      <span class="sq b"><span class="sq-top"><span class="sq-num"></span></span><span class="sq-name"><b>Bye</b><span>Half a point</span></span></span>
    </a>`;
  }
  const W = byId[p.white_id];
  const B = byId[p.black_id];
  const s = sides(p.result);
  const said = s ? `${s.w}-${s.b}` : 'still playing';
  const side = (P, fig, lost, black) => h`<span class="sq ${black ? 'b' : 'w'}">
      <span class="sq-top"><span class="sq-num">${black ? '' : p.board}</span>${s ? h`<span class="dig${lost ? ' dim' : ''}">${fig}</span>` : h`<span class="live-dot${black ? ' b' : ''}"></span>`}</span>
      <span class="sq-name"><b class="${lost ? 'lost' : ''}">${P ? P.name : 'Withdrawn player'}</b><span>${P ? P.rating : ''}</span></span>
    </span>`;
  return h`<a class="bd" href="${href}" aria-label="Board ${p.board}: ${W ? W.name : '?'} against ${B ? B.name : '?'}, ${said}">
    ${side(W, s && s.w, s && s.wLost, false)}${side(B, s && s.b, s && s.bLost, true)}
  </a>`;
}

function hero(m) {
  const t = m.feat;
  const st = roundState(t, t.rounds);
  const round = st.live || st.last;
  const cat = category(t.time_control);
  const tc = `${t.time_control}${cat ? ' ' + cat : ''}`;
  let lead;
  let more;
  if (!round) {
    lead = 'Round 1 is not paired yet.';
    more = `${m.players.length} players registered, ${tc}`;
  } else if (st.live) {
    const g = games(st.live);
    const done = g.filter((p) => p.result).length;
    lead = `Round ${st.live.number} of ${st.total} is being played.`;
    more = `${done} of ${g.length} games finished, ${tc}`;
  } else if (st.last.number >= st.total) {
    lead = `All ${st.total} rounds are complete.`;
    more = tc;
  } else {
    lead = `Round ${st.last.number} of ${st.total} is complete.`;
    more = `Round ${st.last.number + 1} is not paired yet, ${tc}`;
  }
  const boards = round ? [...round.pairings].sort((a, b) => (a.is_bye - b.is_bye) || a.board - b.board) : [];
  const follow = round ? `#/t/${t.id}/pairings/${round.number}` : `#/t/${t.id}/pairings`;
  const followLabel = round ? (st.live ? `Follow round ${round.number}` : `See round ${round.number}`) : 'See the players';
  const followHref = round ? follow : `#/t/${t.id}/players`;
  return h`<section class="hero">
    <div class="hero-row">
      <div>
        <h1><a href="${follow}">${t.name}</a></h1>
        <p class="status"><span class="sq-mark" aria-hidden="true"></span><strong>${lead}</strong><span class="mute">${more}</span></p>
      </div>
      <div class="actions"><a class="btn btn-red" href="${followHref}">${followLabel}</a><a class="btn btn-line" href="#/t/${t.id}/standings">See standings</a></div>
    </div>
    ${boards.length ? h`<div class="hall">${boards.map((p) => tile(p, m.byId, follow))}</div>` : ''}
    <div class="follow phone-only"><a class="btn btn-red" href="${followHref}">${followLabel}</a></div>
  </section>`;
}

function row(t, m, ctx) {
  const s = ctx.state;
  const isSuper = !!(ctx.user && ctx.user.is_super);
  const label = progressLabel(t, t.rounds);
  const cat = category(t.time_control);
  const href = `#/t/${t.id}`;
  const asking = s.del === t.id;
  return h`<div class="tr${m.feat && m.feat.id === t.id ? ' is-feat' : ''}">
    <div class="tr-name dk"><a href="${href}">${t.name}</a><div>Created ${fmtDate(t.created_at)}</div></div>
    <div class="dk"><strong>${t.time_control}</strong> <span class="mute">${cat}</span></div>
    <div class="o dk mute">${typeLabel(t.type)}</div>
    <div class="o dk prog"><span>${label}</span><span class="pips" aria-hidden="true">${pips(t, t.rounds).map((k) => h`<span class="pip ${k}"></span>`)}</span></div>
    <a class="tr-ph" href="${href}"><strong>${t.name}</strong><br><span>${t.time_control}, ${label.charAt(0).toLowerCase() + label.slice(1)}</span></a>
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
  const seg = (k, label) => h`<button type="button" data-act="filter" data-f="${k}" aria-pressed="${String(f === k)}">${label}</button>`;
  return h`${header(ctx)}
  <main>
    ${m.feat ? hero(m) : h`<section class="hero"><h1>Rosetta For All</h1><p class="status">No tournament is being played right now.</p></section>`}
    <section class="list">
      <div class="list-bar">
        <h2><span class="desk-only">All tournaments</span><span class="phone-only">${m.feat ? 'More tournaments' : 'Tournaments'}</span></h2>
        <label class="sr" for="find-t">Search tournaments</label>
        <input id="find-t" class="search" type="search" placeholder="Search tournaments" value="${s.q || ''}" data-in="q" autocomplete="off">
        <div class="seg" role="group" aria-label="Status">${seg('all', 'All')}${seg('active', 'Active')}${seg('completed', 'Completed')}</div>
        ${isSuper ? h`<a class="btn btn-red" href="#/new">New tournament</a>` : ''}
      </div>
      ${s.error ? h`<p class="err" role="alert">${s.error}</p>` : ''}
      <div class="rows">
        ${rows.map((t) => row(t, m, ctx))}
        ${!rows.length && m.list.length ? h`<div class="empty"><span>No tournament matches that search.</span><button type="button" class="btn btn-line" data-act="clear">Clear search</button></div>` : ''}
        ${!m.list.length ? h`<div class="empty"><span>There are no tournaments yet.</span></div>` : ''}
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
