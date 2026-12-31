// Sign-in screen: email or phone plus password. The very first time, the owner uses the
// one-time setup code to create the admin account.
import { signIn, bootstrap } from '../core/auth.js';
import { shake, successCheck } from '../core/ui.js';

const field = (id, label, type, extra = '') => `<div class="fld" id="f-${id}"><label for="${id}">${label}</label><input id="${id}" type="${type}" ${extra}></div>`;

export function showSignIn(onDone, notice = '') {
  const wrap = document.createElement('div');
  wrap.className = 'signin';
  document.body.appendChild(wrap);
  let mode = 'in';
  const draw = () => {
    const setup = mode === 'setup';
    wrap.innerHTML = `<div class="si-card"><div class="si-logos"><img src="assets/ribbox_dark.png" alt="Ribbox"><img src="assets/mulaz_dark.png" alt="Mulaz WoodCraft"></div>
      <h1 class="reveal"><span>${setup ? 'Set up the system' : 'Welcome back'}</span></h1><p class="reveal-2 muted">${setup ? 'Create the admin account with the one-time setup code.' : 'Sign in to the business system.'}</p>
      <form id="si" novalidate>
        ${setup ? field('si-code', 'Setup code', 'text', 'autocomplete="off" autocapitalize="characters" placeholder="RM-XXXX-XXXX-XXXX" maxlength="20"') + field('si-name', 'Your full name', 'text', 'autocomplete="name" maxlength="120"') : ''}
        ${field('si-u', 'Email or phone number', 'text', 'autocomplete="username" inputmode="email" maxlength="200"')}
        ${field('si-p', setup ? 'Choose a password' : 'Password', 'password', `autocomplete="${setup ? 'new-password' : 'current-password'}" maxlength="72"`)}
        ${setup ? field('si-p2', 'Repeat the password', 'password', 'autocomplete="new-password" maxlength="72"') : ''}
        <p class="si-msg" id="msg" aria-live="polite">${notice}</p>
        <button class="btn" id="go"><span class="swap">${setup ? 'Create admin account' : 'Sign in'}</span></button>
        <button type="button" class="link-btn" id="mode">${setup ? 'Back to sign in' : 'First time? Set up the system'}</button>
      </form>
      ${setup ? '' : '<p class="muted si-help">Forgot your password? Ask the admin to set a new one.</p>'}
      <small class="muted si-foot">Developed by iSell · Powered by M&amp;P Developers</small></div>`;
    const f = wrap.querySelector('#si'); const msg = wrap.querySelector('#msg'); const v = (id) => wrap.querySelector('#' + id)?.value.trim() || '';
    wrap.querySelector('#mode').onclick = () => { mode = setup ? 'in' : 'setup'; notice = ''; draw(); };
    const bad = (id, text) => { shake(wrap.querySelector('#f-' + id)); msg.textContent = text; };
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = wrap.querySelector('#go'); if (btn.disabled) return;
      const login = v('si-u'); const pw = wrap.querySelector('#si-p').value;
      if (!login) return bad('si-u', 'Enter your email or phone number.');
      if (setup) {
        if (!v('si-code')) return bad('si-code', 'Enter the setup code.');
        if (v('si-name').length < 2) return bad('si-name', 'Enter your full name.');
        if (pw.length < 10) return bad('si-p', 'Use at least 10 characters.');
        if (pw !== wrap.querySelector('#si-p2').value) return bad('si-p2', 'The two passwords do not match.');
      } else if (!pw) return bad('si-p', 'Enter your password.');
      btn.disabled = true; msg.innerHTML = `<span class="shimmer-text">${setup ? 'Creating the admin account…' : 'Checking…'}</span>`;
      if (setup) {
        const r = await bootstrap({ code: v('si-code'), name: v('si-name'), email: login, password: pw });
        if (!r.ok) { btn.disabled = false; return bad('si-code', r.msg); }
      }
      const r = await signIn(login, pw);
      btn.disabled = false;
      if (!r.ok) return bad('si-p', r.msg);
      msg.innerHTML = `${successCheck(28)} Signed in`;
      setTimeout(() => { wrap.classList.add('out'); setTimeout(() => { wrap.remove(); onDone(r); }, 300); }, 450);
    });
    setTimeout(() => wrap.querySelector(setup ? '#si-code' : '#si-u')?.focus(), 300);
  };
  draw();
}
