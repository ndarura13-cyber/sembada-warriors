const STORAGE_KEY = 'sembada_warrior_player_profile_v1';

/**
 * Persists the player's last used name and position to localStorage.
 */
export function savePlayerProfile(profile, storage = globalThis?.localStorage) {
  if (!storage || !profile?.name) return;
  try {
    const payload = {
      name: String(profile.name).trim(),
      position: profile.position || 'CM',
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota/privacy errors gracefully.
  }
}

/**
 * Loads previously saved player name & position from localStorage.
 */
export function loadPlayerProfile(storage = globalThis?.localStorage) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.name !== 'string') return null;
    return { name: parsed.name, position: parsed.position || 'CM' };
  } catch {
    return null;
  }
}

/**
 * Checks user input against known players from the database to prevent duplicates
 * and return autocomplete suggestions.
 */
export function findPlayerMatch(queryName = '', dbPlayers = []) {
  const clean = String(queryName).trim().replace(/\s+/g, ' ').toLowerCase();
  if (!clean) {
    return { exactMatch: null, suggestions: dbPlayers.slice(0, 8) };
  }

  const exactMatch =
    dbPlayers.find((p) => String(p.name || '').trim().toLowerCase() === clean) || null;

  const suggestions = dbPlayers
    .filter((p) => String(p.name || '').toLowerCase().includes(clean))
    .slice(0, 8);

  return { exactMatch, suggestions };
}
