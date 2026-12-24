// Standings: ranking after a completed round, with every game as a square and the tie-breaks.
import { h, half, dec1, countWord, figureFor, roundState } from '../util.js';
import { header, footer, tournamentHead, phoneTabs, roundPicker } from '../ui.js';
import { loadTournament } from './common.js';

async function load(route) {
  const first = await loadTournament(route.id, { after: route.round || undefined });
  const st = roundState(first.t, first.rounds);
  const done = st.completed.map((r) => r.number);
  // Only a completed round can be picked; anything else falls back to the latest one.
  const after = route.round && done.includes(route.round) ? route.round : st.lastDone;
  // Without a round in the link the server already counted every completed round.
  const reuse = !after || !route.round || after === route.round;
  const m = reuse ? first : await loadTournament(route.id, { after });
  m.st = roundState(m.t, m.rounds);
  m.after = after;
  m.rows = [...m.standings].sort((a, b) => a.rank - b.rank);
  m.rankOf = {};
  for (const s of m.rows) m.rankOf[s.playerId] = s.rank;
  return m;
}

// "Three players share the lead on 3½" and the line under it.
function leadText(m) {
  const rows = m.rows;
  const top = rows[0];
  const leaders = rows.filter((s) => s.score === top.score);
  const of = `after round ${m.after} of ${m.st.total}`;
  if (leaders.length === 1) {
    const next = rows[1];
    const gap = next ? top.score - next.score : 0;
    return {
      lead: `${top.name} leads on ${half(top.score)}`,
      sub: next ? `${gap === 0.5 ? 'Half a point' : half(gap) + (gap === 1 ? ' point' : ' points')} clear ${of}` : `${of.charAt(0).toUpperCase()}${of.slice(1)}`,
    };
  }
  const word = leaders.length === rows.length ? 'All' : countWord(leaders.length);
  const byBh = leaders[0].buchholz !== leaders[1].buchholz;
  return {
    lead: `${word} players share the lead on ${half(top.score)}`,
    sub: `${top.name} is first on ${byBh ? 'Buchholz' : 'tie-breaks'} ${of}`,
  };
}

function groups(m) {
  const out = [];
  for (const s of m.rows) {
    const last = out[out.length - 1];
    if (last && last.score === s.score) last.members.push(s);
    else out.push({ score: s.score, members: [s] });
  }
  return h`<div class="groups" role="img" aria-label="Players in each score group, by rank">
    ${out.map((g) => h`<div class="group"><span>${half(g.score)}</span><span class="mem">${g.members.map((s) => h`<a href="#/t/${m.t.id}/player/${s.playerId}" title="${s.name}" tabindex="-1">${s.rank}</a>`)}</span></div>`)}
  </div>`;
}

// One square per round: colour of the pieces, result, and the opponent's rank.
function squares(m, s, { mini = false } = {}) {
  const cells = [];
  const last = mini ? m.after : m.st.total;
  for (let n = 1; n <= last; n++) {
    const g = (s.games || []).find((x) => x.round === n);
    if (!g) { if (!mini) cells.push(h`<span class="g" aria-hidden="true"></span>`); continue; }
    if (g.isBye) {
      cells.push(mini ? h`<i class="y">½</i>` : h`<span class="g" title="Round ${n}: bye"><span class="d">½</span></span>`);
      continue;
    }
    const fig = figureFor(g.result, g.color === 'w');
    const opp = m.rankOf[g.opponentId] || '';
    cells.push(mini
      ? h`<i class="${g.color}">${fig}</i>`
      : h`<span class="g ${g.color}" title="Round ${n}: ${fig} with ${g.color === 'w' ? 'white' : 'black'} against ${g.opponentName}"><span class="d">${fig}</span><span class="o">${opp}</span></span>`);
  }
  return cells;
}

const tpr = (v) => (v ? Math.round(v) : '–');

function table(m, rows) {
  return h`<div class="scroll"><table class="stt">
    <colgroup><col style="width:5%"><col style="width:20%"><col style="width:6%"><col style="width:30%"><col style="width:7%"><col style="width:6%"><col style="width:6%"><col style="width:6%"><col style="width:6%"><col style="width:8%"></colgroup>
    <thead><tr><th scope="col" class="l">Rank</th><th scope="col" class="l">Player</th><th scope="col">Rating</th><th scope="col" class="l"><span style="padding-left:18px">Games by round</span></th><th scope="col">Pts</th><th scope="col"><abbr title="Buchholz">BH</abbr></th><th scope="col"><abbr title="Median Buchholz">BH-1</abbr></th><th scope="col"><abbr title="Sonneborn-Berger">SB</abbr></th><th scope="col">Koya</th><th scope="col"><abbr title="Performance rating">TPR</abbr></th></tr></thead>
    <tbody>${rows.map((s) => h`<tr>
      <td class="rk${s.rank <= 3 ? ' hi' : ''}">${s.rank}</td>
      <th scope="row" class="who"><a href="#/t/${m.t.id}/player/${s.playerId}">${s.name}</a> <span>${s.title}</span></th>
      <td class="mute">${s.rating}</td>
      <td class="l" style="padding-left:28px"><span class="gsq">${squares(m, s)}</span></td>
      <td class="pts">${half(s.score)}</td>
      <td>${dec1(s.buchholz)}</td><td>${dec1(s.medianBuchholz)}</td><td>${dec1(s.sonnebornBerger)}</td><td>${dec1(s.koya)}</td>
      <td class="mute">${tpr(s.tpr)}</td>
    </tr>`)}</tbody>
  </table></div>`;
}

function phoneList(m, rows) {
  return h`<div class="slist">${rows.map((s) => h`<a class="srow" href="#/t/${m.t.id}/player/${s.playerId}">
    <span class="rk${s.rank <= 3 ? ' hi' : ''}">${s.rank}</span>
    <span class="who"><b>${s.name}</b><span class="mini">${squares(m, s, { mini: true })}<em>BH ${dec1(s.buchholz)}</em></span></span>
    <span class="pts">${half(s.score)}</span>
  </a>`)}</div>`;
}

const TIEBREAKS = [
  ['Pts', 'Points. A win is 1, a draw or a bye is ½.'],
  ['BH', 'Buchholz. The total score of everyone the player has faced.'],
  ['BH-1', 'Median Buchholz. The same total without the best and worst opponent, from the third game on.'],
  ['SB', 'Sonneborn-Berger. Full score of each beaten opponent, half the score of each drawn one.'],
  ['Koya', 'Points taken from opponents who are on half their points or better.'],
  ['TPR', 'Performance rating. Shown for reference, it does not break ties.'],
];

function tieBreaks() {
  return h`<section class="tb">
    <h2>How ties are broken</h2>
    <p>Players level on points are separated by Buchholz, then median Buchholz, Sonneborn-Berger and Koya. If they are still level, it goes to most wins, then higher rating, then the game between them.</p>
    <dl>${TIEBREAKS.map(([k, v]) => h`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
  </section>`;
}

function body(m, ctx) {
  if (!m.after || !m.rows.length) {
    const live = m.st.live;
    return h`<div class="page"><div class="empty pad"><span>${live
      ? `Standings appear here once round ${live.number} is complete.`
      : 'Standings appear here once round 1 is complete.'}</span>${live ? h`<a class="btn btn-line" href="#/t/${m.t.id}/pairings/${live.number}">Follow round ${live.number}</a>` : ''}</div></div>`;
  }
  const { lead, sub } = leadText(m);
  const picker = roundPicker({
    total: m.st.total,
    rounds: m.rounds,
    selected: m.after,
    label: 'After round',
    href: (n, r) => (r.status === 'completed' ? `#/t/${m.t.id}/standings/${n}` : null),
  });
  const phonePicker = roundPicker({
    total: m.st.total,
    rounds: m.rounds,
    selected: m.after,
    full: true,
    href: (n, r) => (r.status === 'completed' ? `#/t/${m.t.id}/standings/${n}` : null),
  });
  const q = (ctx.state.q || '').trim().toLowerCase();
  const rows = m.rows.filter((s) => s.name.toLowerCase().includes(q));
  return h`
  <div class="ph-top phone-only"><h1>${lead}</h1>${phonePicker}</div>
  <div class="page st-page">
    <section class="lead">
      <div class="lead-text"><h2>${lead}</h2><p>${sub}</p>${picker}</div>
      ${groups(m)}
    </section>
    <section class="st-sec">
      <div class="st-intro">
        <p>Each square is one game: its colour is the player’s pieces, the large figure the result, the small one the opponent’s rank.</p>
        <div class="find"><label class="sr" for="find-s">Find a player</label><input id="find-s" class="search" type="search" placeholder="Find a player" value="${ctx.state.q || ''}" data-in="q" autocomplete="off"></div>
      </div>
      ${rows.length ? h`${table(m, rows)}${phoneList(m, rows)}` : h`<p class="none">No player by that name.</p>`}
    </section>
    ${tieBreaks()}
  </div>`;
}

function render(m, ctx) {
  return h`${header(ctx, { back: true })}
  <main class="is-standings">
    ${tournamentHead(m.t, 'standings', m.players.length)}
    ${body(m, ctx)}
  </main>
  <div class="dock">${phoneTabs(m.t, 'standings')}</div>
  ${footer()}`;
}

export default {
  load,
  render,
  title: (m) => `Standings, ${m.t.name}`,
  inputs: {
    q(el, ctx) { ctx.state.q = el.value; ctx.update(); },
  },
};
