import { describe, it, expect } from 'vitest';
import { assignBalancedTeams, swapPlayerSlots, wouldCreateCaptainConflict } from '../src/lib/teamBalancer.js';
import { PITCH_SLOTS, POSITION_TO_SLOTS } from '../src/lib/constants.js';

function buildFullRegistrations(teamCount) {
  const counts = { GK: 1, CB: 2, WB: 2, CM: 3, WF: 2, CF: 1 };
  const regs = [];
  let idx = 1;
  for (const [pos, perTeam] of Object.entries(counts)) {
    for (let i = 0; i < perTeam * teamCount; i += 1) {
      regs.push({
        id: `reg-${idx}`,
        player_id: `p-${idx}`,
        registered_position: pos,
        is_wl: false,
      });
      idx += 1;
    }
  }
  return regs;
}

describe('teamBalancer', () => {
  it('distributes all 33 active players evenly across 3 jersey teams with unique 4-3-3 pitch slots', () => {
    const regs = buildFullRegistrations(3);
    const jerseys = ['Merah', 'Biru', 'Hitam'];
    const assigned = assignBalancedTeams(regs, jerseys, () => 0.42);

    expect(assigned).toHaveLength(33);
    for (const jersey of jerseys) {
      const teamPlayers = assigned.filter((r) => r.assigned_team === jersey);
      expect(teamPlayers).toHaveLength(11);
      const slots = new Set(teamPlayers.map((r) => r.pitch_slot));
      expect(slots.size).toBe(11);
      for (const slot of PITCH_SLOTS) {
        expect(slots.has(slot)).toBe(true);
      }
      for (const reg of teamPlayers) {
        expect(POSITION_TO_SLOTS[reg.registered_position]).toContain(reg.pitch_slot);
      }
    }
  });

  it('ignores waiting list players when assigning teams', () => {
    const regs = [
      ...buildFullRegistrations(2),
      { id: 'wl-1', player_id: 'p-wl', registered_position: 'CM', is_wl: true },
    ];
    const assigned = assignBalancedTeams(regs, ['Merah', 'Putih']);
    expect(assigned.find((r) => r.id === 'wl-1')).toBeUndefined();
    expect(assigned).toHaveLength(22);
  });

  it('swaps two players assigned_team and pitch_slot cleanly', () => {
    const regs = [
      { id: 'a', registered_position: 'CM', assigned_team: 'Merah', pitch_slot: 'CM_L' },
      { id: 'b', registered_position: 'CM', assigned_team: 'Biru', pitch_slot: 'CM_R' },
    ];
    const swapped = swapPlayerSlots(regs, 'a', 'b');
    expect(swapped.find((r) => r.id === 'a')).toMatchObject({ assigned_team: 'Biru', pitch_slot: 'CM_R' });
    expect(swapped.find((r) => r.id === 'b')).toMatchObject({ assigned_team: 'Merah', pitch_slot: 'CM_L' });
  });

  it('locks position to registration: refuses swaps between different registered positions', () => {
    const regs = [
      { id: 'gk', registered_position: 'GK', assigned_team: 'Merah', pitch_slot: 'GK' },
      { id: 'wf', registered_position: 'WF', assigned_team: 'Biru', pitch_slot: 'WF_L' },
    ];
    const swapped = swapPlayerSlots(regs, 'gk', 'wf');
    expect(swapped).toEqual(regs);
  });

  it('detects captain conflicts after a swap, but allows captains exchanging teams', () => {
    const regs = [
      { id: 'a', registered_position: 'CM', assigned_team: 'Merah', pitch_slot: 'CM_L', is_captain: true },
      { id: 'b', registered_position: 'CM', assigned_team: 'Biru', pitch_slot: 'CM_R', is_captain: false },
      { id: 'c', registered_position: 'CM', assigned_team: 'Biru', pitch_slot: 'CM_C', is_captain: true },
    ];
    // a (kapten Merah) bertukar dengan b (non-kapten Biru) -> Biru punya a + c.
    expect(wouldCreateCaptainConflict(regs, 'a', 'b')).toBe(true);
    // a bertukar dengan c (kapten Biru) -> masing-masing tetap satu-satunya kapten di tim barunya.
    expect(wouldCreateCaptainConflict(regs, 'a', 'c')).toBe(false);
  });
});
