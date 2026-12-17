import { api } from '../api.js';
import { esc, money, formatDate, surfaceLabel } from '../utils.js';

// ---------- List ----------
export async function renderQuotations(main) {
  async function load() {
    const { quotations } = await api('GET', '/quotations');

    const rows = quotations
      .map(
        (q) => `
        <tr>
          <td><a href="#/quotations/${q._id}">${esc(q.quotationNumber)}</a></td>
          <td>${esc(q.clientName)}</td>
          <td>${formatDate(q.issueDate)}</td>
          <td>${q.validUntil ? formatDate(q.validUntil) : '—'}</td>
          <td class="num">${money(q.total)}</td>
          <td><button class="btn small danger" data-delete="${q._id}">Delete</button></td>
        </tr>`
      )
      .join('');

    main.innerHTML = `
      <div class="page-head">
        <h1>Quotations</h1>
        <a class="btn primary" href="#/estimate">+ New Estimate</a>
      </div>
      <div class="card">
        ${
          quotations.length === 0
            ? '<p class="muted">No quotations yet. Create one from a New Estimate.</p>'
            : `<div class="table-wrap"><table>
                <thead><tr><th>No.</th><th>Client</th><th>Date</th><th>Valid until</th><th class="num">Total</th><th></th></tr></thead>
                <tbody>${rows}</tbody>
              </table></div>`
        }
      </div>`;

    main.querySelectorAll('[data-delete]').forEach((button) => {
      button.onclick = async () => {
        if (!confirm('Delete this quotation permanently? This cannot be undone.')) return;
        try {
          await api('DELETE', `/quotations/${button.dataset.delete}`);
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

// ---------- One quotation (printable) ----------
export async function renderQuotationView(main, id) {
  main.innerHTML = '<p class="muted">Loading…</p>';
  const { quotation: q } = await api('GET', `/quotations/${id}`);
  const issuer = q.issuedBy || {};

  const scopeRows = q.scope
    .map(
      (s) => `
      <tr>
        <td>${esc(s.name)}</td>
        <td>${surfaceLabel(s.surfaceType)}</td>
        <td class="num">${s.netArea}</td>
        <td class="num">${s.coats}</td>
      </tr>`
    )
    .join('');

  const itemRows = q.lineItems
    .map(
      (item) => `
      <tr>
        <td>${esc(item.description)}</td>
        <td class="num">${item.quantity} ${esc(item.unit)}</td>
        <td class="num">${money(item.unitPrice)}</td>
        <td class="num">${money(item.amount)}</td>
      </tr>`
    )
    .join('');

  main.innerHTML = `
    <div class="actions between no-print" style="margin: 0 0 16px;">
      <a class="btn" href="#/quotations">← All quotations</a>
      <div class="actions" style="margin: 0;">
        <button class="btn danger" id="delete">Delete</button>
        <button class="btn primary" id="print">Print / Save as PDF</button>
      </div>
    </div>

    <article class="document">
      <header class="doc-head">
        <div>
          <h1>${esc(issuer.businessName || issuer.name)}</h1>
          ${issuer.businessName && issuer.name ? `<div>${esc(issuer.name)}</div>` : ''}
          ${issuer.phone ? `<div>${esc(issuer.phone)}</div>` : ''}
          ${issuer.email ? `<div>${esc(issuer.email)}</div>` : ''}
        </div>
        <div class="doc-meta">
          <div class="doc-title">QUOTATION</div>
          <div><strong>${esc(q.quotationNumber)}</strong></div>
          <div>Date: ${formatDate(q.issueDate)}</div>
          ${q.validUntil ? `<div>Valid until: ${formatDate(q.validUntil)}</div>` : ''}
        </div>
      </header>

      <h3>Prepared for</h3>
      <div><strong>${esc(q.clientName)}</strong></div>
      ${q.clientPhone ? `<div>${esc(q.clientPhone)}</div>` : ''}
      ${q.location ? `<div>${esc(q.location)}</div>` : ''}

      <h3>Scope of work</h3>
      <div class="table-wrap"><table>
        <thead><tr><th>Area</th><th>Surface</th><th class="num">Area (m²)</th><th class="num">Coats</th></tr></thead>
        <tbody>${scopeRows}</tbody>
      </table></div>

      <h3>Cost breakdown</h3>
      <div class="table-wrap"><table>
        <thead><tr><th>Description</th><th class="num">Quantity</th><th class="num">Unit price</th><th class="num">Amount</th></tr></thead>
        <tbody>${itemRows}</tbody>
        <tfoot><tr><td colspan="3" class="num">TOTAL</td><td class="num">${money(q.total)}</td></tr></tfoot>
      </table></div>

      ${q.notes ? `<div class="doc-notes"><strong>Notes</strong><br>${esc(q.notes)}</div>` : ''}
    </article>`;

  document.getElementById('print').onclick = () => window.print();

  document.getElementById('delete').onclick = async () => {
    if (!confirm('Delete this quotation permanently? This cannot be undone.')) return;
    try {
      await api('DELETE', `/quotations/${q._id}`);
      window.location.hash = '#/quotations';
    } catch (error) {
      alert(error.message);
    }
  };
}