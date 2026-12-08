import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env?.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = import.meta.env?.VITE_SUPABASE_ANON_KEY || '';

const isSupabaseConfigured =
  Boolean(SUPABASE_URL) &&
  Boolean(SUPABASE_ANON_KEY) &&
  !SUPABASE_URL.includes('your-project-id') &&
  !SUPABASE_ANON_KEY.includes('your-supabase-anon-key');

const supabase = isSupabaseConfigured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

function requireSupabase() {
  if (!supabase) {
    throw new Error(
      'Konfigurasi Supabase belum lengkap. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di file .env.'
    );
  }
  return supabase;
}

export const dataService = {
  async fetchAppState(selectedEventId = null) {
    const client = requireSupabase();

    const [eventsRes, playersRes, topScorersRes] = await Promise.all([
      client.from('events').select('*').order('event_date', { ascending: false }),
      client.from('players').select('*').order('name', { ascending: true }),
      client.from('annual_top_scorers').select('*'),
    ]);

    if (eventsRes.error) throw new Error(eventsRes.error.message);
    if (playersRes.error) throw new Error(playersRes.error.message);
    if (topScorersRes.error) throw new Error(topScorersRes.error.message);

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
        client
          .from('event_registrations')
          .select('*, player:players(*)')
          .eq('event_id', activeEvent.id)
          .order('registered_at', { ascending: true }),
        client
          .from('matches')
          .select('*')
          .eq('event_id', activeEvent.id)
          .order('match_order', { ascending: true }),
        client
          .from('goals')
          .select('*, player:players(*)')
          .eq('event_id', activeEvent.id)
          .order('created_at', { ascending: true }),
      ]);

      if (regRes.error) throw new Error(regRes.error.message);
      if (matchRes.error) throw new Error(matchRes.error.message);
      if (goalRes.error) throw new Error(goalRes.error.message);

      registrations = regRes.data || [];
      matches = matchRes.data || [];
      goals = goalRes.data || [];
    }

    // Kode link pendek aktif untuk event tampil (best-effort: kegagalan apa pun
    // cukup membuat tombol share memakai URL panjang, tidak menggagalkan load).
    let activeShortLinkCode = null;
    if (activeEvent) {
      try {
        const { data: shortLinkData, error: shortLinkError } = await client.rpc(
          'get_active_short_link_for_event',
          { p_event_id: activeEvent.id }
        );
        if (!shortLinkError && shortLinkData?.status === 'active') {
          activeShortLinkCode = shortLinkData.code || null;
        }
      } catch {
        activeShortLinkCode = null;
      }
    }

    return {
      events,
      activeEvent,
      players: playersRes.data || [],
      registrations,
      matches,
      goals,
      topScorers: topScorersRes.data || [],
      activeShortLinkCode,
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
    const client = requireSupabase();
    const { data, error } = await client.rpc('register_player_to_event', {
      p_event_id: eventId,
      p_player_name: playerName,
      p_position: position,
    });
    if (error) throw new Error(error.message);
    return data;
  },

  async verifyAdminPin(pin) {
    const client = requireSupabase();
    const { data, error } = await client.rpc('verify_admin_pin', { p_pin: pin });
    if (error) throw new Error(error.message);
    return Boolean(data);
  },

  async upsertEvent(pin, payload) {
    const client = requireSupabase();
    const { error } = await client.rpc('admin_upsert_event', {
      p_pin: pin,
      p_event_id: payload.id || null,
      p_title: payload.title,
      p_event_date: payload.event_date,
      p_venue: payload.venue,
      p_team_count: payload.team_count,
      p_active_jerseys: payload.active_jerseys,
      p_match_format: payload.match_format,
      p_status: payload.status,
      p_fee_regular: Number(payload.fee_regular ?? 50000) || 0,
      p_fee_goalkeeper: Number(payload.fee_goalkeeper ?? 30000) || 0,
    });
    if (error) throw new Error(error.message);
    return true;
  },

  async deleteEvent(pin, eventId) {
    const client = requireSupabase();
    const { error } = await client.rpc('admin_delete_event', {
      p_pin: pin,
      p_event_id: eventId,
    });
    if (error) throw new Error(error.message);
    return true;
  },

  async updatePayment(pin, regId, paymentStatus, paymentAmount) {
    const client = requireSupabase();
    const { error } = await client.rpc('admin_update_payment', {
      p_pin: pin,
      p_registration_id: regId,
      p_payment_status: paymentStatus,
      p_payment_amount: paymentAmount,
    });
    if (error) throw new Error(error.message);
    return true;
  },

  async promoteWl(pin, regId) {
    const client = requireSupabase();
    const { error } = await client.rpc('admin_promote_wl', {
      p_pin: pin,
      p_registration_id: regId,
    });
    if (error) throw new Error(error.message);
    return true;
  },

  async removeRegistration(pin, regId) {
    const client = requireSupabase();
    const { error } = await client.rpc('admin_remove_registration', {
      p_pin: pin,
      p_registration_id: regId,
    });
    if (error) throw new Error(error.message);
    return true;
  },

  async assignTeams(pin, eventId, assignments, resetCaptains = false) {
    const client = requireSupabase();
    const { error } = await client.rpc('admin_assign_teams', {
      p_pin: pin,
      p_event_id: eventId,
      p_assignments: assignments.map((a) => ({
        id: a.id,
        assigned_team: a.assigned_team,
        pitch_slot: a.pitch_slot,
      })),
      p_reset_captains: Boolean(resetCaptains),
    });
    if (error) throw new Error(error.message);
    return true;
  },

  async assignTeamCaptain(pin, eventId, registrationId) {
    const client = requireSupabase();
    const { data, error } = await client.rpc('admin_assign_team_captain', {
      p_pin: pin,
      p_event_id: eventId,
      p_registration_id: registrationId,
    });
    if (error) throw new Error(error.message);
    return data;
  },

  async clearTeamCaptain(pin, eventId, team) {
    const client = requireSupabase();
    const { error } = await client.rpc('admin_clear_team_captain', {
      p_pin: pin,
      p_event_id: eventId,
      p_team: team,
    });
    if (error) throw new Error(error.message);
    return true;
  },

  async generateMatches(pin, eventId, matchesPayload) {
    const client = requireSupabase();
    const { error } = await client.rpc('admin_generate_matches', {
      p_pin: pin,
      p_event_id: eventId,
      p_matches: matchesPayload,
    });
    if (error) throw new Error(error.message);
    return true;
  },

  async updateMatchStatus(pin, matchId, status) {
    const client = requireSupabase();
    const { error } = await client.rpc('admin_update_match_status', {
      p_pin: pin,
      p_match_id: matchId,
      p_status: status,
    });
    if (error) throw new Error(error.message);
    return true;
  },

  async controlMatchTimer(pin, matchId, action, durationMinutes = null) {
    const client = requireSupabase();
    const { error } = await client.rpc('admin_control_match_timer', {
      p_pin: pin,
      p_match_id: matchId,
      p_action: action,
      p_duration_minutes: durationMinutes,
    });
    if (error) throw new Error(error.message);
    return true;
  },

  async recordGoal(pin, matchId, playerId, teamName, isOwnGoal = false) {
    const client = requireSupabase();
    const { data, error } = await client.rpc('admin_record_goal', {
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
    const client = requireSupabase();
    const { error } = await client.rpc('admin_delete_goal', {
      p_pin: pin,
      p_goal_id: goalId,
    });
    if (error) throw new Error(error.message);
    return true;
  },

  async resolveShortLink(code) {
    const client = requireSupabase();
    const { data, error } = await client.rpc('resolve_short_link', { p_code: code });
    if (error) throw new Error(error.message);
    return data;
  },

  async listShortLinks(pin) {
    const client = requireSupabase();
    const { data, error } = await client.rpc('admin_list_short_links', { p_pin: pin });
    if (error) throw new Error(error.message);
    return data || [];
  },

  async createShortLink(pin, payload) {
    const client = requireSupabase();
    const { data, error } = await client.rpc('admin_create_short_link', {
      p_pin: pin,
      p_code: payload.code || '',
      p_campaign_name: payload.campaignName || '',
      p_event_id: payload.eventId,
      p_expires_at: payload.expiresAt || null,
    });
    if (error) throw new Error(error.message);
    return data;
  },

  async setShortLinkActive(pin, linkId, isActive) {
    const client = requireSupabase();
    const { error } = await client.rpc('admin_set_short_link_active', {
      p_pin: pin,
      p_link_id: linkId,
      p_is_active: Boolean(isActive),
    });
    if (error) throw new Error(error.message);
    return true;
  },

  async updateShortLinkExpiry(pin, linkId, expiresAt) {
    const client = requireSupabase();
    const { error } = await client.rpc('admin_update_short_link_expiry', {
      p_pin: pin,
      p_link_id: linkId,
      p_expires_at: expiresAt || null,
    });
    if (error) throw new Error(error.message);
    return true;
  },

  async deleteShortLink(pin, linkId) {
    const client = requireSupabase();
    const { error } = await client.rpc('admin_delete_short_link', {
      p_pin: pin,
      p_link_id: linkId,
    });
    if (error) throw new Error(error.message);
    return true;
  },
};
