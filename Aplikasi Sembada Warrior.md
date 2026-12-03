# Blueprint & Rancangan Sistem: Sembada Warrior

## 1. Gambaran Umum & Tech Stack
**Sembada Warrior** adalah aplikasi web manajemen *event* *fun football* (11v11) yang mencakup pendaftaran pemain (*Open List*) dengan penguncian kuota posisi, antrean *Waiting List* (WL), pencatatan iuran lapangan dengan nominal fleksibel, pengacakan tim berimbang menggunakan penamaan warna jersey inventaris, manajemen pertandingan & klasemen mini, akumulasi Top Skor tahunan, serta visualisasi *Starting XI* yang dapat diunduh sebagai gambar PNG.

* **Frontend:** HTML5, CSS3 (Responsif *Mobile-First*), Vanilla JavaScript (atau Vite), FontAwesome (ikon), `html2canvas` (ekspor gambar *Starting XI*).
* **Backend & Database:** Supabase (PostgreSQL + Realtime + RPC/Edge Function untuk verifikasi PIN Admin).
* **Hosting:** Vercel / Netlify.

---

## 2. Arsitektur Database (Supabase / PostgreSQL)

### A. Tabel `app_settings` (Konfigurasi PIN Admin)
Menyimpan PIN 4 digit untuk akses panel panitia tanpa perlu login email/password rumit.
* `key` (`text`, PK) — Contoh: `'admin_pin'`
* `value` (`text`, required) — Contoh: `'1928'` (4 digit angka)

### B. Tabel `players` (Master Data Pemain)
Menyimpan profil seluruh pemain reguler maupun tamu.
* `id` (`uuid`, PK, default: `gen_random_uuid()`)
* `name` (`text`, required, unique) — Nama lengkap / panggilan di lapangan
* `primary_position` (`enum`: `'GK'`, `'CB'`, `'WB'`, `'CM'`, `'WF'`, `'CF'`)
* `created_at` (`timestamptz`, default: `now()`)

### C. Tabel `events` (Jadwal Fun Football)
Menyimpan konfigurasi setiap sesi pertandingan beserta warna jersey yang dipakai.
* `id` (`uuid`, PK, default: `gen_random_uuid()`)
* `title` (`text`, required) — Contoh: `"Sembada Warrior #15"`
* `event_date` (`date`, required)
* `venue` (`text`, required)
* `team_count` (`int2`, default: `3`) — Pilihan: `3` (Trofeo - 33 pemain), `4` (Long Weekend - 44 pemain), atau `2` (22 pemain)
* `active_jerseys` (`text[]`, required) — Array warna jersey terpilih dari inventaris: `'Merah'`, `'Biru'`, `'Hitam'`, `'Putih'`, `'Kuning'`, `'Hijau'` (misal: `['Merah', 'Biru', 'Hitam']` untuk 3 tim)
* `match_format` (`text`, default: `'round_robin'`) — `'round_robin'` (Trofeo/Liga) atau `'knockout'` (khusus 4 tim)
* `status` (`text`, default: `'open'`) — `'open'`, `'ongoing'`, `'finished'`
* `created_at` (`timestamptz`, default: `now()`)

### D. Tabel `event_registrations` (Open List, WL & Pembayaran)
Menghubungkan pemain dengan *event* tertentu beserta status posisi, warna tim, dan iuran.
* `id` (`uuid`, PK, default: `gen_random_uuid()`)
* `event_id` (`uuid`, FK -> `events.id` ON DELETE CASCADE)
* `player_id` (`uuid`, FK -> `players.id` ON DELETE CASCADE)
* `registered_position` (`enum`: `'GK'`, `'CB'`, `'WB'`, `'CM'`, `'WF'`, `'CF'`)
* `is_wl` (`boolean`, default: `false`) — `true` jika masuk *Waiting List*
* `assigned_team` (`text`, nullable) — Nama tim berdasarkan warna jersey: `'Merah'`, `'Biru'`, `'Hitam'`, `'Putih'`, `'Kuning'`, `'Hijau'`
* `pitch_slot` (`text`, nullable) — Koordinat spesifik di lapangan (`'GK'`, `'CB_L'`, `'CB_R'`, `'WB_L'`, `'WB_R'`, `'CM_L'`, `'CM_C'`, `'CM_R'`, `'WF_L'`, `'WF_R'`, `'CF'`)
* `payment_status` (`boolean`, default: `false`) — `false` = Belum Bayar, `true` = Lunas
* `payment_amount` (`int4`, default: `0`) — Diisi nominal manual oleh admin (bisa `0` jika gratis)
* `paid_at` (`timestamptz`, nullable)
* `registered_at` (`timestamptz`, default: `now()`) — Acuan urutan *First-In, First-Out* (FIFO)

### E. Tabel `matches` (Pertandingan per Event)
* `id` (`uuid`, PK, default: `gen_random_uuid()`)
* `event_id` (`uuid`, FK -> `events.id` ON DELETE CASCADE)
* `match_order` (`int2`, required)
* `stage` (`text`, default: `'group'`) — `'group'`, `'semifinal'`, `'third_place'`, `'final'`
* `home_team` (`text`, required) — Warna jersey tim kandang (misal: `'Merah'`)
* `away_team` (`text`, required) — Warna jersey tim tandang (misal: `'Biru'`)
* `home_score` (`int2`, default: `0`)
* `away_score` (`int2`, default: `0`)
* `status` (`text`, default: `'scheduled'`) — `'scheduled'`, `'live'`, `'finished'`

### F. Tabel `goals` (Pencatatan Gol)
* `id` (`uuid`, PK, default: `gen_random_uuid()`)
* `match_id` (`uuid`, FK -> `matches.id` ON DELETE CASCADE)
* `event_id` (`uuid`, FK -> `events.id` ON DELETE CASCADE)
* `player_id` (`uuid`, FK -> `players.id` ON DELETE CASCADE)
* `team_name` (`text`, required) — Warna jersey tim pencetak gol
* `is_own_goal` (`boolean`, default: `false`)
* `created_at` (`timestamptz`, default: `now()`)

### G. View `annual_top_scorers` (Rekap Top Skor Tahunan Otomatis)
```sql
CREATE VIEW annual_top_scorers AS
SELECT 
  EXTRACT(YEAR FROM e.event_date)::INT AS season_year,
  p.id AS player_id,
  p.name AS player_name,
  p.primary_position,
  COUNT(g.id) AS total_goals,
  COUNT(DISTINCT g.event_id) AS events_played_with_goals
FROM goals g
JOIN events e ON g.event_id = e.id
JOIN players p ON g.player_id = p.id
WHERE g.is_own_goal = FALSE
GROUP BY EXTRACT(YEAR FROM e.event_date), p.id, p.name, p.primary_position
ORDER BY season_year DESC, total_goals DESC, player_name ASC;