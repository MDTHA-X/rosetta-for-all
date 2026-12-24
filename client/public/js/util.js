// Small helpers shared by every screen.

// ---- Safe HTML ----
// h`...` escapes every interpolated value unless it is already safe (built by h or raw).
class Safe {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}
export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
export const raw = (s) => new Safe(String(s ?? ''));
function conv(v) {
  if (v === null || v === undefined || v === false || v === true) return '';
  if (v instanceof Safe) return v.s;
  if (Array.isArray(v)) return v.map(conv).join('');
  return esc(v);
}
export function h(strings, ...vals) {
  let out = strings[0];
  vals.forEach((v, i) => { out += conv(v) + strings[i + 1]; });
  return new Safe(out);
}

// ---- Numbers and words ----
export function half(n) {
  const v = Number(n) || 0;
  const whole = Math.floor(v + 1e-9);
  const hasHalf = v - whole > 0.25;
  if (whole === 0 && hasHalf) return '½';
  return String(whole) + (hasHalf ? '½' : '');
}
export function ptsLabel(n) {
  const v = Number(n) || 0;
  return `${half(v)} ${v === 1 || v === 0.5 ? 'pt' : 'pts'}`;
}
export const dec1 = (n) => (Number(n) || 0).toFixed(1);
const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
export const countWord = (n) => WORDS[n] || String(n);

// ---- Tournament wording ----
export function category(tc) {
  const m = String(tc || '').split('+').map(Number);
  const total = (m[0] || 0) + (m[1] || 0);
  if (!total) return '';
  if (total <= 10) return 'blitz';
  if (total < 60) return 'rapid';
  return 'classical';
}
export const typeLabel = (t) => (t === 'intradept' ? 'Intra-department' : 'Open');
export function fmtDate(sec) {
  if (!sec) return '';
  return new Date(Number(sec) * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
export function initials(name) {
  const parts = String(name || '').split(/[^A-Za-z0-9]+/).filter(Boolean);
  const two = parts.length > 1 ? parts[0][0] + parts[1][0] : String(name || '?').slice(0, 2);
  return two.toUpperCase();
}
export const titled = (title, rest) => [title, rest].filter((x) => x !== '' && x !== null && x !== undefined).join(' ');

// ---- Results ----
// Same scoring as server/services/scoringEngine.js.
export function pointsFor(result, isWhite) {
  switch (result) {
    case '1-0': case '+': return isWhite ? 1 : 0;
    case '0-1': case '-': return isWhite ? 0 : 1;
    case '1/2': return 0.5;
    default: return 0;
  }
}
// What each side shows for a result: figure, and whether that side lost.
export function sides(result) {
  switch (result) {
    case '1-0': return { w: '1', b: '0', wLost: false, bLost: true };
    case '0-1': return { w: '0', b: '1', wLost: true, bLost: false };
    case '1/2': return { w: '½', b: '½', wLost: false, bLost: false };
    case '+': return { w: '+', b: '−', wLost: false, bLost: true };
    case '-': return { w: '−', b: '+', wLost: true, bLost: false };
    case '0-0': return { w: '0', b: '0', wLost: true, bLost: true };
    default: return null;
  }
}
// The figure a player scored in a game, from their side.
export function figureFor(result, isWhite) {
  const s = sides(result);
  if (!s) return '';
  return isWhite ? s.w : s.b;
}
export const RESULT_WORDS = {
  '1-0': 'White wins', '0-1': 'Black wins', '1/2': 'draw',
  '+': 'White wins by forfeit', '-': 'Black wins by forfeit', '0-0': 'double forfeit',
};

// ---- Rounds ----
export function roundState(t, rounds) {
  const list = rounds || [];
  const last = list[list.length - 1] || null;
  const live = last && last.status !== 'completed' ? last : null;
  const completed = list.filter((r) => r.status === 'completed');
  const total = Math.max(Number(t.rounds_count) || 0, list.length);
  return { last, live, completed, total, lastDone: completed.length ? completed[completed.length - 1].number : 0 };
}
export function progressLabel(t, rounds) {
  const s = roundState(t, rounds);
  if (t.status === 'completed') return 'Completed';
  if (!s.last) return 'Not started';
  if (s.live) return `Round ${s.live.number} of ${s.total}`;
  if (s.last.number >= s.total) return `All ${s.total} rounds played`;
  return `After round ${s.last.number} of ${s.total}`;
}
export function pips(t, rounds) {
  const s = roundState(t, rounds);
  return Array.from({ length: s.total }, (_, i) => {
    const r = (rounds || []).find((x) => x.number === i + 1);
    if (!r) return 'todo';
    return r.status === 'completed' ? 'done' : 'live';
  });
}
export const games = (round) => (round?.pairings || []).filter((p) => !p.is_bye);

// Score of each player before a round, from the games in the standings.
export function scoresBefore(standings, roundNumber) {
  const out = {};
  for (const s of standings || []) {
    let total = 0;
    for (const g of s.games || []) {
      if (g.round >= roundNumber) continue;
      if (g.isBye) total += 0.5;
      else total += pointsFor(g.result, g.color === 'w');
    }
    out[s.playerId] = total;
  }
  return out;
}
