import { api, getToken, saveSession } from '../api.js';
import { esc } from '../utils.js';

export async function renderSettings(main) {
  main.innerHTML = '<p class="muted">Loading…</p>';
  const { user } = await api('GET', '/auth/me');

  main.innerHTML = `
    <div class="page-head"><h1>Settings</h1></div>
    <div class="card">
      <h2>Your business details</h2>
      <p class="muted">These appear at the top of every new quotation. Quotations you already made keep the details they were created with.</p>
      <form id="form" class="form-grid">
        <label>Your name<input name="name" value="${esc(user.name)}" required></label>
        <label>Business name<input name="businessName" value="${esc(user.businessName)}"></label>
        <label>Phone<input name="phone" type="tel" value="${esc(user.phone)}"></label>
        <label>Email<input value="${esc(user.email)}" disabled></label>
        <div id="message" class="full"></div>
        <div class="actions full"><button class="btn primary" type="submit">Save</button></div>
      </form>
    </div>`;

  const form = document.getElementById('form');
  form.onsubmit = async (e) => {
    e.preventDefault();
    const message = document.getElementById('message');
    try {
      const data = await api('PUT', '/auth/me', Object.fromEntries(new FormData(form)));
      saveSession(getToken(), data.user);
      message.innerHTML = '<div class="alert success">Saved.</div>';
    } catch (error) {
      message.innerHTML = `<div class="alert error">${esc(error.message)}</div>`;
    }
  };
}