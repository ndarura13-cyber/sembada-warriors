import { escapeHtml } from '../utils/dom.js';
import { assignBalancedTeams } from '../lib/teamBalancer.js';
import { TEAMS, TEAM_COLORS, PITCH_SLOTS, POSITION_META, DRAFT_ORDER, getJerseyStyle } from '../lib/constants.js';
import {
  createDraftState,
  saveDraft,
  clearDraft,
  nextPick,
  confirmPick,
  redrawPick,
  remainingCounts,
  selectPosition,
  isComplete,
  getPicks,
  getPending,
  currentPosition,
  totalPicks,
} from '../lib/randomPicker.js';

export const GIF_DURATION_MS = 2400;
export const GIF_PATH = '/bicycle-kicks.gif';
export const GIF_PATH_PORTRAIT = '/bicycle-kicks-p.gif';

// Layar portrait (HP): pakai GIF portrait 360x640; selain itu GIF landscape.
export function gifPathForViewport() {
  try {
    if (typeof window !== 'undefined' && window.matchMedia?.('(orientation: portrait)').matches) {
      return GIF_PATH_PORTRAIT;
    }
  } catch {}
  return GIF_PATH;
}

function slotLabel(slot) {
  const map = {
    GK: 'GK',
    CB_L: 'CB Kiri', CB_R: 'CB Kanan',
    WB_L: 'WB Kiri', WB_R: 'WB Kanan',
    CM_L: 'CM Kiri', CM_C: 'CM Tengah', CM_R: 'CM Kanan',
    WF_L: 'WF Kiri', WF_R: 'WF Kanan',
    CF: 'CF',
  };
  return map[slot] || slot;
}

function teamColorClass(team) {
  switch (team) {
    case 'Biru': return 'border-[#1D4ED8] bg-[#EAF2FA] text-[#1E3A8A]';
    case 'Kuning': return 'border-[#D97706] bg-[#F9F3E6] text-[#78350F]';
    case 'Hijau': return 'border-[#1E4D2B] bg-[#EBF3ED] text-[#1E4D2B]';
    case 'Merah': return 'border-[#B91C1C] bg-[#FCECEE] text-[#881337]';
    case 'Hitam': return 'border-[#1F2937] bg-[#F4F5F3] text-[#1F2937]';
    case 'Putih': return 'border-slate-300 bg-white text-slate-700';
    default: return 'border-slate-200 bg-white text-slate-600';
  }
}

// Warna latar jersey + warna teks/ikon di atasnya (Putih: latar #F8FAFC, teks hijau gelap).
function jerseyColors(team) {
  const style = getJerseyStyle(team);
  return {
    bg: TEAM_COLORS[team] || style.jerseyHex,
    fg: style.textOnBadge || '#FFFFFF',
  };
}

function renderTeamPanel(team, picks) {
  const { bg: color, fg: colorText } = jerseyColors(team);
  const teamPicks = picks.filter((p) => p.team === team);
  const filledBySlot = {};
  for (const p of teamPicks) filledBySlot[p.slot] = p;

  return `
    <section class="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm text-center">
      <div class="flex items-center justify-center gap-1.5 mb-2">
        <span class="inline-flex h-6 w-6 items-center justify-center rounded-full shrink-0" style="background-color: ${escapeHtml(color)}">
          <i class="fa-solid fa-shirt text-[9px]" style="color: ${escapeHtml(colorText)}" aria-hidden="true"></i>
        </span>
        <h3 class="text-xs font-extrabold uppercase text-slate-900">${escapeHtml(team)}</h3>
        <span class="text-[10px] font-bold ${teamColorClass(team)}">${teamPicks.length}/11</span>
      </div>
      <div class="grid grid-cols-11 gap-1">
        ${PITCH_SLOTS.map((slot) => {
          const p = filledBySlot[slot];
          const occupied = Boolean(p);
          return `
            <div class="aspect-square rounded-lg border flex items-center justify-center ${occupied ? 'bg-[#EBF3ED] border-[#1E4D2B]' : 'bg-[#F4F5F3]/50 border-slate-200'}" ${occupied ? `title="${escapeHtml(p.playerName)}"` : ''}>
              <span class="text-[9px] font-bold leading-none ${occupied ? 'text-[#1E4D2B]' : 'text-slate-400'}">
                ${occupied ? escapeHtml(p.playerName) : slotLabel(slot)}
              </span>
            </div>
          `;
        }).join('')}
      </div>
    </section>
  `;
}

export function renderRandomPickerView({ registrations = [], activeEvent, picker }) {
  const eventId = activeEvent?.id;
  const state = picker || createDraftState(eventId, registrations);
  const completed = isComplete(state);
  const pos = currentPosition(state);
  const pending = getPending(state);
  const picks = getPicks(state);
  const remaining = remainingCounts(state);
  const teams = activeEvent?.active_jerseys?.length
    ? activeEvent.active_jerseys
    : state.teams?.length
      ? state.teams
      : TEAMS;
  const total = totalPicks(teams);

  const posLabel = pos ? POSITION_META[pos].label : 'Semua posisi';
  const posRemain = pos ? remaining[pos] || 0 : 0;
  // Semua pemain sudah terpasang (mis. lewat Acak Tim Berimbang di DB):
  // pool eligible kosong di semua posisi -> tidak ada yang bisa diundi.
  const allAssigned = !completed && !pending && DRAFT_ORDER.every((p) => (remaining[p] || 0) === 0);

  let phaseHtml = '';
  let phaseClass = '';

  if (completed) {
    phaseHtml = `
      <div class="rounded-2xl border border-[#BFE0C8] bg-[#EBF3ED] p-6 text-center text-[#1E4D2B] shadow-sm">
        <i class="fa-solid fa-trophy text-4xl mb-3" aria-hidden="true"></i>
        <h3 class="text-base font-extrabold uppercase mb-1">Undian Selesai</h3>
        <p class="text-sm">Semua ${total} posisi telah terisi di ${teams.length} tim.</p>
      </div>
    `;
  } else if (pending) {
    const { bg: color, fg: colorText } = jerseyColors(pending.team);
    phaseHtml = `
      <div id="picker-phase-reveal" class="rounded-2xl border border-[#BFE0C8] bg-[#EBF3ED] p-6 text-center shadow-lg relative overflow-hidden">
        <div class="absolute inset-0 bg-[#143622]/10"></div>
        <div class="relative z-10">
          <div id="picker-card" class="inline-block transform scale-50 opacity-0 transition-all duration-300 ease-out text-center">
            <div class="flex w-full max-w-md overflow-hidden rounded-2xl border-2 bg-white text-left shadow-xl" style="border-color: ${escapeHtml(color)}">
              <div class="flex w-28 shrink-0 flex-col items-center justify-center gap-2 px-2 py-6" style="background-color: ${escapeHtml(color)}; color: ${escapeHtml(colorText)}">
                <i class="fa-solid fa-shirt text-4xl" aria-hidden="true"></i>
                <span class="text-sm font-extrabold uppercase">${escapeHtml(pending.team)}</span>
              </div>
              <div class="flex flex-1 flex-col items-start justify-center px-6 py-5">
                <div class="text-4xl font-black leading-none text-[#1E4D2B]">${escapeHtml(pending.position)}</div>
                <div class="my-3 h-1.5 w-14 rounded-full bg-[#CFA259]" aria-hidden="true"></div>
                <div class="text-2xl font-black leading-tight text-slate-800">${escapeHtml(pending.playerName)}</div>
              </div>
            </div>
          </div>
          <div class="mt-5 flex flex-col sm:flex-row gap-3 justify-center">
            <button
              type="button"
              id="picker-btn-masukkan"
              class="flex sm:flex-1 items-center justify-center gap-2 rounded-xl bg-[#1E4D2B] px-4 py-3 text-sm font-extrabold text-white shadow-sm hover:bg-[#14331C] transition-colors"
            >
              <i class="fa-solid fa-check" aria-hidden="true"></i>
              <span>Masukkan ke Tim</span>
            </button>
            <button
              type="button"
              id="picker-btn-ulang"
              class="flex sm:flex-1 items-center justify-center gap-2 rounded-xl bg-[#F4F5F3] px-4 py-3 text-sm font-extrabold text-slate-700 border border-slate-200 hover:bg-[#EEF1F4] transition-colors"
            >
              <i class="fa-solid fa-rotate-left" aria-hidden="true"></i>
              <span>Undi Ulang</span>
            </button>
          </div>
        </div>
      </div>
    `;
    phaseClass = 'reveal';
  } else if (allAssigned) {
    phaseHtml = `
      <div class="rounded-2xl border border-[#BFE0C8] bg-[#EBF3ED] p-6 text-center text-[#1E4D2B] shadow-sm">
        <i class="fa-solid fa-circle-check text-4xl mb-3" aria-hidden="true"></i>
        <h3 class="text-base font-extrabold uppercase mb-1">Semua Pemain Sudah Terpasang</h3>
        <p class="text-sm">Tidak ada pemain tersisa untuk diundi. Reset undian untuk mengosongkan pembagian tim.</p>
      </div>
    `;
    phaseClass = 'idle';
  } else {
    phaseHtml = `
      <div id="picker-phase-idle" class="rounded-2xl border border-[#BFE0C8] bg-[#143622] p-6 text-center shadow-lg">
        <div class="inline-flex items-center gap-2 rounded-full border border-[#CFA259] bg-[#1a432b] px-3 py-1 mb-4 text-[#c8a865] text-xs font-extrabold uppercase tracking-wider">
          <i class="fa-solid fa-bullhorn" aria-hidden="true"></i>
          <span>Posisi Aktif</span>
        </div>
        <div class="text-4xl font-black text-[#EBF3ED] mb-1">${escapeHtml(pos)}</div>
        <div class="text-lg text-[#CFA259] font-semibold mb-5">${escapeHtml(posLabel)} &bull; Sisa ${posRemain} Pemain</div>
        <div class="flex flex-wrap justify-center gap-2 mb-5" role="group" aria-label="Pilih posisi">
          ${DRAFT_ORDER.map((p) => {
            const left = remaining[p] || 0;
            const active = p === pos;
            return `
              <button
                type="button"
                id="picker-pos-${escapeHtml(p)}"
                data-picker-pos="${escapeHtml(p)}"
                ${left === 0 ? 'disabled' : ''}
                aria-pressed="${active}"
                class="rounded-lg px-3 py-1.5 text-xs font-extrabold border transition-colors ${active ? 'bg-[#c8a865] text-[#14331C] border-[#c8a865]' : left === 0 ? 'bg-transparent text-[#EBF3ED]/30 border-white/10 cursor-not-allowed' : 'bg-[#1a432b] text-[#EBF3ED] border-white/25 hover:border-[#c8a865] hover:text-[#c8a865]'}"
              >${escapeHtml(p)} (${left})</button>
            `;
          }).join('')}
        </div>
        <button
          type="button"
          id="picker-btn-acak"
          class="inline-flex items-center justify-center gap-2 rounded-xl bg-[#c8a865] px-8 py-3.5 text-sm font-black text-[#14331C] shadow-lg hover:bg-[#d9b87a] active:scale-95 transition-transform"
        >
          <i class="fa-solid fa-shuffle" aria-hidden="true"></i>
          <span>ACAK!</span>
        </button>
        <p class="mt-4 text-xs text-[#CFA259]/80">1 klik = 1 nama &bull; GIF bicycle kick akan diputar sebelum reveal</p>
      </div>
    `;
    phaseClass = 'idle';
  }

  const gifHtml = `
    <div id="picker-phase-gif" class="hidden fixed inset-0 z-50 items-center justify-center bg-[#143622]">
      <img
        id="kick-gif"
        src="${escapeHtml(gifPathForViewport())}?t=${Date.now()}"
        alt="Bicycle kick motion graphic"
        class="h-[100dvh] w-screen object-cover sm:object-contain"
        aria-hidden="true"
      />
    </div>
  `;

  const gridClass = teams.length >= 4 ? 'sm:grid-cols-2 lg:grid-cols-4' : teams.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3';
  const formasiHtml = `
    <section class="mt-6 grid grid-cols-1 ${gridClass} gap-4">
      ${teams.map((team) => renderTeamPanel(team, picks)).join('')}
    </section>
  `;

  const simpanBtn = activeEvent && eventId
    ? `
      <button
        type="button"
        id="picker-btn-simpan"
        class="flex items-center justify-center gap-2 rounded-xl bg-[#1E4D2B] px-6 py-3 text-sm font-extrabold text-white shadow-sm hover:bg-[#14331C] transition-colors ${completed ? '' : 'opacity-50 pointer-events-none'}"
        ${completed ? '' : 'disabled'}
      >
        <i class="fa-solid fa-save" aria-hidden="true"></i>
        <span>Simpan ke Database</span>
      </button>
    `
    : '';

  const infoHtml = activeEvent && eventId
    ? `
      <p id="picker-simpan-hint" class="mt-6 text-center text-xs ${completed ? 'text-[#CFA259] font-bold' : 'text-[#EBF3ED]/60'}">
        ${completed ? 'Siap disimpan ke database.' : `Selesaikan semua ${total} posisi sebelum menyimpan.`}
      </p>
    `
    : '<p class="mt-6 text-center text-xs text-[#EBF3ED]/60">Belum ada event aktif.</p>';

  const modalHtml = `
    <div id="picker-confirm-modal" class="hidden fixed inset-0 z-[70] items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="picker-confirm-title">
      <div class="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl">
        <i class="fa-solid fa-triangle-exclamation text-3xl text-[#D97706] mb-3" aria-hidden="true"></i>
        <h2 id="picker-confirm-title" class="text-base font-extrabold text-slate-900 mb-2">Konfirmasi</h2>
        <p id="picker-confirm-msg" class="text-sm text-slate-600 mb-6"></p>
        <div class="flex gap-3">
          <button type="button" id="picker-confirm-no" class="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-[#F4F5F3] px-4 py-3 text-sm font-bold text-slate-700 hover:bg-[#EEF1F4] transition-colors">
            <i class="fa-solid fa-xmark" aria-hidden="true"></i><span>Tidak</span>
          </button>
          <button type="button" id="picker-confirm-yes" class="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#1E4D2B] px-4 py-3 text-sm font-extrabold text-white hover:bg-[#14331C] transition-colors">
            <i class="fa-solid fa-check" aria-hidden="true"></i><span>Ya</span>
          </button>
        </div>
      </div>
    </div>
    <div id="picker-pin-modal" class="hidden fixed inset-0 z-[70] items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="picker-pin-title">
      <div class="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl">
        <i class="fa-solid fa-shield-halved text-3xl text-[#1E4D2B] mb-3" aria-hidden="true"></i>
        <h2 id="picker-pin-title" class="text-base font-extrabold text-slate-900 mb-2">Verifikasi PIN Admin</h2>
        <p class="text-sm text-slate-600 mb-4">Masukkan PIN admin 4 digit untuk melanjutkan.</p>
        <input id="picker-pin-input" type="password" inputmode="numeric" autocomplete="off" maxlength="6"
          class="mb-6 w-full rounded-xl border border-slate-300 px-4 py-3 text-center text-lg font-bold tracking-[0.5em] text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#CFA259]" placeholder="••••" aria-label="PIN admin" />
        <div class="flex gap-3">
          <button type="button" id="picker-pin-cancel" class="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-[#F4F5F3] px-4 py-3 text-sm font-bold text-slate-700 hover:bg-[#EEF1F4] transition-colors">
            <i class="fa-solid fa-xmark" aria-hidden="true"></i><span>Batal</span>
          </button>
          <button type="button" id="picker-pin-ok" class="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#1E4D2B] px-4 py-3 text-sm font-extrabold text-white hover:bg-[#14331C] transition-colors">
            <i class="fa-solid fa-check" aria-hidden="true"></i><span>Verifikasi</span>
          </button>
        </div>
      </div>
    </div>
  `;

  return `
    <section id="random-picker-view" class="min-h-dvh bg-[#143622] text-[#EBF3ED] p-4 sm:p-6">
      <div class="mx-auto max-w-5xl">
        <div class="flex items-center justify-between mb-4">
          <h1 class="text-lg font-extrabold text-[#c8a865] uppercase tracking-tight">Undian Pemain</h1>
          <a
            href="#dashboard"
            data-nav="dashboard"
            class="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold border border-[#c8a865]/50 text-[#c8a865] hover:bg-[#c8a865]/10 transition-colors"
          >
            <i class="fa-solid fa-arrow-left"></i>
            <span>Kembali</span>
          </a>
        </div>

        ${activeEvent ? `
          <div class="mb-4 rounded-xl border border-[#c8a865]/30 bg-[#1a432b]/40 p-3 text-center">
            <span class="text-xs font-bold text-[#c8a865] uppercase">${escapeHtml(activeEvent.title)}</span>
            <span class="ml-3 text-xs text-[#CFA259]/80">${escapeHtml(activeEvent.team_count)} Tim &bull; ${total} Posisi</span>
          </div>
        ` : ''}

        ${gifHtml}
        ${phaseHtml}

        ${!completed ? formasiHtml : ''}

        ${infoHtml}

        <div class="mx-auto mt-3 grid w-full max-w-3xl grid-cols-1 gap-3 sm:grid-cols-3">
          ${activeEvent ? `
          <button
            type="button"
            id="picker-btn-shuffle"
            class="flex items-center justify-center gap-2 rounded-xl bg-[#1a432b] px-4 py-3 text-sm font-bold text-[#c8a865] border border-[#c8a865]/60 hover:bg-[#225236] transition-colors"
          >
            <i class="fa-solid fa-scale-balanced" aria-hidden="true"></i>
            <span>Acak Tim Berimbang</span>
          </button>
          ` : ''}
          <button
            type="button"
            id="picker-btn-reset"
            class="flex items-center justify-center gap-2 rounded-xl bg-[#F4F5F3] px-4 py-3 text-sm font-bold text-[#B91C1C] border border-[#F4C7CD] hover:bg-[#FCECEE] transition-colors"
          >
            <i class="fa-solid fa-trash" aria-hidden="true"></i>
            <span>Reset Posisi</span>
          </button>
          ${simpanBtn}
        </div>

        ${modalHtml}
      </div>
    </section>
  `;
}


export function bindRandomPickerEvents(container, { activeEvent, registrations = [], picker, adminPin, dataService, onSave, onNotify, onRefresh, onReload, onPinSuccess }) {
  const eventId = activeEvent?.id;

  // Mutasikan objek picker yang sama (referensi appState.picker di main.js).
  let state = picker;
  const eventTeams = activeEvent?.active_jerseys?.length ? activeEvent.active_jerseys : null;
  if (state && eventTeams && state.teams?.join('|') !== eventTeams.join('|')) {
    Object.assign(state, createDraftState(eventId, registrations, eventTeams));
  }
  if (!state || state.eventId !== eventId) {
    const fresh = createDraftState(eventId, registrations, eventTeams);
    if (state) {
      Object.assign(state, fresh);
    } else {
      state = fresh;
    }
  }

  const persist = () => saveDraft(eventId, state);
  const refresh = () => onRefresh?.();

  // Modal konfirmasi Tailwind (pengganti window.confirm bawaan sistem).
  let confirmResolve = null;
  function closeConfirm(value) {
    const modal = container.querySelector('#picker-confirm-modal');
    modal?.classList.add('hidden');
    modal?.classList.remove('flex');
    confirmResolve?.(value);
    confirmResolve = null;
  }
  function confirmModal(message, confirmLabel = 'Ya') {
    return new Promise((resolve) => {
      confirmResolve = resolve;
      const msg = container.querySelector('#picker-confirm-msg');
      const yes = container.querySelector('#picker-confirm-yes');
      const modal = container.querySelector('#picker-confirm-modal');
      if (msg) msg.textContent = message;
      if (yes) {
        const span = yes.querySelector('span');
        if (span) span.textContent = confirmLabel;
      }
      modal?.classList.remove('hidden');
      modal?.classList.add('flex');
      container.querySelector('#picker-confirm-no')?.focus();
    });
  }
  container.querySelector('#picker-confirm-yes')?.addEventListener('click', () => closeConfirm(true));
  container.querySelector('#picker-confirm-no')?.addEventListener('click', () => closeConfirm(false));
  container.querySelector('#picker-confirm-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'picker-confirm-modal') closeConfirm(false);
  });

  // Modal PIN Tailwind (pengganti prompt() bawaan sistem).
  let pinResolve = null;
  function closePin(value) {
    const modal = container.querySelector('#picker-pin-modal');
    modal?.classList.add('hidden');
    modal?.classList.remove('flex');
    pinResolve?.(value);
    pinResolve = null;
  }
  function pinModal() {
    return new Promise((resolve) => {
      pinResolve = resolve;
      const input = container.querySelector('#picker-pin-input');
      const modal = container.querySelector('#picker-pin-modal');
      if (input) input.value = '';
      modal?.classList.remove('hidden');
      modal?.classList.add('flex');
      requestAnimationFrame(() => input?.focus());
    });
  }
  container.querySelector('#picker-pin-ok')?.addEventListener('click', () => {
    closePin(container.querySelector('#picker-pin-input')?.value || null);
  });
  container.querySelector('#picker-pin-cancel')?.addEventListener('click', () => closePin(null));
  container.querySelector('#picker-pin-input')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') closePin(e.target.value || null);
    if (e.key === 'Escape') closePin(null);
  });

  // Loading state tombol aksi: spinner + label berubah + semua tombol aksi disabled.
  const btnState = new Map();
  function setBusy(btn, busy, label = null) {
    if (!btn) return;
    if (busy) {
      if (!btnState.has(btn)) btnState.set(btn, { html: btn.innerHTML, disabled: btn.disabled });
      btn.disabled = true;
      btn.classList.add('opacity-60', 'pointer-events-none');
      if (label) {
        const span = btn.querySelector('span');
        if (span) span.textContent = label;
        const icon = btn.querySelector('i');
        if (icon) icon.className = 'fa-solid fa-circle-notch fa-spin';
      }
    } else if (btnState.has(btn)) {
      const saved = btnState.get(btn);
      btn.innerHTML = saved.html;
      btn.disabled = saved.disabled;
      btn.classList.remove('opacity-60', 'pointer-events-none');
      btnState.delete(btn);
    }
  }
  function setAllBusy(activeBtn, busy, label) {
    ['#picker-btn-reset', '#picker-btn-simpan', '#picker-btn-shuffle'].forEach((sel) => {
      const btn = container.querySelector(sel);
      if (btn) setBusy(btn, busy, btn === activeBtn ? label : null);
    });
  }

  // Gate PIN bersama: pakai PIN tersimpan, atau modal PIN + verifikasi ke server.
  async function ensurePin() {
    if (adminPin) return adminPin;
    const pin = await pinModal();
    if (!pin) return null;
    try {
      const ok = await dataService.verifyAdminPin(pin);
      if (!ok) {
        onNotify?.('PIN admin tidak valid.', true);
        return null;
      }
      onPinSuccess?.(pin);
      return pin;
    } catch (err) {
      onNotify?.(err?.message || 'Gagal memverifikasi PIN.', true);
      return null;
    }
  }

  // Animasi masuk kartu reveal (render awal memasangnya scale-50/opacity-0).
  const card = container.querySelector('#picker-card');
  if (card) {
    requestAnimationFrame(() => {
      card.classList.remove('scale-50', 'opacity-0');
      card.classList.add('scale-100', 'opacity-100');
    });
  }

  container.querySelector('#picker-btn-acak')?.addEventListener('click', () => {
    if (state.pending) return;
    const picked = nextPick(state);
    if (!picked || picked.exhausted || !picked.player) {
      onNotify?.('Tidak ada pemain tersedia untuk posisi ini.', true);
      return;
    }
    persist();
    const gifOverlay = container.querySelector('#picker-phase-gif');
    const gif = container.querySelector('#kick-gif');
    if (gif) gif.src = `${gifPathForViewport()}?t=${Date.now()}`;
    gifOverlay?.classList.remove('hidden');
    gifOverlay?.classList.add('flex');
    setTimeout(() => {
      gifOverlay?.classList.add('hidden');
      gifOverlay?.classList.remove('flex');
      refresh();
    }, GIF_DURATION_MS);
  });

  container.querySelector('#picker-btn-masukkan')?.addEventListener('click', () => {
    confirmPick(state);
    persist();
    refresh();
  });

  container.querySelector('#picker-btn-ulang')?.addEventListener('click', () => {
    const redrawn = redrawPick(state);
    persist();
    if (!redrawn || redrawn.exhausted || !redrawn.player) {
      onNotify?.('Semua pemain lain untuk posisi ini telah diundang.', true);
    }
    refresh();
  });

  container.querySelectorAll('[data-picker-pos]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (selectPosition(state, btn.dataset.pickerPos)) {
        persist();
        refresh();
      }
    });
  });

  container.querySelector('#picker-btn-reset')?.addEventListener('click', async () => {
    const dbAssigned = registrations.filter((r) => r.assigned_team);
    const hasLocal = state.picks.length > 0 || state.pending;
    if (!hasLocal && !dbAssigned.length) {
      onNotify?.('Undian sudah kosong.');
      return;
    }
    const confirmMsg = dbAssigned.length
      ? 'Reset semua undian? Pembagian tim yang sudah tersimpan di database juga akan dikosongkan.'
      : 'Reset undian lokal ini? Semua hasil acak yang belum disimpan akan terhapus.';
    if (!(await confirmModal(confirmMsg, 'Ya, Reset'))) return;

    const resetBtn = container.querySelector('#picker-btn-reset');
    setAllBusy(resetBtn, true, 'Meriset...');

    // Data yang sudah pernah disimpan ke DB wajib dikosongkan lewat RPC
    // (PIN admin) — reset lokal saja tidak menghapus assigned_team di DB.
    if (dbAssigned.length) {
      const pin = await ensurePin();
      if (!pin) {
        setAllBusy(resetBtn, false);
        return;
      }
      try {
        await dataService.assignTeams(
          pin,
          eventId,
          dbAssigned.map((r) => ({ id: r.id, assigned_team: null, pitch_slot: null })),
          true,
        );
      } catch (err) {
        setAllBusy(resetBtn, false);
        onNotify?.(err?.message || 'Gagal mereset data di database.', true);
        return;
      }
    }

    clearDraft(eventId);
    const cleanRegistrations = registrations.map((r) => ({ ...r, assigned_team: null, pitch_slot: null }));
    Object.assign(state, createDraftState(eventId, cleanRegistrations, state.teams));
    persist();
    setAllBusy(resetBtn, false);
    onNotify?.('Undian berhasil direset.');
    if (dbAssigned.length) {
      await onReload?.();
    } else {
      refresh();
    }
  });

  container.querySelector('#picker-btn-shuffle')?.addEventListener('click', async () => {
    if (!activeEvent) return;
    if (!(await confirmModal('Acak tim berimbang sekarang? Pembagian tim saat ini akan ditimpa.', 'Ya, Acak'))) return;
    const pin = await ensurePin();
    if (!pin) return;
    const balanced = assignBalancedTeams(registrations, state.teams);
    if (!balanced.length) {
      onNotify?.('Belum ada pemain aktif untuk diacak.', true);
      return;
    }
    const shuffleBtn = container.querySelector('#picker-btn-shuffle');
    setAllBusy(shuffleBtn, true, 'Mengacak...');
    try {
      await onSave(
        eventId,
        balanced.map((r) => ({ id: r.id, team: r.assigned_team, slot: r.pitch_slot })),
        pin,
      );
      clearDraft(eventId);
      onNotify?.('Pembagian tim berimbang berhasil disimpan. Kapten direset — tetapkan kapten tiap tim.');
    } catch (err) {
      setAllBusy(shuffleBtn, false);
      onNotify?.(err?.message || 'Gagal menyimpan pembagian tim berimbang.', true);
    }
  });

  container.querySelector('#picker-btn-simpan')?.addEventListener('click', async () => {
    if (!isComplete(state)) {
      onNotify?.('Selesaikan semua posisi sebelum menyimpan.', true);
      return;
    }
    const pin = await ensurePin();
    if (!pin) return;
    const simpanBtnEl = container.querySelector('#picker-btn-simpan');
    setAllBusy(simpanBtnEl, true, 'Menyimpan...');
    try {
      await onSave(eventId, getPicks(state), pin);
      clearDraft(eventId);
      onNotify?.('Line-up berhasil disimpan ke database.');
    } catch (err) {
      setAllBusy(simpanBtnEl, false);
      onNotify?.(err?.message || 'Gagal menyimpan line-up.', true);
    }
  });
}
