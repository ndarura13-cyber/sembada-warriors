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
