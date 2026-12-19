// @vitest-environment jsdom
const localStorageMock = (() => {
  let store = {};
  return {
    getItem: (key) => (Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null),
    setItem: (key, value) => {
      store[key] = String(value);
    },
    removeItem: (key) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
})();
Object.defineProperty(globalThis, 'localStorage', { value: localStorageMock, writable: true });

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  createDraftState,
  loadDraft,
  saveDraft,
  clearDraft,
  nextPick,
  confirmPick,
  undoPick,
  redrawPick,
  remainingCounts,
  isComplete,
  getPicks,
  getPending,
  currentPosition,
  totalPicks,
  storageKey,
  selectPosition,
} from '../src/lib/randomPicker.js';
import { DRAFT_ORDER, TEAMS, POSITION_TO_SLOTS } from '../src/lib/constants.js';

function makeReg(id, position, assignedTeam = null, isWl = false) {
  return {
    id,
    registered_position: position,
    assigned_team: assignedTeam,
    is_wl: isWl,
    player: { id: `p-${id}`, name: `Pemain ${id}` },
  };
}

function fullRegistrations() {
  const regs = [];
  let id = 1;
  for (const pos of DRAFT_ORDER) {
    const perTeam = POSITION_TO_SLOTS[pos].length;
    for (let t = 0; t < 3; t += 1) {
      for (let s = 0; s < perTeam; s += 1) {
        regs.push(makeReg(id, pos));
        id += 1;
      }
    }
  }
  return regs;
}

describe('randomPicker draft logic', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('excludes WL and already-assigned registrations from eligible pool', () => {
    const regs = [
      makeReg(1, 'CF', null, false),
      makeReg(2, 'CF', 'Biru', false),
      makeReg(3, 'CF', null, true),
      makeReg(4, 'CF', null, false),
    ];
    const state = createDraftState('evt-1', regs);
    const pool = state.eligibleByPosition.CF;
    expect(pool.map((r) => r.id)).toEqual([1, 4]);
  });

  it('distributes picks round-robin across 3 teams, 11 per team, 33 total', () => {
    const regs = fullRegistrations();
    const state = createDraftState('evt-1', regs);
    expect(totalPicks()).toBe(33);

    while (!isComplete(state)) {
      const pick = nextPick(state);
      expect(pick.exhausted).toBe(false);
      confirmPick(state);
    }

    const picks = getPicks(state);
    expect(picks.length).toBe(33);
    for (const team of TEAMS) {
      expect(picks.filter((p) => p.team === team).length).toBe(11);
    }
  });

  it('assigns valid slots within position category per team', () => {
    const regs = fullRegistrations();
    const state = createDraftState('evt-1', regs);
    while (!isComplete(state)) {
      const pick = nextPick(state);
      confirmPick(state);
    }
    const picks = getPicks(state);
    for (const pick of picks) {
      const allowed = POSITION_TO_SLOTS[pick.position] || [];
      expect(allowed).toContain(pick.slot);
    }
    for (const team of TEAMS) {
      const teamPicks = picks.filter((p) => p.team === team);
      const slots = teamPicks.map((p) => p.slot);
      expect(new Set(slots).size).toBe(slots.length);
    }
  });

  it('nextPick returns pending player and confirm advances position', () => {
    const regs = fullRegistrations();
    const state = createDraftState('evt-1', regs);
    const first = nextPick(state);
    expect(getPending(state)).toBe(first.player);
    expect(currentPosition(state)).toBe('CF');
    confirmPick(state);
    expect(getPending(state)).toBeNull();
    expect(currentPosition(state)).toBe('CF');
  });

  it('undoPick clears pending without advancing', () => {
    const regs = fullRegistrations();
    const state = createDraftState('evt-1', regs);
    nextPick(state);
    const idxBefore = state.positionIndex;
    undoPick(state);
    expect(getPending(state)).toBeNull();
    expect(state.positionIndex).toBe(idxBefore);
  });

  it('redrawPick replaces pending with a different player', () => {
    const regs = fullRegistrations();
    const state = createDraftState('evt-1', regs);
    const first = nextPick(state);
    const firstId = first.player.id;
    const redrawn = redrawPick(state);
    expect(redrawn.exhausted).toBe(false);
    expect(redrawn.player.id).not.toBe(firstId);
    expect(getPending(state).id).toBe(redrawn.player.id);
  });

  it('completes after 33 picks', () => {
    const regs = fullRegistrations();
    const state = createDraftState('evt-1', regs);
    expect(isComplete(state)).toBe(false);
    for (let i = 0; i < 33; i += 1) {
      nextPick(state);
      confirmPick(state);
    }
    expect(isComplete(state)).toBe(true);
    expect(nextPick(state)).toBeNull();
  });

  it('remainingCounts decrements as picks are made', () => {
    const regs = fullRegistrations();
    const state = createDraftState('evt-1', regs);
    const before = remainingCounts(state);
    expect(before.CF).toBe(3);
    expect(before.CM).toBe(9);
    nextPick(state);
    confirmPick(state);
    const after = remainingCounts(state);
    expect(after.CF).toBe(2);
  });

  it('localStorage round trip preserves state', () => {
    const regs = fullRegistrations();
    const state = createDraftState('evt-1', regs);
    nextPick(state);
    confirmPick(state);
    saveDraft('evt-1', state);
    const loaded = loadDraft('evt-1');
    expect(loaded).not.toBeNull();
    expect(loaded.positionIndex).toBe(state.positionIndex);
    expect(loaded.picks.length).toBe(1);
    expect(getPending(loaded)).toBeNull();
  });

  it('clearDraft removes localStorage entry', () => {
    const regs = fullRegistrations();
    const state = createDraftState('evt-1', regs);
    saveDraft('evt-1', state);
    expect(loadDraft('evt-1')).not.toBeNull();
    clearDraft('evt-1');
    expect(loadDraft('evt-1')).toBeNull();
  });

  it('storageKey is scoped by eventId', () => {
    expect(storageKey('evt-a')).not.toBe(storageKey('evt-b'));
  });

  it('selectPosition lets user pick any position with remaining players', () => {
    const state = createDraftState('evt-1', fullRegistrations());
    expect(selectPosition(state, 'GK')).toBe(true);
    expect(currentPosition(state)).toBe('GK');
    const pick = nextPick(state);
    expect(pick.player.position).toBe('GK');
    confirmPick(state);
    // GK masih tersisa 2 -> tetap posisi pilihan sampai habis
    expect(currentPosition(state)).toBe('GK');
    expect(selectPosition(state, 'XX')).toBe(false);
  });

  it('no position available when every player already assigned in DB (e.g. balanced shuffle)', () => {
    const regs = fullRegistrations().map((r, idx) => ({ ...r, assigned_team: TEAMS[idx % TEAMS.length] }));
    const state = createDraftState('evt-1', regs);
    const remaining = remainingCounts(state);
    for (const pos of DRAFT_ORDER) {
      expect(remaining[pos]).toBe(0);
    }
    expect(currentPosition(state)).toBeNull();
    expect(nextPick(state)).toBeNull();
  });

  it('supports 2-team and 4-team events with dynamic totals', () => {
    const regsFor = (teamCount) => {
      const regs = [];
      let id = 1;
      for (const pos of DRAFT_ORDER) {
        const perTeam = POSITION_TO_SLOTS[pos].length;
        for (let t = 0; t < teamCount; t += 1) {
          for (let s = 0; s < perTeam; s += 1) {
            regs.push(makeReg(id, pos));
            id += 1;
          }
        }
      }
      return regs;
    };

    for (const [teams, expectedTotal] of [[['Biru', 'Kuning'], 22], [['Merah', 'Biru', 'Hitam', 'Putih'], 44]]) {
      const state = createDraftState('evt-x', regsFor(teams.length), teams);
      expect(totalPicks(state)).toBe(expectedTotal);
      expect(totalPicks(teams)).toBe(expectedTotal);
      while (!isComplete(state)) {
        const pick = nextPick(state);
        expect(pick.exhausted).toBe(false);
        confirmPick(state);
      }
      const picks = getPicks(state);
      expect(picks.length).toBe(expectedTotal);
      for (const team of teams) {
        expect(picks.filter((p) => p.team === team).length).toBe(11);
      }
    }
  });
});
