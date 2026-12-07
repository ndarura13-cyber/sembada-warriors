import { describe, it, expect } from 'vitest';
import {
  generateSchedule,
  calculateStandings,
  computeMatchTimer,
  formatClock,
  formatStageLabel,
} from '../src/lib/matches.js';

describe('matches schedule, standings & timer', () => {
  it('generates 3 round-robin matches for 3-team Trofeo', () => {
    const schedule = generateSchedule(['Merah', 'Biru', 'Hitam'], 'round_robin', 15);
    expect(schedule).toHaveLength(3);
    expect(schedule.map((m) => [m.home_team, m.away_team])).toEqual([
      ['Merah', 'Biru'],
      ['Biru', 'Hitam'],
      ['Hitam', 'Merah'],
    ]);
  });

  it('generates knockout bracket (2 SF, 3rd place, Final) for 4 teams', () => {
    const schedule = generateSchedule(['Merah', 'Biru', 'Hitam', 'Putih'], 'knockout', 20);
    expect(schedule).toHaveLength(4);
    expect(schedule.map((m) => m.stage)).toEqual(['semifinal', 'semifinal', 'third_place', 'final']);
  });

  it('computes mini standings sorted by points, goal difference, goals for', () => {
    const teams = ['Merah', 'Biru', 'Hitam'];
    const matches = [
      { home_team: 'Merah', away_team: 'Biru', home_score: 2, away_score: 1, status: 'finished' },
      { home_team: 'Biru', away_team: 'Hitam', home_score: 3, away_score: 0, status: 'finished' },
      { home_team: 'Hitam', away_team: 'Merah', home_score: 0, away_score: 0, status: 'scheduled' },
    ];
    const table = calculateStandings(teams, matches);
    expect(table[0]).toMatchObject({ team: 'Biru', played: 2, won: 1, lost: 1, gf: 4, ga: 2, gd: 2, points: 3 });
    expect(table[1]).toMatchObject({ team: 'Merah', played: 1, won: 1, gd: 1, points: 3 });
    expect(table[2]).toMatchObject({ team: 'Hitam', played: 1, lost: 1, points: 0 });
  });

  it('computes elapsed and remaining match timer seconds and formats MM:SS', () => {
    const now = new Date('2026-12-03T10:10:00Z').getTime();
    const match = {
      duration_minutes: 15,
      timer_elapsed_seconds: 120,
      timer_running: true,
      timer_started_at: '2026-12-03T10:08:30Z',
    };
    const timer = computeMatchTimer(match, now);
    expect(timer.elapsedSeconds).toBe(210);
    expect(timer.remainingSeconds).toBe(690);
    expect(timer.isOvertime).toBe(false);
    expect(formatClock(timer.elapsedSeconds)).toBe('03:30');
    expect(formatClock(timer.remainingSeconds)).toBe('11:30');
  });

  it('formats match stage keys as Indonesian labels', () => {
    expect(formatStageLabel('group')).toBe('Grup');
    expect(formatStageLabel('semifinal')).toBe('Semifinal');
    expect(formatStageLabel('third_place')).toBe('Perebutan Juara 3');
    expect(formatStageLabel('final')).toBe('Final');
    expect(formatStageLabel('golden_goal')).toBe('golden goal');
  });
});
