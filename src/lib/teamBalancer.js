import { POSITIONS, POSITION_TO_SLOTS } from './constants.js';

function shuffleArray(items, rng = Math.random) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Distributes active (non-WL) registrations evenly by position across active jersey teams
 * and assigns each player a 4-3-3 pitch_slot within their team.
 */
export function assignBalancedTeams(registrations = [], activeJerseys = [], rng = Math.random) {
  if (!activeJerseys.length) return [];

  const activeRegs = registrations.filter((r) => !r.is_wl);
  const teamSlotOffsets = new Map(activeJerseys.map((jersey) => [jersey, {}]));
  const assignments = [];

  for (const pos of POSITIONS) {
    const pool = shuffleArray(
      activeRegs.filter((r) => r.registered_position === pos),
      rng
    );
    const availableSlots = POSITION_TO_SLOTS[pos] || [];
    const rotatedStart = Math.floor(rng() * activeJerseys.length);

    pool.forEach((reg, idx) => {
      const team = activeJerseys[(rotatedStart + idx) % activeJerseys.length];
      const offsets = teamSlotOffsets.get(team);
      const slotIdx = offsets[pos] || 0;
      const pitchSlot = availableSlots[slotIdx] || null;
      offsets[pos] = slotIdx + 1;

      assignments.push({
        ...reg,
        assigned_team: team,
        pitch_slot: pitchSlot,
      });
    });
  }

  return assignments;
}

/**
 * Swaps assigned_team and pitch_slot between two registrations by ID.
 */
export function swapPlayerSlots(registrations = [], regIdA, regIdB) {
  const itemA = registrations.find((r) => r.id === regIdA);
  const itemB = registrations.find((r) => r.id === regIdB);
  if (!itemA || !itemB || regIdA === regIdB) return registrations;

  return registrations.map((reg) => {
    if (reg.id === regIdA) {
      return { ...reg, assigned_team: itemB.assigned_team, pitch_slot: itemB.pitch_slot };
    }
    if (reg.id === regIdB) {
      return { ...reg, assigned_team: itemA.assigned_team, pitch_slot: itemA.pitch_slot };
    }
    return reg;
  });
}
