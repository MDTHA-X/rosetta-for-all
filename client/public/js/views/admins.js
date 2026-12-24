// Admins and arbiters: super admins create accounts and give arbiters their tournaments.
import { Admins, Tournaments } from '../api.js';
import { h, fmtDate } from '../util.js';
import { header, footer, icons } from '../ui.js';

const isSuper = (a) => !!Number(a.is_super);

async function load() {
  const [admins, tournaments] = await Promise.all([Admins.list(), Tournaments.list()]);
  admins.sort((a, b) => Number(b.is_super) - Number(a.is_super) || a.username.localeCompare(b.username));
  return { admins, tournaments };
}

function row(a, m, ctx) {
  const s = ctx.state;
  const me = ctx.user && ctx.user.id === a.id;
  const mine = a.tournaments || [];
  const free = m.tournaments.filter((t) => !mine.some((x) => x.id === t.id));
  const err = s.rowError && s.rowError.id === a.id ? s.rowError.text : null;
  return h`<li class="ad">
    <div>
      <div class="ad-name">${a.username}</div>
      ${a.name || a.email ? h`<div class="mute" style="overflow-wrap:anywhere">${[a.name, a.email].filter(Boolean).join(' · ')}</div>` : ''}
      <div class="ad-meta"><span class="role${isSuper(a) ? ' super' : ''}">${isSuper(a) ? 'Super admin' : 'Arbiter'}</span>${a.created_at ? h`<span class="mute">since ${fmtDate(a.created_at)}</span>` : ''}</div>
    </div>
    <div class="ad-ts">
      ${isSuper(a) ? h`<span class="mute" style="padding-top:4px">All tournaments</span>`
        : h`${mine.length ? '' : h`<span class="mute" style="padding-top:4px">No tournaments yet</span>`}
          ${mine.map((t) => h`<span class="chip">${t.name}<button type="button" data-act="unassign" data-a="${a.id}" data-t="${t.id}" aria-label="Remove ${a.username} from ${t.name}">${icons.x}</button></span>`)}
          ${free.length ? h`<label class="sr" for="give-${a.id}">Give ${a.username} a tournament</label>
            <select id="give-${a.id}" class="give" data-change="assign" data-a="${a.id}"><option value="">Give a tournament</option>${free.map((t) => h`<option value="${t.id}">${t.name}</option>`)}</select>` : ''}`}
      ${err ? h`<p class="err" role="alert">${err}</p>` : ''}
    </div>
    <div class="ad-do">
      ${me ? h`<span class="mute" style="padding:10px 0">You</span>`
        : s.asking === a.id
          ? h`<p style="margin:0;font-weight:650">Delete ${a.username}?</p>
              <button type="button" class="btn btn-red btn-sm" data-act="delete" data-a="${a.id}">Delete account</button>
              <button type="button" class="btn btn-line btn-sm" data-act="keep">Keep</button>`
          : h`<button type="button" class="ghost danger" data-act="ask" data-a="${a.id}" aria-label="Delete ${a.username}">Delete</button>`}
    </div>
  </li>`;
}

function addBox(ctx) {
  const s = ctx.state;
  const f = s.form || (s.form = { username: '', password: '', super: false });
  return h`<form class="addbox" data-submit="create" novalidate>
    <h2>Add an account</h2>
    <div class="field"><label for="a-user">Username</label><input id="a-user" class="input on-bg" name="username" value="${f.username}" data-in="f-user" autocomplete="off" autocapitalize="none" spellcheck="false"></div>
    <div class="field"><label for="a-pass">Password</label><input id="a-pass" class="input on-bg" name="password" type="password" value="${f.password}" data-in="f-pass" autocomplete="new-password" aria-describedby="a-pass-hint"><p class="hint" id="a-pass-hint">At least 8 characters.</p></div>
    <button type="button" class="switch" role="switch" aria-checked="${String(f.super)}" data-act="super"><span class="knob" aria-hidden="true"></span><span>Super admin<span class="hint" style="display:block;margin:2px 0 0;font-weight:400">${f.super ? 'Full access, including this page' : 'Arbiter: only the tournaments you give them'}</span></span></button>
    ${s.formError ? h`<p class="err" role="alert">${s.formError}</p>` : ''}
    ${s.saved ? h`<p role="status"><strong>${s.saved}</strong></p>` : ''}
    <button type="submit" class="btn btn-red">Create account</button>
  </form>`;
}

function render(m, ctx) {
  const n = m.admins.length;
  return h`${header(ctx, { active: 'admins' })}
  <main>
    <div class="adm">
      <div>
        <h1>Admins and arbiters</h1>
        <p class="intro">Super admins run everything. Arbiters pair rounds and enter results only in the tournaments they are given.</p>
      </div>
      <div class="adm-cols">
        <section class="adm-list" aria-labelledby="acc-h">
          <h2 id="acc-h">${n} ${n === 1 ? 'account' : 'accounts'}</h2>
          <ul class="ad-list">${m.admins.map((a) => row(a, m, ctx))}</ul>
        </section>
        ${addBox(ctx)}
      </div>
    </div>
  </main>
  ${footer()}`;
}

const num = (v) => Number(v);

export default {
  guard: (ctx) => (!ctx.user ? '#/login' : ctx.user.is_super ? null : '#/'),
  load,
  render,
  title: () => 'Admins and arbiters',
  inputs: {
    'f-user'(el, ctx) { ctx.state.form.username = el.value; if (ctx.state.formError || ctx.state.saved) { ctx.state.formError = null; ctx.state.saved = null; ctx.update(); } },
    'f-pass'(el, ctx) { ctx.state.form.password = el.value; },
  },
  changes: {
    async assign(el, ctx) {
      const aid = num(el.dataset.a);
      const tid = num(el.value);
      if (!tid) return;
      ctx.state.rowError = null;
      try {
        await Tournaments.assignAdmin(tid, aid);
      } catch (e) {
        ctx.state.rowError = { id: aid, text: e.message };
      }
      await ctx.reload();
    },
  },
  actions: {
    super(el, ctx) { ctx.state.form.super = !ctx.state.form.super; ctx.update(); },
    ask(el, ctx) { ctx.state.asking = num(el.dataset.a); ctx.state.rowError = null; ctx.update(); },
    keep(el, ctx) { ctx.state.asking = null; ctx.update(); },
    escape(el, ctx) { if (ctx.state.asking) { ctx.state.asking = null; ctx.update(); } },
    async unassign(el, ctx) {
      const aid = num(el.dataset.a);
      ctx.state.rowError = null;
      try {
        await Tournaments.removeAdmin(num(el.dataset.t), aid);
      } catch (e) {
        ctx.state.rowError = { id: aid, text: e.message };
      }
      await ctx.reload();
    },
    async delete(el, ctx) {
      const aid = num(el.dataset.a);
      ctx.state.asking = null;
      ctx.state.rowError = null;
      try {
        await Admins.remove(aid);
      } catch (e) {
        ctx.state.rowError = { id: aid, text: e.message };
      }
      await ctx.reload();
    },
    async create(form, ctx) {
      const s = ctx.state;
      const f = s.form;
      f.username = form.username.value; f.password = form.password.value;
      s.formError = null; s.saved = null;
      const username = f.username.trim();
      if (!username || !f.password) { s.formError = 'Enter a username and a password.'; ctx.update(); return; }
      if (f.password.length < 8) { s.formError = 'Use at least 8 characters for the password.'; ctx.update(); return; }
      try {
        await Admins.create({ username, password: f.password, is_super: f.super });
      } catch (e) {
        s.formError = /already exists/i.test(e.message) ? 'That username is taken.' : e.message;
        ctx.update();
        return;
      }
      s.form = { username: '', password: '', super: false };
      await ctx.reload();
      s.saved = `${username} can log in now.`;
      ctx.update();
    },
  },
};
