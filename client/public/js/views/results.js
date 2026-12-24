// Enter results: the Pairings page for an arbiter of the tournament.
// Result buttons per board, forfeits in a small select, and a bar to complete, reopen, undo or pair.
import { Rounds } from '../api.js';
import { h, raw, games } from '../util.js';
import { roundPicker } from '../ui.js';
import { seat, sortBoards } from './pairings.js';

const FORFEITS = [['+', 'White wins by forfeit'], ['-', 'Black wins by forfeit'], ['0-0', 'Double forfeit']];
const isLast = (m) => m.round === m.rounds[m.rounds.length - 1];

function missing(m) {
  return games(m.round).filter((p) => !p.result).map((p) => p.board);
}

function resultButtons(p, locked) {
  const btn = (cls, r, label, aria) => h`<button type="button" class="${cls}" data-act="res" data-id="${p.id}" data-r="${r}" aria-pressed="${String(p.result === r)}" aria-label="Board ${p.board}, ${aria}"${locked ? raw(' disabled') : ''}>${label}</button>`;
  return h`<div class="res" role="group" aria-label="Result">${btn('r1', '1-0', '1–0', 'White wins')}${btn('rd', '1/2', '½', 'draw')}${btn('r0', '0-1', '0–1', 'Black wins')}</div>`;
}

// Forfeits are rare, so they sit in a small select instead of three more buttons.
function forfeitSelect(p, locked) {
  const ff = FORFEITS.some(([k]) => k === p.result) ? p.result : '';
  return h`<select class="ff${ff ? ' on' : ''}" data-change="ff" data-id="${p.id}" aria-label="Board ${p.board}, forfeits"${locked ? raw(' disabled') : ''}>
      <option value=""${ff ? '' : raw(' selected')}>Forfeit…</option>
      ${FORFEITS.map(([k, label]) => h`<option value="${k}"${ff === k ? raw(' selected') : ''}>${label}</option>`)}
    </select>`;
}

function tableRow(m, p, locked) {
  if (p.is_bye) {
    const W = seat(m, p.bye_for_id);
    return h`<tr>
      <td class="cw bdno">${p.board}</td>
      <th scope="row" class="cw pw"><a class="nm" href="${W.href}">${W.name}</a><div class="sub">${W.rating}, ${W.pts}</div></th>
      <td class="res-cell"></td>
      <td class="cb pb"><span class="nm" style="font-weight:400">Bye</span><div class="sub">Half a point, given automatically</div></td>
    </tr>`;
  }
  const W = seat(m, p.white_id);
  const B = seat(m, p.black_id);
  return h`<tr>
    <td class="cw bdno${p.result ? '' : ' missing'}">${p.board}${p.result ? '' : h`<span class="sr">, no result yet</span>`}</td>
    <th scope="row" class="cw pw"><a class="nm" href="${W.href}">${W.name}</a><div class="sub">${W.rating}, ${W.pts}</div></th>
    <td class="res-cell">${resultButtons(p, locked)}</td>
    <td class="cb pb"><div class="pb-row"><div><a class="nm" href="${B.href}">${B.name}</a><div class="sub">${B.rating}, ${B.pts}</div></div>${forfeitSelect(p, locked)}</div></td>
  </tr>`;
}

function card(m, p, locked) {
  const W = seat(m, p.white_id);
  const B = seat(m, p.black_id);
  return h`<div class="rcard">
    <span class="${p.result ? '' : 'missing'}">${p.board}</span>
    <div><div class="names"><span>${W.name}</span><span>${B.name}</span></div>${resultButtons(p, locked)}${forfeitSelect(p, locked)}</div>
  </div>`;
}

export function body(m, ctx) {
  const r = m.round;
  const locked = r.status === 'completed';
  const g = games(r);
  const done = g.length - missing(m).length;
  const line = locked ? 'Completed. Standings now include this round.' : `${done} of ${g.length} results entered`;
  const left = g.length - done;
  const boards = sortBoards(r);
  const bye = boards.find((p) => p.is_bye);
  return h`
    <div class="ph-round phone-only">
      <div class="ph-round-row"><h1>Round ${r.number}</h1><span aria-live="polite">${locked ? 'Complete' : left ? `${left} ${left === 1 ? 'board' : 'boards'} to go` : 'All results are in'}</span></div>
      <div class="prog-line" aria-hidden="true"><div style="width:${g.length ? Math.round((done / g.length) * 100) : 100}%"></div></div>
    </div>
    <div class="round-bar">
      <div class="ttl"><h2>Round ${r.number}</h2><p>${line}</p></div>
      ${roundPicker({ total: m.st.total, rounds: m.rounds, selected: r.number, full: true, href: (n) => `#/t/${m.t.id}/pairings/${n}` })}
    </div>
    <table class="pt pt-res">
      <colgroup><col style="width:5%"><col style="width:33.5%"><col style="width:23%"><col style="width:38.5%"></colgroup>
      <thead><tr><th scope="col" class="cw">Bd</th><th scope="col" class="cw" style="text-align:right">White</th><th scope="col" class="res-head"><span class="sr">Result</span></th><th scope="col" class="cb">Black</th></tr></thead>
      <tbody>${boards.map((p) => tableRow(m, p, locked))}</tbody>
    </table>
    <div class="rcards">${g.map((p) => card(m, p, locked))}
      ${bye ? h`<p class="pbye"><strong>${seat(m, bye.bye_for_id).name}</strong> has a bye, half a point.</p>` : ''}
    </div>`;
}

export function bar(m, ctx) {
  const s = ctx.state;
  const r = m.round;
  const n = r.number;
  const err = s.error ? h`<p class="err" role="alert">${s.error}</p>` : '';
  if (r.status === 'completed') {
    if (!isLast(m)) return h`<div class="bar">${err}<p class="plain">Round ${n} is complete. Only the latest round can be reopened.</p></div>`;
    const more = n < m.st.total && m.t.status !== 'completed';
    return h`<div class="bar">${err}
      <p aria-live="polite">Round ${n} is complete.${more ? '' : ' All rounds are played.'}</p>
      <button type="button" class="btn btn-line" data-act="reopen">Reopen to edit results</button>
      ${more ? h`<button type="button" class="btn btn-red" data-act="pair">Pair round ${n + 1}</button>` : ''}
    </div>`;
  }
  const miss = missing(m);
  const g = games(r);
  if (s.asking) {
    const entered = g.length - miss.length;
    return h`<div class="bar">${err}
      <p class="plain"><strong>Undo round ${n}?</strong> Its ${g.length} ${g.length === 1 ? 'pairing' : 'pairings'}${entered ? ` and the ${entered} ${entered === 1 ? 'result' : 'results'} entered so far` : ''} will be deleted.</p>
      <button type="button" class="btn btn-line" data-act="keep">Keep round ${n}</button>
      <button type="button" class="btn btn-red" data-act="undo">Delete round ${n}</button>
    </div>`;
  }
  return h`<div class="bar">${err}
    <p class="miss" aria-live="polite">${miss.length ? `Still missing: board${miss.length > 1 ? 's' : ''} ${miss.join(', ')}` : 'Every board has a result.'}</p>
    <button type="button" class="btn btn-line" data-act="ask-undo">Undo pairings</button>
    <button type="button" class="btn btn-red" data-act="complete"${miss.length ? raw(' disabled') : ''}>Complete round ${n}</button>
  </div>`;
}

async function setResult(ctx, id, result) {
  const m = ctx.model;
  const p = m.round.pairings.find((x) => String(x.id) === String(id));
  if (!p || !result || p.result === result) return;
  const before = p.result;
  p.result = result; // show it straight away, put it back if the server says no
  ctx.state.error = null;
  ctx.update();
  try {
    await Rounds.setResult(m.t.id, p.id, result);
  } catch (e) {
    p.result = before;
    ctx.state.error = `Board ${p.board}: ${e.message}`;
    ctx.update();
  }
}

export const actions = {
  // Results show at once and save in the background, so the next board can be entered straight away.
  res(el, ctx) { setResult(ctx, el.dataset.id, el.dataset.r); },
  'ask-undo'(el, ctx) { ctx.state.asking = true; ctx.state.error = null; ctx.update(); },
  keep(el, ctx) { ctx.state.asking = false; ctx.update(); },
  async undo(el, ctx) {
    const m = ctx.model;
    await Rounds.remove(m.t.id, m.round.id);
    ctx.state = {};
    const prev = m.round.number - 1;
    ctx.go(prev ? `#/t/${m.t.id}/pairings/${prev}` : `#/t/${m.t.id}/pairings`);
  },
  async complete(el, ctx) {
    const m = ctx.model;
    if (missing(m).length) return;
    await Rounds.complete(m.t.id, m.round.id);
    ctx.state.error = null;
    await ctx.reload();
  },
  async reopen(el, ctx) {
    const m = ctx.model;
    await Rounds.reopen(m.t.id, m.round.id);
    ctx.state.error = null;
    await ctx.reload();
  },
};

export const changes = {
  ff(el, ctx) { setResult(ctx, el.dataset.id, el.value); },
};

export default { body, bar, actions, changes };
