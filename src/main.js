import './styles/main.css';
import { dataService } from './services/dataService.js';
import { renderNavbar, bindNavbarEvents } from './components/navbar.js';
import { renderDashboardView, bindDashboardEvents } from './views/dashboardView.js';
import { renderOpenListView, bindOpenListEvents } from './views/openListView.js';
import { renderStartingXiView, bindStartingXiViewEvents } from './views/startingXiView.js';
import { renderTopSkorView, bindTopSkorEvents, resolveTopSkorYear } from './views/topSkorView.js';
import { renderAdminView, bindAdminEvents } from './views/adminView.js';
import { renderRandomPickerView, bindRandomPickerEvents } from './views/randomPickerView.js';
import { loadDraft, createDraftState } from './lib/randomPicker.js';
import { computeMatchTimer, formatClock } from './lib/matches.js';
import { escapeHtml, parseHashRoute } from './utils/dom.js';

const ADMIN_PIN_SESSION_KEY = 'sembada_admin_pin';
const VALID_ROUTES = ['dashboard', 'open-list', 'starting-xi', 'top-skor', 'random-picker', 'admin'];

const appState = {
  route: parseRouteFromHash(),
  selectedEventId: parseHashRoute(window.location.hash, VALID_ROUTES).eventId,
  selectedTeam: null,
  selectedYear: new Date().getFullYear(),
  adminPin: sessionStorage.getItem(ADMIN_PIN_SESSION_KEY) || '',
  adminTab: 'kas',
  swapSourceId: null,
  eventFormMode: 'none',
  editingEventId: null,
  shortLinks: [],
  shortLinksLoading: false,
  shortLinksError: null,
  picker: null,
  data: {
    events: [],
    activeEvent: null,
    players: [],
    registrations: [],
    matches: [],
    goals: [],
    topScorers: [],
  },
  loading: true,
  eventSwitching: false,
  loadError: null,
  toast: null,
};

let toastTimeoutId = null;

function parseRouteFromHash() {
  return parseHashRoute(window.location.hash, VALID_ROUTES).route;
}

function getShortLinkCodeFromPath(pathname = window.location.pathname) {
  const match = String(pathname).match(/\/s\/([^/]+)\/?$/);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

function showToast(message, isError = false) {
  appState.toast = { message, isError };
  renderToast();
  if (toastTimeoutId) clearTimeout(toastTimeoutId);
  toastTimeoutId = setTimeout(() => {
    appState.toast = null;
    renderToast();
  }, 4000);
}

function renderToast() {
  const host = document.getElementById('toast-host');
  if (!host) return;
  if (!appState.toast) {
    host.innerHTML = '';
    return;
  }
  const { message, isError } = appState.toast;
  host.innerHTML = `
    <div
      role="status"
      aria-live="polite"
      class="flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-bold shadow-lg sm:text-sm ${
        isError
          ? 'border-[#F4C7CD] bg-[#FCECEE] text-[#881337]'
          : 'border-[#BFE0C8] bg-[#EBF3ED] text-[#1E4D2B]'
      }"
    >
      <i class="fa-solid ${isError ? 'fa-circle-exclamation' : 'fa-circle-check'}" aria-hidden="true"></i>
      <span>${escapeHtml(message)}</span>
    </div>
  `;
}

async function loadState(resetEventSelection = false) {
  if (resetEventSelection) appState.selectedEventId = null;
  appState.loading = true;
  appState.loadError = null;
  render();

  try {
    const nextData = await dataService.fetchAppState(appState.selectedEventId);
    appState.data = nextData;
    if (nextData.activeEvent) {
      appState.selectedEventId = nextData.activeEvent.id;
      const jerseys = nextData.activeEvent.active_jerseys || [];
      if (!jerseys.includes(appState.selectedTeam)) {
        appState.selectedTeam = jerseys[0] || 'Merah';
      }
    }
    appState.loading = false;
    appState.eventSwitching = false;
    render();
  } catch (err) {
    appState.loading = false;
    appState.eventSwitching = false;
    appState.loadError = err?.message || 'Gagal memuat data dari Supabase.';
    render();
    showToast(`Gagal memuat data: ${appState.loadError}`, true);
  }
}

async function loadShortLinks() {
  if (!appState.adminPin) {
    appState.shortLinks = [];
    appState.shortLinksError = null;
    return;
  }
  appState.shortLinksLoading = true;
  appState.shortLinksError = null;
  render();
  try {
    appState.shortLinks = await dataService.listShortLinks(appState.adminPin);
  } catch (err) {
    appState.shortLinks = [];
    appState.shortLinksError = err?.message || 'Gagal memuat link broadcast.';
  } finally {
    appState.shortLinksLoading = false;
    render();
  }
}

async function bootstrapShortLink(code) {
  const basePath = window.location.pathname.replace(/\/s\/[^/]+\/?$/, '');
  appState.loading = true;
  appState.loadError = null;
  render();

  try {
    const resolved = await dataService.resolveShortLink(code);
    if (resolved?.status === 'active' && resolved.event_id) {
      appState.route = 'open-list';
      appState.selectedEventId = resolved.event_id;
      window.history.replaceState(
        {},
        '',
        `${basePath}/#open-list?event=${encodeURIComponent(resolved.event_id)}`
      );
      await loadState();
      return;
    }
    window.location.replace(`${basePath}/404.html`);
  } catch (err) {
    appState.loading = false;
    appState.loadError = err?.message || 'Gagal membuka link pendek.';
    render();
  }
}

function render() {
  const root = document.getElementById('app');
  if (!root) return;

  let pageHtml = '';
  if (appState.route === 'dashboard') {
    pageHtml = renderDashboardView({
      state: appState.data,
      selectedTeam: appState.selectedTeam,
    });
  } else if (appState.route === 'open-list') {
    pageHtml = renderOpenListView({ state: appState.data });
  } else if (appState.route === 'starting-xi') {
    pageHtml = renderStartingXiView({
      state: appState.data,
      selectedTeam: appState.selectedTeam,
    });
  } else if (appState.route === 'top-skor') {
    pageHtml = renderTopSkorView({
      state: appState.data,
      selectedYear: appState.selectedYear,
    });
  } else if (appState.route === 'random-picker') {
    pageHtml = renderRandomPickerView({
      registrations: appState.data.registrations,
      activeEvent: appState.data.activeEvent,
      picker: appState.picker,
    });
  } else if (appState.route === 'admin') {
    pageHtml = renderAdminView({
      state: appState.data,
      adminPin: appState.adminPin,
      adminTab: appState.adminTab,
      swapSourceId: appState.swapSourceId,
      eventFormMode: appState.eventFormMode,
      editingEventId: appState.editingEventId,
      shortLinks: appState.shortLinks,
      shortLinksLoading: appState.shortLinksLoading,
      shortLinksError: appState.shortLinksError,
    });
  }

  root.innerHTML = `
    <div class="flex min-h-dvh flex-col">
      ${renderNavbar({
        currentRoute: appState.route,
        events: appState.data.events,
        activeEvent: appState.data.activeEvent,
      })}

      <main class="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6">
        ${
          appState.loading && (appState.eventSwitching || !appState.data.activeEvent)
            ? `<div role="status" aria-label="Memuat data dari Supabase">
                 <span class="sr-only">Memuat data dari Supabase...</span>
                 <div aria-hidden="true" class="grid grid-cols-1 gap-5 lg:grid-cols-12">
                   <div class="order-2 space-y-4 lg:order-1 lg:col-span-4">
                     <div class="h-48 animate-pulse rounded-2xl bg-slate-200/80 lg:h-72"></div>
                     <div class="h-24 animate-pulse rounded-2xl bg-slate-200/80 lg:h-32"></div>
                   </div>
                   <div class="order-1 h-80 animate-pulse rounded-2xl bg-slate-200/80 lg:order-2 lg:col-span-5 lg:h-[28rem]"></div>
                   <div class="order-3 space-y-4 lg:col-span-3">
                     <div class="h-32 animate-pulse rounded-2xl bg-slate-200/80 lg:h-44"></div>
                     <div class="h-40 animate-pulse rounded-2xl bg-slate-200/80 lg:h-64"></div>
                   </div>
                 </div>
               </div>`
            : appState.loadError && !appState.data.activeEvent
              ? `<div role="alert" class="mx-auto max-w-xl rounded-2xl border border-[#F4C7CD] bg-[#FCECEE] p-6 text-center shadow-sm">
                   <i class="fa-solid fa-circle-exclamation text-2xl text-[#881337]" aria-hidden="true"></i>
                   <h1 class="mt-2 text-base font-extrabold text-[#881337]">Gagal Terhubung ke Supabase</h1>
                   <p class="mt-1 text-xs font-medium text-[#881337]">${escapeHtml(appState.loadError)}</p>
                   <button
                     type="button"
                     id="retry-load-btn"
                     class="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#1E4D2B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#14331C]"
                   >
                     <i class="fa-solid fa-rotate-right" aria-hidden="true"></i>
                     <span>Muat Ulang</span>
                   </button>
                 </div>`
              : pageHtml
        }
      </main>

      <div id="toast-host" class="fixed right-4 bottom-4 z-40 max-w-sm"></div>
    </div>
  `;

  renderToast();
  bindEvents(root);
}

function bindEvents(root) {
  root.querySelector('#retry-load-btn')?.addEventListener('click', () => {
    if (getShortLinkCodeFromPath()) {
      window.location.reload();
    } else {
      loadState();
    }
  });

  bindNavbarEvents(root, {
    onNavigate: (target) => {
      if (!VALID_ROUTES.includes(target)) return;
      appState.route = target;
      window.location.hash = `#${target}`;
      render();
    },
    onSelectEvent: async (eventId) => {
      appState.selectedEventId = eventId;
      appState.eventSwitching = true;
      await loadState();
    },
  });

  if (appState.route === 'dashboard') {
    bindDashboardEvents(root, {
      state: appState.data,
      selectedTeam: appState.selectedTeam,
      onSelectTeam: (team) => {
        appState.selectedTeam = team;
        render();
      },
      onNavigate: (target) => {
        appState.route = target;
        window.location.hash = `#${target}`;
        render();
      },
      onNotify: showToast,
    });
  } else if (appState.route === 'open-list') {
    bindOpenListEvents(root, {
      state: appState.data,
      onRegister: (eventId, playerName, position) =>
        dataService.registerPlayer(eventId, playerName, position),
      onRefresh: () => loadState(),
      onNotify: showToast,
    });
  } else if (appState.route === 'starting-xi') {
    bindStartingXiViewEvents(root, {
      state: appState.data,
      selectedTeam: appState.selectedTeam,
      onSelectTeam: (team) => {
        appState.selectedTeam = team;
        render();
      },
      onNotify: showToast,
    });
  } else if (appState.route === 'top-skor') {
    const { activeYear } = resolveTopSkorYear(appState.data, appState.selectedYear);
    bindTopSkorEvents(root, {
      activeEvent: appState.data.activeEvent,
      scorers: appState.data.topScorers.filter((s) => Number(s.season_year) === activeYear),
      year: activeYear,
      onSelectYear: (year) => {
        appState.selectedYear = year;
        render();
      },
      onNotify: showToast,
    });
  } else if (appState.route === 'random-picker') {
    const pickerTeams = appState.data.activeEvent?.active_jerseys || null;
    const pickerTeamMatch = (draft) =>
      !pickerTeams || draft.teams?.join('|') === pickerTeams.join('|');
    if (!appState.picker || appState.picker.eventId !== appState.data.activeEvent?.id || !pickerTeamMatch(appState.picker)) {
      const loaded = appState.data.activeEvent?.id ? loadDraft(appState.data.activeEvent.id) : null;
      appState.picker = (loaded && pickerTeamMatch(loaded) ? loaded : null)
        || createDraftState(appState.data.activeEvent?.id, appState.data.registrations, pickerTeams);
    }
    bindRandomPickerEvents(root, {
      activeEvent: appState.data.activeEvent,
      registrations: appState.data.registrations,
      picker: appState.picker,
      adminPin: appState.adminPin,
      dataService,
      onSave: async (eventId, picks, pin) => {
        const effectivePin = pin || appState.adminPin;
        if (pin && pin !== appState.adminPin) {
          appState.adminPin = pin;
          sessionStorage.setItem(ADMIN_PIN_SESSION_KEY, pin);
        }
        const assignments = picks.map((p) => ({
          id: p.id,
          assigned_team: p.team,
          pitch_slot: p.slot,
        }));
        await dataService.assignTeams(effectivePin, eventId, assignments, true);
        await loadState(true);
        appState.route = 'starting-xi';
        window.location.hash = '#starting-xi';
        render();
      },
      onNotify: showToast,
      onRefresh: () => render(),
      onReload: () => loadState(),
      onPinSuccess: (pin) => {
        appState.adminPin = pin;
        sessionStorage.setItem(ADMIN_PIN_SESSION_KEY, pin);
        render();
      },
      onNavigate: (target) => {
        appState.route = target;
        window.location.hash = `#${target}`;
        render();
      },
    });
  } else if (appState.route === 'admin') {
    bindAdminEvents(root, {
      state: appState.data,
      adminPin: appState.adminPin,
      swapSourceId: appState.swapSourceId,
      dataService,
      onPinSuccess: (pin) => {
        appState.adminPin = pin;
        sessionStorage.setItem(ADMIN_PIN_SESSION_KEY, pin);
        render();
        loadShortLinks();
      },
      onLogout: () => {
        appState.adminPin = '';
        appState.swapSourceId = null;
        appState.shortLinks = [];
        appState.shortLinksError = null;
        sessionStorage.removeItem(ADMIN_PIN_SESSION_KEY);
        render();
      },
      onChangeTab: (tab) => {
        appState.adminTab = tab;
        appState.swapSourceId = null;
        render();
        if (tab === 'broadcast') {
          loadShortLinks();
        }
      },
      onSetSwapSource: (id) => {
        appState.swapSourceId = id;
        render();
      },
      onOpenCreateEvent: () => {
        appState.eventFormMode = 'create';
        appState.editingEventId = null;
        render();
        document.getElementById('evt-title')?.focus();
      },
      onOpenEditEvent: (id) => {
        appState.eventFormMode = 'edit';
        appState.editingEventId = id;
        render();
        document.getElementById('evt-title')?.focus();
      },
      onCloseEventForm: () => {
        appState.eventFormMode = 'none';
        appState.editingEventId = null;
        render();
      },
      onRefresh: (resetEvent) => loadState(resetEvent),
      onRefreshShortLinks: () => loadShortLinks(),
      onNotify: showToast,
    });
  }
}

// Smooth 1-second match timer DOM updater (no full re-render so form inputs never lose focus)
setInterval(() => {
  const matches = appState.data.matches || [];
  for (const m of matches) {
    if (!m.timer_running) continue;
    const { elapsedSeconds, remainingSeconds, isOvertime } = computeMatchTimer(m);
    document.querySelectorAll(`[data-timer-clock="${m.id}"]`).forEach((el) => {
      el.textContent = formatClock(elapsedSeconds);
      if (isOvertime) el.classList.add('text-[#B91C1C]');
    });
    document.querySelectorAll(`[data-timer-remaining="${m.id}"]`).forEach((el) => {
      el.textContent = formatClock(remainingSeconds);
    });
  }
}, 1000);

window.addEventListener('hashchange', () => {
  const { route, eventId } = parseHashRoute(window.location.hash, VALID_ROUTES);
  appState.route = route;
  if (eventId && eventId !== appState.selectedEventId) {
    appState.selectedEventId = eventId;
    appState.eventSwitching = true;
    loadState();
  } else {
    render();
  }
});

dataService.subscribeRealtime(() => {
  loadState();
});

if (appState.adminPin) {
  loadShortLinks();
}

const bootShortCode = getShortLinkCodeFromPath();
if (bootShortCode) {
  bootstrapShortLink(bootShortCode);
} else {
  loadState();
}
