import { createClient } from '@supabase/supabase-js';
import { createDemoSeed } from './demoSeed.js';
import { getPositionQuotas, splitRegistrations } from '../lib/quota.js';
import { computeMatchTimer } from '../lib/matches.js';

const DEMO_STORAGE_KEY = 'sembada_warrior_demo_db_v1';

const SUPABASE_URL = import.meta.env?.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = import.meta.env?.VITE_SUPABASE_ANON_KEY || '';

const isSupabaseConfigured =
  Boolean(SUPABASE_URL) &&
  Boolean(SUPABASE_ANON_KEY) &&
  !SUPABASE_URL.includes('your-project-id') &&
  !SUPABASE_ANON_KEY.includes('your-supabase-anon-key');

const supabase = isSupabaseConfigured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

function readDemoDb() {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  const seed = createDemoSeed();
  writeDemoDb(seed);
  return seed;
}

function writeDemoDb(db) {
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(db));
  } catch {
    // ignore
  }
}

function computeDemoTopScorers(db) {
  const eventMap = new Map(db.events.map((e) => [e.id, e]));
  const playerMap = new Map(db.players.map((p) => [p.id, p]));
  const grouped = new Map();

  for (const g of db.goals) {
    if (g.is_own_goal) continue;
    const evt = eventMap.get(g.event_id);
    const player = playerMap.get(g.player_id);
    if (!evt || !player) continue;

    const year = new Date(evt.event_date).getFullYear();
    const key = `${year}:${player.id}`;
    if (!grouped.has(key)) {
      grouped.set(key, {
        season_year: year,
        player_id: player.id,
        player_name: player.name,
        primary_position: player.primary_position,
        total_goals: 0,
        eventIds: new Set(),
      });
    }
    const entry = grouped.get(key);
    entry.total_goals += 1;
    entry.eventIds.add(evt.id);
  }

  return Array.from(grouped.values())
    .map(({ eventIds, ...rest }) => ({
      ...rest,
      events_played_with_goals: eventIds.size,
    }))
    .sort(
      (a, b) =>
        b.season_year - a.season_year ||
        b.total_goals - a.total_goals ||
        a.player_name.localeCompare(b.player_name)
    );
}

export const dataService = {
  mode: isSupabaseConfigured ? 'supabase' : 'demo',

  async fetchAppState(selectedEventId = null) {
    if (!supabase) {
      const db = readDemoDb();
      const events = [...db.events].sort(
        (a, b) => new Date(b.event_date) - new Date(a.event_date)
      );
      const activeEvent =
        events.find((e) => e.id === selectedEventId) ||
        events.find((e) => e.status !== 'finished') ||
        events[0] ||
        null;

      const playerMap = new Map(db.players.map((p) => [p.id, p]));
      const registrations = activeEvent
        ? db.registrations
            .filter((r) => r.event_id === activeEvent.id)
            .map((r) => ({ ...r, player: playerMap.get(r.player_id) || null }))
        : [];
      const matches = activeEvent
        ? db.matches
            .filter((m) => m.event_id === activeEvent.id)
            .sort((a, b) => a.match_order - b.match_order)
        : [];
      const goals = activeEvent
        ? db.goals
            .filter((g) => g.event_id === activeEvent.id)
            .map((g) => ({ ...g, player: playerMap.get(g.player_id) || null }))
        : [];

      return {
        events,
        activeEvent,
        players: [...db.players].sort((a, b) => a.name.localeCompare(b.name)),
        registrations,
        matches,
        goals,
        topScorers: computeDemoTopScorers(db),
      };
    }

    const [eventsRes, playersRes, topScorersRes] = await Promise.all([
      supabase.from('events').select('*').order('event_date', { ascending: false }),
      supabase.from('players').select('*').order('name', { ascending: true }),
      supabase.from('annual_top_scorers').select('*'),
    ]);

    if (eventsRes.error) throw eventsRes.error;
    if (playersRes.error) throw playersRes.error;
    if (topScorersRes.error) throw topScorersRes.error;

    const events = eventsRes.data || [];
    const activeEvent =
      events.find((e) => e.id === selectedEventId) ||
      events.find((e) => e.status !== 'finished') ||
      events[0] ||
      null;

    let registrations = [];
    let matches = [];
    let goals = [];

    if (activeEvent) {
      const [regRes, matchRes, goalRes] = await Promise.all([
        supabase
          .from('event_registrations')
          .select('*, player:players(*)')
          .eq('event_id', activeEvent.id)
          .order('registered_at', { ascending: true }),
        supabase
          .from('matches')
          .select('*')
          .eq('event_id', activeEvent.id)
          .order('match_order', { ascending: true }),
        supabase
          .from('goals')
          .select('*, player:players(*)')
          .eq('event_id', activeEvent.id)
          .order('created_at', { ascending: true }),
      ]);

      if (regRes.error) throw regRes.error;
      if (matchRes.error) throw matchRes.error;
      if (goalRes.error) throw goalRes.error;

      registrations = regRes.data || [];
      matches = matchRes.data || [];
      goals = goalRes.data || [];
    }

    return {
      events,
      activeEvent,
      players: playersRes.data || [],
      registrations,
      matches,
      goals,
      topScorers: topScorersRes.data || [],
    };
  },

  subscribeRealtime(onChange) {
    if (!supabase) return () => {};
    const channel = supabase
      .channel('sembada-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'event_registrations' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'matches' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'goals' }, onChange)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },

  async registerPlayer(eventId, playerName, position) {
    if (!supabase) {
      const db = readDemoDb();
      const cleanName = String(playerName).trim().replace(/\s+/g, ' ');
      if (cleanName.length < 2) throw new Error('Nama pemain minimal 2 karakter');

      const event = db.events.find((e) => e.id === eventId);
      if (!event) throw new Error('Event tidak ditemukan');
      if (event.status !== 'open') throw new Error('Pendaftaran untuk event ini sudah ditutup');

      let player = db.players.find((p) => p.name.toLowerCase() === cleanName.toLowerCase());
      if (!player) {
        player = {
          id: `pl-${Date.now()}`,
          name: cleanName,
          primary_position: position,
          created_at: new Date().toISOString(),
        };
        db.players.push(player);
      }

      if (db.registrations.some((r) => r.event_id === eventId && r.player_id === player.id)) {
        throw new Error(`Pemain "${player.name}" sudah terdaftar di event ini`);
      }

      const eventRegs = db.registrations.filter((r) => r.event_id === eventId);
      const { countsByPosition } = splitRegistrations(eventRegs);
      const quotas = getPositionQuotas(event.team_count);
      const isWl = (countsByPosition[position] || 0) >= (quotas[position] || 0);

      const reg = {
        id: `reg-${Date.now()}`,
        event_id: eventId,
        player_id: player.id,
        registered_position: position,
        is_wl: isWl,
        assigned_team: null,
        pitch_slot: null,
        payment_status: false,
        payment_amount: 0,
        paid_at: null,
        registered_at: new Date().toISOString(),
      };
      db.registrations.push(reg);
      writeDemoDb(db);
      return { registration: reg, player };
    }

    const { data, error } = await supabase.rpc('register_player_to_event', {
      p_event_id: eventId,
      p_player_name: playerName,
      p_position: position,
    });
    if (error) throw new Error(error.message);
    return data;
  },

  async verifyAdminPin(pin) {
    if (!supabase) {
      const db = readDemoDb();
      return pin === db.adminPin;
    }
    const { data, error } = await supabase.rpc('verify_admin_pin', { p_pin: pin });
    if (error) throw new Error(error.message);
    return Boolean(data);
  },

  async upsertEvent(pin, payload) {
    if (!supabase) {
      const db = readDemoDb();
      if (pin !== db.adminPin) throw new Error('PIN Admin tidak valid');
      if (payload.active_jerseys.length !== Number(payload.team_count)) {
        throw new Error('Jumlah warna jersey aktif harus sama dengan jumlah tim');
      }

      if (payload.id) {
        db.events = db.events.map((e) => (e.id === payload.id ? { ...e, ...payload } : e));
      } else {
        db.events.unshift({
          ...payload,
          id: `evt-${Date.now()}`,
          created_at: new Date().toISOString(),
        });
      }
      writeDemoDb(db);
      return true;
    }

    const { error } = await supabase.rpc('admin_upsert_event', {
      p_pin: pin,
      p_event_id: payload.id || null,
      p_title: payload.title,
      p_event_date: payload.event_date,
      p_venue: payload.venue,
      p_team_count: payload.team_count,
      p_active_jerseys: payload.active_jerseys,
      p_match_format: payload.match_format,
      p_status: payload.status,
    });
    if (error) throw new Error(error.message);
    return true;
  },

  async updatePayment(pin, regId, paymentStatus, paymentAmount) {
    if (!supabase) {
      const db = readDemoDb();
      if (pin !== db.adminPin) throw new Error('PIN Admin tidak valid');
      db.registrations = db.registrations.map((r) =>
        r.id === regId
          ? {
              ...r,
              payment_status: Boolean(paymentStatus),
              payment_amount: Math.max(0, Number(paymentAmount || 0)),
              paid_at: paymentStatus ? r.paid_at || new Date().toISOString() : null,
            }
          : r
      );
      writeDemoDb(db);
      return true;
    }

    const { error } = await supabase.rpc('admin_update_payment', {
      p_pin: pin,
      p_registration_id: regId,
      p_payment_status: paymentStatus,
      p_payment_amount: paymentAmount,
    });
    if (error) throw new Error(error.message);
    return true;
  },

  async promoteWl(pin, regId) {
    if (!supabase) {
      const db = readDemoDb();
      if (pin !== db.adminPin) throw new Error('PIN Admin tidak valid');
      const target = db.registrations.find((r) => r.id === regId);
      if (!target) throw new Error('Data pendaftar tidak ditemukan');
      const event = db.events.find((e) => e.id === target.event_id);
      const eventRegs = db.registrations.filter((r) => r.event_id === target.event_id);
      const { countsByPosition } = splitRegistrations(eventRegs);
      const quotas = getPositionQuotas(event.team_count);
      if ((countsByPosition[target.registered_position] || 0) >= quotas[target.registered_position]) {
        throw new Error(`Kuota posisi ${target.registered_position} sudah penuh`);
      }
      db.registrations = db.registrations.map((r) => (r.id === regId ? { ...r, is_wl: false } : r));
      writeDemoDb(db);
      return true;
    }

    const { error } = await supabase.rpc('admin_promote_wl', {
      p_pin: pin,
      p_registration_id: regId,
    });
    if (error) throw new Error(error.message);
    return true;
  },

  async removeRegistration(pin, regId) {
    if (!supabase) {
      const db = readDemoDb();
      if (pin !== db.adminPin) throw new Error('PIN Admin tidak valid');
      db.registrations = db.registrations.filter((r) => r.id !== regId);
      writeDemoDb(db);
      return true;
    }

    const { error } = await supabase.rpc('admin_remove_registration', {
      p_pin: pin,
      p_registration_id: regId,
    });
    if (error) throw new Error(error.message);
    return true;
  },

  async assignTeams(pin, eventId, assignments) {
    if (!supabase) {
      const db = readDemoDb();
      if (pin !== db.adminPin) throw new Error('PIN Admin tidak valid');
      const map = new Map(assignments.map((a) => [a.id, a]));
      db.registrations = db.registrations.map((r) => {
        const hit = map.get(r.id);
        return hit ? { ...r, assigned_team: hit.assigned_team, pitch_slot: hit.pitch_slot } : r;
      });
      writeDemoDb(db);
      return true;
    }

    const { error } = await supabase.rpc('admin_assign_teams', {
      p_pin: pin,
      p_event_id: eventId,
      p_assignments: assignments.map((a) => ({
        id: a.id,
        assigned_team: a.assigned_team,
        pitch_slot: a.pitch_slot,
      })),
    });
    if (error) throw new Error(error.message);
    return true;
  },

  async generateMatches(pin, eventId, matchesPayload) {
    if (!supabase) {
      const db = readDemoDb();
      if (pin !== db.adminPin) throw new Error('PIN Admin tidak valid');
      db.matches = db.matches.filter((m) => m.event_id !== eventId);
      matchesPayload.forEach((m, idx) => {
        db.matches.push({
          ...m,
          id: `match-${Date.now()}-${idx}`,
          event_id: eventId,
        });
      });
      writeDemoDb(db);
      return true;
    }

    const { error } = await supabase.rpc('admin_generate_matches', {
      p_pin: pin,
      p_event_id: eventId,
      p_matches: matchesPayload,
    });
    if (error) throw new Error(error.message);
    return true;
  },

  async updateMatchStatus(pin, matchId, status) {
    if (!supabase) {
      const db = readDemoDb();
      if (pin !== db.adminPin) throw new Error('PIN Admin tidak valid');
      db.matches = db.matches.map((m) => {
        if (m.id !== matchId) return m;
        if (status !== 'live' && m.timer_running) {
          const { elapsedSeconds } = computeMatchTimer(m);
          return {
            ...m,
            status,
            timer_running: false,
            timer_started_at: null,
            timer_elapsed_seconds: elapsedSeconds,
          };
        }
        return { ...m, status };
      });
      writeDemoDb(db);
      return true;
    }

    const { error } = await supabase.rpc('admin_update_match_status', {
      p_pin: pin,
      p_match_id: matchId,
      p_status: status,
    });
    if (error) throw new Error(error.message);
    return true;
  },

  async controlMatchTimer(pin, matchId, action, durationMinutes = null) {
    if (!supabase) {
      const db = readDemoDb();
      if (pin !== db.adminPin) throw new Error('PIN Admin tidak valid');
      db.matches = db.matches.map((m) => {
        if (m.id !== matchId) return m;
        if (action === 'start') {
          if (m.timer_running) return m;
          return {
            ...m,
            timer_running: true,
            timer_started_at: new Date().toISOString(),
            status: m.status === 'scheduled' ? 'live' : m.status,
          };
        }
        if (action === 'pause') {
          const { elapsedSeconds } = computeMatchTimer(m);
          return {
            ...m,
            timer_running: false,
            timer_started_at: null,
            timer_elapsed_seconds: elapsedSeconds,
          };
        }
        if (action === 'reset') {
          return {
            ...m,
            timer_running: false,
            timer_started_at: null,
            timer_elapsed_seconds: 0,
          };
        }
        if (action === 'set_duration' && durationMinutes) {
          return {
            ...m,
            duration_minutes: Math.max(1, Math.min(120, Number(durationMinutes))),
          };
        }
        return m;
      });
      writeDemoDb(db);
      return true;
    }

    const { error } = await supabase.rpc('admin_control_match_timer', {
      p_pin: pin,
      p_match_id: matchId,
      p_action: action,
      p_duration_minutes: durationMinutes,
    });
    if (error) throw new Error(error.message);
    return true;
  },

  async recordGoal(pin, matchId, playerId, teamName, isOwnGoal = false) {
    if (!supabase) {
      const db = readDemoDb();
      if (pin !== db.adminPin) throw new Error('PIN Admin tidak valid');
      const m = db.matches.find((item) => item.id === matchId);
      if (!m) throw new Error('Pertandingan tidak ditemukan');

      const goal = {
        id: `goal-${Date.now()}`,
        match_id: matchId,
        event_id: m.event_id,
        player_id: playerId,
        team_name: teamName,
        is_own_goal: Boolean(isOwnGoal),
        created_at: new Date().toISOString(),
      };
      db.goals.push(goal);

      const creditTeam = isOwnGoal
        ? teamName === m.home_team
          ? m.away_team
          : m.home_team
        : teamName;
      if (creditTeam === m.home_team) m.home_score += 1;
      if (creditTeam === m.away_team) m.away_score += 1;
      writeDemoDb(db);
      return goal;
    }

    const { data, error } = await supabase.rpc('admin_record_goal', {
      p_pin: pin,
      p_match_id: matchId,
      p_player_id: playerId,
      p_team_name: teamName,
      p_is_own_goal: isOwnGoal,
    });
    if (error) throw new Error(error.message);
    return data;
  },

  async deleteGoal(pin, goalId) {
    if (!supabase) {
      const db = readDemoDb();
      if (pin !== db.adminPin) throw new Error('PIN Admin tidak valid');
      const goal = db.goals.find((g) => g.id === goalId);
      if (!goal) return false;
      const m = db.matches.find((item) => item.id === goal.match_id);
      if (m) {
        const creditTeam = goal.is_own_goal
          ? goal.team_name === m.home_team
            ? m.away_team
            : m.home_team
          : goal.team_name;
        if (creditTeam === m.home_team) m.home_score = Math.max(0, m.home_score - 1);
        if (creditTeam === m.away_team) m.away_score = Math.max(0, m.away_score - 1);
      }
      db.goals = db.goals.filter((g) => g.id !== goalId);
      writeDemoDb(db);
      return true;
    }

    const { error } = await supabase.rpc('admin_delete_goal', {
      p_pin: pin,
      p_goal_id: goalId,
    });
    if (error) throw new Error(error.message);
    return true;
  },

  resetDemoData() {
    if (!supabase) {
      const seed = createDemoSeed();
      writeDemoDb(seed);
    }
  },
};
