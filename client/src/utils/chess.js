// client/src/utils/chess.js
// Wording and scoring shared by the screens. Same rules as client/public/js/util.js
// and server/services/scoringEngine.js.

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

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// "24 Dec 2026", built by hand because Hermes ships without full Intl date support on some builds.
export function fmtDate(sec) {
  if (!sec) return '';
  const d = new Date(Number(sec) * 1000);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function initials(name) {
  const parts = String(name || '').split(/[^A-Za-z0-9]+/).filter(Boolean);
  const two = parts.length > 1 ? parts[0][0] + parts[1][0] : String(name || '?').slice(0, 2);
  return two.toUpperCase();
}

export const titled = (title, rest) =>
  [title, rest].filter((x) => x !== '' && x !== null && x !== undefined).join(' ');

export const slugify = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

export const isActivePlayer = (p) => p.active !== 0 && p.active !== false && p.active !== '0';

// ---- Results ----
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

export function figureFor(result, isWhite) {
  const s = sides(result);
  if (!s) return '';
  return isWhite ? s.w : s.b;
}

export const FORFEITS = [
  ['+', 'White wins by forfeit'],
  ['-', 'Black wins by forfeit'],
  ['0-0', 'Double forfeit'],
];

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

export const sortBoards = (round) =>
  [...(round?.pairings || [])].sort((a, b) => (a.is_bye - b.is_bye) || a.board - b.board);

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
