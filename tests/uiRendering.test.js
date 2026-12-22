// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { renderNavbar } from '../src/components/navbar.js';
import { renderStartingXiCard } from '../src/components/startingXiCard.js';
import { renderDashboardView } from '../src/views/dashboardView.js';
import { renderOpenListView } from '../src/views/openListView.js';
import { renderStartingXiView } from '../src/views/startingXiView.js';
import { renderTopSkorView } from '../src/views/topSkorView.js';
import { renderAdminView, bindAdminEvents } from '../src/views/adminView.js';
import { renderRandomPickerView, GIF_DURATION_MS } from '../src/views/randomPickerView.js';
import { createDraftState, nextPick } from '../src/lib/randomPicker.js';
import { bindFloatingDropdowns } from '../src/components/floatingDropdown.js';
import { renderMatchdayCard } from '../src/components/matchdayCard.js';

function buildSampleState() {
  const activeEvent = {
    id: 'evt-15',
    title: 'Sembada Warrior #15',
    event_date: '2026-12-06',
    venue: 'Stadion Mini Maguwoharjo',
    team_count: 3,
    active_jerseys: ['Merah', 'Biru', 'Hitam'],
    match_format: 'round_robin',
    status: 'open',
    fee_regular: 50000,
    fee_goalkeeper: 30000,
  };

  const players = [
    { id: 'p-1', name: 'Dimas', primary_position: 'GK' },
    { id: 'p-2', name: 'Adit', primary_position: 'WF' },
  ];

  const registrations = [
    {
      id: 'reg-1',
      event_id: 'evt-15',
      player_id: 'p-1',
      registered_position: 'GK',
      is_wl: false,
      assigned_team: 'Merah',
      pitch_slot: 'GK',
      payment_status: true,
      payment_amount: 0,
      player: players[0],
    },
    {
      id: 'reg-2',
      event_id: 'evt-15',
      player_id: 'p-2',
      registered_position: 'WF',
      is_wl: false,
      assigned_team: 'Merah',
      pitch_slot: 'WF_L',
      payment_status: true,
      payment_amount: 50000,
      player: players[1],
    },
  ];

  const matches = [
    {
      id: 'm-1',
      event_id: 'evt-15',
      match_order: 1,
      stage: 'group',
      home_team: 'Merah',
      away_team: 'Biru',
      home_score: 2,
      away_score: 1,
      status: 'live',
      duration_minutes: 15,
      timer_elapsed_seconds: 120,
      timer_running: false,
      timer_started_at: null,
    },
  ];

  return {
    events: [activeEvent],
    activeEvent,
    players,
    registrations,
    matches,
    goals: [],
    topScorers: [],
  };
}

const EMOJI_REGEX = /\p{Extended_Pictographic}/u;

describe('UI rendering & constraints', () => {
  it('renders high-contrast active nav tab with aria-current="page" and zero emoticons', () => {
    const state = buildSampleState();
    const html = renderNavbar({
      currentRoute: 'starting-xi',
      events: state.events,
      activeEvent: state.activeEvent,
    });

    expect(EMOJI_REGEX.test(html)).toBe(false);
    expect(html).toContain('Open List');
    expect(html).not.toContain('Live Sync');
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const activeLink = doc.querySelector('nav a[aria-current="page"]');
    expect(activeLink).not.toBeNull();
    expect(activeLink.className).toContain('nav-tab-active');
    expect(activeLink.textContent).toContain('Starting XI');
  });

  it('renders global event selector as floating dropdown with sr-only select', () => {
    const state = buildSampleState();
    const secondEvent = { ...state.activeEvent, id: 'evt-16', title: 'Sembada Warrior #16' };
    const html = renderNavbar({
      currentRoute: 'dashboard',
      events: [state.activeEvent, secondEvent],
      activeEvent: state.activeEvent,
    });

    expect(html).toContain('data-dropdown-trigger="global-event-select"');
    expect(html).toContain('data-dropdown-menu="global-event-select"');
    expect(html).toContain('id="global-event-select"');
    expect(html).toContain('class="sr-only"');
    expect(html).toContain('data-dropdown-option="global-event-select"');
  });

  it('floating dropdown opens on click even when bound twice (navbar + view bind)', () => {
    const state = buildSampleState();
    const secondEvent = { ...state.activeEvent, id: 'evt-16', title: 'Event Lain' };
    document.body.innerHTML = renderNavbar({
      currentRoute: 'admin',
      events: [state.activeEvent, secondEvent],
      activeEvent: state.activeEvent,
    });

    // Simulasi main.js: bindNavbarEvents lalu bind view, container sama.
    bindFloatingDropdowns(document.body);
    bindFloatingDropdowns(document.body);

    const trigger = document.querySelector('[data-dropdown-trigger="global-event-select"]');
    const menu = document.querySelector('[data-dropdown-menu="global-event-select"]');
    trigger.click();
    expect(menu.classList.contains('hidden')).toBe(false);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    trigger.click();
    expect(menu.classList.contains('hidden')).toBe(true);

    document.body.innerHTML = '';
  });

  it('renders live scoreboard with sticky mobile class when timer running', () => {
    const state = buildSampleState();
    const html = renderMatchdayCard({
      activeEvent: state.activeEvent,
      matches: [
        {
          id: 'm-live',
          stage: 'group',
          match_order: 1,
          home_team: 'Merah',
          away_team: 'Biru',
          home_score: 2,
          away_score: 1,
          status: 'live',
          duration_minutes: 15,
          timer_running: true,
          timer_started_at: new Date().toISOString(),
          timer_elapsed_seconds: 65,
        },
      ],
    });

    expect(html).toContain('data-live-scoreboard="m-live"');
    expect(html).toContain('sticky top-[124px]');
    expect(html).toContain('2 - 1');
    expect(html).toContain('data-timer-clock="m-live"');
  });

  it('renders Starting XI with stacked jersey icon + position label and player name below', () => {
    const state = buildSampleState();
    const html = renderStartingXiCard({
      activeEvent: state.activeEvent,
      registrations: state.registrations,
      selectedTeam: 'Merah',
    });

    expect(EMOJI_REGEX.test(html)).toBe(false);
    expect(html).toContain('fa-solid fa-shirt');
    expect(html).toContain('Download Line-Up (PNG)');
    expect(html).toContain('Merah');
    expect(html).not.toContain('TIM Merah');
  });

  it('renders Open List registration form with datalist verification and zero emoticons', () => {
    const state = buildSampleState();
    const html = renderOpenListView({ state });

    expect(EMOJI_REGEX.test(html)).toBe(false);
    expect(html).toContain('known-players-datalist');
    expect(html).toContain('player-verify-status');
    expect(html).not.toContain('clear-autofill-btn');
  });

  it('renders Admin PIN gate and unlocked Match Timer controls without emoticons', () => {
    const state = buildSampleState();
    const lockedHtml = renderAdminView({
      state,
      adminPin: '',
      adminTab: 'matches',
      swapSourceId: null,
    });
    expect(lockedHtml).toContain('admin-pin-input');
    expect(EMOJI_REGEX.test(lockedHtml)).toBe(false);

    const unlockedHtml = renderAdminView({
      state,
      adminPin: '1928',
      adminTab: 'matches',
      swapSourceId: null,
    });
    expect(EMOJI_REGEX.test(unlockedHtml)).toBe(false);
    expect(unlockedHtml).toContain('grid-cols-2');
    expect(unlockedHtml).toContain('data-timer-action="start"');
    expect(unlockedHtml).toContain('data-timer-clock');

    const eventHtml = renderAdminView({
      state,
      adminPin: '1928',
      adminTab: 'event',
      swapSourceId: null,
    });
    expect(eventHtml).toContain('data-delete-event-open');
  });

  it('renders event tab as CRUD table: big add button, name+status rows, dot-menu with edit/delete, form hidden by default', () => {
    const state = buildSampleState();
    const html = renderAdminView({
      state,
      adminPin: '1928',
      adminTab: 'event',
      swapSourceId: null,
    });
    expect(html).toContain('id="open-create-event-btn"');
    expect(html).toContain('Tambah Event');
    expect(html).toContain('<table');
    expect(html).toContain('Sembada Warrior #15');
    expect(html).toContain('Aktif');
    expect(html).toContain('Open List');
    expect(html).toContain('data-event-menu-toggle="evt-15"');
    expect(html).toContain('fa-ellipsis-vertical');
    expect(html).toContain('data-edit-event-open="evt-15"');
    expect(html).toContain('data-delete-event-open="evt-15"');
    expect(html).not.toContain('id="admin-event-form"');
    expect(html).not.toContain('Buat Sebagai Event Baru');
    expect(html).not.toContain('Tambah event baru, atau ubah/hapus event lewat menu titik tiga');
    expect(html).not.toContain('Klik titik tiga untuk mengedit atau menghapus event');
    expect(EMOJI_REGEX.test(html)).toBe(false);
  });

  it('shows create-event form above the table with default fees (regular 50000, goalkeeper 30000)', () => {
    const state = buildSampleState();
    const html = renderAdminView({
      state,
      adminPin: '1928',
      adminTab: 'event',
      swapSourceId: null,
      eventFormMode: 'create',
      editingEventId: null,
    });
    expect(html).toContain('id="admin-event-form"');
    expect(html).toContain('id="evt-fee-regular"');
    expect(html).toContain('name="fee_regular"');
    expect(html).toContain('value="50000"');
    expect(html).toContain('id="evt-fee-goalkeeper"');
    expect(html).toContain('name="fee_goalkeeper"');
    expect(html).toContain('value="30000"');
    expect(html).toContain('id="cancel-event-form-btn"');
    // Tabel tetap tampil di bawah form.
    expect(html).toContain('data-event-menu-toggle="evt-15"');
  });

  it('fills the edit form (including fees) from the event chosen in the dot-menu, not the active event', () => {
    const state = buildSampleState();
    state.events = [
      ...state.events,
      {
        id: 'evt-16',
        title: 'Sembada Warrior #16',
        event_date: '2026-12-13',
        venue: 'Stadion Mini Maguwoharjo',
        team_count: 3,
        active_jerseys: ['Merah', 'Biru', 'Putih'],
        match_format: 'round_robin',
        status: 'ongoing',
        fee_regular: 60000,
        fee_goalkeeper: 25000,
      },
    ];
    const html = renderAdminView({
      state,
      adminPin: '1928',
      adminTab: 'event',
      swapSourceId: null,
      eventFormMode: 'edit',
      editingEventId: 'evt-16',
    });
    expect(html).toContain('value="evt-16"');
    expect(html).toContain('Sembada Warrior #16');
    expect(html).toContain('value="60000"');
    expect(html).toContain('value="25000"');
    expect(html).toContain('Berlangsung');
  });

  it('shows goalkeeper fee information and printable Open List & Kas report on the Kas tab', () => {
    const state = buildSampleState();
    state.registrations = [
      {
        id: 'reg-biru',
        event_id: 'evt-15',
        player_id: 'p-3',
        registered_position: 'CB',
        is_wl: false,
        assigned_team: 'Biru',
        pitch_slot: 'CB_L',
        payment_status: false,
        payment_amount: 50000,
        player: { id: 'p-3', name: 'Bima', primary_position: 'CB' },
      },
      ...state.registrations,
    ];

    const html = renderAdminView({
      state,
      adminPin: '1928',
      adminTab: 'kas',
      swapSourceId: null,
    });
    expect(html).toContain('Iuran event');
    expect(html).toContain('Kiper (GK)');
    expect(html).toContain('id="print-kas-btn"');
    expect(html).toContain('id="kas-print-report"');
    expect(html).toContain('LAPORAN OPEN LIST &amp; KAS');

    const printStart = html.indexOf('id="kas-print-report"');
    const printEnd = html.indexOf('</section>', printStart);
    const printHtml = html.slice(printStart, printEnd);
    expect(printHtml).not.toContain('Total Kas Masuk');
    expect(printHtml).not.toContain('Status Lunas');
    expect(printHtml).not.toContain('BELUM');
    expect(printHtml).toContain('Lunas');
    expect(printHtml.indexOf('Dimas')).toBeLessThan(printHtml.indexOf('Bima'));
    expect(EMOJI_REGEX.test(html)).toBe(false);
  });

  it('polishes semantics: dashboard h1, jersey toggle buttons, and formation-ordered squad list', () => {
    const state = buildSampleState();
    const dashboardHtml = renderDashboardView({ state, selectedTeam: 'Merah' });
    expect(dashboardHtml).toContain('<h1 class="sr-only">Dashboard Sembada Warrior</h1>');

    const messyState = {
      ...state,
      registrations: [
        { id: 'r3', registered_position: 'CF', is_wl: false, assigned_team: 'Merah', pitch_slot: 'CF', player: { name: 'Penyerang' } },
        { id: 'r2', registered_position: 'WF', is_wl: false, assigned_team: 'Merah', pitch_slot: 'WF_L', player: { name: 'Sayap' } },
        { id: 'r1', registered_position: 'GK', is_wl: false, assigned_team: 'Merah', pitch_slot: 'GK', player: { name: 'Kiper' } },
      ],
    };
    const startingHtml = renderStartingXiView({ state: messyState, selectedTeam: 'Merah' });
    expect(startingHtml).toContain('aria-pressed="true"');
    expect(startingHtml).not.toContain('role="tab"');
    const squadHtml = startingHtml.slice(startingHtml.indexOf('Skuad Merah'));
    expect(squadHtml.indexOf('Kiper')).toBeLessThan(squadHtml.indexOf('Sayap'));
    expect(squadHtml.indexOf('Sayap')).toBeLessThan(squadHtml.indexOf('Penyerang'));
  });

  it('marks full position quotas with warning styling and keeps top-scorer table readable on mobile', () => {
    const state = buildSampleState();
    state.registrations = Array.from({ length: 6 }, (_, i) => ({
      id: `wf-${i}`,
      registered_position: 'WF',
      is_wl: false,
      payment_status: false,
      payment_amount: 0,
      player: { name: `Pemain WF ${i + 1}` },
    }));
    const dashboardHtml = renderDashboardView({ state, selectedTeam: 'Merah' });
    const wfChip = dashboardHtml.match(/rounded-lg border px-1 py-1\.5 (border-\[[^\]]+\])[^"]*">\s*<div[^>]*>WF</);
    expect(wfChip?.[1]).toContain('EAD5A8');

    const topSkorHtml = renderTopSkorView({ state: buildSampleState(), selectedYear: 2026 });
    expect(topSkorHtml).toContain('min-w-[560px]');
    expect(topSkorHtml).toContain('whitespace-nowrap');
  });

  it('renders public share buttons on the Open List card with an event deep-link', () => {
    const html = renderDashboardView({ state: buildSampleState(), selectedTeam: 'Merah' });
    expect(html).not.toContain('Bagikan Open List ini');
    expect(html).toContain('flex flex-wrap justify-center gap-2');
    expect(html).toContain('https://wa.me/?text=');
    expect(html).toContain('#open-list?event=evt-15');
    expect(html).toContain('data-share-native');
    expect(EMOJI_REGEX.test(html)).toBe(false);
  });

  it('uses the short link for public sharing when an active code exists for the event', () => {
    const state = { ...buildSampleState(), activeShortLinkCode: 'WARRIORS' };
    const html = renderDashboardView({ state, selectedTeam: 'Merah' });
    expect(html).toContain('/s/WARRIORS');
    expect(html).not.toContain('#open-list?event=evt-15');
  });

  it('renders the Link Broadcast admin tab: create form, table, copy + dot-menu actions', () => {
    const state = buildSampleState();
    state.events = [
      ...state.events,
      {
        id: 'evt-old',
        title: 'Event Lama',
        event_date: '2026-01-04',
        venue: 'Lapangan Lama',
        team_count: 3,
        active_jerseys: ['Merah', 'Biru', 'Hitam'],
        match_format: 'round_robin',
        status: 'finished',
        fee_regular: 40000,
        fee_goalkeeper: 20000,
      },
    ];
    const html = renderAdminView({
      state,
      adminPin: '1928',
      adminTab: 'broadcast',
      swapSourceId: null,
      shortLinks: [
        {
          id: 'sl-1',
          code: 'WARRIORS',
          campaign_name: 'Broadcast WA',
          event_id: 'evt-15',
          is_active: true,
          expires_at: '2027-12-20T23:59:00Z',
          clicks_count: 12,
          last_clicked_at: '2026-12-10T01:00:00Z',
        },
      ],
    });
    expect(html).toContain('Buat Link Broadcast');
    expect(html).toContain('id="short-link-form"');
    expect(html).toContain('value="2026-12-06T23:59"');
    expect(html).not.toContain('Event Lama');
    expect(html).toContain('/s/WARRIORS');
    expect(html).toContain('Broadcast WA');
    expect(html).toContain('Aktif');
    expect(html).toContain('data-copy-share-url=');
    expect(html).toContain('Share WhatsApp');
    expect(html).toContain('Nonaktifkan');
    expect(html).toContain('Ubah Kedaluwarsa');
    expect(html).toContain('data-delete-short-open="sl-1"');
    expect(html).toContain('broadcast-table');
    expect(html).toContain('data-label="Event"');
    expect(EMOJI_REGEX.test(html)).toBe(false);
  });

  it('renders captain assignment form per team and captain markers on Starting XI', () => {
    const state = buildSampleState();
    state.registrations = state.registrations.map((r) =>
      r.id === 'reg-1' ? { ...r, is_captain: true } : r
    );

    const teamsHtml = renderAdminView({
      state,
      adminPin: '1928',
      adminTab: 'teams',
      swapSourceId: null,
    });
    expect(teamsHtml).toContain('Kapten: Dimas');
    expect(teamsHtml).toContain('data-captain-form="Merah"');
    expect(teamsHtml).toContain('id="captain-Merah"');
    expect(teamsHtml).toContain('Lepas Kapten');
    expect(teamsHtml).toContain('berposisi sama');
    expect(EMOJI_REGEX.test(teamsHtml)).toBe(false);

    const startingHtml = renderStartingXiView({ state, selectedTeam: 'Merah' });
    expect(startingHtml).toContain('Dimas (C)');
    const squadHtml = startingHtml.slice(startingHtml.indexOf('Skuad Merah'));
    expect(squadHtml).toContain('Kapten');
  });

  it('renders the Top Skor export card: 1st-3rd podium row on top, remaining scorers in a table below', () => {
    const state = buildSampleState();
    state.topScorers = [
      { season_year: 2026, player_name: 'Dimas', primary_position: 'CF', total_goals: 5, events_played_with_goals: 2 },
      { season_year: 2026, player_name: 'Adit', primary_position: 'WF', total_goals: 3, events_played_with_goals: 1 },
      { season_year: 2026, player_name: 'Bimo', primary_position: 'CM', total_goals: 2, events_played_with_goals: 1 },
      { season_year: 2026, player_name: 'Ciko', primary_position: 'WB', total_goals: 1, events_played_with_goals: 1 },
      { season_year: 2025, player_name: 'Lama', primary_position: 'CB', total_goals: 9, events_played_with_goals: 3 },
    ];

    const html = renderTopSkorView({ state, selectedYear: 2026 });
    expect(html).toContain('id="top-scorer-export-area"');
    expect(html).toContain('Download Top Skor (PNG)');
    expect(html).toContain('Top Skor 2026');
    expect(html).toContain('Juara 1');
    expect(html).toContain('Pencetak Gol Lainnya');
    // Pemenang 2026 ada di podium, sedangkan musim 2025 tidak ikut ter-render.
    expect(html).toContain('Dimas');
    const podiumArea = html.slice(html.indexOf('top-scorer-export-area'));
    expect(podiumArea).toContain('Adit');
    expect(podiumArea).toContain('Bimo');
    // Tabel "lainnya" dimulai dari peringkat 4.
    expect(podiumArea).toContain('#4');
    expect(podiumArea).toContain('Ciko');
    expect(podiumArea).not.toContain('Lama');
    // Urutan podium visual: 2nd - 1st - 3rd.
    const idxAdit = podiumArea.indexOf('Adit');
    const idxDimas = podiumArea.indexOf('Dimas');
    const idxBimo = podiumArea.indexOf('Bimo');
    expect(idxAdit).toBeLessThan(idxDimas);
    expect(idxDimas).toBeLessThan(idxBimo);
    expect(EMOJI_REGEX.test(html)).toBe(false);
  });

  it('renders the Top Skor export card empty state when a season has no goals', () => {
    const state = buildSampleState();
    const html = renderTopSkorView({ state, selectedYear: 2026 });
    expect(html).toContain('id="top-scorer-export-area"');
    expect(html).toContain('Belum ada gol tercatat untuk musim 2026.');
    expect(html).toContain('Download Top Skor (PNG)');
    expect(html).not.toContain('Pencetak Gol Lainnya');
    expect(EMOJI_REGEX.test(html)).toBe(false);
  });

  it('renders all views safely when activeEvent is null (empty database)', () => {
    const emptyState = {
      events: [],
      activeEvent: null,
      players: [],
      registrations: [],
      matches: [],
      goals: [],
      topScorers: [],
    };
    expect(() => renderDashboardView({ state: emptyState, selectedTeam: null })).not.toThrow();
    expect(() => renderOpenListView({ state: emptyState })).not.toThrow();
    expect(() => renderStartingXiView({ state: emptyState, selectedTeam: null })).not.toThrow();
    expect(() => renderTopSkorView({ state: emptyState, selectedYear: 2026 })).not.toThrow();
    expect(() =>
      renderAdminView({ state: emptyState, adminPin: '1928', adminTab: 'event', swapSourceId: null })
    ).not.toThrow();
  });

  it('uses Flowbite outlined floating labels without text placeholders on all 13 textfields', () => {
    const state = buildSampleState();
    const openListHtml = renderOpenListView({ state });
    const pinHtml = renderAdminView({ state, adminPin: '', adminTab: 'kas', swapSourceId: null });
    const kasHtml = renderAdminView({ state, adminPin: '1928', adminTab: 'kas', swapSourceId: null });
    const matchesHtml = renderAdminView({ state, adminPin: '1928', adminTab: 'matches', swapSourceId: null });
    const broadcastHtml = renderAdminView({ state, adminPin: '1928', adminTab: 'broadcast', swapSourceId: null });
    const eventHtml = renderAdminView({
      state,
      adminPin: '1928',
      adminTab: 'event',
      swapSourceId: null,
      eventFormMode: 'create',
    });

    const combined = [openListHtml, pinHtml, kasHtml, matchesHtml, broadcastHtml, eventHtml].join('\n');
    expect(combined).not.toContain('placeholder="Contoh: Adit Pratama"');
    expect(combined).not.toContain('placeholder="****"');
    expect(combined).not.toContain('placeholder="Broadcast WA Maret"');
    expect(combined).not.toContain('placeholder="Isikan dengan 3–20 karakter: huruf, angka"');

    const ids = [
      'player-name-input',
      'pay-amt-reg-1',
      'default-duration-input',
      'short-link-campaign',
      'short-link-code',
      'short-link-expires-at',
      'short-expiry-input',
      'evt-title',
      'evt-date',
      'evt-venue',
      'evt-fee-regular',
      'evt-fee-goalkeeper',
    ];

    for (const id of ids) {
      const pattern = new RegExp(`id="${id}"[^>]*placeholder=" "[^>]*class="[^"]*\\bpeer\\b`);
      const altPattern = new RegExp(`id="${id}"[^>]*class="[^"]*\\bpeer\\b[^"]*"[^>]*placeholder=" "`);
      const matched = pattern.test(combined) || altPattern.test(combined);
      expect(matched, `Expected floating outlined peer + placeholder=" " for #${id}`).toBe(true);
      expect(combined, `Expected floating label for #${id}`).toContain(`for="${id}"`);
    }

    expect(pinHtml).toContain('data-pin-boxes');
    expect((pinHtml.match(/data-pin-box="/g) || []).length).toBe(4);
    expect(pinHtml).toContain('w-14 h-14 sm:w-16 sm:h-16');
  });

  it('renders Flowbite custom dropdowns with floating outlined labels across admin and top-skor views', () => {
    const state = buildSampleState();
    const teamsHtml = renderAdminView({ state, adminPin: '1928', adminTab: 'teams', swapSourceId: null });
    const matchesHtml = renderAdminView({ state, adminPin: '1928', adminTab: 'matches', swapSourceId: null });
    const broadcastHtml = renderAdminView({ state, adminPin: '1928', adminTab: 'broadcast', swapSourceId: null });
    const eventHtml = renderAdminView({
      state,
      adminPin: '1928',
      adminTab: 'event',
      swapSourceId: null,
      eventFormMode: 'create',
    });
    const topSkorHtml = renderTopSkorView({ state, selectedYear: 2026 });

    const combined = [teamsHtml, matchesHtml, broadcastHtml, eventHtml, topSkorHtml].join('\n');
    const dropdownIds = [
      'captain-Merah',
      'match-status-m-1',
      'goal-team-m-1',
      'goal-player-m-1',
      'short-link-event',
      'evt-teams',
      'evt-format',
      'evt-status',
      'season-year-select',
    ];

    for (const id of dropdownIds) {
      expect(combined, `Expected sr-only select #${id}`).toMatch(new RegExp(`<select[^>]*id="${id}"[^>]*class="sr-only"`));
      expect(combined, `Expected Flowbite dropdown trigger for #${id}`).toContain(`data-dropdown-trigger="${id}"`);
      expect(combined, `Expected Flowbite dropdown menu for #${id}`).toContain(`data-dropdown-menu="${id}"`);
    }
    expect(combined).toContain('role="listbox"');
    expect(combined).toContain('data-dropdown-option');
    expect(combined).toMatch(/data-dropdown-option="[^"]+"[^>]*class="[^"]*\brounded-lg\b/);
    expect(combined).toContain('scrollbar-thin');
    expect(combined).toContain('aria-expanded:border-[#1E4D2B]');
  });

  it('renders random picker idle phase with ACAK button, GIF overlay, 3 team panels, zero emoticons', () => {
    const state = buildSampleState();
    const registrations = state.registrations.map((r) => ({ ...r, assigned_team: null, pitch_slot: null }));
    const html = renderRandomPickerView({
      registrations,
      activeEvent: state.activeEvent,
      picker: null,
    });

    expect(EMOJI_REGEX.test(html)).toBe(false);
    expect(html).toContain('id="picker-phase-idle"');
    expect(html).toContain('id="picker-btn-acak"');
    expect(html).toContain('ACAK!');
    expect(html).toContain('id="picker-phase-gif"');
    expect(html).toContain('bicycle-kicks.gif?t=');
    expect(html).toContain('id="picker-btn-simpan"');
    expect(html).toContain('id="picker-btn-shuffle"');
    expect(html).toContain('Acak Tim Berimbang');
    expect(html).toContain('id="picker-confirm-modal"');
    expect(html).toContain('id="picker-pin-modal"');
    expect(html).toContain('id="picker-simpan-hint"');
    expect(html).toContain('id="picker-pos-CF"');
    expect(html).toContain('data-picker-pos="GK"');
    for (const team of ['Merah', 'Biru', 'Hitam']) {
      expect(html).toContain(team);
    }
    expect(GIF_DURATION_MS).toBe(2400);
  });

  it('renders picker reveal card vertically: jersey icon, team, position, divider, player name', () => {
    const registrations = [
      { id: 'r-1', registered_position: 'CF', is_wl: false, assigned_team: null, player: { name: 'Budi Santoso' } },
    ];
    const picker = createDraftState('evt-15', registrations);
    nextPick(picker);
    const html = renderRandomPickerView({
      registrations,
      activeEvent: buildSampleState().activeEvent,
      picker,
    });

    expect(EMOJI_REGEX.test(html)).toBe(false);
    expect(html).toContain('id="picker-card"');
    expect(html).toContain('id="picker-btn-masukkan"');
    expect(html).toContain('Budi Santoso');
    expect(html).toContain('bg-[#CFA259]');
  });

  it('renders Putih team card with dark text on light jersey color', () => {
    const registrations = [
      { id: 'r-1', registered_position: 'CF', is_wl: false, assigned_team: null, player: { name: 'Budi Santoso' } },
    ];
    const picker = createDraftState('evt-15', registrations, ['Putih']);
    nextPick(picker);
    const html = renderRandomPickerView({
      registrations,
      activeEvent: { ...buildSampleState().activeEvent, active_jerseys: ['Putih'], team_count: 1 },
      picker,
    });

    expect(html).toContain('background-color: #F8FAFC; color: #1E4D2B');
  });

  it('hides ACAK button when all players already assigned (balanced shuffle in DB)', () => {
    const registrations = [
      { id: 'r-1', registered_position: 'CF', is_wl: false, assigned_team: 'Merah', player: { name: 'Budi' } },
      { id: 'r-2', registered_position: 'GK', is_wl: false, assigned_team: 'Biru', player: { name: 'Andi' } },
    ];
    const html = renderRandomPickerView({
      registrations,
      activeEvent: buildSampleState().activeEvent,
      picker: null,
    });

    expect(html).not.toContain('id="picker-btn-acak"');
    expect(html).toContain('Semua Pemain Sudah Terpasang');
  });

  it('goal scorer dropdown filters players by scoring team (own goal flips to opponent)', () => {
    const base = buildSampleState();
    const players = [
      { id: 'p-1', name: 'Andi Merah', primary_position: 'CF' },
      { id: 'p-2', name: 'Budi Biru', primary_position: 'CF' },
    ];
    const registrations = [
      { id: 'r-1', event_id: 'evt-15', player_id: 'p-1', registered_position: 'CF', is_wl: false, assigned_team: 'Merah', pitch_slot: 'CF', payment_status: true, payment_amount: 0, player: players[0] },
      { id: 'r-2', event_id: 'evt-15', player_id: 'p-2', registered_position: 'CF', is_wl: false, assigned_team: 'Biru', pitch_slot: 'CF', payment_status: true, payment_amount: 0, player: players[1] },
    ];
    const state = { ...base, players, registrations };
    document.body.innerHTML = renderAdminView({ state, adminPin: '1234', adminTab: 'matches', swapSourceId: null });
    bindAdminEvents(document.body, {
      state,
      adminPin: '1234',
      swapSourceId: null,
      onPinSuccess() {},
      onLogout() {},
      onChangeTab() {},
      onSetSwapSource() {},
      onOpenCreateEvent() {},
      onOpenEditEvent() {},
      onCloseEventForm() {},
      onRefresh: async () => {},
      onRefreshShortLinks() {},
      onNotify() {},
      dataService: {},
    });

    const form = document.querySelector('[data-goal-form="m-1"]');
    const optionValues = () => [...form.querySelectorAll('#goal-player-m-1 option')].map((o) => o.value);

    // Default: tim tuan rumah (Merah) — hanya pemain Merah, ada header grup tim.
    expect(optionValues()).toEqual(['p-1']);
    expect(form.innerHTML).toContain('Merah');

    const teamSelect = form.querySelector('[name="team_name"]');
    teamSelect.value = 'Biru';
    teamSelect.dispatchEvent(new Event('change', { bubbles: true }));
    expect(optionValues()).toEqual(['p-2']);

    // Own goal untuk Biru: pencetak adalah pemain Merah (lawan).
    const og = form.querySelector('[name="is_own_goal"]');
    og.checked = true;
    og.dispatchEvent(new Event('change', { bubbles: true }));
    expect(optionValues()).toEqual(['p-1']);

    document.body.innerHTML = '';
  });
});
