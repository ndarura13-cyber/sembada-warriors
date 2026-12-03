import { escapeHtml, formatEventDate, getStatusBadgeMeta } from '../utils/dom.js';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: 'fa-solid fa-table-columns' },
  { id: 'open-list', label: 'Open List', icon: 'fa-solid fa-clipboard-list' },
  { id: 'starting-xi', label: 'Starting XI', icon: 'fa-solid fa-shirt' },
  { id: 'top-skor', label: 'Top Skor', icon: 'fa-solid fa-trophy' },
  { id: 'admin', label: 'Admin Panel', icon: 'fa-solid fa-shield-halved' },
];

export function renderNavbar({ currentRoute, events, activeEvent, mode }) {
  const statusMeta = getStatusBadgeMeta(activeEvent?.status);

  return `
    <header class="sticky top-0 z-30 bg-[#1E4D2B] text-white shadow-md">
      <div class="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div class="flex items-center gap-3">
          <button
            type="button"
            id="mobile-menu-open"
            class="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 text-white hover:bg-white/10 lg:hidden"
            aria-label="Buka menu navigasi"
            aria-controls="mobile-nav-drawer"
            aria-expanded="false"
          >
            <i class="fa-solid fa-bars text-lg" aria-hidden="true"></i>
          </button>

          <a href="#dashboard" data-nav="dashboard" class="flex items-center gap-3 rounded-lg focus-visible:outline-none">
            <img
              src="/logo.png"
              alt="Logo Sembada Warrior"
              class="h-11 w-11 rounded-full border-2 border-[#CFA259] bg-white object-cover shadow-sm"
            />
            <div class="leading-tight">
              <span class="block text-base font-extrabold tracking-wide text-white sm:text-lg">SEMBADA</span>
              <span class="block text-sm font-bold tracking-wider text-[#CFA259] sm:text-base">WARRIOR</span>
            </div>
          </a>
        </div>

        <nav aria-label="Navigasi utama" class="hidden lg:block">
          <ul class="flex items-center gap-1.5">
            ${NAV_ITEMS.map((item) => {
              const isActive = currentRoute === item.id;
              return `
                <li>
                  <a
                    href="#${item.id}"
                    data-nav="${item.id}"
                    ${isActive ? 'aria-current="page"' : ''}
                    class="inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                      isActive
                        ? 'nav-tab-active shadow-sm'
                        : 'text-[#EBF3ED] hover:bg-white/10 hover:text-white'
                    }"
                  >
                    <i class="${item.icon} text-xs" aria-hidden="true"></i>
                    <span>${escapeHtml(item.label)}</span>
                  </a>
                </li>
              `;
            }).join('')}
          </ul>
        </nav>

        <div class="flex items-center gap-2">
          ${
            mode === 'demo'
              ? `<span class="hidden rounded-full border border-[#EAD5A8] bg-[#F9F3E6] px-2.5 py-1 text-xs font-semibold text-[#78350F] sm:inline-flex items-center gap-1.5">
                   <i class="fa-solid fa-database" aria-hidden="true"></i>
                   <span>Mode Demo</span>
                 </span>`
              : `<span class="hidden rounded-full border border-[#BFE0C8] bg-[#EBF3ED] px-2.5 py-1 text-xs font-semibold text-[#1E4D2B] sm:inline-flex items-center gap-1.5">
                   <i class="fa-solid fa-bolt" aria-hidden="true"></i>
                   <span>Live Sync</span>
                 </span>`
          }
        </div>
      </div>

      ${
        activeEvent
          ? `<div class="border-t border-white/15 bg-[#14331C] text-xs text-[#EBF3ED]">
               <div class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
                 <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
                   <span class="inline-flex items-center gap-1.5 font-semibold text-white">
                     <i class="fa-regular fa-calendar text-[#CFA259]" aria-hidden="true"></i>
                     <span>${escapeHtml(formatEventDate(activeEvent.event_date))}</span>
                   </span>
                   <span class="inline-flex items-center gap-1.5">
                     <i class="fa-solid fa-location-dot text-[#CFA259]" aria-hidden="true"></i>
                     <span>${escapeHtml(activeEvent.venue)}</span>
                   </span>
                   <span class="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusMeta.classes}">
                     ${escapeHtml(statusMeta.label)}
                   </span>
                 </div>

                 ${
                   events.length > 1
                     ? `<div class="flex items-center gap-2">
                          <label for="global-event-select" class="text-[#CFA259] font-medium">Event:</label>
                          <select
                            id="global-event-select"
                            class="rounded-md border border-white/25 bg-[#1E4D2B] px-2.5 py-1 text-xs font-semibold text-white"
                          >
                            ${events
                              .map(
                                (evt) => `
                                <option value="${escapeHtml(evt.id)}" ${evt.id === activeEvent.id ? 'selected' : ''}>
                                  ${escapeHtml(evt.title)} (${escapeHtml(evt.event_date)})
                                </option>`
                              )
                              .join('')}
                          </select>
                        </div>`
                     : ''
                 }
               </div>
             </div>`
          : ''
      }
    </header>

    <dialog id="mobile-nav-drawer" class="mobile-drawer" aria-label="Menu navigasi mobile">
      <div class="flex h-full flex-col justify-between p-5">
        <div>
          <div class="flex items-center justify-between border-b border-white/15 pb-4">
            <div class="flex items-center gap-3">
              <img src="/logo.png" alt="Logo Sembada Warrior" class="h-10 w-10 rounded-full border border-[#CFA259] bg-white object-cover" />
              <div class="leading-tight">
                <span class="block text-sm font-extrabold text-white">SEMBADA</span>
                <span class="block text-xs font-bold text-[#CFA259]">WARRIOR</span>
              </div>
            </div>
            <button
              type="button"
              id="mobile-menu-close"
              autofocus
              class="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 text-white hover:bg-white/10"
              aria-label="Tutup menu navigasi"
            >
              <i class="fa-solid fa-xmark text-lg" aria-hidden="true"></i>
            </button>
          </div>

          <ul class="mt-4 space-y-1.5">
            ${NAV_ITEMS.map((item) => {
              const isActive = currentRoute === item.id;
              return `
                <li>
                  <a
                    href="#${item.id}"
                    data-nav="${item.id}"
                    data-drawer-link="true"
                    ${isActive ? 'aria-current="page"' : ''}
                    class="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-semibold transition-colors ${
                      isActive
                        ? 'nav-tab-active'
                        : 'text-[#EBF3ED] hover:bg-white/10 hover:text-white'
                    }"
                  >
                    <i class="${item.icon} w-5 text-center" aria-hidden="true"></i>
                    <span>${escapeHtml(item.label)}</span>
                  </a>
                </li>
              `;
            }).join('')}
          </ul>
        </div>

        <div class="rounded-xl border border-white/15 bg-[#14331C] p-3 text-xs text-[#EBF3ED]">
          <p class="font-semibold text-[#CFA259]">Sembada Warrior 11v11</p>
          <p class="mt-1 opacity-85">Manajemen Open List, Starting XI, dan Klasemen Fun Football.</p>
        </div>
      </div>
    </dialog>
  `;
}

export function bindNavbarEvents(container, { onNavigate, onSelectEvent }) {
  const drawer = container.querySelector('#mobile-nav-drawer');
  const openBtn = container.querySelector('#mobile-menu-open');
  const closeBtn = container.querySelector('#mobile-menu-close');

  const closeDrawer = () => {
    if (drawer?.open) {
      drawer.close();
      openBtn?.setAttribute('aria-expanded', 'false');
    }
  };

  openBtn?.addEventListener('click', () => {
    if (drawer && !drawer.open) {
      drawer.showModal();
      openBtn.setAttribute('aria-expanded', 'true');
    }
  });

  closeBtn?.addEventListener('click', closeDrawer);

  drawer?.addEventListener('click', (e) => {
    const rect = drawer.getBoundingClientRect();
    if (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    ) {
      closeDrawer();
    }
  });

  container.querySelectorAll('[data-nav]').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const target = link.getAttribute('data-nav');
      if (link.hasAttribute('data-drawer-link')) closeDrawer();
      onNavigate(target);
    });
  });

  const eventSelect = container.querySelector('#global-event-select');
  eventSelect?.addEventListener('change', (e) => {
    onSelectEvent(e.target.value);
  });
}
