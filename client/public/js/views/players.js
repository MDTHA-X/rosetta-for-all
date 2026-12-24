// Players: everyone registered in a tournament. Arbiters register and edit players in a dialog.
import { Players } from '../api.js';
import { h, raw } from '../util.js';
import { header, footer, tournamentHead, phoneTabs, icons } from '../ui.js';
import { loadTournament, canManage } from './common.js';

const TITLES = ['GM', 'IM', 'FM', 'CM', 'WGM', 'WIM', 'WFM', 'WCM'];
const isActive = (p) => p.active !== 0 && p.active !== false && p.active !== '0';

function load(route) {
  return loadTournament(route.id);
}

function sorted(m, ctx) {
  const q = (ctx.state.q || '').trim().toLowerCase();
  const by = ctx.state.sort || 'rating';
  return m.players
    .filter((p) => `${p.name} ${p.batch || ''}`.toLowerCase().includes(q))
    .sort((a, b) => (by === 'name' ? a.name.localeCompare(b.name)
      : by === 'batch' ? String(a.batch || '').localeCompare(String(b.batch || '')) || b.rating - a.rating
        : b.rating - a.rating || a.name.localeCompare(b.name)));
}

// The rating scale runs between the nearest hundreds around the field.
function scale(players) {
  const rs = players.map((p) => Number(p.rating) || 0);
  if (!rs.length) return { lo: 1200, hi: 2200 };
  let lo = Math.floor(Math.min(...rs) / 100) * 100;
  let hi = Math.ceil(Math.max(...rs) / 100) * 100;
  if (hi - lo < 200) { lo -= 100; hi += 100; }
  return { lo, hi };
}

function table(m, ctx, rows, manage) {
  const { lo, hi } = scale(m.players);
  const at = (r) => `calc(${Math.max(0, Math.min(1, ((Number(r) || 0) - lo) / (hi - lo))) * 100}% - ${Math.max(0, Math.min(1, ((Number(r) || 0) - lo) / (hi - lo))) * 12}px)`;
  return h`<div class="pl-wrap scroll"><table class="pl">
    <colgroup><col style="width:6%"><col style="width:30%"><col style="width:26%"><col style="width:14%"><col style="width:7%"><col style="width:11%"><col style="width:6%"></colgroup>
    <thead><tr><th scope="col">No.</th><th scope="col">Player</th><th scope="col">Rating, ${lo} to ${hi}</th><th scope="col">Batch or club</th><th scope="col">Sex</th><th scope="col">Pairing</th><th scope="col"><span class="sr">Edit</span></th></tr></thead>
    <tbody>${rows.map((p, i) => h`<tr>
      <td class="mute">${i + 1}</td>
      <th scope="row" class="who"><a href="#/t/${m.t.id}/player/${p.id}">${p.name}</a> <span>${p.title}</span></th>
      <td><span class="rbar"><b>${p.rating}</b><i aria-hidden="true"><span style="left:${at(p.rating)}"></span></i></span></td>
      <td>${p.batch}</td>
      <td>${p.sex}</td>
      <td>${isActive(p) ? h`<span class="mute">Active</span>` : h`<span class="sitting">Sitting out</span>`}</td>
      <td style="text-align:right">${manage ? h`<a class="ghost" href="#/t/${m.t.id}/players/${p.id}/edit" aria-label="Edit ${p.name}">Edit</a>` : ''}</td>
    </tr>`)}</tbody>
  </table></div>`;
}

function cards(m, rows, manage) {
  return h`<div class="pcards">${rows.map((p) => h`<div class="pcard-row">
    <div><a class="n" href="#/t/${m.t.id}/player/${p.id}">${p.name}</a> <span class="s">${p.title}</span>
      <div class="s">${[p.rating, p.batch, p.sex].filter(Boolean).join(', ')}${isActive(p) ? '' : h`, <span class="sitting">sitting out</span>`}</div></div>
    ${manage ? h`<a class="ghost" href="#/t/${m.t.id}/players/${p.id}/edit" aria-label="Edit ${p.name}">Edit</a>` : ''}
  </div>`)}</div>`;
}

// ---- Register / edit dialog ----
function blank() { return { name: '', title: '', rating: '1200', batch: '', sex: 'M', active: true }; }
function fromPlayer(p) { return { name: p.name, title: p.title || '', rating: String(p.rating ?? ''), batch: p.batch || '', sex: p.sex || 'M', active: isActive(p) }; }

function formFor(m, ctx) {
  const d = ctx.route.dialog;
  const s = ctx.state;
  if (s.formFor !== d) {
    const p = d === 'new' ? null : m.byId[d];
    s.form = p ? fromPlayer(p) : blank();
    s.formFor = d;
    s.saved = null; s.formError = null; s.nameError = false; s.removing = false; s.focused = false;
  }
  return s.form;
}

function dialog(m, ctx) {
  const d = ctx.route.dialog;
  const editing = d !== 'new';
  const p = editing ? m.byId[d] : null;
  if (editing && !p) return h`<div class="overlay"><div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg"><div class="dialog-in">
    <div class="dialog-head"><h1 id="dlg">Player not found</h1><a class="icon-btn" href="#/t/${m.t.id}/players" aria-label="Close">${icons.close}</a></div>
    <p>This player is no longer registered in this tournament.</p></div></div></div>`;
  const f = formFor(m, ctx);
  const s = ctx.state;
  const sexBtn = (k) => h`<button type="button" data-act="sex" data-v="${k}" aria-pressed="${String(f.sex === k)}">${k}</button>`;
  return h`<div class="overlay">
    <form class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg" data-submit="save" novalidate>
      <div class="dialog-in">
        <div class="dialog-head"><h1 id="dlg">${editing ? 'Edit player' : 'Register a player'}</h1><a class="icon-btn" href="#/t/${m.t.id}/players" aria-label="Close">${icons.close}</a></div>
        <div class="field"><label for="p-name">Full name</label><input id="p-name" class="input on-bg" name="name" value="${f.name}" data-in="f-name" autocomplete="off"${s.nameError ? raw(' aria-invalid="true" aria-describedby="p-name-err"') : ''}>
          ${s.nameError ? h`<p class="err" id="p-name-err" role="alert" style="margin-top:8px">Enter the player’s name.</p>` : ''}</div>
        <div class="grid2">
          <div class="field"><label for="p-title">Title</label><select id="p-title" class="select on-bg" name="title" data-change="f-title"><option value="">None</option>${TITLES.map((t) => h`<option${f.title === t ? raw(' selected') : ''}>${t}</option>`)}</select></div>
          <div class="field"><label for="p-rating">Rating</label><input id="p-rating" class="input on-bg" name="rating" inputmode="numeric" value="${f.rating}" data-in="f-rating" autocomplete="off"></div>
          <div class="field"><label for="p-batch">Batch or club</label><input id="p-batch" class="input on-bg" name="batch" value="${f.batch}" data-in="f-batch" autocomplete="off"></div>
          <div class="field"><span class="lbl" id="sx">Sex</span><div class="seg full" role="group" aria-labelledby="sx">${sexBtn('M')}${sexBtn('F')}</div></div>
        </div>
        ${editing ? h`<button type="button" class="switch" role="switch" aria-checked="${String(f.active)}" data-act="active"><span class="knob" aria-hidden="true"></span>${f.active ? 'Active, will be paired' : 'Sitting out, skipped when pairing'}</button>` : ''}
        ${s.formError ? h`<p class="err" role="alert">${s.formError}</p>` : ''}
        ${s.removing ? h`<div class="confirm">
            <p><strong>Remove ${p.name}?</strong> Games they have played are deleted too, which changes their opponents’ points. To stop pairing them, switch them to sitting out instead.</p>
            <div class="actions"><button type="button" class="btn btn-line" data-act="keep-player">Keep ${p.name}</button><button type="button" class="btn btn-red" data-act="remove">Remove player</button></div>
          </div>`
        : h`<div class="dialog-foot">
            ${s.saved ? h`<p class="left" role="status"><strong>${s.saved}</strong></p>` : ''}
            ${editing && !s.saved ? h`<button type="button" class="ghost danger left" data-act="ask-remove">Remove player</button>` : ''}
            <a class="btn btn-line" href="#/t/${m.t.id}/players">${s.saved ? 'Close' : 'Cancel'}</a>
            <button type="submit" class="btn btn-red">Save player</button>
          </div>`}
      </div>
    </form>
  </div>`;
}

function render(m, ctx) {
  const manage = canManage(ctx, m.t);
  const s = ctx.state;
  if (!ctx.route.dialog) s.formFor = null; // the next dialog starts fresh
  const rows = sorted(m, ctx);
  const active = m.players.filter(isActive).length;
  const out = m.players.length - active;
  const sortBtn = (k, label) => h`<button type="button" data-act="sort" data-v="${k}" aria-pressed="${String((s.sort || 'rating') === k)}">${label}</button>`;
  return h`${header(ctx, { back: true })}
  <main>
    ${tournamentHead(m.t, 'players', m.players.length)}
    <div class="page">
      <div class="pl-bar">
        <div class="ttl"><h2>${m.players.length} ${m.players.length === 1 ? 'player' : 'players'}</h2><p class="mute">${out ? `${active} active, ${out} sitting out of the next pairing` : m.players.length ? 'All of them will be paired' : 'Nobody is registered yet'}</p></div>
        <label class="sr" for="find-l">Find by name or batch</label><input id="find-l" class="search" type="search" placeholder="Name or batch" value="${s.q || ''}" data-in="q" autocomplete="off">
        <div class="seg" role="group" aria-label="Sort by">${sortBtn('rating', 'Rating')}${sortBtn('name', 'Name')}${sortBtn('batch', 'Batch')}</div>
        ${manage ? h`<a class="btn btn-red" href="#/t/${m.t.id}/players/register">Register player</a>` : ''}
      </div>
      ${rows.length ? h`${table(m, ctx, rows, manage)}${cards(m, rows, manage)}` : h`<p class="none">${m.players.length ? 'No player or batch matches that.' : 'Nobody is registered yet.'}</p>`}
    </div>
  </main>
  <div class="dock">${phoneTabs(m.t, 'players')}</div>
  ${footer()}
  ${manage && ctx.route.dialog ? dialog(m, ctx) : ''}`;
}

const close = (ctx) => ctx.go(`#/t/${ctx.model.t.id}/players`);

export default {
  load,
  render,
  title: (m, ctx) => (ctx.route.dialog ? (ctx.route.dialog === 'new' ? 'Register a player' : 'Edit player') : `Players, ${m.t.name}`),
  after(ctx) {
    const s = ctx.state;
    if (ctx.route.dialog && !s.focused) {
      s.focused = true;
      const el = document.getElementById('p-name');
      if (el) el.focus();
    }
  },
  inputs: {
    q(el, ctx) { ctx.state.q = el.value; ctx.update(); },
    'f-name'(el, ctx) { ctx.state.form.name = el.value; if (ctx.state.nameError || ctx.state.saved) { ctx.state.nameError = false; ctx.state.saved = null; ctx.update(); } },
    'f-rating'(el, ctx) { ctx.state.form.rating = el.value; },
    'f-batch'(el, ctx) { ctx.state.form.batch = el.value; },
  },
  changes: {
    'f-title'(el, ctx) { ctx.state.form.title = el.value; },
  },
  actions: {
    sort(el, ctx) { ctx.state.sort = el.dataset.v; ctx.update(); },
    sex(el, ctx) { ctx.state.form.sex = el.dataset.v; ctx.update(); },
    active(el, ctx) { ctx.state.form.active = !ctx.state.form.active; ctx.update(); },
    escape(el, ctx) { if (ctx.route.dialog) close(ctx); },
    'ask-remove'(el, ctx) { ctx.state.removing = true; ctx.update(); },
    'keep-player'(el, ctx) { ctx.state.removing = false; ctx.update(); },
    async remove(el, ctx) {
      const m = ctx.model;
      try {
        await Players.remove(m.t.id, ctx.route.dialog);
      } catch (e) {
        ctx.state.removing = false;
        ctx.state.formError = e.message;
        ctx.update();
        return;
      }
      close(ctx);
    },
    async save(form, ctx) {
      const m = ctx.model;
      const s = ctx.state;
      const f = s.form;
      f.name = form.name.value; f.title = form.title.value; f.rating = form.rating.value; f.batch = form.batch.value;
      s.formError = null; s.saved = null;
      if (!f.name.trim()) { s.nameError = true; ctx.update(); return; }
      const rating = f.rating.trim() === '' ? 1200 : Number(f.rating);
      if (!Number.isInteger(rating) || rating < 0 || rating > 3500) { s.formError = 'Rating has to be a whole number, for example 1450.'; ctx.update(); return; }
      const data = { name: f.name.trim(), title: f.title, rating, batch: f.batch.trim(), sex: f.sex };
      const editing = ctx.route.dialog !== 'new';
      try {
        if (editing) await Players.update(m.t.id, ctx.route.dialog, { ...data, active: f.active ? 1 : 0 });
        else await Players.create(m.t.id, data);
      } catch (e) {
        s.formError = /already exists/i.test(e.message) ? `${data.name} is already registered in this tournament.` : e.message;
        ctx.update();
        return;
      }
      await ctx.reload();
      s.saved = `${data.name} ${editing ? 'is updated.' : 'is registered.'}`;
      if (!editing) { s.form = blank(); s.focused = false; }
      ctx.update();
    },
  },
};
