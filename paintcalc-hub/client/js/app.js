import { getToken, getUser, clearSession } from './api.js';
import { esc } from './utils.js';
import { renderLogin } from './pages/login.js';
import { renderDashboard } from './pages/dashboard.js';
import { renderEstimate } from './pages/estimate.js';
import { renderProjects } from './pages/projects.js';
import { renderQuotations, renderQuotationView } from './pages/quotations.js';
import { renderProducts } from './pages/products.js';
import { renderSettings } from './pages/settings.js';

const root = document.getElementById('app');

const NAV = [
  ['dashboard', 'Dashboard'],
  ['estimate', 'New Estimate'],
  ['projects', 'Projects'],
  ['quotations', 'Quotations'],
  ['products', 'Products'],
  ['settings', 'Settings'],
];

// Which function draws which page.
// Each one receives the <main> element and the route.
const PAGES = {
  dashboard: renderDashboard,
  estimate: renderEstimate,
  projects: renderProjects,
  quotations: (main, route) =>
    route.id ? renderQuotationView(main, route.id) : renderQuotations(main),
  products: renderProducts,
  settings: renderSettings,
};

// "#/quotations/abc123" -> { page: "quotations", id: "abc123" }
function parseRoute() {
  const parts = (window.location.hash || '#/dashboard').replace('#/', '').split('/');
  return { page: parts[0] || 'dashboard', id: parts[1] };
}

function shell(activePage, user) {
  return `
    <div class="layout">
      <aside class="sidebar">
        <a class="brand" href="#/dashboard">
          <img class="brand-logo" src="/img/logo.png" alt="PaintCalc Hub">
        </a>
        <nav>
          ${NAV.map(
            ([page, label]) =>
              `<a href="#/${page}" class="${page === activePage ? 'active' : ''}">${label}</a>`
          ).join('')}
        </nav>
        <div class="sidebar-foot">
          <div class="who">${esc(user.name)}</div>
          <button id="logout" class="btn small">Log out</button>
        </div>
      </aside>
      <main id="main" class="main"></main>
    </div>`;
}

async function render() {
  const route = parseRoute();

  // Not logged in: only the login page is allowed
  if (!getToken()) {
    if (route.page !== 'login') {
      window.location.hash = '#/login'; // this triggers render() again
      return;
    }
    renderLogin(root);
    return;
  }

  // Already logged in: no need for the login page
  if (route.page === 'login') {
    window.location.hash = '#/dashboard';
    return;
  }

  const page = PAGES[route.page] ? route.page : 'dashboard';
  root.innerHTML = shell(page, getUser() || { name: '' });

  document.getElementById('logout').onclick = () => {
    clearSession();
    window.location.hash = '#/login';
    window.location.reload(); // also clears anything half-finished in memory
  };

  const main = document.getElementById('main');
  try {
    await PAGES[page](main, route);
  } catch (error) {
    main.innerHTML = `<div class="alert error">${esc(error.message)}</div>`;
  }
}

window.addEventListener('hashchange', render);
render();