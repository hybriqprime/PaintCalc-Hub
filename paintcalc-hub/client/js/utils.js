// Makes user-typed text safe to put inside HTML.
// Without this, a client named <script>... could run code in the page.
export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

// 7000 -> "₦7,000"
export function money(amount) {
  if (amount === null || amount === undefined) return '—';
  return '₦' + Number(amount).toLocaleString('en-NG', { maximumFractionDigits: 2 });
}

export function formatDate(date) {
  return new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

const SURFACE_LABELS = {
  interior_wall: 'Interior wall',
  exterior_wall: 'Exterior wall',
  ceiling: 'Ceiling',
  floor: 'Floor',
};

export function surfaceLabel(type) {
  return SURFACE_LABELS[type] || type;
}