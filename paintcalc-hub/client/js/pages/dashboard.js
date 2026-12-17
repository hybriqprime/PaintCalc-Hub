import { api } from '../api.js';
import { esc, money, formatDate } from '../utils.js';

export async function renderDashboard(main) {
  main.innerHTML = '<p class="muted">Loading…</p>';

  const [projectData, quotationData] = await Promise.all([
    api('GET', '/projects'),
    api('GET', '/quotations'),
  ]);
  const projects = projectData.projects;
  const quotations = quotationData.quotations;
  const totalQuoted = quotations.reduce((sum, q) => sum + q.total, 0);

  const recentRows = quotations
    .slice(0, 5)
    .map(
      (q) => `
      <tr>
        <td><a href="#/quotations/${q._id}">${esc(q.quotationNumber)}</a></td>
        <td>${esc(q.clientName)}</td>
        <td>${formatDate(q.issueDate)}</td>
        <td class="num">${money(q.total)}</td>
      </tr>`
    )
    .join('');

  main.innerHTML = `
    <div class="page-head">
      <h1>Dashboard</h1>
      <a class="btn primary" href="#/estimate">+ New Estimate</a>
    </div>

    <div class="stats">
      <div class="card stat"><span class="muted">Projects</span><strong>${projects.length}</strong></div>
      <div class="card stat"><span class="muted">Quotations</span><strong>${quotations.length}</strong></div>
      <div class="card stat"><span class="muted">Total quoted</span><strong>${money(totalQuoted)}</strong></div>
    </div>

    <div class="card">
      <h2>Recent quotations</h2>
      ${
        quotations.length === 0
          ? '<p class="muted">Nothing yet. Start with a New Estimate.</p>'
          : `<div class="table-wrap"><table>
              <thead><tr><th>No.</th><th>Client</th><th>Date</th><th class="num">Total</th></tr></thead>
              <tbody>${recentRows}</tbody>
            </table></div>`
      }
    </div>`;
}