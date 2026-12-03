// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { createDemoSeed } from '../src/services/demoSeed.js';
import { renderNavbar } from '../src/components/navbar.js';
import { renderStartingXiCard } from '../src/components/startingXiCard.js';
import { renderOpenListView } from '../src/views/openListView.js';
import { renderAdminView } from '../src/views/adminView.js';

function buildStateFromSeed() {
  const seed = createDemoSeed();
  const activeEvent = seed.events[0];
  const playerMap = new Map(seed.players.map((p) => [p.id, p]));
  const registrations = seed.registrations
    .filter((r) => r.event_id === activeEvent.id)
    .map((r) => ({ ...r, player: playerMap.get(r.player_id) }));
  const matches = seed.matches.filter((m) => m.event_id === activeEvent.id);
  const goals = seed.goals
    .filter((g) => g.event_id === activeEvent.id)
    .map((g) => ({ ...g, player: playerMap.get(g.player_id) }));

  return {
    events: seed.events,
    activeEvent,
    players: seed.players,
    registrations,
    matches,
    goals,
    topScorers: [],
  };
}

const EMOJI_REGEX = /\p{Extended_Pictographic}/u;

describe('UI rendering & constraints', () => {
  it('renders high-contrast active nav tab with aria-current="page" and zero emoticons', () => {
    const state = buildStateFromSeed();
    const html = renderNavbar({
      currentRoute: 'starting-xi',
      events: state.events,
      activeEvent: state.activeEvent,
      mode: 'demo',
    });

    expect(EMOJI_REGEX.test(html)).toBe(false);
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const activeLink = doc.querySelector('nav a[aria-current="page"]');
    expect(activeLink).not.toBeNull();
    expect(activeLink.className).toContain('nav-tab-active');
    expect(activeLink.textContent).toContain('Starting XI');
  });

  it('renders Starting XI with stacked jersey icon + position label and player name below', () => {
    const state = buildStateFromSeed();
    const html = renderStartingXiCard({
      activeEvent: state.activeEvent,
      registrations: state.registrations,
      selectedTeam: 'Merah',
    });

    expect(EMOJI_REGEX.test(html)).toBe(false);
    expect(html).toContain('fa-solid fa-shirt');
    expect(html).toContain('Download Line-Up (PNG)');
    expect(html).toContain('TIM Merah');
  });

  it('renders Open List registration form with datalist verification and zero emoticons', () => {
    const state = buildStateFromSeed();
    const html = renderOpenListView({ state });

    expect(EMOJI_REGEX.test(html)).toBe(false);
    expect(html).toContain('known-players-datalist');
    expect(html).toContain('player-verify-status');
  });

  it('renders Admin PIN gate and unlocked Match Timer controls without emoticons', () => {
    const state = buildStateFromSeed();
    const lockedHtml = renderAdminView({
      state,
      adminPin: '',
      adminTab: 'matches',
      swapSourceId: null,
      mode: 'demo',
    });
    expect(lockedHtml).toContain('admin-pin-input');
    expect(EMOJI_REGEX.test(lockedHtml)).toBe(false);

    const unlockedHtml = renderAdminView({
      state,
      adminPin: '1928',
      adminTab: 'matches',
      swapSourceId: null,
      mode: 'demo',
    });
    expect(EMOJI_REGEX.test(unlockedHtml)).toBe(false);
    expect(unlockedHtml).toContain('data-timer-action="start"');
    expect(unlockedHtml).toContain('data-timer-clock');
  });
});
