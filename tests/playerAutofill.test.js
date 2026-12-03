import { describe, it, expect } from 'vitest';
import {
  savePlayerProfile,
  loadPlayerProfile,
  findPlayerMatch,
} from '../src/lib/playerAutofill.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
}

describe('playerAutofill & database name verification', () => {
  it('saves and loads last player profile from storage', () => {
    const storage = createMemoryStorage();
    savePlayerProfile({ name: 'Adit', position: 'WF' }, storage);
    expect(loadPlayerProfile(storage)).toEqual({ name: 'Adit', position: 'WF' });
  });

  it('verifies entered player name against existing database players', () => {
    const dbPlayers = [
      { id: '1', name: 'Adit Pratama', primary_position: 'WF' },
      { id: '2', name: 'Reza', primary_position: 'CM' },
    ];

    const exact = findPlayerMatch(' reza ', dbPlayers);
    expect(exact.exactMatch?.name).toBe('Reza');
    expect(exact.suggestions).toHaveLength(1);

    const partial = findPlayerMatch('Adit', dbPlayers);
    expect(partial.exactMatch).toBeNull();
    expect(partial.suggestions.map((p) => p.name)).toEqual(['Adit Pratama']);
  });
});
