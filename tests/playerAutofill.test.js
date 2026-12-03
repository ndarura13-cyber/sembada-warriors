import { describe, it, expect } from 'vitest';
import { findPlayerMatch } from '../src/lib/playerAutofill.js';

describe('database player name verification', () => {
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
