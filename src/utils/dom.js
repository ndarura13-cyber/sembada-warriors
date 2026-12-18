/**
 * Safe HTML escaping helper to prevent XSS when interpolating user names or event titles.
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatEventDate(dateStr) {
  if (!dateStr) return '-';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(`${dateStr}T00:00:00`));
  } catch {
    return dateStr;
  }
}

/**
 * Parse location.hash menjadi route aplikasi + eventId deep-link opsional.
 * "#open-list?event=evt-1" -> { route: 'open-list', eventId: 'evt-1' }
 * "#open-list"             -> { route: 'open-list', eventId: null }
 * Route tak dikenal jatuh ke dashboard.
 */
export function parseHashRoute(hash, validRoutes = []) {
  const raw = String(hash ?? '').replace(/^#/, '').trim();
  const [path, query = ''] = raw.split('?');
  const route = validRoutes.includes(path) ? path : 'dashboard';
  const eventId = new URLSearchParams(query).get('event')?.trim() || null;
  return { route, eventId: route === 'dashboard' && !validRoutes.includes(path) ? null : eventId };
}

export function getStatusBadgeMeta(status) {
  switch (status) {
    case 'open':
      return {
        label: 'Open List',
        classes: 'bg-[#EBF3ED] text-[#1E4D2B] border-[#BFE0C8]',
      };
    case 'ongoing':
      return {
        label: 'Berlangsung',
        classes: 'bg-[#F9F3E6] text-[#78350F] border-[#EAD5A8]',
      };
    case 'finished':
      return {
        label: 'Selesai',
        classes: 'bg-[#EEF1F4] text-[#334155] border-[#CBD5E1]',
      };
    default:
      return {
        label: 'Belum Ada Event',
        classes: 'bg-[#EEF1F4] text-[#334155] border-[#CBD5E1]',
      };
  }
}

/**
 * Class utility untuk input Flowbite outlined floating label.
 */
export function floatingInputClass(extra = '') {
  const base =
    'peer block w-full appearance-none rounded-xl border border-slate-300 bg-white px-3.5 pt-4 pb-2.5 text-sm font-semibold text-slate-900 focus:border-[#1E4D2B] focus:ring-0 focus:outline-none';
  return extra ? `${base} ${extra}` : base;
}

/**
 * Class utility untuk label Flowbite outlined floating label.
 */
export function floatingLabelClass({ alwaysFloat = false, bgClass = 'bg-white' } = {}) {
  const floatBehavior = alwaysFloat
    ? ''
    : ' peer-placeholder-shown:top-1/2 peer-placeholder-shown:-translate-y-1/2 peer-placeholder-shown:scale-100 peer-focus:top-2 peer-focus:-translate-y-4 peer-focus:scale-75';
  return `pointer-events-none absolute start-2.5 top-2 z-10 origin-[0] -translate-y-4 scale-75 ${bgClass} px-1.5 text-xs font-bold text-slate-600 duration-200 peer-focus:text-[#1E4D2B] select-none${floatBehavior}`;
}
