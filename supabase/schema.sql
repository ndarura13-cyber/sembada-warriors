-- Sembada Warrior - Supabase PostgreSQL Schema, RLS, Realtime & RPCs
-- Jalankan file ini di Supabase SQL Editor.

-- 1. Extensions & Custom Types
CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'player_position') THEN
    CREATE TYPE player_position AS ENUM ('GK', 'CB', 'WB', 'CM', 'WF', 'CF');
  END IF;
END $$;

-- 2. Tables
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

INSERT INTO app_settings (key, value)
VALUES ('admin_pin', '1928')
ON CONFLICT (key) DO NOTHING;

CREATE TABLE IF NOT EXISTS players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  primary_position player_position NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  event_date DATE NOT NULL,
  venue TEXT NOT NULL,
  team_count INT2 NOT NULL DEFAULT 3 CHECK (team_count IN (2, 3, 4)),
  active_jerseys TEXT[] NOT NULL DEFAULT ARRAY['Merah', 'Biru', 'Hitam'],
  match_format TEXT NOT NULL DEFAULT 'round_robin' CHECK (match_format IN ('round_robin', 'knockout')),
  fee_regular INT4 NOT NULL DEFAULT 50000 CHECK (fee_regular >= 0),
  fee_goalkeeper INT4 NOT NULL DEFAULT 30000 CHECK (fee_goalkeeper >= 0),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'ongoing', 'finished')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Kolom iuran untuk database yang sudah terlanjur dibuat sebelum fee_* ada.
ALTER TABLE events ADD COLUMN IF NOT EXISTS fee_regular INT4 NOT NULL DEFAULT 50000 CHECK (fee_regular >= 0);
ALTER TABLE events ADD COLUMN IF NOT EXISTS fee_goalkeeper INT4 NOT NULL DEFAULT 30000 CHECK (fee_goalkeeper >= 0);

CREATE TABLE IF NOT EXISTS event_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  registered_position player_position NOT NULL,
  is_wl BOOLEAN NOT NULL DEFAULT FALSE,
  assigned_team TEXT,
  pitch_slot TEXT CHECK (
    pitch_slot IS NULL OR pitch_slot IN (
      'GK', 'CB_L', 'CB_R', 'WB_L', 'WB_R',
      'CM_L', 'CM_C', 'CM_R', 'WF_L', 'WF_R', 'CF'
    )
  ),
  payment_status BOOLEAN NOT NULL DEFAULT FALSE,
  payment_amount INT4 NOT NULL DEFAULT 0 CHECK (payment_amount >= 0),
  paid_at TIMESTAMPTZ,
  is_captain BOOLEAN NOT NULL DEFAULT FALSE,
  registered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (event_id, player_id)
);

-- Kolom kapten + jaminan maksimal satu kapten per tim dalam satu event
-- (untuk database yang sudah terlanjur dibuat sebelum is_captain ada).
ALTER TABLE event_registrations ADD COLUMN IF NOT EXISTS is_captain BOOLEAN NOT NULL DEFAULT FALSE;
CREATE UNIQUE INDEX IF NOT EXISTS one_captain_per_team_idx
  ON event_registrations(event_id, assigned_team)
  WHERE is_captain AND assigned_team IS NOT NULL;

CREATE TABLE IF NOT EXISTS matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  match_order INT2 NOT NULL,
  stage TEXT NOT NULL DEFAULT 'group' CHECK (stage IN ('group', 'semifinal', 'third_place', 'final')),
  home_team TEXT NOT NULL,
  away_team TEXT NOT NULL,
  home_score INT2 NOT NULL DEFAULT 0 CHECK (home_score >= 0),
  away_score INT2 NOT NULL DEFAULT 0 CHECK (away_score >= 0),
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'live', 'finished')),
  duration_minutes INT2 NOT NULL DEFAULT 15 CHECK (duration_minutes BETWEEN 1 AND 120),
  timer_elapsed_seconds INT4 NOT NULL DEFAULT 0 CHECK (timer_elapsed_seconds >= 0),
  timer_started_at TIMESTAMPTZ,
  timer_running BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  team_name TEXT NOT NULL,
  is_own_goal BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Link pendek broadcast (/s/KODE). Alias selalu disimpan huruf besar;
-- target selalu Open List satu event tertentu (FK cascade: event dihapus -> link ikut hilang).
CREATE TABLE IF NOT EXISTS short_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9_-]{3,20}$'),
  campaign_name TEXT,
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at TIMESTAMPTZ,
  clicks_count INT4 NOT NULL DEFAULT 0 CHECK (clicks_count >= 0),
  last_clicked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS short_links_event_id_idx ON short_links(event_id);

-- 3. View Top Skor Tahunan
CREATE OR REPLACE VIEW annual_top_scorers AS
SELECT
  EXTRACT(YEAR FROM e.event_date)::INT AS season_year,
  p.id AS player_id,
  p.name AS player_name,
  p.primary_position,
  COUNT(g.id)::INT AS total_goals,
  COUNT(DISTINCT g.event_id)::INT AS events_played_with_goals
FROM goals g
JOIN events e ON g.event_id = e.id
JOIN players p ON g.player_id = p.id
WHERE g.is_own_goal = FALSE
GROUP BY EXTRACT(YEAR FROM e.event_date), p.id, p.name, p.primary_position
ORDER BY season_year DESC, total_goals DESC, player_name ASC;

-- 4. Row Level Security (RLS)
ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE players ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE short_links ENABLE ROW LEVEL SECURITY;

-- app_settings dan short_links sengaja TIDAK memiliki policy SELECT untuk anon/authenticated.
-- short_links hanya bisa dibaca/diubah lewat RPC (resolve publik terbatas / admin ber-PIN).
DROP POLICY IF EXISTS "Public read players" ON players;
CREATE POLICY "Public read players" ON players FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Public read events" ON events;
CREATE POLICY "Public read events" ON events FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Public read registrations" ON event_registrations;
CREATE POLICY "Public read registrations" ON event_registrations FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Public read matches" ON matches;
CREATE POLICY "Public read matches" ON matches FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Public read goals" ON goals;
CREATE POLICY "Public read goals" ON goals FOR SELECT USING (TRUE);

-- 5. Helper Internal: Slot per posisi & Validasi PIN
CREATE OR REPLACE FUNCTION _position_per_team_quota(p_pos player_position)
RETURNS INT
LANGUAGE SQL
IMMUTABLE
AS $$
  SELECT CASE p_pos
    WHEN 'GK' THEN 1
    WHEN 'CB' THEN 2
    WHEN 'WB' THEN 2
    WHEN 'CM' THEN 3
    WHEN 'WF' THEN 2
    WHEN 'CF' THEN 1
  END;
$$;

CREATE OR REPLACE FUNCTION _assert_admin_pin(p_pin TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pin TEXT;
BEGIN
  SELECT value INTO v_pin FROM app_settings WHERE key = 'admin_pin';
  IF v_pin IS NULL OR p_pin IS DISTINCT FROM v_pin THEN
    RAISE EXCEPTION 'PIN Admin tidak valid';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION _short_code_is_reserved(p_code TEXT)
RETURNS BOOLEAN
LANGUAGE SQL
IMMUTABLE
AS $$
  SELECT upper(p_code) = ANY (ARRAY[
    'ADMIN', 'DASHBOARD', 'OPEN-LIST', 'STARTING-XI', 'TOP-SKOR',
    'S', '404', 'API'
  ]);
$$;

-- 6 karakter dari 32 simbol tanpa 0/O/1/I yang mudah tertukar saat dibaca.
CREATE OR REPLACE FUNCTION _generate_short_code()
RETURNS TEXT
LANGUAGE SQL
VOLATILE
AS $$
  SELECT string_agg(
    substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', floor(random() * 32)::int + 1, 1),
    ''
  )
  FROM generate_series(1, 6);
$$;

-- 6. Public RPCs
CREATE OR REPLACE FUNCTION verify_admin_pin(p_pin TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pin TEXT;
BEGIN
  SELECT value INTO v_pin FROM app_settings WHERE key = 'admin_pin';
  RETURN v_pin IS NOT NULL AND p_pin = v_pin;
END;
$$;

CREATE OR REPLACE FUNCTION register_player_to_event(
  p_event_id UUID,
  p_player_name TEXT,
  p_position player_position
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean_name TEXT;
  v_event events%ROWTYPE;
  v_player players%ROWTYPE;
  v_active_count INT;
  v_max_quota INT;
  v_is_wl BOOLEAN;
  v_reg event_registrations%ROWTYPE;
BEGIN
  v_clean_name := regexp_replace(trim(p_player_name), '\s+', ' ', 'g');
  IF v_clean_name = '' OR char_length(v_clean_name) < 2 THEN
    RAISE EXCEPTION 'Nama pemain minimal 2 karakter';
  END IF;

  SELECT * INTO v_event FROM events WHERE id = p_event_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event tidak ditemukan';
  END IF;
  IF v_event.status <> 'open' THEN
    RAISE EXCEPTION 'Pendaftaran untuk event ini sudah ditutup';
  END IF;

  SELECT * INTO v_player FROM players WHERE LOWER(name) = LOWER(v_clean_name) LIMIT 1;
  IF NOT FOUND THEN
    INSERT INTO players (name, primary_position)
    VALUES (v_clean_name, p_position)
    RETURNING * INTO v_player;
  END IF;

  IF EXISTS (
    SELECT 1 FROM event_registrations
    WHERE event_id = p_event_id AND player_id = v_player.id
  ) THEN
    RAISE EXCEPTION 'Pemain "%" sudah terdaftar di event ini', v_player.name;
  END IF;

  v_max_quota := v_event.team_count * _position_per_team_quota(p_position);
  SELECT COUNT(*) INTO v_active_count
  FROM event_registrations
  WHERE event_id = p_event_id
    AND registered_position = p_position
    AND is_wl = FALSE;

  v_is_wl := v_active_count >= v_max_quota;

  INSERT INTO event_registrations (event_id, player_id, registered_position, is_wl, payment_amount)
  VALUES (
    p_event_id, v_player.id, p_position, v_is_wl,
    CASE WHEN p_position = 'GK' THEN v_event.fee_goalkeeper ELSE v_event.fee_regular END
  )
  RETURNING * INTO v_reg;

  RETURN jsonb_build_object(
    'registration', to_jsonb(v_reg),
    'player', to_jsonb(v_player)
  );
END;
$$;

-- Resolusi publik link pendek: hanya mengembalikan event_id (tanpa data sensitif).
-- Satu-satunya tempat klik dicatat, dalam transaksi yang sama dengan pembacaan link,
-- sehingga hitungan klik tidak bisa dimanipulasi lewat panggilan update terpisah.
CREATE OR REPLACE FUNCTION resolve_short_link(p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_link short_links%ROWTYPE;
BEGIN
  SELECT * INTO v_link
  FROM short_links
  WHERE code = upper(trim(coalesce(p_code, '')));

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  IF NOT v_link.is_active OR (v_link.expires_at IS NOT NULL AND v_link.expires_at <= now()) THEN
    RETURN jsonb_build_object('status', 'inactive', 'code', v_link.code);
  END IF;

  UPDATE short_links
  SET clicks_count = clicks_count + 1,
      last_clicked_at = now(),
      updated_at = now()
  WHERE id = v_link.id;

  RETURN jsonb_build_object('status', 'active', 'code', v_link.code, 'event_id', v_link.event_id);
END;
$$;

-- Link aktif terbaru untuk satu event (dipakai tombol share publik memilih
-- URL pendek bila ada, selain itu URL panjang). Hanya kode yang dikembalikan.
CREATE OR REPLACE FUNCTION get_active_short_link_for_event(p_event_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code TEXT;
BEGIN
  SELECT code INTO v_code
  FROM short_links
  WHERE event_id = p_event_id
    AND is_active = TRUE
    AND (expires_at IS NULL OR expires_at > now())
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_code IS NULL THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;
  RETURN jsonb_build_object('status', 'active', 'code', v_code);
END;
$$;

-- 7. Admin RPCs
-- Signature lama (9 argumen) harus di-drop: CREATE OR REPLACE dengan argumen
-- tambahan akan membuat overload baru, bukan menggantikan yang lama.
DROP FUNCTION IF EXISTS admin_upsert_event(TEXT, UUID, TEXT, DATE, TEXT, INT2, TEXT[], TEXT, TEXT);

CREATE OR REPLACE FUNCTION admin_upsert_event(
  p_pin TEXT,
  p_event_id UUID,
  p_title TEXT,
  p_event_date DATE,
  p_venue TEXT,
  p_team_count INT2,
  p_active_jerseys TEXT[],
  p_match_format TEXT,
  p_status TEXT,
  p_fee_regular INT4 DEFAULT 50000,
  p_fee_goalkeeper INT4 DEFAULT 30000
)
RETURNS events
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_res events%ROWTYPE;
  v_fee_regular INT4 := GREATEST(0, COALESCE(p_fee_regular, 50000));
  v_fee_goalkeeper INT4 := GREATEST(0, COALESCE(p_fee_goalkeeper, 30000));
BEGIN
  PERFORM _assert_admin_pin(p_pin);
  IF array_length(p_active_jerseys, 1) IS DISTINCT FROM p_team_count THEN
    RAISE EXCEPTION 'Jumlah warna jersey aktif harus sama dengan jumlah tim';
  END IF;

  IF p_event_id IS NULL THEN
    INSERT INTO events (title, event_date, venue, team_count, active_jerseys, match_format, fee_regular, fee_goalkeeper, status)
    VALUES (p_title, p_event_date, p_venue, p_team_count, p_active_jerseys, p_match_format, v_fee_regular, v_fee_goalkeeper, p_status)
    RETURNING * INTO v_res;
  ELSE
    UPDATE events
    SET title = p_title,
        event_date = p_event_date,
        venue = p_venue,
        team_count = p_team_count,
        active_jerseys = p_active_jerseys,
        match_format = p_match_format,
        fee_regular = v_fee_regular,
        fee_goalkeeper = v_fee_goalkeeper,
        status = p_status
    WHERE id = p_event_id
    RETURNING * INTO v_res;
  END IF;

  -- Terapkan iuran event ke SEMUA pendaftar yang belum lunas (kiper memakai
  -- iuran kiper, posisi lain memakai iuran reguler). Yang sudah lunas tidak
  -- diubah karena nominalnya adalah uang yang benar-benar diterima.
  UPDATE event_registrations
  SET payment_amount = CASE
      WHEN registered_position = 'GK' THEN v_fee_goalkeeper
      ELSE v_fee_regular
    END
  WHERE event_id = v_res.id
    AND payment_status = FALSE;

  RETURN v_res;
END;
$$;

CREATE OR REPLACE FUNCTION admin_update_payment(
  p_pin TEXT,
  p_registration_id UUID,
  p_payment_status BOOLEAN,
  p_payment_amount INT4
)
RETURNS event_registrations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_res event_registrations%ROWTYPE;
BEGIN
  PERFORM _assert_admin_pin(p_pin);
  UPDATE event_registrations
  SET payment_status = p_payment_status,
      payment_amount = GREATEST(0, COALESCE(p_payment_amount, 0)),
      paid_at = CASE WHEN p_payment_status THEN COALESCE(paid_at, now()) ELSE NULL END
  WHERE id = p_registration_id
  RETURNING * INTO v_res;
  RETURN v_res;
END;
$$;

CREATE OR REPLACE FUNCTION admin_promote_wl(
  p_pin TEXT,
  p_registration_id UUID
)
RETURNS event_registrations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reg event_registrations%ROWTYPE;
  v_event events%ROWTYPE;
  v_active_count INT;
  v_max_quota INT;
BEGIN
  PERFORM _assert_admin_pin(p_pin);
  SELECT * INTO v_reg FROM event_registrations WHERE id = p_registration_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Data pendaftar tidak ditemukan';
  END IF;

  SELECT * INTO v_event FROM events WHERE id = v_reg.event_id;
  v_max_quota := v_event.team_count * _position_per_team_quota(v_reg.registered_position);

  SELECT COUNT(*) INTO v_active_count
  FROM event_registrations
  WHERE event_id = v_reg.event_id
    AND registered_position = v_reg.registered_position
    AND is_wl = FALSE;

  IF v_active_count >= v_max_quota THEN
    RAISE EXCEPTION 'Kuota posisi % sudah penuh (%/%)', v_reg.registered_position, v_active_count, v_max_quota;
  END IF;

  UPDATE event_registrations
  SET is_wl = FALSE
  WHERE id = p_registration_id
  RETURNING * INTO v_reg;

  RETURN v_reg;
END;
$$;

CREATE OR REPLACE FUNCTION admin_remove_registration(
  p_pin TEXT,
  p_registration_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM _assert_admin_pin(p_pin);
  DELETE FROM event_registrations WHERE id = p_registration_id;
  RETURN TRUE;
END;
$$;

-- Signature lama (3 argumen) di-drop agar tidak tertinggal sebagai overload.
DROP FUNCTION IF EXISTS admin_assign_teams(TEXT, UUID, JSONB);

CREATE OR REPLACE FUNCTION admin_assign_teams(
  p_pin TEXT,
  p_event_id UUID,
  p_assignments JSONB,
  p_reset_captains BOOLEAN DEFAULT FALSE
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item JSONB;
  v_reg event_registrations%ROWTYPE;
  v_slot TEXT;
  v_allowed TEXT[];
BEGIN
  PERFORM _assert_admin_pin(p_pin);

  -- Shuffle tim penuh: kapten lama tidak relevan lagi, reset semuanya dulu
  -- (sekalian menghindari konflik unique index satu-kapten-per-tim di tengah jalan).
  IF coalesce(p_reset_captains, FALSE) THEN
    UPDATE event_registrations SET is_captain = FALSE WHERE event_id = p_event_id;
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_assignments)
  LOOP
    v_slot := v_item->>'pitch_slot';

    SELECT * INTO v_reg
    FROM event_registrations
    WHERE id = (v_item->>'id')::UUID
      AND event_id = p_event_id;
    IF NOT FOUND THEN
      CONTINUE;
    END IF;

    -- Kunci posisi: slot lapangan harus milik kategori posisi pendaftarannya sendiri.
    IF v_slot IS NOT NULL AND v_slot <> '' THEN
      v_allowed := CASE v_reg.registered_position
        WHEN 'GK' THEN ARRAY['GK']
        WHEN 'CB' THEN ARRAY['CB_L', 'CB_R']
        WHEN 'WB' THEN ARRAY['WB_L', 'WB_R']
        WHEN 'CM' THEN ARRAY['CM_L', 'CM_C', 'CM_R']
        WHEN 'WF' THEN ARRAY['WF_L', 'WF_R']
        WHEN 'CF' THEN ARRAY['CF']
      END;
      IF NOT (v_slot = ANY (v_allowed)) THEN
        RAISE EXCEPTION 'Slot % tidak sesuai posisi pendaftaran % (posisi terkunci)', v_slot, v_reg.registered_position;
      END IF;
    END IF;

    UPDATE event_registrations
    SET assigned_team = v_item->>'assigned_team',
        pitch_slot = NULLIF(v_slot, '')
    WHERE id = v_reg.id
      AND event_id = p_event_id;
  END LOOP;
  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION admin_assign_team_captain(
  p_pin TEXT,
  p_event_id UUID,
  p_registration_id UUID
)
RETURNS event_registrations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reg event_registrations%ROWTYPE;
BEGIN
  PERFORM _assert_admin_pin(p_pin);

  SELECT * INTO v_reg
  FROM event_registrations
  WHERE id = p_registration_id
    AND event_id = p_event_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pendaftar tidak ditemukan';
  END IF;
  IF v_reg.is_wl THEN
    RAISE EXCEPTION 'Pemain Waiting List tidak bisa menjadi kapten';
  END IF;
  IF v_reg.assigned_team IS NULL THEN
    RAISE EXCEPTION 'Pemain belum memiliki tim; bagikan tim terlebih dahulu';
  END IF;

  UPDATE event_registrations
  SET is_captain = FALSE
  WHERE event_id = p_event_id
    AND assigned_team = v_reg.assigned_team
    AND is_captain = TRUE;

  UPDATE event_registrations
  SET is_captain = TRUE
  WHERE id = v_reg.id
  RETURNING * INTO v_reg;

  RETURN v_reg;
END;
$$;

CREATE OR REPLACE FUNCTION admin_clear_team_captain(
  p_pin TEXT,
  p_event_id UUID,
  p_team TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM _assert_admin_pin(p_pin);
  UPDATE event_registrations
  SET is_captain = FALSE
  WHERE event_id = p_event_id
    AND assigned_team = p_team
    AND is_captain = TRUE;
  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION admin_generate_matches(
  p_pin TEXT,
  p_event_id UUID,
  p_matches JSONB
)
RETURNS SETOF matches
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item JSONB;
BEGIN
  PERFORM _assert_admin_pin(p_pin);
  DELETE FROM matches WHERE event_id = p_event_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_matches)
  LOOP
    INSERT INTO matches (
      event_id, match_order, stage, home_team, away_team, duration_minutes
    )
    VALUES (
      p_event_id,
      (v_item->>'match_order')::INT2,
      COALESCE(v_item->>'stage', 'group'),
      v_item->>'home_team',
      v_item->>'away_team',
      COALESCE((v_item->>'duration_minutes')::INT2, 15)
    );
  END LOOP;

  RETURN QUERY SELECT * FROM matches WHERE event_id = p_event_id ORDER BY match_order ASC;
END;
$$;

CREATE OR REPLACE FUNCTION admin_update_match_status(
  p_pin TEXT,
  p_match_id UUID,
  p_status TEXT
)
RETURNS matches
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_res matches%ROWTYPE;
BEGIN
  PERFORM _assert_admin_pin(p_pin);
  UPDATE matches
  SET status = p_status,
      timer_running = CASE WHEN p_status <> 'live' THEN FALSE ELSE timer_running END,
      timer_elapsed_seconds = CASE
        WHEN p_status <> 'live' AND timer_running AND timer_started_at IS NOT NULL
        THEN timer_elapsed_seconds + GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (now() - timer_started_at)))::INT4)
        ELSE timer_elapsed_seconds
      END,
      timer_started_at = CASE WHEN p_status <> 'live' THEN NULL ELSE timer_started_at END
  WHERE id = p_match_id
  RETURNING * INTO v_res;
  RETURN v_res;
END;
$$;

CREATE OR REPLACE FUNCTION admin_control_match_timer(
  p_pin TEXT,
  p_match_id UUID,
  p_action TEXT,
  p_duration_minutes INT2 DEFAULT NULL
)
RETURNS matches
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_m matches%ROWTYPE;
  v_added INT4 := 0;
BEGIN
  PERFORM _assert_admin_pin(p_pin);
  SELECT * INTO v_m FROM matches WHERE id = p_match_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pertandingan tidak ditemukan';
  END IF;

  IF p_action = 'start' THEN
    IF NOT v_m.timer_running THEN
      UPDATE matches
      SET timer_running = TRUE,
          timer_started_at = now(),
          status = CASE WHEN status = 'scheduled' THEN 'live' ELSE status END
      WHERE id = p_match_id
      RETURNING * INTO v_m;
    END IF;
  ELSIF p_action = 'pause' THEN
    IF v_m.timer_running AND v_m.timer_started_at IS NOT NULL THEN
      v_added := GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (now() - v_m.timer_started_at)))::INT4);
    END IF;
    UPDATE matches
    SET timer_running = FALSE,
        timer_started_at = NULL,
        timer_elapsed_seconds = v_m.timer_elapsed_seconds + v_added
    WHERE id = p_match_id
    RETURNING * INTO v_m;
  ELSIF p_action = 'reset' THEN
    UPDATE matches
    SET timer_running = FALSE,
        timer_started_at = NULL,
        timer_elapsed_seconds = 0
    WHERE id = p_match_id
    RETURNING * INTO v_m;
  ELSIF p_action = 'set_duration' AND p_duration_minutes IS NOT NULL THEN
    UPDATE matches
    SET duration_minutes = GREATEST(1, LEAST(120, p_duration_minutes))
    WHERE id = p_match_id
    RETURNING * INTO v_m;
  ELSE
    RAISE EXCEPTION 'Aksi timer tidak dikenal';
  END IF;

  RETURN v_m;
END;
$$;

CREATE OR REPLACE FUNCTION admin_record_goal(
  p_pin TEXT,
  p_match_id UUID,
  p_player_id UUID,
  p_team_name TEXT,
  p_is_own_goal BOOLEAN DEFAULT FALSE
)
RETURNS goals
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_m matches%ROWTYPE;
  v_goal goals%ROWTYPE;
  v_credit_team TEXT;
BEGIN
  PERFORM _assert_admin_pin(p_pin);
  SELECT * INTO v_m FROM matches WHERE id = p_match_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pertandingan tidak ditemukan';
  END IF;

  INSERT INTO goals (match_id, event_id, player_id, team_name, is_own_goal)
  VALUES (p_match_id, v_m.event_id, p_player_id, p_team_name, COALESCE(p_is_own_goal, FALSE))
  RETURNING * INTO v_goal;

  -- Jika own goal, skor bertambah untuk tim lawan
  IF COALESCE(p_is_own_goal, FALSE) THEN
    v_credit_team := CASE WHEN p_team_name = v_m.home_team THEN v_m.away_team ELSE v_m.home_team END;
  ELSE
    v_credit_team := p_team_name;
  END IF;

  UPDATE matches
  SET home_score = home_score + CASE WHEN v_credit_team = home_team THEN 1 ELSE 0 END,
      away_score = away_score + CASE WHEN v_credit_team = away_team THEN 1 ELSE 0 END
  WHERE id = p_match_id;

  RETURN v_goal;
END;
$$;

CREATE OR REPLACE FUNCTION admin_delete_goal(
  p_pin TEXT,
  p_goal_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_goal goals%ROWTYPE;
  v_m matches%ROWTYPE;
  v_credit_team TEXT;
BEGIN
  PERFORM _assert_admin_pin(p_pin);
  SELECT * INTO v_goal FROM goals WHERE id = p_goal_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;

  SELECT * INTO v_m FROM matches WHERE id = v_goal.match_id FOR UPDATE;
  IF v_goal.is_own_goal THEN
    v_credit_team := CASE WHEN v_goal.team_name = v_m.home_team THEN v_m.away_team ELSE v_m.home_team END;
  ELSE
    v_credit_team := v_goal.team_name;
  END IF;

  DELETE FROM goals WHERE id = p_goal_id;

  UPDATE matches
  SET home_score = GREATEST(0, home_score - CASE WHEN v_credit_team = home_team THEN 1 ELSE 0 END),
      away_score = GREATEST(0, away_score - CASE WHEN v_credit_team = away_team THEN 1 ELSE 0 END)
  WHERE id = v_goal.match_id;

  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION admin_change_pin(
  p_pin TEXT,
  p_new_pin TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM _assert_admin_pin(p_pin);
  IF p_new_pin !~ '^\d{4}$' THEN
    RAISE EXCEPTION 'PIN baru harus tepat 4 digit angka';
  END IF;
  UPDATE app_settings SET value = p_new_pin WHERE key = 'admin_pin';
  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION admin_delete_event(
  p_pin TEXT,
  p_event_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM _assert_admin_pin(p_pin);
  DELETE FROM events WHERE id = p_event_id;
  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION admin_list_short_links(p_pin TEXT)
RETURNS SETOF short_links
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM _assert_admin_pin(p_pin);
  RETURN QUERY SELECT * FROM short_links ORDER BY created_at DESC;
END;
$$;

CREATE OR REPLACE FUNCTION admin_create_short_link(
  p_pin TEXT,
  p_code TEXT,
  p_campaign_name TEXT,
  p_event_id UUID,
  p_expires_at TIMESTAMPTZ
)
RETURNS short_links
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event events%ROWTYPE;
  v_code TEXT := upper(trim(coalesce(p_code, '')));
  v_campaign TEXT := nullif(trim(coalesce(p_campaign_name, '')), '');
  v_res short_links%ROWTYPE;
  v_attempt INT;
BEGIN
  PERFORM _assert_admin_pin(p_pin);

  SELECT * INTO v_event FROM events WHERE id = p_event_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event tidak ditemukan';
  END IF;
  IF v_event.status = 'finished' THEN
    RAISE EXCEPTION 'Event sudah selesai; pilih event yang masih dibuka';
  END IF;

  IF v_code <> '' THEN
    IF v_code !~ '^[A-Z0-9_-]{3,20}$' THEN
      RAISE EXCEPTION 'Alias harus 3-20 karakter: huruf, angka, tanda hubung (-), atau garis bawah (_)';
    END IF;
    IF _short_code_is_reserved(v_code) THEN
      RAISE EXCEPTION 'Alias "%" adalah kata cadangan dan tidak bisa dipakai', v_code;
    END IF;
    IF EXISTS (SELECT 1 FROM short_links WHERE code = v_code) THEN
      RAISE EXCEPTION 'Alias "%" sudah dipakai link lain', v_code;
    END IF;

    INSERT INTO short_links (code, campaign_name, event_id, is_active, expires_at)
    VALUES (v_code, v_campaign, p_event_id, TRUE, p_expires_at)
    RETURNING * INTO v_res;
    RETURN v_res;
  END IF;

  FOR v_attempt IN 1..10 LOOP
    v_code := _generate_short_code();
    BEGIN
      INSERT INTO short_links (code, campaign_name, event_id, is_active, expires_at)
      VALUES (v_code, v_campaign, p_event_id, TRUE, p_expires_at)
      RETURNING * INTO v_res;
      RETURN v_res;
    EXCEPTION WHEN unique_violation THEN
      -- tabrakan acak: coba kode berikutnya
    END;
  END LOOP;

  RAISE EXCEPTION 'Gagal membuat kode otomatis; coba lagi';
END;
$$;

CREATE OR REPLACE FUNCTION admin_set_short_link_active(
  p_pin TEXT,
  p_link_id UUID,
  p_is_active BOOLEAN
)
RETURNS short_links
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_res short_links%ROWTYPE;
BEGIN
  PERFORM _assert_admin_pin(p_pin);
  UPDATE short_links
  SET is_active = p_is_active, updated_at = now()
  WHERE id = p_link_id
  RETURNING * INTO v_res;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Link tidak ditemukan';
  END IF;
  RETURN v_res;
END;
$$;

CREATE OR REPLACE FUNCTION admin_update_short_link_expiry(
  p_pin TEXT,
  p_link_id UUID,
  p_expires_at TIMESTAMPTZ
)
RETURNS short_links
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_res short_links%ROWTYPE;
BEGIN
  PERFORM _assert_admin_pin(p_pin);
  UPDATE short_links
  SET expires_at = p_expires_at, updated_at = now()
  WHERE id = p_link_id
  RETURNING * INTO v_res;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Link tidak ditemukan';
  END IF;
  RETURN v_res;
END;
$$;

CREATE OR REPLACE FUNCTION admin_delete_short_link(
  p_pin TEXT,
  p_link_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM _assert_admin_pin(p_pin);
  DELETE FROM short_links WHERE id = p_link_id;
  RETURN TRUE;
END;
$$;

-- 8. Realtime Publication
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'events'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE events, event_registrations, matches, goals;
  END IF;
END $$;

-- 9. Explicit Schema, Table, View & RPC Grants
GRANT USAGE ON SCHEMA public TO anon, authenticated;

REVOKE ALL ON TABLE app_settings FROM anon, authenticated;
REVOKE ALL ON TABLE short_links FROM anon, authenticated;
REVOKE ALL ON FUNCTION _assert_admin_pin(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION _short_code_is_reserved(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION _generate_short_code() FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE players, events, event_registrations, matches, goals TO anon, authenticated;
GRANT SELECT ON annual_top_scorers TO anon, authenticated;

GRANT EXECUTE ON FUNCTION verify_admin_pin(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION register_player_to_event(UUID, TEXT, player_position) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION resolve_short_link(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION get_active_short_link_for_event(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_upsert_event(TEXT, UUID, TEXT, DATE, TEXT, INT2, TEXT[], TEXT, TEXT, INT4, INT4) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_update_payment(TEXT, UUID, BOOLEAN, INT4) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_promote_wl(TEXT, UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_remove_registration(TEXT, UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_assign_teams(TEXT, UUID, JSONB, BOOLEAN) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_assign_team_captain(TEXT, UUID, UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_clear_team_captain(TEXT, UUID, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_generate_matches(TEXT, UUID, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_update_match_status(TEXT, UUID, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_control_match_timer(TEXT, UUID, TEXT, INT2) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_record_goal(TEXT, UUID, UUID, TEXT, BOOLEAN) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_delete_goal(TEXT, UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_change_pin(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_delete_event(TEXT, UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_list_short_links(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_create_short_link(TEXT, TEXT, TEXT, UUID, TIMESTAMPTZ) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_set_short_link_active(TEXT, UUID, BOOLEAN) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_update_short_link_expiry(TEXT, UUID, TIMESTAMPTZ) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_delete_short_link(TEXT, UUID) TO anon, authenticated;
