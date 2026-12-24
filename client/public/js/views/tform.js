// New tournament and Edit tournament: a form beside a dark preview of how the tournament will look.
import { Tournaments, Rounds } from '../api.js';
import { h, raw, category, typeLabel } from '../util.js';
import { header } from '../ui.js';
import { canManage } from './common.js';

const PRESETS = ['3+2', '5+3', '10+5', '15+10', '90+30'];
const MAX_ROUNDS = 11;
const slugify = (s) => s.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-');

async function load(route) {
  if (!route.id) return { t: null, played: 0 };
  const [t, rounds] = await Promise.all([Tournaments.get(route.id), Rounds.list(route.id)]);
  return { t, played: rounds.length };
}

function form(m, ctx) {
  const s = ctx.state;
  if (!s.f) {
    s.f = m.t
      ? { name: m.t.name, slug: m.t.slug || '', tc: m.t.time_control || '10+5', rounds: Number(m.t.rounds_count) || 7, type: m.t.type || 'open', status: m.t.status || 'active', slugTouched: true }
      : { name: '', slug: '', tc: '15+10', rounds: 7, type: 'open', status: 'active', slugTouched: false };
  }
  return s.f;
}

function render(m, ctx) {
  const f = form(m, ctx);
  const s = ctx.state;
  const editing = !!m.t;
  const minRounds = Math.max(1, m.played);
  const cat = category(f.tc);
  const seg = (key, val, label) => h`<button type="button" data-act="pick" data-k="${key}" data-v="${val}" aria-pressed="${String(f[key] === val)}"${editing && key === 'type' ? raw(' disabled') : ''}>${label}</button>`;
  return h`${header(ctx, { active: 'tournaments', back: true })}
  <main class="split">
    <form class="tf" data-submit="save" novalidate>
      <h1>${editing ? 'Edit tournament' : 'New tournament'}</h1>
      ${s.error ? h`<p class="err" role="alert">${s.error}</p>` : ''}
      <div class="field"><label for="t-name">Name</label><input id="t-name" class="input" name="name" value="${f.name}" data-in="name" autocomplete="off"></div>
      <div class="field"><label for="t-slug">Link</label><input id="t-slug" class="input" name="slug" value="${f.slug}" data-in="slug" autocapitalize="none" autocomplete="off" spellcheck="false" aria-describedby="t-slug-hint"${editing ? raw(' readonly') : ''}>
        <p class="hint" id="t-slug-hint">${editing ? 'The link stays the same once a tournament exists.' : 'Filled in from the name. It has to be unique.'}</p></div>
      <div class="field"><label for="t-tc">Time control</label>
        <div class="presets"><input id="t-tc" class="input" name="tc" value="${f.tc}" data-in="tc" autocomplete="off" aria-describedby="t-tc-hint">${PRESETS.map((p) => h`<button type="button" data-act="preset" data-v="${p}" aria-pressed="${String(f.tc === p)}">${p}</button>`)}</div>
        <p class="hint" id="t-tc-hint">Minutes, plus seconds added per move.</p></div>
      <div class="tf-two">
        <div class="field"><span class="lbl" id="rl">Rounds</span><div class="stepper" role="group" aria-labelledby="rl">
          <button type="button" data-act="less" aria-label="One round fewer"${f.rounds <= minRounds ? raw(' disabled') : ''}>−</button><output aria-live="polite">${f.rounds}</output><button type="button" data-act="more" aria-label="One round more"${f.rounds >= MAX_ROUNDS ? raw(' disabled') : ''}>+</button>
        </div>${editing && m.played ? h`<p class="hint">${m.played} ${m.played === 1 ? 'round is' : 'rounds are'} already paired.</p>` : ''}</div>
        <div class="field"><span class="lbl" id="tl">Who can play</span><div class="seg full" role="group" aria-labelledby="tl">${seg('type', 'open', 'Open')}${seg('type', 'intradept', 'Department')}</div>${editing ? h`<p class="hint">Set when the tournament is created.</p>` : ''}</div>
        ${editing ? h`<div class="field"><span class="lbl" id="sl">Status</span><div class="seg full" role="group" aria-labelledby="sl">${seg('status', 'active', 'Active')}${seg('status', 'completed', 'Completed')}</div></div>` : ''}
      </div>
      <div class="actions"><button type="submit" class="btn btn-red"${s.sending ? raw(' disabled') : ''}>${editing ? 'Save changes' : 'Create tournament'}</button><a class="btn btn-line" href="${editing ? `#/t/${m.t.id}/pairings` : '#/'}">Cancel</a></div>
    </form>
    <div class="preview" aria-label="Preview">
      <div><p class="k" style="margin-bottom:18px">How it will look</p><p class="name">${f.name.trim() || 'Untitled tournament'}</p>
        <p class="pm"><span><strong>${f.tc}</strong> ${cat}</span><span><strong>${f.rounds}</strong> rounds</span><span>${typeLabel(f.type)}</span></p></div>
      <div><div class="sqs" aria-hidden="true">${Array.from({ length: f.rounds }, (_, i) => h`<span>${i + 1}</span>`)}</div>
        <p class="k" style="margin-top:20px;max-width:46ch">${f.rounds} ${f.rounds === 1 ? 'round is' : 'rounds are'} enough for up to <strong style="color:#FFFFFF">${2 ** f.rounds} players</strong> to end with at most one perfect score.</p></div>
    </div>
  </main>`;
}

export default {
  guard: (ctx, route) => {
    if (!ctx.user) return '#/login';
    if (!route.id && !ctx.user.is_super) return '#/';
    return null;
  },
  load,
  render(m, ctx) {
    if (m.t && !canManage(ctx, m.t)) return h`${header(ctx)}<main><div class="page"><p class="err" role="alert">Only the tournament’s arbiters can edit it.</p></div></main>`;
    return render(m, ctx);
  },
  title: (m) => (m.t ? `Edit ${m.t.name}` : 'New tournament'),
  inputs: {
    name(el, ctx) {
      const f = ctx.state.f;
      f.name = el.value;
      if (!f.slugTouched) f.slug = slugify(f.name);
      ctx.state.error = null;
      ctx.update();
    },
    slug(el, ctx) { const f = ctx.state.f; f.slug = el.value; f.slugTouched = !!el.value; if (!el.value) f.slug = slugify(f.name); },
    tc(el, ctx) { ctx.state.f.tc = el.value; ctx.update(); },
  },
  actions: {
    preset(el, ctx) { ctx.state.f.tc = el.dataset.v; ctx.update(); },
    pick(el, ctx) { ctx.state.f[el.dataset.k] = el.dataset.v; ctx.update(); },
    less(el, ctx) { const f = ctx.state.f; f.rounds = Math.max(Math.max(1, ctx.model.played), f.rounds - 1); ctx.update(); },
    more(el, ctx) { const f = ctx.state.f; f.rounds = Math.min(MAX_ROUNDS, f.rounds + 1); ctx.update(); },
    async save(formEl, ctx) {
      const s = ctx.state;
      const f = s.f;
      const m = ctx.model;
      f.name = formEl.name.value; f.slug = formEl.slug.value; f.tc = formEl.tc.value;
      if (!f.name.trim() || !f.slug.trim()) { s.error = 'Give the tournament a name and a link.'; ctx.update(); return; }
      if (!/^\d+\+\d+$/.test(f.tc.trim())) { s.error = 'Write the time control as minutes+seconds, for example 15+10.'; ctx.update(); return; }
      s.error = null;
      s.sending = true;
      ctx.update();
      try {
        if (m.t) {
          await Tournaments.update(m.t.id, { name: f.name.trim(), time_control: f.tc.trim(), rounds_count: f.rounds, status: f.status });
          ctx.state = {};
          ctx.go(`#/t/${m.t.id}/pairings`);
        } else {
          const t = await Tournaments.create({ name: f.name.trim(), slug: slugify(f.slug), time_control: f.tc.trim(), rounds_count: f.rounds, type: f.type });
          ctx.state = {};
          ctx.go(`#/t/${t.id}/pairings`);
        }
      } catch (e) {
        s.sending = false;
        s.error = /slug already exists/i.test(e.message) ? 'Another tournament already uses that link. Change it a little.' : e.message;
        ctx.update();
      }
    },
  },
};
