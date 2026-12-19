import { DRAFT_ORDER, TEAMS, POSITION_TO_SLOTS } from './constants.js';

const STORAGE_PREFIX = 'sembada_picker_draft_v1';
const POSITION_PER_TEAM = {};
for (const pos of DRAFT_ORDER) {
  POSITION_PER_TEAM[pos] = POSITION_TO_SLOTS[pos] ? POSITION_TO_SLOTS[pos].length : 0;
}

// Urutan draft acuan (urutan tombol posisi). Pengundian tidak lagi terkunci
// urutan ini: pengguna boleh memilih posisi mana pun yang masih tersisa.
export const DRAFT_SEQUENCE = DRAFT_ORDER.flatMap((pos) =>
  Array.from({ length: POSITION_PER_TEAM[pos] * TEAMS.length }, () => pos),
);

export function storageKey(eventId) {
  return `${STORAGE_PREFIX}:${eventId}`;
}

function normalizeTeams(teams) {
  const list = Array.isArray(teams) ? teams.filter(Boolean) : [];
  return list.length ? list : [...TEAMS];
}

export function createDraftState(eventId, registrations, teams) {
  const eligibleByPosition = {};
  for (const pos of DRAFT_ORDER) {
    eligibleByPosition[pos] = (registrations || [])
      .filter((r) => r.registered_position === pos && !r.is_wl && !r.assigned_team)
      .slice();
  }

  const teamPickCount = {};
  const slotCursor = {};
  for (const pos of DRAFT_ORDER) {
    teamPickCount[pos] = 0;
  }
  for (const team of normalizeTeams(teams)) {
    slotCursor[team] = {};
    for (const pos of DRAFT_ORDER) {
      slotCursor[team][pos] = 0;
    }
  }

  return {
    eventId,
    teams: normalizeTeams(teams),
    selectedPosition: null,
    // positionIndex dipertahankan sebagai cermin jumlah pick terkonfirmasi
    // (kompatibilitas draft tersimpan lama); progresi posisi tidak lagi darinya.
    positionIndex: 0,
    picks: [],
    pending: null,
    eligibleByPosition,
    teamPickCount,
    slotCursor,
    completed: false,
  };
}

export function loadDraft(eventId) {
  try {
    const raw = localStorage.getItem(storageKey(eventId));
    if (!raw) return null;
    const state = JSON.parse(raw);
    if (!state || !Array.isArray(state.picks)) return null;
    state.teams = normalizeTeams(state.teams);
    state.selectedPosition = state.selectedPosition || null;
    state.eligibleByPosition = state.eligibleByPosition || {};
    state.pending = state.pending || null;
    state.completed = Boolean(state.completed);
    return state;
  } catch {
    return null;
  }
}

export function saveDraft(eventId, state) {
  try {
    localStorage.setItem(storageKey(eventId), JSON.stringify(state));
  } catch {}
}

export function clearDraft(eventId) {
  try {
    localStorage.removeItem(storageKey(eventId));
  } catch {}
}

export function totalPicks(teamsOrState) {
  const teams = Array.isArray(teamsOrState)
    ? teamsOrState
    : teamsOrState?.teams || TEAMS;
  const slotsPerTeam = DRAFT_ORDER.reduce((sum, pos) => sum + (POSITION_PER_TEAM[pos] || 0), 0);
  return slotsPerTeam * teams.length;
}

function confirmedForPosition(state, position) {
  return state.picks.filter((p) => p.position === position);
}

export function remainingCounts(state) {
  const teams = normalizeTeams(state.teams);
  const counts = {};
  for (const pos of DRAFT_ORDER) {
    const picked = confirmedForPosition(state, pos).length;
    const pending = state.pending && state.pending.position === pos ? 1 : 0;
    const quotaLeft = Math.max(0, teams.length * (POSITION_PER_TEAM[pos] || 0) - picked - pending);
    // Pemain yang benar-benar bisa diundi: pool eligible (belum assigned di DB,
    // bukan WL) dikurangi yang sudah ter-pick lokal. Posisi yang semua
    // pemainnya sudah terpasang (mis. lewat Acak Tim Berimbang) = 0.
    const pickedIds = new Set(state.picks.map((p) => p.id));
    const poolLeft = (state.eligibleByPosition[pos] || []).filter((r) => !pickedIds.has(r.id)).length - pending;
    counts[pos] = Math.max(0, Math.min(quotaLeft, poolLeft));
  }
  return counts;
}

export function currentPosition(state) {
  if (isComplete(state)) return null;
  const remaining = remainingCounts(state);
  if (state.selectedPosition && remaining[state.selectedPosition] > 0) {
    return state.selectedPosition;
  }
  return DRAFT_ORDER.find((pos) => remaining[pos] > 0) || null;
}

export function selectPosition(state, position) {
  if (!DRAFT_ORDER.includes(position)) return false;
  if (remainingCounts(state)[position] <= 0) return false;
  state.selectedPosition = position;
  state.pending = null;
  return true;
}

// Tim tujuan pick berikutnya: round-robin per posisi berdasarkan pick terkonfirmasi.
function teamForNextPick(state, position) {
  const teams = normalizeTeams(state.teams);
  return teams[confirmedForPosition(state, position).length % teams.length];
}

// Slot deterministik: slot ke-n yang belum terpakai untuk (tim, posisi).
function slotForNextPick(state, team, position) {
  const slots = POSITION_TO_SLOTS[position] || [];
  if (!slots.length) return null;
  const taken = state.picks.filter((p) => p.team === team && p.position === position).length;
  return slots[taken % slots.length];
}

function makePending(state, position, team, player) {
  return {
    id: player.id,
    position,
    team,
    playerName: player.player?.name || player.name || 'Pemain',
    slot: slotForNextPick(state, team, position),
  };
}

function availableFor(state, position, excludeId = null) {
  const pool = state.eligibleByPosition[position] || [];
  const used = new Set(state.picks.map((p) => p.id));
  if (excludeId != null) used.add(excludeId);
  return pool.filter((r) => !used.has(r.id));
}

function randomFrom(items) {
  return items[Math.floor(Math.random() * items.length)];
}

export function nextPick(state) {
  if (isComplete(state)) {
    state.completed = true;
    return null;
  }
  const position = currentPosition(state);
  if (!position) {
    state.completed = true;
    return null;
  }

  const team = teamForNextPick(state, position);
  const available = availableFor(state, position, state.pending?.id ?? null);

  if (available.length === 0) {
    return { position, team, player: null, exhausted: true };
  }

  state.pending = makePending(state, position, team, randomFrom(available));
  return { position, team, player: state.pending, exhausted: false };
}

export function confirmPick(state) {
  if (!state.pending) return false;
  const position = state.pending.position;
  state.picks.push({ ...state.pending });
  state.pending = null;
  state.teamPickCount[position] = (state.teamPickCount[position] || 0) + 1;
  state.positionIndex = state.picks.length;
  if (state.selectedPosition && remainingCounts(state)[state.selectedPosition] <= 0) {
    state.selectedPosition = null;
  }
  if (state.picks.length >= totalPicks(state)) {
    state.completed = true;
  }
  return true;
}

export function undoPick(state) {
  if (!state.pending) return false;
  state.pending = null;
  return true;
}

export function redrawPick(state) {
  if (!state.pending) return null;
  const { position, team } = state.pending;
  const available = availableFor(state, position, state.pending.id);
  if (available.length === 0) {
    state.pending = null;
    return { position, team, player: null, exhausted: true };
  }
  // Slot tetap sama: slotForNextPick hanya menghitung pick terkonfirmasi.
  state.pending = makePending(state, position, team, randomFrom(available));
  return { position, team, player: state.pending, exhausted: false };
}

export function isComplete(state) {
  return Boolean(state.completed) || state.picks.length >= totalPicks(state);
}

export function getPicks(state) {
  return state.picks;
}

export function getPending(state) {
  return state.pending;
}
