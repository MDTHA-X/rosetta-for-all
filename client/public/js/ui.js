// Pieces every screen shares: header, footer, tournament header, tabs and the round picker.
import { h, raw, category, typeLabel, initials } from './util.js';

export const icons = {
  logo: raw('<svg aria-hidden="true" width="28" height="28" viewBox="0 0 28 28"><rect width="28" height="28" fill="var(--ink)"></rect><rect x="14" y="2" width="12" height="12" fill="var(--bg)"></rect><rect x="2" y="14" width="12" height="12" fill="var(--bg)"></rect><rect x="14" y="14" width="12" height="12" fill="var(--red)"></rect></svg>'),
  theme: raw('<svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22"><circle cx="11" cy="11" r="9" fill="none" stroke="currentColor" stroke-width="2"></circle><path d="M11 2a9 9 0 0 1 0 18z" fill="currentColor"></path></svg>'),
  back: raw('<svg aria-hidden="true" width="18" height="14" viewBox="0 0 18 14" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M18 7H2M8 1L2 7l6 6"></path></svg>'),
  arrow: raw('<svg aria-hidden="true" width="22" height="16" viewBox="0 0 22 16" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M0 8h20M13 1l7 7-7 7"></path></svg>'),
  close: raw('<svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" stroke="currentColor" stroke-width="2.4"><path d="M1 1l16 16M17 1L1 17"></path></svg>'),
  x: raw('<svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" stroke="currentColor" stroke-width="2"><path d="M1 1l10 10M11 1L1 11"></path></svg>'),
};

export const logo = () => h`<a class="logo" href="#/">${icons.logo}Rosetta For All</a>`;
export const themeButton = () => h`<button type="button" class="icon-btn" data-act="theme" aria-label="Switch between light and dark">${icons.theme}</button>`;

// active: 'tournaments' | 'admins' | null. back: show a back link instead of the logo on a phone.
export function header(ctx, { active = 'tournaments', back = false } = {}) {
  const u = ctx.user;
  return h`<header class="top${back ? ' has-back' : ''}">
    ${logo()}
    ${back ? h`<a class="back" href="#/">${icons.back}Tournaments</a>` : ''}
    <nav class="mainnav" aria-label="Main">
      <a href="#/" ${active === 'tournaments' ? raw('aria-current="page"') : ''}>Tournaments</a>
      ${u && u.is_super ? h`<a href="#/admins" ${active === 'admins' ? raw('aria-current="page"') : ''}>Admins</a>` : ''}
    </nav>
    <div class="acct">
      ${themeButton()}
      ${u
        ? h`<a class="me" href="#/password" title="Change password"><span class="avatar" aria-hidden="true">${initials(u.username)}</span><span class="uname">${u.username}</span><span class="sr">, change password</span></a>
            <button type="button" class="linkbtn logout" data-act="logout">Log out</button>`
        : h`<a class="btn btn-ink btn-sm" href="#/login">Arbiter login</a>`}
    </div>
  </header>`;
}

export const footer = () => h`<footer class="foot"><span>Rosetta For All, Swiss tournament manager</span><span>Tie-breaks: Buchholz, Sonneborn-Berger, Koya, performance rating</span></footer>`;

export function meta(t) {
  const cat = category(t.time_control);
  return h`<p class="meta"><span><strong>${t.time_control}</strong> ${cat}</span><span><strong>${t.rounds_count}</strong> rounds</span><span>${typeLabel(t.type)}</span>${
    t.status === 'completed' ? h`<span>Completed</span>` : h`<span class="st-active">Active</span>`}</p>`;
}

const TABS = [['pairings', 'Pairings'], ['standings', 'Standings'], ['players', 'Players']];

export function tournamentHead(t, tab, playerCount, title) {
  return h`<div class="thead">
    <div class="thead-row"><h1>${title || t.name}</h1>${meta(t)}</div>
    <nav class="tabs" aria-label="Tournament">${TABS.map(([k, label]) => h`<a href="#/t/${t.id}/${k}" ${tab === k ? raw('aria-current="page"') : ''}>${label}${k === 'players' && playerCount !== undefined ? ` (${playerCount})` : ''}</a>`)}</nav>
  </div>`;
}

export function phoneTabs(t, tab) {
  return h`<nav class="ptabs" aria-label="Tournament">${TABS.map(([k, label]) => h`<a href="#/t/${t.id}/${k}" ${tab === k ? raw('aria-current="page"') : ''}>${label}</a>`)}</nav>`;
}

// One square per round. href(n) gives the link for a round that can be opened, or null.
export function roundPicker({ total, rounds, selected, href, full = false, label = null }) {
  const cells = [];
  for (let n = 1; n <= total; n++) {
    const r = rounds.find((x) => x.number === n);
    const link = r ? href(n, r) : null;
    if (!link) {
      cells.push(h`<span class="rq todo" aria-label="Round ${n}, ${r ? 'not complete yet' : 'not paired yet'}">${n}</span>`);
      continue;
    }
    const live = r.status !== 'completed';
    cells.push(h`<a class="rq${live ? ' live' : ''}" href="${link}" aria-label="Round ${n}${live ? ', in progress' : ''}" ${n === selected ? raw('aria-current="true"') : ''}>${n}</a>`);
  }
  return h`<div class="rounds${full ? ' full' : ''}" role="group" aria-label="Round">${label ? h`<span class="lbl">${label}</span>` : ''}${cells}</div>`;
}

export function errorBlock(err, retryAct = 'reload') {
  return h`<div class="page"><p class="err" role="alert">${err.message || 'Something went wrong.'}</p><div><button type="button" class="btn btn-line" data-act="${retryAct}">Try again</button></div></div>`;
}
