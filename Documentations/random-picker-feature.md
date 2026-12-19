# Plan: Live Random Name Picker & Motion Graphic (GIF Edition)

## Goal
Tambah route SPA baru `#random-picker` ("Undian Pemain") yang memungkinkan admin mengundang pemain terdaftar satu per satu (1 klik = 1 nama) dari Open List ke dalam 3 tim (Biru/Kuning/Hijau) mengikuti urutan draft 4-3-3 (CF→WF→CM→WB→CB→GK), dengan motion graphic GIF bicycle kick (Fase A Idle → Fase B Putar GIF → Fase C Reveal Kartu), dan simpan akhir ke Supabase (`event_registrations.assigned_team` / `pitch_slot`).

## Context (codebase)
- SPA Vanilla JS, hash routing di `src/main.js` (`VALID_ROUTES`); setiap view mengekspor `renderXxxView()` (string HTML) + `bindXxxEvents()` (dipasang oleh `main.js`).
- Akses data hanya lewat `src/services/dataService.js` (single Supabase client). Tabel `event_registrations` punya kolom `assigned_team` + `pitch_slot`; tidak ada tabel terpisah "Starting XI".
- Konstanta 4-3-3 di `src/lib/constants.js` (`POSITIONS`, `POSITION_TO_SLOTS`, `JERSEY_STYLES`); kuota di `src/lib/quota.js`.
- Tests: Vitest di `tests/`; wajib `npm test` dan `npm run build` setelah perubahan; tidak ada emoji di HTML render (teruji via `EMOJI_REGEX`).
- Aset `public/assets/bicycle-kick.gif` **belum ada** di repo — harus disediakan user.

## Keputusan desain
1. **Route**: baru `random-picker`, ditambahkan ke `VALID_ROUTES`, item navbar `{id:'random-picker', label:'Undian Pemain', icon:'fa-solid fa-shuffle'}`. Pakai event aktif yang sama (tanpa `?event=`).
2. **Tim**: fixed 3 tim per spesifikasi — Biru, Kuning, Hijau — warna dari `JERSEY_STYLES` (konsistensi brand; Hijau spesifikasi #15803d diganti dengan konstanta #1E4D2B, disetujui).
3. **Pool eligible**: `registrations` event aktif di mana `!is_wl && assigned_team == null`, dikelompokkan menurut `registered_position`.
4. **Urutan draft (tetap)**: CF, WF, CM, WB, CB, GK; total 33 pick (3 tim × 11).
5. **Tim tujuan per pick**: round-robin di 3 tim (setiap tim mendapat 11 pemain).
6. **Penyimpanan sementara**: `localStorage` (key `sembada_picker_draft_v1`) scoped by `eventId`; dipulihkan saat mount.
7. **Tulis ke DB**: bulk `dataService.assignTeams(pin, eventId, assignments)` (RPC yang ada) — butuh admin PIN terverifikasi (`appState.adminPin` / `verify_admin_pin`). Proses undang sendiri client-side (tanpa PIN); PIN gate muncul saat "Simpan ke Database".
8. **pitch_slot**: ditetapkan deterministik (slot pertama tersisa per posisi per tim sesuai `POSITION_TO_SLOTS`).
9. **GIF**: `public/assets/bicycle-kick.gif` (disediakan user); preload + `?t=${Date.now()}` cache-busting; konstanta `GIF_DURATION_MS = 2400`.
10. Tanpa emoji di UI (selaras konvensi + test).

## Berkas yang terpengaruh
- Baru: `src/lib/randomPicker.js` — logika draft murni + localStorage.
- Baru: `src/views/randomPickerView.js` — render/bind 3 fase + kartu pemain + panel 3 tim + tombol simpan.
- Baru: `tests/randomPicker.test.js`.
- Edit: `src/main.js` — daftarkan route, branch render & bind.
- Edit: `src/components/navbar.js` — tambah item nav.
- Aset (user): `public/assets/bicycle-kick.gif`.
- Edit: `tests/uiRendering.test.js` — tes render picker (tanpa emoji, fase idle, tombol ACAK).

## Tugas (urutan)
1. Buat `src/lib/randomPicker.js`: `DRAFT_ORDER`, `TEAMS`, `getEligiblePool()`, `pickPlayer()`, `nextTeam()` (round-robin), `assignSlot()`, simpan/muat/hapus `localStorage`, reset. Murni & dapat diuji.
2. Buat `tests/randomPicker.test.js`: filter eligible, urutan draft, distribusi round-robin (33 pick → 11/tim), validitas slot, round-trip localStorage, reset.
3. Buat `src/views/randomPickerView.js`: render fase idle (A), fase GIF (B) dengan cache-busting + `setTimeout` reveal, kartu pemain (C) scale-in, tombol Masukkan ke Tim / Undi Ulang, panel formasi 3 tim, tombol Simpan ke Database (gate PIN), state kosong/loading, `escapeHtml` untuk semua data user.
4. Sambungkan route di `src/main.js`: tambahkan `'random-picker'` ke `VALID_ROUTES`, branch render, branch bind.
5. Tambah `public/assets/bicycle-kick.gif` — **DIBLOKIR**: user harus menyediakan berkas GIF ini.
6. Tambah tes render picker ke `tests/uiRendering.test.js`.
7. Jalankan `npm test` dan `npm run build`; verifikasi 5 route hash secara manual via `npm run dev`.

## Risiko / pertanyaan terbuka
- **GIF hilang**: `bicycle-kick.gif` tidak ada di repo; implementasi tidak dapat divalidasi sepenuhnya tanpa berkas ini. User harus menaruhnya di `public/assets/bicycle-kick.gif`. (Di luar cakupan untuk dibuat agen.)
- **Warna Hijau**: spesifikasi #15803d vs konstanta #1E4D2B — menggunakan konstanta demi konsistensi brand.
- **PIN saat simpan**: `assignTeams` memerlukan PIN; jika `appState.adminPin` kosong, tampilkan prompt verifikasi PIN sebelum simpan. Konsisten dengan RPC `admin_assign_teams`.
- **Nama route**: menggunakan `random-picker`; format deep-link `?event=` tidak diperlukan (menggunakan event aktif).
- Supabase belum dikonfigurasi di lingkungan ini → pemuatan data melempar error konfigurasi; layar "Gagal Terhubung ke Supabase" sudah ditangani secara existén. Tests tidak menyentuh Supabase.

## Validasi
- `npm test` lolos (existén + tes `randomPicker` baru).
- `npm run build` lolos.
- Cek manual route `#random-picker` dan 4 route lainnya via `npm run dev`.
- Nol emoji di HTML picker (`EMOJI_REGEX`).
- Cache-busting `?t=${Date.now()}` ada; konstanta `GIF_DURATION_MS` diekspor dan digunakan.

---

## Lanjutan: status implementasi aktual (rekonsiliasi)

> Bagian ini melanjutkan rencana di atas berdasarkan kondisi repo saat diperiksa. Rencana awal tetap dipertahankan sebagai acuan; bila ada konflik, status di bagian ini yang mengikuti kode aktual. Semua perubahan implementasi di bawah masih **belum ter-commit** (`git status`: 3 file termodifikasi, sisanya untracked).

### Sudah ada / sudah diubah

| Berkas (rencana) | Kondisi aktual |
|---|---|
| `src/lib/randomPicker.js` | Sudah ada. `createDraftState`, `loadDraft`/`saveDraft`/`clearDraft` (key `sembada_picker_draft_v1:<eventId>`), `nextPick`/`confirmPick`/`undoPick`/`redrawPick`, `remainingCounts`, `isComplete`, `totalPicks`. |
| `src/views/randomPickerView.js` | Sudah ada. 3 fase (idle/GIF/reveal), kartu pemain, panel 3 tim, tombol Reset + Simpan, `GIF_DURATION_MS = 2400`, `escapeHtml`. |
| `tests/randomPicker.test.js` | Sudah ada (11 test). Lihat kegagalan di bawah. |
| `src/main.js` | Sudah diubah: `'random-picker'` di `VALID_ROUTES`, `appState.picker`, branch render + bind, `onSave` memetakan picks ke `{id, assigned_team, pitch_slot}` lalu `dataService.assignTeams(pin, eventId, assignments, true)` + redirect `#starting-xi`. |
| `src/components/navbar.js` | Sudah diubah: item `{id:'random-picker', label:'Undian Pemain', icon:'fa-solid fa-shuffle'}` sebelum Admin. |
| `src/lib/constants.js` | Berubah di luar daftar awal rencana: tambahan `DRAFT_ORDER` (`CF,WF,CM,WB,CB,GK`), `TEAMS`, `TEAM_COLORS`. |
| `public/assets/bicycle-kick.gif` | **Diganti keputusan**: berkas aktual `public/bicycle-kicks.gif` dipakai langsung, `GIF_PATH` disamakan. |
| Tes picker di `tests/uiRendering.test.js` | Sudah ditambah: render fase idle + tombol ACAK + GIF + panel 3 tim + tanpa emoji. |

### Temuan yang harus diperbaiki sebelum fitur dianggap selesai

1. **`totalPicks()` salah: 18, bukan 33.** Implementasinya `DRAFT_ORDER.length * TEAMS.length` (6×3). Yang benar mengikuti jumlah slot per tim × tim: `(1+2+2+3+2+1) × 3 = 33`. Ini penyebab satu-satunya test gagal (`expected 18 to be 33` di `tests/randomPicker.test.js:88`).
2. **Progresi urutan draft mengasumsikan 1 pick per posisi per tim.** `positionIndex` dibagi `TEAMS.length` untuk menentukan posisi aktif, padahal CB/WB/WF perlu 6 pick (2 slot × 3 tim) dan CM 9 pick (3 slot × 3 tim). Urutan yang benar: CF×3 → WF×6 → CM×9 → WB×6 → CB×6 → GK×3. Perbaiki dengan membangun daftar urutan dari `POSITION_TO_SLOTS` (atau hitung kumulatif per posisi), bukan hanya `DRAFT_ORDER × 3`.
3. **Path GIF tidak cocok dengan berkas.** View memakai `GIF_PATH = './assets/bicycle-kick.gif'`, tetapi berkas aktual adalah `public/bicycle-kicks.gif` (jamak, di root `public/`, ±1,6 MB) — tidak ada folder `public/assets/`. Pilih satu: pindahkan/rename berkas ke `public/assets/bicycle-kick.gif` **atau** ubah `GIF_PATH` menjadi `./bicycle-kicks.gif`. Catatan: `public/` disalin Vite ke root `dist/`, jadi path relatif `./...` valid dari route hash mana pun karena URL halaman tidak berubah.
4. **`renderPhase()` berhenti diam-diam pada render awal.** `renderRandomPickerView` hanya mencetak satu fase aktif (idle *atau* reveal *atau* selesai), tetapi `renderPhase()` langsung `return` bila salah satu dari `#picker-phase-idle`/`#picker-phase-gif`/`#picker-phase-reveal` tidak ada. Akibatnya binding tombol ACAK (yang dipasang di dalam cabang idle `renderPhase`) tidak terpasang pada tampilan awal. Perbaiki guard-nya (hanya syaratkan elemen yang benar-benar dibutuhkan cabang aktif) atau selalu render ketiga fase dan sembunyikan dengan class.
5. **Tombol Simpan tidak bisa benar-benar menyimpan.** Handler memakai variabel `completed` dari closure saat bind (selalu `false` pada awal), sehingga `if (!completed) return;` selalu keluar walau tombol sudah diaktifkan `renderPhase`. Selain itu PIN hasil `prompt()` hanya diverifikasi, tetapi `onSave` di `main.js` tetap memakai `appState.adminPin` (kosong) — PIN yang dimasukkan harus diteruskan/disimpat ke state (`main.js` mengelola `sembada_admin_pin` di `sessionStorage`). Perbaiki: baca status selesai dari state saat klik, dan teruskan PIN terverifikasi ke `onSave`/`assignTeams`.
6. **Bentuk `teamPickCount` tidak konsisten.** `createDraftState` menginisialisasi sebagai `{tim: {posisi: 0}}`, tetapi `teamForPick`/`confirmPick` membacanya sebagai `{posisi: jumlah}`. Hasilnya kebetulan benar untuk round-robin per posisi, tetapi rapuh dan membingungkan. Samakan satu bentuk (disarankan `{posisi: jumlahPick}`) di semua fungsi.
7. **Warna tim menyimpang dari konstanta brand.** Rencana: warna dari `JERSEY_STYLES` (Hijau `#1E4D2B` disetujui). Aktual: `TEAM_COLORS` dan hardcode di view memakai Biru `#2563eb`, Kuning `#f59e0b`, Hijau `#166534` — ketiganya berbeda dari `JERSEY_STYLES`. Putuskan: pakai `getJerseyStyle(team).jerseyHex` (konsisten brand) atau terima `TEAM_COLORS` apa adanya dan perbarui keputusan #2 di atas.
8. **Test `assigns valid slots` lolos terlalu mudah.** Loop `while (!isComplete(state))` berhenti di 18 pick karena Temuan 1–2; setelah diperbaiki, test ini baru benar-benar memvalidasi 33 pick dan keunikan slot per tim.

### Tugas lanjutan (urutan perbaikan)

- [x] Perbaiki `src/lib/randomPicker.js`: `totalPicks()` = 33 via `DRAFT_SEQUENCE` (CF×3 → WF×6 → CM×9 → WB×6 → CB×6 → GK×3), tim & slot diturunkan deterministik dari picks terkonfirmasi, `teamPickCount` konsisten `{posisi: jumlah}`. (Temuan 1, 2, 6, 8)
- [x] Samakan path GIF: **diputuskan** `GIF_PATH = './bicycle-kicks.gif'` menunjuk berkas aktual `public/bicycle-kicks.gif` (tanpa memindah berkas). (Temuan 3)
- [x] Perbaiki binding di `src/views/randomPickerView.js`: `renderPhase()` dihapus; handler dipasang sekali per render dan refresh lewat `onRefresh` dari `main.js` (re-render penuh). (Temuan 4)
- [x] Perbaiki handler Simpan: status selesai dibaca via `isComplete(state)` saat klik; PIN hasil prompt diteruskan sebagai argumen ke-3 `onSave` dan disimpan `main.js` ke `appState.adminPin` + `sessionStorage`. (Temuan 5)
- [x] Putuskan sumber warna tim: **diputuskan** samakan dengan `JERSEY_STYLES` — `TEAM_COLORS` dan class panel di view kini Biru `#1D4ED8`, Kuning `#D97706`, Hijau `#1E4D2B`. (Temuan 7)
- [x] Tambah tes render picker ke `tests/uiRendering.test.js`: fase idle, tombol ACAK, GIF overlay + cache-busting, panel 3 tim, tanpa emoji.
- [ ] Verifikasi manual `#random-picker` + 5 route lain via `npm run dev` (klik ACAK → GIF → reveal → Masukkan ke Tim ×33 → Simpan). Belum dikerjakan — butuh Supabase terkonfigurasi.
- [x] Jalankan ulang `npm test` dan `npm run build`.

### Hasil verifikasi terakhir

- Hasil awal (sebelum perbaikan): `npm test` 54 lulus, 1 gagal (`totalPicks()` = 18). **Setelah perbaikan: 56/56 lulus** (7 file; `randomPicker` 11 test, `uiRendering` 20 test).
- `npm run build`: lolos; `dist/bicycle-kicks.gif` terverifikasi ikut tersalin.
- Berkas GIF: `public/bicycle-kicks.gif` (1.607.708 byte) dipakai apa adanya; `public/assets/bicycle-kick.gif` tidak dibuat.

### Keputusan yang diambil saat perbaikan

- Path GIF final: `./bicycle-kicks.gif` (Temuan 3 selesai).
- Sumber warna tim: `JERSEY_STYLES` (Temuan 7 selesai).
- Simpan tetap wajib menunggu 33 pick selesai (tombol disabled + guard `isComplete`). Draft parsial tidak disimpan.
