/**
 * Generates match fixtures based on team count and format (round_robin or knockout).
 */
export function generateSchedule(activeJerseys = [], matchFormat = 'round_robin', durationMinutes = 15) {
  const teams = activeJerseys.filter(Boolean);
  if (teams.length < 2) return [];

  const base = (order, stage, home, away) => ({
    match_order: order,
    stage,
    home_team: home,
    away_team: away,
    home_score: 0,
    away_score: 0,
    status: 'scheduled',
    duration_minutes: durationMinutes,
    timer_elapsed_seconds: 0,
    timer_started_at: null,
    timer_running: false,
  });

  if (matchFormat === 'knockout' && teams.length === 4) {
    return [
      base(1, 'semifinal', teams[0], teams[1]),
      base(2, 'semifinal', teams[2], teams[3]),
      base(3, 'third_place', 'Kalah SF 1', 'Kalah SF 2'),
      base(4, 'final', 'Pemenang SF 1', 'Pemenang SF 2'),
    ];
  }

  if (teams.length === 3) {
    return [
      base(1, 'group', teams[0], teams[1]),
      base(2, 'group', teams[1], teams[2]),
      base(3, 'group', teams[2], teams[0]),
    ];
  }

  const matches = [];
  let order = 1;
  for (let i = 0; i < teams.length; i += 1) {
    for (let j = i + 1; j < teams.length; j += 1) {
      matches.push(base(order, 'group', teams[i], teams[j]));
      order += 1;
    }
  }
  return matches;
}

const STAGE_LABELS = {
  group: 'Grup',
  semifinal: 'Semifinal',
  third_place: 'Perebutan Juara 3',
  final: 'Final',
};

/** Human-readable Indonesian label for a match stage key. */
export function formatStageLabel(stage) {
  return STAGE_LABELS[stage] || String(stage || '').replaceAll('_', ' ');
}

/**
 * Computes mini standings table from finished/live matches.
 */
export function calculateStandings(activeJerseys = [], matches = []) {
  const rows = new Map(
    activeJerseys.map((team) => [
      team,
      { team, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, gd: 0, points: 0 },
    ])
  );

  for (const m of matches) {
    if (m.status === 'scheduled') continue;
    const home = rows.get(m.home_team);
    const away = rows.get(m.away_team);
    if (!home || !away) continue;

    const hs = Number(m.home_score || 0);
    const as = Number(m.away_score || 0);

    home.played += 1;
    away.played += 1;
    home.gf += hs;
    home.ga += as;
    away.gf += as;
    away.ga += hs;

    if (hs > as) {
      home.won += 1;
      home.points += 3;
      away.lost += 1;
    } else if (hs < as) {
      away.won += 1;
      away.points += 3;
      home.lost += 1;
    } else {
      home.drawn += 1;
      away.drawn += 1;
      home.points += 1;
      away.points += 1;
    }
  }

  return Array.from(rows.values())
    .map((r) => ({ ...r, gd: r.gf - r.ga }))
    .sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf || a.team.localeCompare(b.team));
}

/**
 * Computes live elapsed and remaining seconds for a match timer.
 */
export function computeMatchTimer(match, nowMs = Date.now()) {
  const durationSeconds = Math.max(1, Number(match?.duration_minutes || 15)) * 60;
  let elapsed = Math.max(0, Number(match?.timer_elapsed_seconds || 0));

  if (match?.timer_running && match?.timer_started_at) {
    const startedMs = new Date(match.timer_started_at).getTime();
    if (!Number.isNaN(startedMs)) {
      elapsed += Math.max(0, Math.floor((nowMs - startedMs) / 1000));
    }
  }

  const remainingSeconds = Math.max(0, durationSeconds - elapsed);
  const isOvertime = elapsed > durationSeconds;

  return {
    durationSeconds,
    elapsedSeconds: elapsed,
    remainingSeconds,
    isOvertime,
  };
}

export function formatClock(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds || 0)));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
