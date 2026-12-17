import { api, getUser } from '../api.js';
import { esc, money, surfaceLabel } from '../utils.js';

// These must match the surface types in src/config/surfaceTypes.js
const SURFACES = ['interior_wall', 'exterior_wall', 'ceiling'];

export async function renderProducts(main) {
  const user = getUser();
  const isAdmin = Boolean(user && user.role === 'admin');
  let products = [];

  // Loads products from the server, then shows the list
  async function load(message) {
    // Admins also see inactive products (?all=true)
    const data = await api('GET', isAdmin ? '/products?all=true' : '/products');
    products = data.products;
    drawList(message);
  }

  // ---------- The list ----------
  function drawList(message) {
    const rows = products
      .map((p) => {
        const packs = p.packSizes.length
          ? p.packSizes
              .map(
                (k) =>
                  `${k.litres}L: ${
                    typeof k.price === 'number' ? money(k.price) : '<span class="muted">no price</span>'
                  }`
              )
              .join('<br>')
          : '<span class="muted">none</span>';

        const surfaces = p.surfaceTypes.length
          ? p.surfaceTypes.map(surfaceLabel).join(', ')
          : '<span class="muted">not set</span>';

        return `
          <tr>
            <td><strong>${esc(p.brand)} ${esc(p.name)}</strong><br><span class="muted">${esc(p.category)}</span></td>
            <td>${surfaces}</td>
            <td class="num">${p.spreadingRate ?? '—'}</td>
            <td>${packs}</td>
            <td>
              ${
                p.isVerified
                  ? '<span class="badge ok">Verified</span>'
                  : '<span class="badge warn">Not verified</span>'
              }
              ${p.active ? '' : '<span class="badge warn">Inactive</span>'}
            </td>
            ${isAdmin ? `<td><button class="btn small" data-edit="${p._id}">Edit</button></td>` : ''}
          </tr>`;
      })
      .join('');

    main.innerHTML = `
      <div class="page-head">
        <h1>Products</h1>
        ${isAdmin ? '<button class="btn primary" id="add">+ Add product</button>' : ''}
      </div>
      ${message ? `<div class="alert success">${esc(message)}</div>` : ''}
      <div class="card">
        <p class="muted">Only <strong>verified</strong> products can be used in estimates. Spreading rates and prices come from the database${
          isAdmin ? '.' : ', and an administrator updates them.'
        }</p>
        <div class="table-wrap"><table>
          <thead><tr><th>Product</th><th>Used for</th><th class="num">Spreads (m²/L)</th><th>Pack sizes</th><th>Status</th>${
            isAdmin ? '<th></th>' : ''
          }</tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
      </div>`;

    if (isAdmin) {
      main.querySelector('#add').onclick = () => drawForm(null);
      main.querySelectorAll('[data-edit]').forEach((button) => {
        button.onclick = () => drawForm(products.find((p) => p._id === button.dataset.edit));
      });
    }
  }

  // One row of the pack sizes list: litres + price + remove button
  function packRow(pack) {
    return `
      <div class="pack-row">
        <label>Litres<input class="pack-litres" type="number" step="any" min="0.01" value="${pack.litres ?? ''}"></label>
        <label>Price (₦)<input class="pack-price" type="number" step="any" min="0" value="${pack.price ?? ''}" placeholder="not set"></label>
        <button type="button" class="btn small danger remove-pack">Remove</button>
      </div>`;
  }

  // ---------- The add / edit form ----------
  function drawForm(product) {
    const isNew = !product;
    const p = product || {
      brand: '',
      name: '',
      category: '',
      surfaceTypes: [],
      spreadingRate: null,
      recommendedCoats: null,
      packSizes: [],
      technicalSource: '',
      isVerified: false,
      active: true,
    };

    main.innerHTML = `
      <div class="page-head"><h1>${isNew ? 'Add product' : `Edit ${esc(p.brand)} ${esc(p.name)}`}</h1></div>
      <div class="card">
        <form id="form" class="form-grid">
          <label>Brand *<input name="brand" value="${esc(p.brand)}" required placeholder="e.g. Dulux"></label>
          <label>Product name *<input name="name" value="${esc(p.name)}" required></label>
          <label>Category<input name="category" value="${esc(p.category === 'Uncategorised' ? '' : p.category)}" placeholder="e.g. emulsion"></label>
          <label>Spreading rate (m² per litre)<input name="spreadingRate" type="number" step="any" min="0.01" value="${p.spreadingRate ?? ''}"></label>
          <label>Recommended coats<input name="recommendedCoats" type="number" step="1" min="1" value="${p.recommendedCoats ?? ''}"></label>

          <div class="full">
            <strong>Used for</strong>
            <div class="checks">
              ${SURFACES.map(
                (s) =>
                  `<label class="check"><input type="checkbox" name="surfaceTypes" value="${s}" ${
                    p.surfaceTypes.includes(s) ? 'checked' : ''
                  }>${surfaceLabel(s)}</label>`
              ).join('')}
            </div>
          </div>

          <div class="full">
            <strong>Pack sizes and prices</strong>
            <div id="packs">${(p.packSizes.length ? p.packSizes : [{}]).map(packRow).join('')}</div>
            <button type="button" class="btn small" id="add-pack">+ Add pack size</button>
          </div>

          <label class="full">Technical source (where the numbers came from)
            <textarea name="technicalSource" rows="3" placeholder="e.g. CAP PLC technical data sheet, product name, date">${esc(p.technicalSource)}</textarea>
          </label>

          <div class="full checks">
            <label class="check"><input type="checkbox" name="isVerified" ${p.isVerified ? 'checked' : ''}>Verified: I checked the spreading rate and pack sizes against the source above</label>
            <label class="check"><input type="checkbox" name="active" ${p.active ? 'checked' : ''}>Active (shown to painters)</label>
          </div>

          <div id="error" class="full"></div>
          <div class="actions between full">
            <button type="button" class="btn" id="cancel">Cancel</button>
            <button type="submit" class="btn primary">Save product</button>
          </div>
        </form>
      </div>`;

    const form = main.querySelector('#form');
    const packsBox = form.querySelector('#packs');

    form.querySelector('#add-pack').onclick = () => {
      packsBox.insertAdjacentHTML('beforeend', packRow({}));
    };
    // One listener handles every Remove button, including rows added later
    packsBox.onclick = (e) => {
      if (e.target.classList.contains('remove-pack')) {
        e.target.closest('.pack-row').remove();
      }
    };
    form.querySelector('#cancel').onclick = () => drawList();

    form.onsubmit = async (e) => {
      e.preventDefault();
      const errorBox = form.querySelector('#error');
      const button = form.querySelector('button[type=submit]');
      const data = new FormData(form);

      // An empty box means "not set" (null), never zero
      const number = (value) => (value === '' ? null : Number(value));

      const body = {
        brand: data.get('brand').trim(),
        name: data.get('name').trim(),
        category: data.get('category').trim() || 'Uncategorised',
        spreadingRate: number(data.get('spreadingRate')),
        recommendedCoats: number(data.get('recommendedCoats')),
        surfaceTypes: data.getAll('surfaceTypes'),
        packSizes: [...form.querySelectorAll('.pack-row')]
          .map((row) => ({
            litres: Number(row.querySelector('.pack-litres').value),
            price: number(row.querySelector('.pack-price').value),
          }))
          .filter((pack) => pack.litres > 0), // blank rows are ignored
        technicalSource: data.get('technicalSource').trim(),
        isVerified: data.get('isVerified') === 'on',
        active: data.get('active') === 'on',
      };

      // Verifying means "I checked this against a real source", so a source is required
      if (body.isVerified && !(body.spreadingRate > 0 && body.technicalSource)) {
        errorBox.innerHTML =
          '<div class="alert error">To mark a product as verified, enter its spreading rate and where the numbers came from (technical source).</div>';
        return;
      }

      button.disabled = true;
      try {
        if (isNew) {
          await api('POST', '/products', body);
        } else {
          await api('PUT', `/products/${product._id}`, body);
        }
        await load(`${body.brand} ${body.name} saved.`);
      } catch (error) {
        errorBox.innerHTML = `<div class="alert error">${esc(error.message)}</div>`;
        button.disabled = false;
      }
    };
  }

  main.innerHTML = '<p class="muted">Loading…</p>';
  await load();
}