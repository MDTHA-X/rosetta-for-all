// Main: Rosetta For All landing showcase, featured live boards, and tournament directory.
import { Tournaments, Rounds, Players } from '../api.js';
import { h, raw, category, typeLabel, fmtDate, sides, roundState, progressLabel, pips, games } from '../util.js';
import { header, footer, icons } from '../ui.js';
import { KING } from './auth.js';

// Interactive 3-round Dutch Swiss preview data so the landing showcase is live even before an event starts.
const SIM_ROUNDS = [
  {
    num: 1,
    note: 'Top half vs. bottom half by rating — automatic color alternation.',
    boards: [
      { b: 1, w: 'CM Arif Chowdhury', wr: 1840, bName: 'Sadia Afrin', br: 1620, r: '1-0' },
      { b: 2, w: 'Tanvir Hasan', wr: 1590, bName: 'IM Mehrin Kabir', br: 1795, r: '0-1' },
      { b: 3, w: 'Tahmid Karim', wr: 1760, bName: 'Farhan Nabi', br: 1540, r: '1/2' },
      { b: 4, w: 'Nafis Zaman', wr: 1510, bName: 'Raisa Tasnim', br: 1680, r: '0-1' },
    ],
  },
  {
    num: 2,
    note: '1-point leaders clash; reversed colors balance streaks.',
    boards: [
      { b: 1, w: 'IM Mehrin Kabir', wr: 1795, bName: 'CM Arif Chowdhury', br: 1840, r: '1/2' },
      { b: 2, w: 'Raisa Tasnim', wr: 1680, bName: 'Tahmid Karim', br: 1760, r: '0-1' },
      { b: 3, w: 'Farhan Nabi', wr: 1540, bName: 'Tanvir Hasan', br: 1590, r: '1-0' },
      { b: 4, w: 'Sadia Afrin', wr: 1620, bName: 'Nafis Zaman', br: 1510, r: '1-0' },
    ],
  },
  {
    num: 3,
    note: 'Live championship round — zero repeat pairings.',
    boards: [
      { b: 1, w: 'CM Arif Chowdhury', wr: 1840, bName: 'Tahmid Karim', br: 1760, r: null },
      { b: 2, w: 'Farhan Nabi', wr: 1540, bName: 'IM Mehrin Kabir', br: 1795, r: null },
      { b: 3, w: 'Raisa Tasnim', wr: 1680, bName: 'Sadia Afrin', br: 1620, r: '1-0' },
      { b: 4, w: 'Nafis Zaman', wr: 1510, bName: 'Tanvir Hasan', br: 1590, r: '1/2' },
    ],
  },
];

const TIEBREAK_GUIDE = [
  {
    key: 'BH',
    name: 'Buchholz',
    formula: 'Sum of all opponents’ final scores',
    detail: 'Rewards players who faced the toughest opposition across the tournament.',
  },
  {
    key: 'BH-1',
    name: 'Median Buchholz',
    formula: 'Buchholz minus highest & lowest opponent scores',
    detail: 'Applied from round 3 onward to remove single-game outlier swings.',
  },
  {
    key: 'SB',
    name: 'Sonneborn-Berger',
    formula: '100% of defeated opponents’ scores + 50% of drawn',
    detail: 'Measures quality of wins and draws against top-half contenders.',
  },
  {
    key: 'Koya',
    name: 'Koya System',
    formula: 'Points scored against ≥ 50% score opponents',
    detail: 'Highlights clutch performance specifically against upper-bracket peers.',
  },
  {
    key: 'TPR',
    name: 'Performance Rating',
    formula: 'Opponent average rating + FIDE dp(score%)',
    detail: 'Live FIDE tournament performance benchmark displayed on every player card.',
  },
];

async function load() {
  const list = await Tournaments.list();
  const rounds = await Promise.all(list.map((t) => Rounds.list(t.id).catch(() => [])));
  list.forEach((t, i) => { t.rounds = rounds[i]; });
  const active = list.filter((t) => t.status !== 'completed');
  const feat = active.find((t) => roundState(t, t.rounds).live) || active.find((t) => t.rounds.length) || active[0] || null;
  const players = feat ? await Players.list(feat.id) : [];
  const byId = {};
  for (const p of players) byId[p.id] = p;
  const totalRounds = list.reduce((sum, t) => sum + (t.rounds ? t.rounds.length : 0), 0);
  return { list, activeCount: active.length, totalRounds, feat, players, byId };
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

function simTile(g) {
  const s = sides(g.r);
  const cell = (name, rating, fig, lost, black) => h`<span class="sq ${black ? 'b' : 'w'}">
    <span class="sq-top"><span class="sq-num">${black ? '' : g.b}</span>${s ? h`<span class="dig${lost ? ' dim' : ''}">${fig}</span>` : h`<span class="live-dot${black ? ' b' : ''}"></span>`}</span>
    <span class="sq-name"><b class="${lost ? 'lost' : ''}">${name}</b><span>${rating}</span></span>
  </span>`;
  return h`<div class="bd sim-bd" aria-label="Simulated board ${g.b}: ${g.w} vs ${g.bName}">
    ${cell(g.w, g.wr, s && s.w, s && s.wLost, false)}${cell(g.bName, g.br, s && s.b, s && s.bLost, true)}
  </div>`;
}

function landingHero(m, ctx) {
  const s = ctx.state;
  const t = m.feat;
  const st = t ? roundState(t, t.rounds) : null;
  const featRound = st ? (st.live || st.last) : null;
  const featBoards = featRound ? [...featRound.pairings].sort((a, b) => (a.is_bye - b.is_bye) || a.board - b.board).slice(0, 4) : [];
  const hasLiveBoards = featBoards.length > 0;
  const stageMode = s.stage || (hasLiveBoards ? 'live' : 'sim');
  const simRoundNum = s.simRound || 3;
  const simRound = SIM_ROUNDS.find((r) => r.num === simRoundNum) || SIM_ROUNDS[2];

  const isSuper = !!(ctx.user && ctx.user.is_super);
  const eyeText = st && st.live
    ? `Live on the boards · Round ${st.live.number} of ${st.total}`
    : t
      ? `Featured event · ${t.time_control} ${category(t.time_control)}`
      : 'Dutch Swiss Engine · FIDE Tiebreaks';

  const followHref = t
    ? (featRound ? `#/t/${t.id}/pairings/${featRound.number}` : `#/t/${t.id}/players`)
    : (isSuper ? '#/new' : '#/register');
  const followLabel = t
    ? (st.live ? `Follow round ${st.live.number}` : `Open ${t.name}`)
    : (isSuper ? 'New tournament' : 'Create arbiter account');

  return h`<section class="landing-hero">
    <div class="lh-copy">
      <div class="lh-top">
        <p class="lh-eye"><span class="sq-mark" aria-hidden="true"></span><span>${eyeText}</span></p>
        <h1 class="lh-title">Every board.<br>Every round.<br><span class="lh-accent">Zero guesswork.</span></h1>
        <p class="lh-lead">Run open or intra-department Swiss tournaments with automated color-balanced pairings, instant board result entry, and five real-time FIDE tiebreaks.</p>
        <div class="actions">
          <a class="btn btn-ink" href="${followHref}">${followLabel}</a>
          ${m.list.length
            ? h`<button type="button" id="btn-jump-dir" class="btn btn-line" data-act="jump-dir">Browse tournaments (${m.list.length})</button>`
            : (!ctx.user ? h`<a class="btn btn-line" href="#/login">Arbiter login</a>` : '')}
        </div>
        ${t && !ctx.user ? h`<p class="lh-sub">Organizing an event? <a href="#/login">Arbiter login</a> or <a href="#/register">request access</a>.</p>` : ''}
      </div>
      <dl class="lh-stats">
        <div>
          <dt>Tournaments</dt>
          <dd><span class="dig">${m.list.length}</span><span>${m.activeCount} active now</span></dd>
        </div>
        <div>
          <dt>${t ? 'Players in hall' : 'Rounds logged'}</dt>
          <dd><span class="dig">${t ? m.players.length : m.totalRounds}</span><span>${t ? t.name : 'Swiss pairing engine'}</span></dd>
        </div>
        <div>
          <dt>FIDE tiebreaks</dt>
          <dd><span class="dig">5</span><span>BH · BH-1 · SB · Koya · TPR</span></dd>
        </div>
      </dl>
    </div>

    <div class="lh-stage">
      <div class="lh-stage-bar">
        <span class="lh-stage-tag"><span class="sq-mark" aria-hidden="true"></span><span>${stageMode === 'live' && hasLiveBoards ? `${t.name} · Round ${featRound.number}` : `Dutch Swiss Simulator · Round ${simRound.num}`}</span></span>
        <div class="seg lh-seg" role="group" aria-label="Showcase mode">
          ${hasLiveBoards ? h`<button type="button" id="stage-live" data-act="stage" data-mode="live" aria-pressed="${String(stageMode === 'live')}">Live boards</button>` : ''}
          <button type="button" id="stage-sim" data-act="stage" data-mode="sim" aria-pressed="${String(stageMode === 'sim')}">${hasLiveBoards ? 'Swiss simulator' : 'Interactive demo'}</button>
        </div>
      </div>

      <div class="lh-art">
        <div class="lh-split-bg" aria-hidden="true"><span class="lh-half-dark"></span><span class="lh-half-light"></span></div>
        <div class="lh-checks" aria-hidden="true"></div>
        <div class="lh-caption">
          <span class="lh-cap-kicker">64-Cell Precision</span>
          <strong>Dutch Swiss Pairing</strong>
          <span>Balanced White &amp; Black allocation</span>
        </div>
        <div class="lh-king" aria-hidden="true">${KING}</div>
      </div>

      <div class="lh-board-dock">
        ${stageMode === 'live' && hasLiveBoards
          ? h`<div class="lh-mini-head">
                <span>Top ${featBoards.length} boards</span>
                <a href="#/t/${t.id}/pairings/${featRound.number}">All pairings &rarr;</a>
              </div>
              <div class="hall hall-mini">${featBoards.map((p) => tile(p, m.byId, `#/t/${t.id}/pairings/${featRound.number}`))}</div>`
          : h`<div class="lh-mini-head">
                <span>${simRound.note}</span>
                <div class="rounds" role="group" aria-label="Simulated round">
                  ${SIM_ROUNDS.map((r) => h`<button type="button" id="sim-r-${r.num}" class="rq${r.num === 3 ? ' live' : ''}" data-act="sim" data-round="${r.num}" aria-pressed="${String(simRound.num === r.num)}">${r.num}</button>`)}
                </div>
              </div>
              <div class="hall hall-mini">${simRound.boards.map(simTile)}</div>`}
      </div>
    </div>
  </section>`;
}

function pillarsSection() {
  return h`<section class="pillars" aria-label="Platform capabilities">
    <article class="p-sq w">
      <div class="p-top"><span class="p-num dig">01</span><span class="p-kicker">Dutch Swiss Engine</span></div>
      <h2>Color-balanced pairings</h2>
      <p>Pairs top vs. bottom halves within score groups, guards against repeat matchups, alternates colors, and assigns fair byes.</p>
    </article>
    <article class="p-sq b">
      <div class="p-top"><span class="p-num dig">02</span><span class="p-kicker">Live Spectator Hall</span></div>
      <h2>Scan every board at a glance</h2>
      <p>High-contrast white and black pairing cards surface live tables, round progress, and individual player history without login.</p>
    </article>
    <article class="p-sq w">
      <div class="p-top"><span class="p-num dig">03</span><span class="p-kicker">FIDE Scoring</span></div>
      <h2>Five real-time tiebreaks</h2>
      <p>Computes Buchholz, Median Buchholz, Sonneborn-Berger, Koya, and Performance Rating directly from completed round results.</p>
    </article>
    <article class="p-sq b">
      <div class="p-top"><span class="p-num dig">04</span><span class="p-kicker">Arbiter Control</span></div>
      <h2>Delegated &amp; locked rounds</h2>
      <p>Super admins delegate tournaments to arbiters. Completed rounds lock results until reopened so standings stay tamper-proof.</p>
    </article>
  </section>`;
}

function workflowSection(ctx) {
  const activeKey = ctx.state.tb || 'BH';
  const tb = TIEBREAK_GUIDE.find((x) => x.key === activeKey) || TIEBREAK_GUIDE[0];
  return h`<section class="workflow" aria-label="Tournament workflow and tiebreak explorer">
    <div class="wf-steps">
      <p class="wf-kicker">From registration to podium</p>
      <h2>Four moves to run an entire event</h2>
      <ol class="wf-grid">
        <li><span class="wf-idx dig">1</span><div><strong>Register roster</strong><span>Add players with titles, ratings &amp; batches.</span></div></li>
        <li><span class="wf-idx dig">2</span><div><strong>Generate round</strong><span>Swiss engine computes optimal board pairings.</span></div></li>
        <li><span class="wf-idx dig">3</span><div><strong>Enter results</strong><span>One-tap <code>1-0</code>, <code>½</code>, <code>0-1</code> or forfeits.</span></div></li>
        <li><span class="wf-idx dig">4</span><div><strong>Lock &amp; publish</strong><span>Standings and all 5 tiebreaks update live.</span></div></li>
      </ol>
    </div>
    <div class="wf-tb">
      <div class="wf-tb-head">
        <div>
          <p class="wf-kicker">Tiebreak inspector</p>
          <h3>${tb.name}</h3>
        </div>
        <div class="rounds" role="group" aria-label="Inspect tiebreak">
          ${TIEBREAK_GUIDE.map((item) => h`<button type="button" id="tb-${item.key}" class="rq rq-wide" data-act="tb" data-k="${item.key}" aria-pressed="${String(item.key === tb.key)}">${item.key}</button>`)}
        </div>
      </div>
      <div class="wf-tb-card">
        <div class="wf-tb-code"><span>Formula</span><code>${tb.formula}</code></div>
        <p>${tb.detail}</p>
      </div>
    </div>
  </section>`;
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
  return h`<section class="hero" aria-label="Featured tournament hall">
    <div class="hero-row">
      <div>
        <p class="hero-kicker">Featured tournament hall</p>
        <h2 class="hero-title"><a href="${follow}">${t.name}</a></h2>
        <p class="status"><span class="sq-mark" aria-hidden="true"></span><strong>${lead}</strong><span class="mute">${more}</span></p>
      </div>
      <div class="actions"><a class="btn btn-ink" href="${followHref}">${followLabel}</a><a class="btn btn-line" href="#/t/${t.id}/standings">See standings</a></div>
    </div>
    ${boards.length ? h`<div class="hall">${boards.map((p) => tile(p, m.byId, follow))}</div>` : ''}
    <div class="follow phone-only"><a class="btn btn-ink" href="${followHref}">${followLabel}</a></div>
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
  const seg = (k, label) => h`<button type="button" id="flt-${k}" data-act="filter" data-f="${k}" aria-pressed="${String(f === k)}">${label}</button>`;
  return h`${header(ctx)}
  <main class="landing-page">
    ${landingHero(m, ctx)}
    ${pillarsSection()}
    ${workflowSection(ctx)}
    ${m.feat ? hero(m) : ''}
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
      ${!ctx.user ? h`<div class="arbiter-cta">
        <div><strong>Running a tournament?</strong><span class="mute">Sign in to pair rounds and record board results, or create an arbiter account.</span></div>
        <div class="actions"><a class="btn btn-ink btn-sm" href="#/login">Arbiter login</a><a class="btn btn-line btn-sm" href="#/register">Create account</a></div>
      </div>` : ''}
    </section>
  </main>
  ${footer()}`;
}

export default {
  load,
  render,
  title: () => 'Swiss Tournament Manager',
  inputs: {
    q(el, ctx) { ctx.state.q = el.value; ctx.update(); },
  },
  actions: {
    stage(el, ctx) { ctx.state.stage = el.dataset.mode; ctx.update(); },
    sim(el, ctx) { ctx.state.stage = 'sim'; ctx.state.simRound = Number(el.dataset.round); ctx.update(); },
    tb(el, ctx) { ctx.state.tb = el.dataset.k; ctx.update(); },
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
