import { assignBalancedTeams } from '../lib/teamBalancer.js';
import { generateSchedule } from '../lib/matches.js';

export function createDemoSeed() {
  const eventId = 'evt-sembada-15';
  const event = {
    id: eventId,
    title: 'Sembada Warrior #15',
    event_date: '2026-12-06',
    venue: 'Stadion Mini Maguwoharjo',
    team_count: 3,
    active_jerseys: ['Merah', 'Biru', 'Hitam'],
    match_format: 'round_robin',
    status: 'open',
    created_at: '2026-12-01T07:00:00Z',
  };

  const samplePlayers = [
    ['Dimas', 'GK'], ['Bagas', 'GK'], ['Ilham', 'GK'],
    ['Raka', 'CB'], ['Bima', 'CB'], ['Yudha', 'CB'], ['Arif', 'CB'], ['Hendra', 'CB'], ['Fajar', 'CB'],
    ['Ryan', 'WB'], ['Kabadan', 'WB'], ['Dika', 'WB'], ['Yoga', 'WB'], ['Taufik', 'WB'], ['Nando', 'WB'],
    ['Reza', 'CM'], ['Fikri', 'CM'], ['Bayu', 'CM'], ['Satria', 'CM'], ['Alif', 'CM'],
    ['Rizky', 'CM'], ['Galih', 'CM'], ['Danu', 'CM'], ['Hafiz', 'CM'],
    ['Adit', 'WF'], ['Farhan', 'WF'], ['Iqbal', 'WF'], ['Vino', 'WF'], ['Rendi', 'WF'], ['Surya', 'WF'],
    ['Aldi', 'CF'], ['Damar', 'CF'], ['Naufal', 'CF'],
    ['Roni', 'CM'], ['Wahyu', 'WF'],
  ];

  const players = samplePlayers.map(([name, pos], idx) => ({
    id: `pl-${idx + 1}`,
    name,
    primary_position: pos,
    created_at: '2026-01-10T08:00:00Z',
  }));

  const baseTime = new Date('2026-12-02T09:00:00Z').getTime();
  const rawRegs = players.map((p, idx) => {
    const isWl = idx >= 33;
    const isPaid = idx < 25 || idx === 33;
    const amount = p.primary_position === 'GK' ? 0 : 50000;
    return {
      id: `reg-${idx + 1}`,
      event_id: eventId,
      player_id: p.id,
      registered_position: p.primary_position,
      is_wl: isWl,
      assigned_team: null,
      pitch_slot: null,
      payment_status: isPaid,
      payment_amount: isPaid ? amount : 0,
      paid_at: isPaid ? '2026-12-02T12:00:00Z' : null,
      registered_at: new Date(baseTime + idx * 60000).toISOString(),
    };
  });

  // Deterministic assignment for initial preview
  let seedVal = 17;
  const deterministicRng = () => {
    seedVal = (seedVal * 9301 + 49297) % 233280;
    return seedVal / 233280;
  };
  const assignedActive = assignBalancedTeams(rawRegs, event.active_jerseys, deterministicRng);
  const assignedMap = new Map(assignedActive.map((r) => [r.id, r]));
  const registrations = rawRegs.map((r) => assignedMap.get(r.id) || r);

  const matches = generateSchedule(event.active_jerseys, event.match_format, 15).map((m, i) => ({
    ...m,
    id: `match-${i + 1}`,
    event_id: eventId,
    home_score: i === 0 ? 2 : 0,
    away_score: i === 0 ? 1 : 0,
    status: i === 0 ? 'finished' : i === 1 ? 'live' : 'scheduled',
    timer_elapsed_seconds: i === 0 ? 900 : i === 1 ? 340 : 0,
    timer_running: false,
    timer_started_at: null,
  }));

  // Seed historical goals in 2026 so Top Skor 2026 reflects realistic leaderboard
  const pastEvent = {
    id: 'evt-sembada-14',
    title: 'Sembada Warrior #14',
    event_date: '2026-11-22',
    venue: 'Stadion Mini Maguwoharjo',
    team_count: 3,
    active_jerseys: ['Merah', 'Biru', 'Hitam'],
    match_format: 'round_robin',
    status: 'finished',
    created_at: '2026-11-15T07:00:00Z',
  };

  const goals = [];
  let gIdx = 1;
  const addGoals = (playerId, team, count, evtId, matchId) => {
    for (let i = 0; i < count; i += 1) {
      goals.push({
        id: `goal-${gIdx++}`,
        match_id: matchId,
        event_id: evtId,
        player_id: playerId,
        team_name: team,
        is_own_goal: false,
        created_at: '2026-11-22T17:00:00Z',
      });
    }
  };

  // Adit (pl-25) = 12 goals, Reza (pl-16) = 9 goals, Aldi (pl-31) = 7 goals, Farhan (pl-26) = 5 goals
  addGoals('pl-25', 'Merah', 10, pastEvent.id, 'past-m1');
  addGoals('pl-25', 'Merah', 2, eventId, 'match-1');
  addGoals('pl-16', 'Biru', 8, pastEvent.id, 'past-m1');
  addGoals('pl-16', 'Biru', 1, eventId, 'match-1');
  addGoals('pl-31', 'Hitam', 7, pastEvent.id, 'past-m2');
  addGoals('pl-26', 'Merah', 5, pastEvent.id, 'past-m2');

  return {
    adminPin: '1928',
    events: [event, pastEvent],
    players,
    registrations,
    matches,
    goals,
  };
}
