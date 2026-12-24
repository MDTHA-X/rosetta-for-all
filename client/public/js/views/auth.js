// Login and Change password. Both are split screens with a half white, half black piece on red.
import { Auth, token } from '../api.js';
import { h, raw } from '../util.js';
import { header, logo, themeButton } from '../ui.js';

const WAIT_KEY = 'rosetta_login_wait_until';

// The piece is drawn twice, clipped to each half, so one side is white and the other black.
function piece(label, paths) {
  const id = label.replace(/\W+/g, '');
  const ds = paths.map((d) => `<path d="${d}"></path>`).join('');
  return raw(`<svg role="img" aria-label="${label}" viewBox="60 0 280 420" preserveAspectRatio="xMidYMax meet"><defs><clipPath id="l${id}"><rect x="0" y="0" width="200" height="430"></rect></clipPath><clipPath id="r${id}"><rect x="200" y="0" width="200" height="430"></rect></clipPath></defs><g clip-path="url(#l${id})" fill="#FFFFFF">${ds}</g><g clip-path="url(#r${id})" fill="#131413">${ds}</g></svg>`);
}
export const KING = piece('A chess king, half white and half black', [
  'M188 8h24v24h24v24h-24v30h-24V56h-24V32h24z',
  'M200 84c22 0 34 16 34 34 14-20 40-30 62-18 30 16 30 52 10 82l-34 48H128l-34-48c-20-30-20-66 10-82 22-12 48-2 62 18 0-18 12-34 34-34z',
  'M120 240h160v24H120z',
  'M136 274h128c2 40 14 66 38 88H98c24-22 36-48 38-88z',
  'M78 372h244v56H78z',
]);
export const ROOK = piece('A chess rook, half white and half black', [
  'M96 60h44v34h36V60h48v34h36V60h44v84l-32 30H128l-32-30z',
  'M126 184h148v20H126z',
  'M140 214h120c0 62 10 104 36 148H104c26-44 36-86 36-148z',
  'M78 372h244v56H78z',
]);

// ---- Rate limit clock. It survives a reload, because the server keeps counting too. ----
function waitLeft() {
  let until = 0;
  try { until = Number(localStorage.getItem(WAIT_KEY)) || 0; } catch { /* private mode */ }
  return Math.max(0, Math.ceil((until - Date.now()) / 1000));
}
function setWait(seconds) {
  try { localStorage.setItem(WAIT_KEY, String(Date.now() + seconds * 1000)); } catch { /* private mode */ }
}
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
let timer = null;

function renderLogin(m, ctx) {
  const s = ctx.state;
  const left = waitLeft();
  return h`<main class="split">
    <div class="art first">${KING}</div>
    <div class="split-form">
      <div class="split-top">${logo()}${themeButton()}</div>
      <form class="form" data-submit="login" novalidate>
        <div><h1>Arbiter login</h1><p class="intro">Pair rounds, enter results and manage your tournaments. Anyone can follow results without logging in.</p></div>
        ${left ? h`<div class="limit" role="alert"><span class="clock" id="login-clock">${clock(left)}</span><span><strong>Too many tries.</strong> Ten logins are allowed every 3 minutes. Wait for the clock, then try again.</span></div>` : ''}
        ${!left && s.error ? h`<p class="err" role="alert">${s.error}</p>` : ''}
        <div class="field"><label for="l-user">Username or email</label><input id="l-user" class="input" name="username" value="${s.u || ''}" data-in="u" autocomplete="username" autocapitalize="none" spellcheck="false"></div>
        <div class="field"><label for="l-pass">Password</label><div class="pass"><input id="l-pass" name="password" type="${s.show ? 'text' : 'password'}" value="${s.p || ''}" data-in="p" autocomplete="current-password"><button type="button" data-act="show" aria-pressed="${String(!!s.show)}">${s.show ? 'Hide' : 'Show'}<span class="sr"> password</span></button></div></div>
        <button type="submit" class="btn btn-red"${left || s.sending ? raw(' disabled') : ''}>${s.sending ? 'Logging in…' : 'Log in'}</button>
        <p class="intro">No account yet? <a href="#/register">Create one</a>.</p>
        <a class="back-link" href="#/">Back to tournaments</a>
      </form>
    </div>
  </main>`;
}

export const login = {
  guard: (ctx) => (ctx.user ? '#/' : null),
  render: renderLogin,
  title: () => 'Arbiter login',
  after(ctx) {
    clearInterval(timer);
    if (!waitLeft()) return;
    timer = setInterval(() => {
      const left = waitLeft();
      const el = document.getElementById('login-clock');
      if (!left || !el) { clearInterval(timer); if (ctx.route.view === 'login') ctx.update(); return; }
      el.textContent = clock(left);
    }, 1000);
  },
  inputs: {
    u(el, ctx) { ctx.state.u = el.value; },
    p(el, ctx) { ctx.state.p = el.value; },
  },
  actions: {
    show(el, ctx) { ctx.state.show = !ctx.state.show; ctx.update(); },
    async login(form, ctx) {
      const s = ctx.state;
      s.u = form.username.value;
      s.p = form.password.value;
      if (!s.u.trim() || !s.p) { s.error = 'Enter your username (or email) and your password.'; ctx.update(); return; }
      if (waitLeft()) return;
      s.error = null;
      s.sending = true;
      ctx.update();
      try {
        const data = await Auth.login(s.u.trim(), s.p);
        token.set(data.token);
        ctx.user = { id: data.user.id, username: data.user.username, is_super: !!data.user.is_super };
        const back = ctx.prevHash && !/^#\/(login|password)/.test(ctx.prevHash) ? ctx.prevHash : '#/';
        ctx.go(back);
      } catch (e) {
        s.p = '';
        s.sending = false;
        if (e.status === 429) setWait(e.retryAfter);
        else s.error = e.status === 401 ? 'That username or email and password don’t match.' : e.message;
        ctx.update();
      }
    },
  },
};

// ---- Sign-up. A new account is an arbiter with no tournaments until a super admin gives it one. ----
function renderRegister(m, ctx) {
  const s = ctx.state;
  const fe = s.fieldErrors || {};
  const match = !s.c ? 'Type it once more.' : s.p === s.c ? 'The two passwords match.' : 'These don’t match yet.';
  const field = (id, label, name, key, type, auto, hint) => h`<div class="field"><label for="${id}">${label}</label><input id="${id}" class="input" name="${name}" type="${type}" value="${s[key] || ''}" data-in="${key}" autocomplete="${auto}"${type === 'email' ? raw(' autocapitalize="none" spellcheck="false"') : ''}${fe[name] ? raw(' aria-invalid="true"') : ''} aria-describedby="${id}-hint">${fe[name] ? h`<p class="err" id="${id}-hint">${fe[name]}</p>` : h`<p class="hint" id="${id}-hint"${name === 'confirm' ? raw(' aria-live="polite"') : ''}>${hint}</p>`}</div>`;
  if (s.done) {
    return h`<main class="split">
      <div class="art first">${ROOK}</div>
      <div class="split-form">
        <div class="split-top">${logo()}${themeButton()}</div>
        <div class="form">
          <div><h1>You’re in</h1><p class="intro">Your account ${ctx.user ? ctx.user.username : ''} is ready${s.loggedIn ? ' and you’re logged in' : ''}.</p></div>
          <p class="notice" role="status">A super admin has to give you a tournament before you can pair rounds or enter results. Until then you can follow every tournament like anyone else.</p>
          ${s.loggedIn ? h`<a class="btn btn-red" href="#/">Go to tournaments</a>` : h`<a class="btn btn-red" href="#/login">Log in</a>`}
        </div>
      </div>
    </main>`;
  }
  return h`<main class="split">
    <div class="art first">${ROOK}</div>
    <div class="split-form">
      <div class="split-top">${logo()}${themeButton()}</div>
      <form class="form" data-submit="register" novalidate>
        <div><h1>Create an account</h1><p class="intro">For arbiters. Once a super admin gives you a tournament, you can pair its rounds and enter results.</p></div>
        ${s.error ? h`<p class="err" role="alert">${s.error}</p>` : ''}
        ${field('r-name', 'Name', 'name', 'n', 'text', 'name', 'Shown to the super admins.')}
        ${field('r-email', 'Email', 'email', 'e', 'email', 'email', 'You log in with this.')}
        ${field('r-pass', 'Password', 'password', 'p', 'password', 'new-password', 'At least 8 characters.')}
        ${field('r-again', 'Password again', 'confirm', 'c', 'password', 'new-password', match)}
        <button type="submit" class="btn btn-red"${s.sending ? raw(' disabled') : ''}>${s.sending ? 'Creating…' : 'Create account'}</button>
        <p class="intro">Already have an account? <a href="#/login">Log in</a>.</p>
        <a class="back-link" href="#/">Back to tournaments</a>
      </form>
    </div>
  </main>`;
}

export const register = {
  guard: (ctx) => (ctx.user ? '#/' : null),
  render: renderRegister,
  title: () => 'Create an account',
  inputs: {
    n(el, ctx) { ctx.state.n = el.value; },
    e(el, ctx) { ctx.state.e = el.value; },
    p(el, ctx) { ctx.state.p = el.value; },
    c(el, ctx) {
      const s = ctx.state;
      s.c = el.value;
      const hint = document.getElementById('r-again-hint');
      if (hint && hint.classList.contains('hint')) hint.textContent = !s.c ? 'Type it once more.' : s.p === s.c ? 'The two passwords match.' : 'These don’t match yet.';
    },
  },
  actions: {
    async register(form, ctx) {
      const s = ctx.state;
      s.n = form.name.value; s.e = form.email.value; s.p = form.password.value; s.c = form.confirm.value;
      const fe = {};
      if (!s.n.trim()) fe.name = 'Enter your name.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.e.trim())) fe.email = 'Enter an email address, like name@example.com.';
      if (s.p.length < 8) fe.password = 'Use at least 8 characters.';
      if (s.p !== s.c) fe.confirm = 'The two passwords don’t match.';
      s.fieldErrors = fe;
      s.error = Object.keys(fe).length ? 'Check the fields marked below.' : null;
      if (s.error) { ctx.update(); return; }
      s.sending = true;
      ctx.update();
      try {
        await Auth.register({ name: s.n.trim(), email: s.e.trim(), password: s.p, confirm_password: s.c });
      } catch (e) {
        s.sending = false;
        s.fieldErrors = (e.data && e.data.errors) || {};
        if (e.status === 409 && !s.fieldErrors.email) s.fieldErrors.email = e.message;
        s.error = e.status === 429 ? 'Too many sign-ups from this network. Try again in an hour.' : e.message;
        ctx.update();
        return;
      }
      // Log straight in. If the login limit is in the way, the account still exists: send them to log in.
      let loggedIn = false;
      try {
        const data = await Auth.login(s.e.trim(), s.p);
        token.set(data.token);
        ctx.user = { id: data.user.id, username: data.user.username, is_super: !!data.user.is_super };
        loggedIn = true;
      } catch { /* shown as "Log in" below */ }
      ctx.state = { done: true, loggedIn };
      ctx.update();
    },
  },
};

function renderPassword(m, ctx) {
  const s = ctx.state;
  const match = !s.c ? 'Type it once more.' : s.b === s.c ? 'The two passwords match.' : 'These don’t match yet.';
  return h`${header(ctx, { active: null, back: true })}
  <main class="split">
    <div class="formpage">
      <form data-submit="save" novalidate>
        <div><h1>Change password</h1><p class="intro">For the account ${ctx.user.username}.</p></div>
        ${s.ok ? h`<p class="notice" role="status">Your password is changed.</p>` : ''}
        ${s.error ? h`<p class="err" role="alert">${s.error}</p>` : ''}
        <div class="field"><label for="c-old">Current password</label><input id="c-old" class="input" type="password" name="old" value="${s.a || ''}" data-in="a" autocomplete="current-password"></div>
        <div class="field"><label for="c-new">New password</label><input id="c-new" class="input" type="password" name="new" value="${s.b || ''}" data-in="b" autocomplete="new-password" aria-describedby="c-new-hint"><p class="hint" id="c-new-hint">At least 8 characters.</p></div>
        <div class="field"><label for="c-again">New password again</label><input id="c-again" class="input" type="password" name="again" value="${s.c || ''}" data-in="c" autocomplete="new-password" aria-describedby="c-hint"><p class="hint" id="c-hint" aria-live="polite">${match}</p></div>
        <div class="actions"><button type="submit" class="btn btn-red"${s.sending ? raw(' disabled') : ''}>${s.sending ? 'Saving…' : 'Save password'}</button><a class="btn btn-line" href="#/">Cancel</a></div>
        ${ctx.user.is_super ? h`<a class="linkbtn phone-only" href="#/admins">Admins and arbiters</a>` : ''}
        <button type="button" class="linkbtn phone-only" data-act="logout">Log out of ${ctx.user.username}</button>
      </form>
    </div>
    <div class="art">${ROOK}</div>
  </main>`;
}

export const password = {
  guard: (ctx) => (ctx.user ? null : '#/login'),
  render: renderPassword,
  title: () => 'Change password',
  inputs: {
    a(el, ctx) { ctx.state.a = el.value; },
    b(el, ctx) { ctx.state.b = el.value; },
    c(el, ctx) {
      ctx.state.c = el.value;
      const hint = document.getElementById('c-hint');
      const s = ctx.state;
      if (hint) hint.textContent = !s.c ? 'Type it once more.' : s.b === s.c ? 'The two passwords match.' : 'These don’t match yet.';
    },
  },
  actions: {
    async save(form, ctx) {
      const s = ctx.state;
      s.a = form.old.value; s.b = form.new.value; s.c = form.again.value;
      s.ok = false;
      if (!s.a || !s.b || !s.c) { s.error = 'Fill in all three fields.'; ctx.update(); return; }
      if (s.b.length < 8) { s.error = 'Use at least 8 characters for the new password.'; ctx.update(); return; }
      if (s.b !== s.c) { s.error = 'The new passwords don’t match.'; ctx.update(); return; }
      s.error = null;
      s.sending = true;
      ctx.update();
      try {
        await Auth.changePassword(s.a, s.b, s.c);
      } catch (e) {
        s.sending = false;
        s.error = e.status === 400 && /incorrect/i.test(e.message) ? 'Your current password is not right.' : e.message;
        ctx.update();
        return;
      }
      ctx.state = { ok: true };
      ctx.update();
    },
  },
};
