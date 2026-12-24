// Pairings: one round's boards, or the empty state before round 1.
// Arbiters of the tournament get the Enter results version (results.js).
import { Rounds } from '../api.js';
import { h, sides, ptsLabel, games, roundState, scoresBefore, titled } from '../util.js';
import { header, footer, tournamentHead, phoneTabs, roundPicker } from '../ui.js';
import { loadTournament, canManage } from './common.js';
import results from './results.js';

async function load(route) {
  const m = await loadTournament(route.id);
  const st = roundState(m.t, m.rounds);
  const wanted = route.round ? m.rounds.find((r) => r.number === route.round) : null;
  m.round = wanted || st.live || st.last;
  m.st = st;
  m.before = m.round ? scoresBefore(m.standings, m.round.number) : {};
  return m;
}

const sortBoards = (round) => [...(round.pairings || [])].sort((a, b) => (a.is_bye - b.is_bye) || a.board - b.board);

// Who is on a board, ready to print.
export function seat(m, id) {
  const p = m.byId[id];
  return {
    id,
    name: p ? p.name : 'Removed player',
    title: p ? p.title : '',
    rating: p ? p.rating : '',
    pts: ptsLabel(m.before[id] || 0),
    href: p ? `#/t/${m.t.id}/player/${id}` : null,
  };
}

export function matches(m, p, q) {
  if (!q) return true;
  const names = [p.white_id, p.black_id, p.bye_for_id].map((id) => (m.byId[id] ? m.byId[id].name : '')).join(' ');
  return names.toLowerCase().includes(q);
}

const nameLink = (s, lost, cls = 'nm') => (s.href
  ? h`<a class="${cls}${lost ? ' lost' : ''}" href="${s.href}">${s.name}</a>`
  : h`<span class="${cls}${lost ? ' lost' : ''}">${s.name}</span>`);

function tableRow(m, p) {
  if (p.is_bye) {
    const W = seat(m, p.bye_for_id);
    return h`<tr>
      <td class="cw bdno">${p.board}</td>
      <th scope="row" class="cw pw">${nameLink(W, false)}<div class="sub">${titled(W.title, W.rating)}, ${W.pts}</div></th>
      <td class="cw sc"><span class="dig">½</span></td>
      <td class="cb sc"></td>
      <td class="cb pb"><span class="nm">Bye</span><div class="sub">Half a point</div></td>
    </tr>`;
  }
  const W = seat(m, p.white_id);
  const B = seat(m, p.black_id);
  const s = sides(p.result);
  return h`<tr>
    <td class="cw bdno">${p.board}</td>
    <th scope="row" class="cw pw">${nameLink(W, s && s.wLost)}<div class="sub">${titled(W.title, W.rating)}, ${W.pts}</div></th>
    <td class="cw sc">${s ? h`<span class="dig${s.wLost ? ' dim' : ''}">${s.w}</span>` : h`<span class="live-dot"></span><span class="sr">Still playing</span>`}</td>
    <td class="cb sc">${s ? h`<span class="dig${s.bLost ? ' dim' : ''}">${s.b}</span>` : h`<span class="live-dot b"></span>`}</td>
    <td class="cb pb">${nameLink(B, s && s.bLost)}<div class="sub">${titled(B.title, B.rating)}, ${B.pts}</div></td>
  </tr>`;
}

function phoneRow(m, p) {
  const W = seat(m, p.white_id);
  const B = seat(m, p.black_id);
  const s = sides(p.result);
  const side = (S, fig, lost, black) => {
    const inner = h`<span class="who"><b class="${lost ? 'lost' : ''}">${S.name}</b><span>${S.rating}, ${S.pts}</span></span>${
      s ? h`<span class="dig${lost ? ' dim' : ''}">${fig}</span>` : h`<span class="live-dot${black ? ' b' : ''}"></span>`}`;
    return S.href ? h`<a class="${black ? 'b' : 'w'}" href="${S.href}">${inner}</a>` : h`<a class="${black ? 'b' : 'w'}">${inner}</a>`;
  };
  return h`<div class="prow" aria-label="Board ${p.board}">${side(W, s && s.w, s && s.wLost, false)}${side(B, s && s.b, s && s.bLost, true)}</div>`;
}

export function roundBar(m, ctx, { base = 'pairings' } = {}) {
  const r = m.round;
  const g = games(r);
  const done = g.filter((p) => p.result).length;
  const live = r.status !== 'completed';
  const line = !live || done === g.length ? `All ${g.length} games finished` : `${done} of ${g.length} games finished`;
  return h`<div class="round-bar">
    <div class="ttl"><h2>Round ${r.number}</h2><p class="line">${line}${live && done < g.length ? h`<span class="mark">still playing</span>` : ''}</p></div>
    <div class="find"><label class="sr" for="find-p">Find a player</label><input id="find-p" class="search" type="search" placeholder="Find a player" value="${ctx.state.q || ''}" data-in="q" autocomplete="off"></div>
    ${roundPicker({ total: m.st.total, rounds: m.rounds, selected: r.number, full: true, href: (n) => `#/t/${m.t.id}/${base}/${n}` })}
  </div>`;
}

export function phoneLine(m) {
  const g = games(m.round);
  const done = g.filter((p) => p.result).length;
  if (m.round.status === 'completed' || done === g.length) return h`<p class="phone-line phone-only"><strong>All ${g.length} games finished.</strong></p>`;
  return h`<p class="phone-line phone-only"><strong>${done} of ${g.length} finished.</strong> <span class="mute">Red squares are still playing.</span></p>`;
}

// The empty state before anyone is paired. Arbiters can pair from here.
export function beforeRound1(m, ctx) {
  const manage = canManage(ctx, m.t);
  const n = m.players.filter((p) => p.active !== 0 && p.active !== false).length;
  const boards = Math.floor(n / 2);
  const cells = Array.from({ length: 24 }, (_, i) => h`<span class="${(Math.floor(i / 8) + i) % 2 ? 'k' : ''}"></span>`);
  let text;
  if (n < 2) text = `${n === 1 ? 'One player is' : 'No players are'} registered. At least two are needed to pair a round.`;
  else if (manage) text = `${n} players are registered, so there will be ${boards} boards and ${n % 2 ? 'one bye' : 'no bye'}. You can still add players before you pair.`;
  else text = `${n} players are registered. The pairings appear here once the arbiter pairs the round.`;
  return h`<div class="pre">
    <div class="pre-board" aria-hidden="true">${cells}</div>
    <div class="pre-card">
      <h2>Round 1 is not paired yet</h2>
      <p>${text}</p>
      ${ctx.state.error ? h`<p class="err-on-red" role="alert">${ctx.state.error}</p>` : ''}
      ${manage ? h`<div class="actions">
        ${n >= 2 ? h`<button type="button" class="btn btn-ink" data-act="pair">Pair round 1</button>` : ''}
        <a class="btn btn-line" href="#/t/${m.t.id}/players/register">Register player</a>
      </div>` : ''}
    </div>
  </div>`;
}

function publicBody(m, ctx) {
  const q = (ctx.state.q || '').trim().toLowerCase();
  const boards = sortBoards(m.round).filter((p) => matches(m, p, q));
  const bye = boards.find((p) => p.is_bye);
  return h`
    ${roundBar(m, ctx)}
    ${phoneLine(m)}
    ${boards.length ? h`<table class="pt">
      <colgroup><col style="width:6%"><col style="width:34%"><col style="width:10%"><col style="width:10%"><col style="width:40%"></colgroup>
      <thead><tr><th scope="col" class="cw">Bd</th><th scope="col" class="cw" style="text-align:right">White</th><th scope="col" class="cw"><span class="sr">White score</span></th><th scope="col" class="cb"><span class="sr">Black score</span></th><th scope="col" class="cb">Black</th></tr></thead>
      <tbody>${boards.map((p) => tableRow(m, p))}</tbody>
    </table>
    <div class="plist">${boards.filter((p) => !p.is_bye).map((p) => phoneRow(m, p))}
      ${bye ? h`<p class="pbye"><strong>${seat(m, bye.bye_for_id).name}</strong> has a bye, half a point.</p>` : ''}
    </div>` : h`<p class="none">No one by that name is paired in this round.</p>`}`;
}

function render(m, ctx) {
  const manage = canManage(ctx, m.t);
  let body;
  if (!m.round) body = beforeRound1(m, ctx);
  else if (manage) body = results.body(m, ctx);
  else body = publicBody(m, ctx);
  return h`${header(ctx, { back: true })}
  <main class="${m.round && manage ? 'is-results' : ''}">
    ${tournamentHead(m.t, 'pairings', m.players.length)}
    <div class="page">${body}</div>
  </main>
  <div class="dock">${m.round && manage ? results.bar(m, ctx) : ''}${phoneTabs(m.t, 'pairings')}</div>
  ${footer()}`;
}

export default {
  load,
  render,
  title: (m) => (m.round ? `Round ${m.round.number}, ${m.t.name}` : m.t.name),
  inputs: {
    q(el, ctx) { ctx.state.q = el.value; ctx.update(); },
  },
  actions: {
    async pair(el, ctx) {
      ctx.state.error = null;
      const r = await Rounds.generate(ctx.model.t.id);
      ctx.state = {};
      ctx.go(`#/t/${ctx.model.t.id}/pairings/${r.round ? r.round.number : 1}`);
    },
    ...results.actions,
  },
  changes: { ...results.changes },
};

export { sortBoards };
