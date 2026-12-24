// Player card: one player's rank, points, games and tie-breaks, built from the games in the standings.
import { h, half, dec1, figureFor, pointsFor, roundState, sides } from '../util.js';
import { header, footer } from '../ui.js';
import { loadTournament } from './common.js';

async function load(route) {
  const m = await loadTournament(route.id);
  m.p = m.byId[route.pid];
  if (!m.p) throw new Error('This player is not registered in this tournament.');
  m.st = roundState(m.t, m.rounds);
  m.rankOf = {};
  for (const s of m.standings) m.rankOf[s.playerId] = s.rank;
  m.s = m.standings.find((s) => s.playerId === m.p.id) || null;
  return m;
}

// Completed games from the standings, then this player's board in the round being played.
function gameRows(m) {
  const rows = (m.s ? m.s.games : []).map((g) => ({ ...g, live: false }));
  const live = m.st.live;
  if (live) {
    const id = m.p.id;
    const p = (live.pairings || []).find((x) => x.white_id === id || x.black_id === id || (x.is_bye && x.bye_for_id === id));
    if (p && p.is_bye) rows.push({ round: live.number, isBye: true, live: true });
    else if (p) {
      const white = p.white_id === id;
      const opp = white ? p.black_id : p.white_id;
      rows.push({ round: live.number, opponentId: opp, opponentName: m.byId[opp] ? m.byId[opp].name : 'Removed player', color: white ? 'w' : 'b', result: p.result, isBye: false, live: true });
    }
  }
  return rows.sort((a, b) => a.round - b.round);
}

function gamesTable(m) {
  const rows = gameRows(m);
  if (!rows.length) return h`<p class="mute">No games yet. Round 1 has not been paired.</p>`;
  let total = 0;
  return h`<table class="pg">
    <colgroup><col style="width:9%"><col style="width:19%"><col style="width:40%"><col style="width:14%"><col style="width:18%"></colgroup>
    <thead><tr><th scope="col">Rd</th><th scope="col">Result</th><th scope="col">Opponent</th><th scope="col" class="r">Rating</th><th scope="col" class="r">Total</th></tr></thead>
    <tbody>${rows.map((g) => {
      if (g.isBye) {
        total += 0.5;
        return h`<tr><td class="rd">${g.round}</td><td><span class="rsq y">½</span></td><th scope="row" class="opp"><b>Bye</b><div>Half a point</div></th><td class="r"></td><td class="tot">${half(total)}</td></tr>`;
      }
      const opp = m.byId[g.opponentId];
      const rank = m.rankOf[g.opponentId];
      const sub = [opp && opp.title, rank ? `rank ${rank}` : ''].filter(Boolean).join(', ');
      const done = !!sides(g.result);
      if (done) total += pointsFor(g.result, g.color === 'w');
      const playing = g.live && !done;
      return h`<tr>
        <td class="rd">${g.round}</td>
        <td><span class="rsq ${g.color}" title="${g.color === 'w' ? 'White' : 'Black'}">${playing ? h`<span class="live-dot${g.color === 'b' ? ' b' : ''}"></span><span class="sr">Still playing</span>` : figureFor(g.result, g.color === 'w')}</span></td>
        <th scope="row" class="opp">${opp ? h`<a href="#/t/${m.t.id}/player/${opp.id}">${opp.name}</a>` : h`<b>${g.opponentName}</b>`}${sub ? h`<div>${sub}</div>` : ''}</th>
        <td class="r">${opp ? opp.rating : ''}</td>
        <td class="tot${playing ? ' playing' : ''}">${playing ? 'Playing' : half(total)}</td>
      </tr>`;
    })}</tbody>
  </table>`;
}

function stats(m) {
  const s = m.s;
  if (!s) return '';
  const diff = s.tpr ? Math.round(s.tpr) - (Number(m.p.rating) || 0) : null;
  const perfNote = diff === null ? 'Needs a played game' : diff > 0 ? `${diff} above rating` : diff < 0 ? `${-diff} below rating` : 'Same as rating';
  const items = [
    [s.tpr ? Math.round(s.tpr) : '–', 'Performance', perfNote],
    [`${s.whiteCount}–${s.blackCount}`, 'White and Black', 'Games with each colour'],
    [dec1(s.buchholz), 'Buchholz', 'First tie-break'],
    [dec1(s.medianBuchholz), 'Median Buchholz', 'Second tie-break'],
    [dec1(s.sonnebornBerger), 'Sonneborn-Berger', 'Third tie-break'],
    [dec1(s.koya), 'Koya', 'Fourth tie-break'],
  ];
  return h`<div class="pc-stats"><h2>After round ${m.st.lastDone}</h2>
    <div class="stats">${items.map(([v, k, note]) => h`<div><div class="v">${v}</div><div class="k">${k}</div><div class="s">${note}</div></div>`)}</div>
  </div>`;
}

function render(m, ctx) {
  const p = m.p;
  const s = m.s;
  const field = m.standings.length || m.players.length;
  const played = s ? s.played + s.byes : 0;
  return h`${header(ctx, { back: true })}
  <main>
    <section class="duo">
      <div class="duo-w">
        <a href="#/t/${m.t.id}/standings">${m.t.name}</a>
        <div><h1>${p.name}</h1><p>Rated <strong>${p.rating}</strong>${p.title ? `, ${p.title}` : ''}${p.batch ? `, ${p.batch}` : ''}</p></div>
      </div>
      <div class="duo-b">
        <div><div class="big-rank">${s ? s.rank : '–'}</div><div class="cap">${s ? `Rank among ${field} players` : 'Not ranked yet'}</div></div>
        <div style="text-align:right"><div class="big-pts">${half(s ? s.score : 0)}</div><div class="cap">Points from ${played} ${played === 1 ? 'game' : 'games'}</div></div>
      </div>
    </section>
    <section class="pcard">
      <div class="pc-games"><h2>Games</h2>${gamesTable(m)}</div>
      ${stats(m)}
    </section>
  </main>
  ${footer()}`;
}

export default {
  load,
  render,
  title: (m) => `${m.p.name}, ${m.t.name}`,
};
