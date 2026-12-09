# AGENTS.md — Sembada Warrior

> Panduan konteks untuk AI coding agent yang bekerja di repo ini.
> Baca file ini terlebih dahulu sebelum menjelajahi seluruh folder.
> Jika ada konflik antara dokumen ini dengan kode aktual, kode yang menang — lalu perbarui dokumen ini.

## 1. Tentang aplikasi ini

**Sembada Warrior** adalah aplikasi web manajemen event *fun football* (11v11 / formasi 4-3-3) berbahasa Indonesia (`<html lang="id">`, judul: "Sembada Warrior - Manajemen Fun Football").

Fitur utamanya:

- **Open List** — pendaftaran pemain per posisi dengan penguncian kuota, plus antrean *Waiting List* (WL) FIFO bila kuota penuh.
- **Pembagian tim** — pengacakan/pembagian pemain yang berimbang per tim, dengan tim dibedakan warna jersey inventaris, lengkap dengan slot posisi di lapangan (Starting XI).
- **Manajemen pertandingan** — jadwal per event (Trofeo round-robin untuk 2–3 tim, knockout untuk 4 tim), klasemen mini, timer pertandingan live, dan pencatatan gol.
- **Iuran/kas** — pencatatan pembayaran per pendaftar dengan nominal fleksibel (bisa Rp 0/gratis).
- **Top Skor** — rekap pencetak gol terbanyak per tahun (dihitung otomatis oleh view SQL `annual_top_scorers`) + kartu ekspor PNG (podium 1st–3rd + tabel sisanya).
- **Ekspor Starting XI** — visualisasi formasi yang dapat diunduh sebagai gambar PNG.
- **Panel Admin panitia** — dilindungi PIN 4 digit (tanpa login email/password).

Tidak ada framework frontend dan tidak ada router library: ini SPA Vanilla JavaScript dengan hash routing yang di-render manual sebagai string HTML.

## 2. Tech stack

| Kebutuhan | Teknologi (versi dari `package.json`) |
|---|---|
| Build/dev server | Vite 6 (`"type": "module"`) |
| Styling | Tailwind CSS 4 via `@tailwindcss/vite` (plugin di `vite.config.js`, `@import "tailwindcss"` di `src/styles/main.css`) |
| Ikon | FontAwesome Free 6 (`@fortawesome/fontawesome-free`), class `fa-solid ...` |
| Backend/database | Supabase (PostgreSQL + Realtime + RPC), client `@supabase/supabase-js` |
| Ekspor gambar | `html2canvas-pro` (dipakai di `src/components/startingXiCard.js` & `src/components/topScorerCard.js`) |
| Testing | Vitest 3 + jsdom (konfigurasi test di `vite.config.js`: `environment: 'node'`, include `tests/**/*.test.js`) |

## 3. Cara menjalankan

```bash
npm install
cp .env.example .env   # lalu isi nilainya
npm run dev            # dev server Vite
npm run build          # production build
npm run preview        # preview hasil build
npm test               # Vitest run (sekali jalan)
npm run test:watch     # Vitest watch
```

Prasyarat database: jalankan `supabase/schema.sql` sekali di Supabase SQL Editor (file tersebut berisi tabel, view, RLS, RPC, dan publication Realtime). Tidak ada migration CLI di repo ini.

Environment (lihat `.env.example`):

- `VITE_SUPABASE_URL` — URL proyek Supabase
- `VITE_SUPABASE_ANON_KEY` — anon key (aman untuk frontend karena keamanan ditegakkan lewat RLS + RPC; **jangan pernah** menaruh `service_role` key di repo/frontend)

`.env` sudah di-`.gitignore` (bersama `node_modules/` dan `dist/`). Jika Supabase belum dikonfigurasi, `dataService` melempar error yang jelas dan aplikasi menampilkan layar "Gagal Terhubung ke Supabase" dengan tombol muat ulang.

## 4. Alur aplikasi (runtime)

1. `index.html` memuat `<div id="app">` dan `<script type="module" src="/src/main.js">`.
2. `src/main.js` adalah pusat aplikasi: menyimpan satu `appState` global, memuat data, me-render navbar + view aktif, mengikat event, menampilkan toast, dan memperbarui timer pertandingan tiap 1 detik.
3. Routing berbasis hash (`#dashboard`, `#open-list`, `#starting-xi`, `#top-skor`, `#admin`); route tidak valid jatuh ke `#dashboard`. Perubahan hash memicu re-render.
4. Setiap view mengikuti pola dua fungsi: `renderXxxView({...})` mengembalikan string HTML, lalu `bindXxxEvents(container, callbacks)` dipanggil dari `main.js` untuk memasang event listener. Callback diteruskan dari `main.js` (mis. `onRegister`, `onRefresh`, `onNotify`, `onSelectTeam`, `onNavigate`).
5. Semua akses Supabase hanya lewat `src/services/dataService.js`. Realtime di-subscribe sekali di `main.js`: perubahan pada `events`, `event_registrations`, `matches`, atau `goals` memicu `loadState()` (muat ulang penuh).
6. Timer pertandingan diperbarui **tanpa re-render penuh** — interval 1 detik hanya mengganti `textContent` pada elemen `[data-timer-clock]` / `[data-timer-remaining]` agar fokus input tidak hilang.
7. Event aktif dipilih dengan urutan: event yang sedang dipilih pengguna → event pertama yang belum `finished` → event terbaru. `selectedTeam` default-nya jersey pertama dari `active_jerseys` event aktif (fallback `'Merah'`).

## 5. Peta folder & file

### Root

| File/folder | Fungsi |
|---|---|
| `index.html` | Shell HTML, favicon `/logo.png` |
| `package.json`, `package-lock.json` | Dependensi & scripts (`dev`, `build`, `preview`, `test`, `test:watch`) |
| `vite.config.js` | Plugin Tailwind + konfigurasi Vitest |
| `vercel.json` | Rewrite `/s/:code` → `/index.html` untuk link pendek broadcast (format path, tidak bergantung domain) |
| `.env.example` | Contoh variabel Supabase (versi asli `.env` tidak di-commit) |
| `.gitignore` | Mengabaikan `node_modules/`, `dist/`, `.env`, `.DS_Store` |
| `Aplikasi Sembada Warrior.md` | Blueprint/rancangan awal sistem & skema DB. **Dokumen lama** — bisa tidak sinkron dengan kode (mis. kolom timer di `matches` belum ada di blueprint). |
| `public/logo.png` | Logo, dipakai sebagai favicon |
| `public/404.html` | Halaman 404 mandiri (CSS/JS/SVG inline, animasi "bola meleset") yang disajikan hosting statis untuk path yang tidak ditemukan **dan** untuk link pendek nonaktif/kedaluwarsa/tidak ditemukan (app me-redirect ke sini); tombol beranda ke `/`. Vite menyalinnya ke `dist/404.html` saat build. Sumber asli disalin dari `../html/404.html` di luar repo |
| `Documentations/` | Aset presentasi (`Rancangan Aplikasi Sembada Warrior.pptx`, `Preview.jpeg`, `SEMBADA WARRIORS.png`) — tidak dipakai aplikasi |
| `supabase/schema.sql` | **Sumber kebenaran database**: tabel, view top skor, RLS, helper kuota & validasi PIN, semua RPC, grants, publication Realtime |
| `tests/` | Test Vitest (lihat bagian 8) |

### `src/`

| File | Fungsi |
|---|---|
| `main.js` | Entry point: `appState` (termasuk `eventFormMode`/`editingEventId` untuk form event admin), hash routing (termasuk deep-link `#open-list?event=<id>` dan bootstrap path `/s/:code` untuk short link), `loadState()`, `render()` (termasuk skeleton saat loading awal), toast, interval timer 1 detik, subscribe Realtime |
| `views/dashboardView.js` | Beranda event aktif: ringkasan, pertandingan, pemilihan tim/jersey |
| `views/openListView.js` | Formulir pendaftaran (dengan verifikasi nama via datalist/autofill), daftar Open List & WL, sisa kuota posisi |
| `views/startingXiView.js` | Halaman Starting XI untuk tim terpilih |
| `views/topSkorView.js` | Klasemen top skor tahunan dengan pemilih tahun + kartu ekspor PNG `renderTopScorerCard` di samping |
| `views/adminView.js` | Panel panitia: gate PIN, lalu 5 tab — `kas` (Open List & Kas, termasuk info iuran reguler vs kiper), `teams` (Pembagian Tim — tukar tim hanya antarposisi sama (posisi terkunci ke data pendaftaran) + form kapten per tim), `matches` (Pertandingan & Timer), `event` (Pengaturan Event: tabel CRUD berisi nama + badge status/"Aktif" + menu titik-tiga Edit/Hapus; tombol Tambah Event besar di atas, form tambah/edit — termasuk iuran — tampil di atas tabel hanya saat dibuka), `broadcast` (Link Broadcast: form buat link + tabel link dengan klik/status/kedaluwarsa, Salin terlihat, Share/Ubah Kedaluwarsa/Hapus di menu titik-tiga). File view terbesar |
| `components/navbar.js` | Navbar, navigasi route, pemilih event aktif, drawer mobile |
| `components/matchdayCard.js` | Kartu jadwal/pertandingan per event + klasemen mini |
| `components/openListCard.js` | Kartu ringkasan Open List (kuota, pembayaran) |
| `components/startingXiCard.js` | Visualisasi formasi 4-3-3 di lapangan (badge "C" emas untuk kapten) + ekspor PNG via `html2canvas-pro` |
| `components/topScorerCard.js` | Kartu Top Skor tahunan (podium 1-3 berjajar di atas, tabel sisanya di bawah) + ekspor PNG via `html2canvas-pro` |
| `components/shareOpenList.js` | Baris tombol share Open List rata-tengah tanpa judul (WhatsApp + native share + Salin Link) yang dipakai kartu Open List di Dashboard & halaman Open List — URL yang dibagikan adalah link pendek aktif event bila ada, selain itu URL panjang ber-`?event=`; bind helper-nya juga menangani tombol salin/share di tab Link Broadcast admin |
| `lib/constants.js` | Konstanta domain: posisi, label & kuota per tim, slot lapangan, koordinat pitch 4-3-3 (persen), inventaris & gaya warna jersey, `getJerseyStyle()` |
| `lib/quota.js` | Logika kuota murni: `getPositionQuotas()`, `splitRegistrations()` (aktif vs WL FIFO), `isPositionFull()`, `calculatePaymentSummary()`, helper iuran `getExpectedFee()`/`resolveRegistrationFee()` (default reguler Rp50.000, kiper Rp30.000), `formatRupiahShort/Full()` |
| `lib/teamBalancer.js` | `assignBalancedTeams()` (pembagian berimbang, RNG bisa di-inject untuk test; slot selalu dalam kategori `registered_position`) dan `swapPlayerSlots()` (**hanya** antarposisi sama — posisi terkunci ke data pendaftaran), plus helper konflik kapten `getCaptainConflictTeams()`/`wouldCreateCaptainConflict()` |
| `lib/playerAutofill.js` | `findPlayerMatch()` — verifikasi nama ketikan terhadap master pemain di database |
| `lib/matches.js` | `generateSchedule()` (round-robin / knockout), `calculateStandings()`, `computeMatchTimer()`, `formatClock()`, `formatStageLabel()` (label tahap Bahasa Indonesia) |
| `lib/shortLinks.js` | Logika link pendek murni: normalisasi/validasi alias (termasuk reserved words), generate 6 karakter anti-tukar, status aktif/kedaluwarsa, pembangun URL pendek & URL panjang ber-`?event=`, template pesan broadcast WA (emoji hanya di teks share, tanpa kuota) |
| `services/dataService.js` | Satu-satunya tempat client Supabase dibuat. `fetchAppState()`, `subscribeRealtime()`, `registerPlayer()`, wrapper semua RPC admin, dan RPC short link (`resolveShortLink` publik + CRUD admin ber-PIN) |
| `utils/dom.js` | `escapeHtml()` (anti-XSS), `formatEventDate()` (locale `id-ID`), `getStatusBadgeMeta()` |
| `styles/main.css` | Import Tailwind + FontAwesome, CSS variables brand (`--sw-green: #1e4d2b`, `--sw-gold: #cfa259`, dst.), permukaan lapangan (`.pitch-surface`), drawer mobile, focus ring gold, angka tabular global, caret hijau, dukungan `prefers-reduced-motion`, dan font kontrol 16px di mobile (anti auto-zoom). Tabel broadcast (class `broadcast-table`) berubah menjadi daftar baris bertumpuk berlabel di bawah breakpoint `lg`, tabel penuh di desktop |

## 6. Model data & aturan domain

Tabel di `supabase/schema.sql`: `app_settings` (PIN), `players`, `events`, `event_registrations`, `matches`, `goals`, plus view `annual_top_scorers`.

- **Posisi** (`player_position` enum): `GK, CB, WB, CM, WF, CF` dengan kuota per tim 4-3-3: GK 1, CB 2, WB 2, CM 3, WF 2, CF 1 (= 11). Kuota event = kuota per tim × `team_count` (2 tim = 22, 3 tim = 33, 4 tim = 44 slot).
- **Jersey/tim**: inventaris `Merah, Biru, Hitam, Putih, Kuning, Hijau`; `events.active_jerseys` menentukan warna yang aktif (jumlahnya harus sama dengan `team_count`).
- **Format**: `events.match_format` = `round_robin` (Trofeo/liga) atau `knockout` (khusus 4 tim: 2 semifinal, perebutan peringkat 3, final). `events.status`: `open | ongoing | finished`.
- **Pendaftaran**: unik per (event, pemain); urut FIFO berdasarkan `registered_at`. Posisi penuh → `is_wl = true` (Waiting List). Slot lapangan valid: `GK, CB_L, CB_R, WB_L, WB_R, CM_L, CM_C, CM_R, WF_L, WF_R, CF`.
- **Iuran event**: `events.fee_regular` (default 50000) dan `events.fee_goalkeeper` (default 30000), keduanya ≥ 0 dan diisi lewat form event. Penentunya hanya posisi: kiper (GK) memakai iuran kiper, posisi lain memakai iuran reguler — tidak ada pengecualian member lama/panitia.
- **Pembayaran**: `payment_status` (lunas/belum), `payment_amount` terisi otomatis dari iuran event saat pendaftaran (RPC `register_player_to_event`) dan dapat diubah manual admin per pemain di tab Kas (≥ 0, 0 = gratis), `paid_at` terisi otomatis saat lunas. Setiap `admin_upsert_event` menyimpan event, iuran diterapkan kembali ke **semua** pendaftar yang belum lunas (termasuk WL); pendaftar yang sudah lunas tidak pernah diubah nominalnya.
- **Link broadcast**: tabel `short_links` (`code` unik huruf besar, `campaign_name`, `event_id` FK cascade, `is_active`, `expires_at`, `clicks_count`, `last_clicked_at`). Alias & target event **immutable** setelah dibuat — hanya toggle aktif dan kedaluwarsa yang bisa diubah. Publik hanya bisa memakai `resolve_short_link` (SECURITY DEFINER; klik hanya tercatat pada redirect sukses, dalam RPC yang sama) dan `get_active_short_link_for_event` (kode aktif terbaru satu event, untuk tombol share publik memilih URL pendek bila ada — selain itu URL panjang ber-`?event=`); pembuatan/pengelolaan lewat RPC `admin_*_short_link*` ber-PIN. Link aktif hanya jika toggle ON dan belum kedaluwarsa; selain itu app mengarahkan ke `/404.html`.
- **Kapten & kunci posisi**: `event_registrations.is_captain` (maksimal satu per tim per event, ditegakkan partial unique index). Penetapan lewat `admin_assign_team_captain` (otomatis melepas kapten lama di tim itu) dan `admin_clear_team_captain`, hanya untuk pemain aktif yang sudah punya tim. Posisi pemain **terkunci** ke `registered_position`: `assignBalancedTeams` selalu memberi slot dalam kategorinya, tukar manual (`swapPlayerSlots`) hanya antarposisi sama, dan `admin_assign_teams` menolak slot di luar kategori posisi pendaftar. Kapten mengikuti pemainnya saat tukar manual (UI mencegah hasil dua-kapten-se-tim); shuffle tim penuh mengirim `p_reset_captains = TRUE` sehingga semua kapten direset.
- **Pertandingan**: `matches` memiliki `stage` (`group | semifinal | third_place | final`), skor, `duration_minutes` (1–120), dan kolom timer (`timer_running`, `timer_started_at`, `timer_elapsed_seconds`). `matches.status`: `scheduled | live | finished`.
- **Gol**: own goal tetap tercatat, tetapi kredit skor diberikan ke tim lawan dan **tidak** dihitung di top skor tahunan. Skor pertandingan diperbarui di dalam RPC pencatatan/penghapusan gol.
- **Keamanan**: semua tabel diaktifkan RLS. Publik hanya bisa `SELECT`. `app_settings` sengaja tanpa policy publik. Semua mutasi lewat RPC `SECURITY DEFINER`: publik `register_player_to_event` dan `verify_admin_pin`; sisanya `admin_*` wajib PIN yang diverifikasi di server Postgres oleh `_assert_admin_pin` (PIN tersimpan di `app_settings`, di-seed saat `schema.sql` dijalankan — jangan di-hardcode di frontend).

RPC yang sudah punya wrapper di `dataService.js`: `register_player_to_event`, `verify_admin_pin`, `admin_upsert_event`, `admin_delete_event`, `admin_update_payment`, `admin_promote_wl`, `admin_remove_registration`, `admin_assign_teams`, `admin_generate_matches`, `admin_update_match_status`, `admin_control_match_timer`, `admin_record_goal`, `admin_delete_goal`. Catatan: `admin_change_pin` ada di `schema.sql` tetapi belum ada wrapper frontend-nya.

PIN admin yang berhasil diverifikasi disimpan di `sessionStorage` dengan key `sembada_admin_pin` (dikelola di `main.js`).

## 7. Konvensi kode yang harus diikuti

- Vanilla JS ES modules, tanpa framework/state library. Ikuti pola yang ada: view/component mengekspor `render...()` (string HTML) dan `bind...Events()` (listener dipasang setelah render oleh `main.js`); jangan memasang listener di dalam fungsi render.
- Semua akses data lewat `dataService` — jangan membuat client Supabase baru atau import `@supabase/supabase-js` di view/component.
- **Wajib** `escapeHtml()` dari `src/utils/dom.js` untuk setiap data pengguna (nama pemain, judul event, venue, dll.) yang disisipkan ke HTML.
- Logika murni (kuota, balancer, jadwal, timer, standings) hidup di `src/lib/` sebagai fungsi impor yang bisa di-test; view sebisa mungkin hanya render + binding.
- Styling Tailwind utility inline (termasuk arbitrary values seperti `bg-[#1E4D2B]`) dengan paleta brand di CSS variables `main.css` (hijau `#1E4D2B`, emas `#CFA259`). Mobile-first dan responsif. Aksesibilitas diperhatikan: `role`/`aria-*` pada tab & toast, `:focus-visible` bergaya emas.
- Deep-link event memakai format `#open-list?event=<id>` (parser `parseHashRoute` di `utils/dom.js`) — format lama `#open-list` tetap valid. Path `/s/:code` adalah bootstrap short link (rewrite Vercel di `vercel.json`) yang me-resolve kode lalu `replaceState` ke deep-link itu. Emoji hanya boleh hidup di dalam **teks pesan share** (tersimpan ter-encode di href/data-attr), tidak pernah di tampilan UI.
- Teks UI berbahasa Indonesia; ikon memakai FontAwesome (`fa-solid ...`), **tanpa emoji/emoticon di string hasil render** (ada test yang memeriksa ini).
- Jangan memicu re-render penuh untuk hal yang bersifat real-time per detik (timer) atau yang melibatkan input yang sedang diketik — perbarui DOM seperlunya seperti interval timer di `main.js`.

## 8. Jebakan umum (baca sebelum mengubah kode)

- Mengubah posisi/kuota/slot menyentuh banyak tempat sekaligus: `src/lib/constants.js`, `src/lib/quota.js`, enum `player_position` dan fungsi `_position_per_team_quota` di `supabase/schema.sql`, serta `PITCH_COORDINATES`. Perubahan harus sinkron di semuanya.
- Mengubah tabel/RPC berarti mengubah tiga hal sekaligus: `supabase/schema.sql`, wrapper di `dataService.js`, dan pemanggilnya di view — lalu jalankan ulang `schema.sql` di Supabase SQL Editor. Tidak ada tool migrasi di repo.
- Perubahan Realtime apa pun memicu muat ulang data penuh (`loadState()`), jadi hindari penulisan beruntun yang tidak perlu dari satu interaksi.
- `Aplikasi Sembada Warrior.md` adalah blueprint lama dan sebagian sudah tertinggal dari `schema.sql`/kode. Jangan menganggapnya sumber kebenaran.
- Hosting di Vercel/Netlify disebut di blueprint, tetapi belum ada berkas konfigurasi hosting di repo.

## 9. Testing & verifikasi

`npm test` menjalankan Vitest atas `tests/**/*.test.js`:

| File test | Yang dicakup |
|---|---|
| `tests/quota.test.js` | Kuota 4-3-3 (33/44 slot), split Open List vs WL FIFO, posisi penuh, ringkasan pembayaran, helper iuran reguler vs kiper (termasuk fallback event lama) |
| `tests/teamBalancer.test.js` | Distribusi 33 pemain merata ke 3 tim dengan slot unik, WL diabaikan, swap slot |
| `tests/playerAutofill.test.js` | Pencocokan nama terhadap master pemain |
| `tests/matches.test.js` | Jadwal Trofeo & knockout, klasemen mini, perhitungan timer & format `MM:SS` |
| `tests/shortLinks.test.js` | Validasi/normalisasi alias & reserved words, generate kode anti-tukar, status link (toggle × kedaluwarsa), pembangun URL, parser deep-link, template pesan broadcast (ada emoji WA, tanpa kuota) |
| `tests/uiRendering.test.js` | Render semua view (termasuk saat database kosong): tab aktif kontras tinggi + `aria-current`, tanpa emoticon, Starting XI, form Open List, gate PIN admin, tabel CRUD event (menu titik-tiga, form di atas tabel) + form iuran reguler/kiper, tab Link Broadcast, tombol share publik, kartu ekspor Top Skor (podium + tabel) |

Setelah perubahan kode, minimal jalankan `npm test` dan `npm run build`. Untuk perubahan UI, periksa juga kelima route hash (`#dashboard`, `#open-list`, `#starting-xi`, `#top-skor`, `#admin`) secara manual via `npm run dev`.

## 10. Urutan sumber kebenaran

1. Kode aktual di `src/` dan `supabase/schema.sql`
2. `package.json` / `vite.config.js`
3. `Aplikasi Sembada Warrior.md` (blueprint awal — referensi niat desain, bukan keadaan terkini)
4. `Documentations/` (materi presentasi)
