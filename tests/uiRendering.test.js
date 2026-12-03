// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { renderNavbar } from '../src/components/navbar.js';
import { renderStartingXiCard } from '../src/components/startingXiCard.js';
import { renderDashboardView } from '../src/views/dashboardView.js';
import { renderOpenListView } from '../src/views/openListView.js';
import { renderStartingXiView } from '../src/views/startingXiView.js';
import { renderTopSkorView } from '../src/views/topSkorView.js';
import { renderAdminView } from '../src/views/adminView.js';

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
});
