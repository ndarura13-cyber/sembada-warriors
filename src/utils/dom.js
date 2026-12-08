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
