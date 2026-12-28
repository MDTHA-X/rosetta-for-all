// Main: Rosetta For All tournament hall hero, live boards/roster, and tournament directory.
import { Tournaments, Rounds, Players } from '../api.js';
import { h, raw, category, typeLabel, fmtDate, sides, roundState, progressLabel, pips, games, titled } from '../util.js';
import { header, footer, icons } from '../ui.js';
import { KING } from './auth.js';

async function load() {
  const list = await Tournaments.list();
  const rounds = await Promise.all(list.map((t) => Rounds.list(t.id).catch(() => [])));
  list.forEach((t, i) => { t.rounds = rounds[i]; });
  const active = list.filter((t) => t.status !== 'completed');
  const feat = active.find((t) => roundState(t, t.rounds).live) || active.find((t) => t.rounds.length) || active[0] || list[0] || null;
  const players = feat ? await Players.list(feat.id) : [];
  const byId = {};
  for (const p of players) byId[p.id] = p;
  return { list, activeCount: active.length, feat, players, byId };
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

// Alternating chessboard tile for a real registered player when Round 1 is not paired yet.
function seedTile(p, index, tid) {
  const dark = (Math.floor(index / 2) + (index % 2)) % 2 === 1;
  const sub = titled(p.title, p.batch) || (Number(p.active) ? 'Active' : 'Sitting out');
  return h`<a class="bd seed-bd" href="#/t/${tid}/player/${p.id}" aria-label="Seed ${index + 1}: ${p.name}, rating ${p.rating}">
    <span class="sq ${dark ? 'b' : 'w'}">
      <span class="sq-top"><span class="sq-num">#${index + 1}</span><span class="dig seed-rt">${p.rating}</span></span>
      <span class="sq-name"><b>${p.name}</b><span>${sub}</span></span>
    </span>
  </a>`;
}

function splitHero(m, ctx) {
  const t = m.feat;
  const isSuper = !!(ctx.user && ctx.user.is_super);

  if (!t) {
    return h`<section class="landing-hero">
      <div class="lh-copy">
        <div class="lh-top">
          <p class="lh-eye"><span class="sq-mark" aria-hidden="true"></span><span>Tournament Hall</span></p>
          <h1 class="lh-title">Rosetta For All</h1>
          <p class="lh-lead">No tournaments have been created yet.</p>
          <div class="actions">
            ${isSuper ? h`<a class="btn btn-ink" href="#/new">New tournament</a>` : ''}
            ${!ctx.user ? h`<a class="btn btn-line" href="#/login">Arbiter login</a>` : ''}
          </div>
        </div>
        <dl class="lh-stats">
          <div><dt>Tournaments</dt><dd><span class="dig">0</span><span>0 active</span></dd></div>
          <div><dt>Tiebreaks</dt><dd><span class="dig">5</span><span>BH · BH-1 · SB · Koya · TPR</span></dd></div>
          <div><dt>Pairing</dt><dd><span class="dig">FIDE</span><span>Dutch Swiss</span></dd></div>
        </dl>
      </div>
      <div class="lh-stage">
        <div class="lh-stage-bar">
          <span class="lh-stage-tag"><span class="sq-mark" aria-hidden="true"></span><span>Tournament Hall</span></span>
        </div>
        <div class="lh-art">
          <div class="lh-split-bg" aria-hidden="true"><span class="lh-half-dark"></span><span class="lh-half-light"></span></div>
          <div class="lh-checks" aria-hidden="true"></div>
          <div class="lh-king" aria-hidden="true">${KING}</div>
        </div>
      </div>
    </section>`;
  }

  const st = roundState(t, t.rounds);
  const round = st.live || st.last;
  const cat = category(t.time_control);
  const tc = `${t.time_control}${cat ? ' ' + cat : ''}`;
  let lead;
  let more;
  if (!round) {
    lead = 'Round 1 is not paired yet.';
    more = `${m.players.length} players registered, ${tc}.`;
  } else if (st.live) {
    const g = games(st.live);
    const done = g.filter((p) => p.result).length;
    lead = `Round ${st.live.number} of ${st.total} is in progress.`;
    more = `${done} of ${g.length} games finished, ${tc}.`;
  } else if (st.last.number >= st.total) {
    lead = `All ${st.total} rounds are complete.`;
    more = `${m.players.length} players, ${tc}.`;
  } else {
    lead = `Round ${st.last.number} of ${st.total} is complete.`;
    more = `Round ${st.last.number + 1} is not paired yet, ${tc}.`;
  }

  const allBoards = round ? [...round.pairings].sort((a, b) => (a.is_bye - b.is_bye) || a.board - b.board) : [];
  const topBoards = allBoards.slice(0, 4);
  const topSeeds = [...m.players].sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0) || a.name.localeCompare(b.name)).slice(0, 4);
  const followHref = round ? `#/t/${t.id}/pairings/${round.number}` : `#/t/${t.id}/players`;
  const followLabel = round ? (st.live ? `Follow round ${round.number}` : `See round ${round.number}`) : 'See players';
  const activePlayers = m.players.filter((p) => Number(p.active) !== 0).length;

  const dockContent = topBoards.length
    ? h`<div class="lh-mini-head">
          <span>Boards 1&ndash;${topBoards.length}${allBoards.length > 4 ? ` of ${allBoards.length}` : ''}</span>
          <a href="#/t/${t.id}/pairings/${round.number}">All pairings &rarr;</a>
        </div>
        <div class="hall hall-mini">${topBoards.map((p) => tile(p, m.byId, `#/t/${t.id}/pairings/${round.number}`))}</div>`
    : topSeeds.length
      ? h`<div class="lh-mini-head">
            <span>Top seeds (${m.players.length} registered)</span>
            <a href="#/t/${t.id}/players">Full roster &rarr;</a>
          </div>
          <div class="hall hall-mini">${topSeeds.map((p, i) => seedTile(p, i, t.id))}</div>`
      : h`<div class="lh-mini-head">
            <span>No players registered yet</span>
            <a href="#/t/${t.id}/players">Open roster &rarr;</a>
          </div>`;

  return h`<section class="landing-hero">
    <div class="lh-copy">
      <div class="lh-top">
        <p class="lh-eye"><span class="sq-mark" aria-hidden="true"></span><span>${tc} &middot; ${typeLabel(t.type)}${t.status === 'completed' ? ' · Completed' : ''}</span></p>
        <h1 class="lh-title"><a href="${followHref}">${t.name}</a></h1>
        <p class="lh-lead"><strong>${lead}</strong> ${more}</p>
        <div class="actions">
          <a class="btn btn-ink" href="${followHref}">${followLabel}</a>
          <a class="btn btn-line" href="#/t/${t.id}/standings">Standings</a>
          ${m.list.length > 1 ? h`<button type="button" id="btn-jump-dir" class="btn btn-line" data-act="jump-dir">All tournaments (${m.list.length})</button>` : ''}
        </div>
      </div>

      <dl class="lh-stats">
        <div>
          <dt>Players</dt>
          <dd><span class="dig">${m.players.length}</span><span>${activePlayers} active</span></dd>
        </div>
        <div>
          <dt>Rounds</dt>
          <dd><span class="dig">${st.lastDone}/${st.total}</span><span>${st.live ? `Round ${st.live.number} live` : round ? `Round ${round.number} complete` : 'Not paired yet'}</span></dd>
        </div>
        <div>
          <dt>Tournaments</dt>
          <dd><span class="dig">${m.list.length}</span><span>${m.activeCount} active</span></dd>
        </div>
      </dl>
    </div>

    <div class="lh-stage">
      <div class="lh-stage-bar">
        <span class="lh-stage-tag"><span class="sq-mark" aria-hidden="true"></span><span>${round ? `${t.name} · Round ${round.number}` : `${t.name} · Seeded Roster`}</span></span>
        <a class="lh-stage-link" href="${followHref}">${round ? 'Pairings' : 'Players'} &rarr;</a>
      </div>
      <div class="lh-art">
        <div class="lh-split-bg" aria-hidden="true"><span class="lh-half-dark"></span><span class="lh-half-light"></span></div>
        <div class="lh-checks" aria-hidden="true"></div>
        <div class="lh-king" aria-hidden="true">${KING}</div>
      </div>
      <div class="lh-board-dock">${dockContent}</div>
    </div>
  </section>
  ${allBoards.length > 4 ? h`<section class="extra-boards" aria-label="Additional boards">
    <div class="extra-head">
      <h2>More boards &mdash; Round ${round.number}</h2>
      <a href="#/t/${t.id}/pairings/${round.number}">All ${allBoards.length} boards &rarr;</a>
    </div>
    <div class="hall">${allBoards.slice(4).map((p) => tile(p, m.byId, `#/t/${t.id}/pairings/${round.number}`))}</div>
  </section>` : ''}`;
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
  const seg = (k, label) => h`<button type="button" id="flt-${k}" data-act="filter" data-f="${k}" aria-pressed="${String(f === k)}">${label}</button>`;
  return h`${header(ctx)}
  <main class="landing-page">
    ${splitHero(m, ctx)}
    <section id="hall-directory" class="list">
      <div class="list-bar">
        <h2><span class="desk-only">All tournaments</span><span class="phone-only">${m.feat ? 'More tournaments' : 'Tournaments'}</span></h2>
        <label class="sr" for="find-t">Search tournaments</label>
        <input id="find-t" class="search" type="search" placeholder="Search tournaments" value="${s.q || ''}" data-in="q" autocomplete="off">
        <div class="seg" role="group" aria-label="Status">${seg('all', 'All')}${seg('active', 'Active')}${seg('completed', 'Completed')}</div>
        ${isSuper ? h`<a class="btn btn-ink" href="#/new">New tournament</a>` : ''}
      </div>
      ${s.error ? h`<p class="err" role="alert">${s.error}</p>` : ''}
      <div class="rows">
        ${rows.map((t) => row(t, m, ctx))}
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
    'jump-dir'() {
      const el = document.getElementById('hall-directory');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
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
