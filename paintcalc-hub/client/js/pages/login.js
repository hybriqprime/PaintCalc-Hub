import { api, saveSession } from '../api.js';
import { esc } from '../utils.js';

export function renderLogin(root) {
  let mode = 'login'; // or 'register'

  function draw() {
    const isLogin = mode === 'login';
    root.innerHTML = `
      <div class="auth-wrap">
        <div class="card auth-card">
          <img class="auth-logo" src="/img/logo.png" alt="PaintCalc Hub">
          <h1 class="sr-only">PaintCalc Hub</h1>
          <p class="muted center">Measure, estimate and quote paint jobs in minutes.</p>
          <form id="auth-form">
            ${
              isLogin
                ? ''
                : `<label>Invite code<input name="inviteCode" autocomplete="off" placeholder="From the person who invited you"></label>
                   <label>Your name<input name="name" required></label>
                   <label>Business name (optional)<input name="businessName"></label>
                   <label>Phone (optional)<input name="phone" type="tel"></label>`
            }
            <label>Email<input name="email" type="email" required autocomplete="email"></label>
            <label>Password<input name="password" type="password" required minlength="6" autocomplete="${isLogin ? 'current-password' : 'new-password'}"></label>
            <div id="auth-error"></div>
            <button class="btn primary" type="submit">${isLogin ? 'Log in' : 'Create account'}</button>
          </form>
          <p class="muted center"><a href="#" id="toggle">${
            isLogin ? 'New here? Create an account' : 'Already have an account? Log in'
          }</a></p>
        </div>
      </div>`;

    document.getElementById('toggle').onclick = (e) => {
      e.preventDefault();
      mode = isLogin ? 'register' : 'login';
      draw();
    };

    document.getElementById('auth-form').onsubmit = async (e) => {
      e.preventDefault();
      const button = e.target.querySelector('button[type=submit]');
      button.disabled = true;
      try {
        const body = Object.fromEntries(new FormData(e.target));
        const data = await api('POST', isLogin ? '/auth/login' : '/auth/register', body);
        saveSession(data.token, data.user);
        window.location.hash = '#/dashboard';
      } catch (error) {
        document.getElementById('auth-error').innerHTML =
          `<div class="alert error">${esc(error.message)}</div>`;
        button.disabled = false;
      }
    };
  }

  draw();
}