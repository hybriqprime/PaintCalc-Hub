import { api } from '../api.js';
import { esc, money, formatDate } from '../utils.js';

export async function renderProjects(main) {
  async function load() {
    const { projects } = await api('GET', '/projects');

    const rows = projects
      .map(
        (p) => `
        <tr>
          <td>${esc(p.clientName)}</td>
          <td>${esc(p.location)}</td>
          <td>${esc(p.projectType)}</td>
          <td class="num">${money(p.totalProjectCost)}</td>
          <td>${formatDate(p.updatedAt)}</td>
          <td>
            <a class="btn small" href="#/estimate/${p._id}">Edit</a>
            <button class="btn small danger" data-delete="${p._id}">Delete</button>
          </td>
        </tr>`
      )
      .join('');

    main.innerHTML = `
      <div class="page-head">
        <h1>Projects</h1>
        <a class="btn primary" href="#/estimate">+ New Estimate</a>
      </div>
      <div class="card">
        ${
          projects.length === 0
            ? '<p class="muted">No saved projects yet. A project is saved when you create its quotation.</p>'
            : `<div class="table-wrap"><table>
                <thead><tr><th>Client</th><th>Location</th><th>Type</th><th class="num">Total</th><th>Updated</th><th></th></tr></thead>
                <tbody>${rows}</tbody>
              </table></div>
              <p class="muted">Edit opens the project in the estimate steps. Deleting a project keeps any quotations already made from it.</p>`
        }
      </div>`;

    main.querySelectorAll('[data-delete]').forEach((button) => {
      button.onclick = async () => {
        if (!confirm('Delete this project?')) return;
        try {
          await api('DELETE', `/projects/${button.dataset.delete}`);
          load();
        } catch (error) {
          alert(error.message);
        }
      };
    });
  }

  main.innerHTML = '<p class="muted">Loading…</p>';
  await load();
}