import { JERSEY_INVENTORY, getJerseyStyle } from '../lib/constants.js';
import {
  calculatePaymentSummary,
  formatRupiahFull,
  getExpectedFee,
  resolveRegistrationFee,
  splitRegistrations,
} from '../lib/quota.js';
import { assignBalancedTeams, swapPlayerSlots, wouldCreateCaptainConflict } from '../lib/teamBalancer.js';
import { computeMatchTimer, formatClock, formatStageLabel, generateSchedule } from '../lib/matches.js';
import {
  escapeHtml,
  floatingInputClass,
  floatingLabelClass,
  formatEventDate,
  getStatusBadgeMeta,
  setButtonBusy,
} from '../utils/dom.js';
import {
  buildBroadcastMessage,
  buildShortLinkUrl,
  getShortCodeValidationError,
  getShortLinkStatus,
} from '../lib/shortLinks.js';
import { bindShareOpenList } from '../components/shareOpenList.js';
import { renderFloatingDropdown, bindFloatingDropdowns } from '../components/floatingDropdown.js';

const ADMIN_TABS = [
  { id: 'kas', label: 'Open List & Kas', icon: 'fa-solid fa-wallet' },
  { id: 'teams', label: 'Pembagian Tim', icon: 'fa-solid fa-shuffle' },
  { id: 'matches', label: 'Pertandingan & Timer', icon: 'fa-solid fa-stopwatch' },
  { id: 'event', label: 'Pengaturan Event', icon: 'fa-solid fa-calendar-plus' },
  { id: 'broadcast', label: 'Link Broadcast', icon: 'fa-solid fa-link' },
];

function formatShortLinkDateTime(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function toDateTimeLocalValue(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function renderAdminView({ state, adminPin, adminTab, swapSourceId, eventFormMode = 'none', editingEventId = null, shortLinks = [], shortLinksLoading = false, shortLinksError = null }) {
  if (!adminPin) {
    return `
      <div class="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div class="text-center">
          <div class="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#BFE0C8] bg-[#EBF3ED] text-[#1E4D2B]">
            <i class="fa-solid fa-shield-halved text-lg" aria-hidden="true"></i>
          </div>
          <h1 class="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">Masukkan PIN</h1>
          <p class="mt-1 text-xs text-slate-500">Ketik 4 digit PIN Panel Admin</p>
        </div>

        <form id="admin-pin-form" class="mt-4">
          <div
            data-pin-boxes
            class="relative my-6 flex cursor-pointer items-center justify-center gap-3 py-2 sm:gap-4"
          >
            <input
              type="tel"
              id="admin-pin-input"
              name="pin"
              required
              inputmode="numeric"
              pattern="[0-9]*"
              autocomplete="one-time-code"
              maxlength="4"
              aria-label="PIN Admin 4 Digit"
              class="absolute inset-0 z-30 h-full w-full cursor-pointer opacity-0"
            />
            ${[0, 1, 2, 3]
              .map(
                (idx) => `
                  <div
                    data-pin-box="${idx}"
                    class="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border-2 flex items-center justify-center transition-all ${
                      idx === 0
                        ? 'scale-105 border-[#1E4D2B] bg-white shadow-sm ring-4 ring-[#1E4D2B]/15'
                        : 'border-slate-200 bg-slate-50/70'
                    }"
                  >
                    ${
                      idx === 0
                        ? '<div class="h-6 w-0.5 animate-pulse rounded-full bg-[#1E4D2B]"></div>'
                        : ''
                    }
                  </div>
                `
              )
              .join('')}
          </div>

          <div id="admin-pin-error" role="alert" class="mb-4 hidden rounded-xl border border-[#F4C7CD] bg-[#FCECEE] px-3 py-2 text-center text-xs font-bold text-[#881337]"></div>

          <div class="flex items-center gap-2">
            <button
              type="button"
              id="toggle-pin-visibility"
              aria-pressed="false"
              aria-label="Tampilkan PIN"
              class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-[#F4F5F3] text-slate-700 hover:bg-slate-200"
            >
              <i class="fa-solid fa-eye" aria-hidden="true"></i>
            </button>
            <button
              type="submit"
              class="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#1E4D2B] px-4 py-3 text-sm font-extrabold text-white transition-colors hover:bg-[#14331C]"
            >
              <i class="fa-solid fa-unlock-keyhole" aria-hidden="true"></i>
              <span>Masuk Panel Admin</span>
            </button>
          </div>
        </form>
      </div>
    `;
  }

  const { activeEvent, events = [], registrations, matches, goals } = state;

  return `
    <div class="space-y-5">
      <div class="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm print:hidden">
        <div class="flex items-center gap-2.5">
          <span class="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF3ED] text-[#1E4D2B]">
            <i class="fa-solid fa-shield-halved" aria-hidden="true"></i>
          </span>
          <div>
            <h1 class="text-sm font-extrabold text-[#1E4D2B] uppercase sm:text-base">Panel Admin</h1>
            <p class="text-[11px] text-slate-500">Pilih menu pengelolaan di bawah</p>
          </div>
        </div>

        <button
          type="button"
          id="admin-logout-btn"
          class="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#F4C7CD] bg-[#FCECEE] px-3 py-2 text-xs font-bold text-[#881337] hover:bg-[#F9D8DD]"
        >
          <i class="fa-solid fa-right-from-bracket" aria-hidden="true"></i>
          <span>Kunci Panel</span>
        </button>
      </div>

      <div class="grid grid-cols-2 gap-2.5 lg:grid-cols-5 print:hidden" role="tablist" aria-label="Menu Admin">
        ${ADMIN_TABS.map((tab) => {
    const active = adminTab === tab.id;
    return `
            <button
              type="button"
              role="tab"
              data-admin-tab="${tab.id}"
              aria-selected="${active ? 'true' : 'false'}"
              class="flex w-full flex-row items-center justify-center gap-2 rounded-2xl border p-3 text-center shadow-xs transition-colors sm:flex-col sm:p-4 ${active
        ? 'border-[#CFA259] bg-[#1E4D2B] text-white ring-2 ring-[#CFA259]/40'
        : 'border-slate-200 bg-white text-slate-800 hover:border-[#1E4D2B]/40 hover:bg-[#EBF3ED]/60'
      }"
            >
              <span class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl sm:h-9 sm:w-9 ${active ? 'bg-[#CFA259] text-[#14331C]' : 'bg-[#EBF3ED] text-[#1E4D2B]'
      }">
                <i class="${tab.icon} text-sm" aria-hidden="true"></i>
              </span>
              <span class="text-xs leading-tight font-extrabold uppercase tracking-wide sm:text-sm">${tab.label}</span>
            </button>
          `;
  }).join('')}
      </div>

      ${adminTab === 'kas'
      ? renderAdminKasTab({ activeEvent, registrations })
      : adminTab === 'teams'
        ? renderAdminTeamsTab({ activeEvent, registrations, swapSourceId })
        : adminTab === 'matches'
          ? renderAdminMatchesTab({ activeEvent, registrations, matches, goals })
          : adminTab === 'broadcast'
            ? renderAdminBroadcastTab({ events, shortLinks, shortLinksLoading, shortLinksError })
            : renderAdminEventTab({ activeEvent, events, eventFormMode, editingEventId })
    }
    </div>
  `;
}

function renderKasPrintReport({ activeEvent, active, waitingList, feeRegular, feeGoalkeeper }) {
  const printedAt = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());

  const jerseyOrder = Array.isArray(activeEvent.active_jerseys) ? activeEvent.active_jerseys : [];
  const sortedActive = [...active].sort((a, b) => {
    const teamA = a.assigned_team || '';
    const teamB = b.assigned_team || '';
    if (!teamA && !teamB) return 0;
    if (!teamA) return 1;
    if (!teamB) return -1;
    const idxA = jerseyOrder.indexOf(teamA);
    const idxB = jerseyOrder.indexOf(teamB);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return teamA.localeCompare(teamB, 'id');
  });

  return `
    <section id="kas-print-report" class="hidden print:block text-slate-900">
      <div class="border-b-2 border-[#1E4D2B] pb-3">
        <div class="flex items-start justify-between gap-4">
          <div>
            <p class="text-[11px] font-extrabold tracking-wider text-[#1E4D2B] uppercase">Sembada Warrior</p>
            <h1 class="text-lg font-black text-slate-900 uppercase">LAPORAN OPEN LIST &amp; KAS</h1>
            <p class="mt-0.5 text-sm font-bold text-slate-800">${escapeHtml(activeEvent.title)}</p>
            <p class="text-xs text-slate-600">
              ${escapeHtml(formatEventDate(activeEvent.event_date))}${activeEvent.kickoff_time ? ` • ${escapeHtml(activeEvent.kickoff_time)}` : ''} • ${escapeHtml(activeEvent.venue)}
            </p>
          </div>
          <div class="text-right text-[11px] text-slate-500">
            <p>Dicetak:</p>
            <p class="font-semibold text-slate-700">${escapeHtml(printedAt)}</p>
          </div>
        </div>
      </div>

      <p class="mt-2.5 text-[11px] text-slate-600">
        Iuran event: Reguler <span class="font-bold text-slate-800">${escapeHtml(formatRupiahFull(feeRegular))}</span> •
        Kiper (GK) <span class="font-bold text-slate-800">${escapeHtml(formatRupiahFull(feeGoalkeeper))}</span>
      </p>

      <div class="mt-3">
        <h2 class="mb-1.5 text-xs font-extrabold text-[#1E4D2B] uppercase">Daftar Pemain Aktif (${sortedActive.length})</h2>
        <table class="w-full border-collapse text-xs">
          <thead>
            <tr class="border-y border-slate-400 bg-slate-100 text-left text-[10px] font-extrabold text-slate-700 uppercase">
              <th class="px-2 py-1.5 w-8">No</th>
              <th class="px-2 py-1.5">Nama Pemain</th>
              <th class="px-2 py-1.5 w-16">Posisi</th>
              <th class="px-2 py-1.5 w-24">Jersey</th>
              <th class="px-2 py-1.5 w-28 text-right">Nominal</th>
              <th class="px-2 py-1.5 w-24 text-center">Status</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200">
            ${sortedActive.length === 0
      ? `<tr><td colspan="6" class="px-2 py-3 text-center text-slate-500">Belum ada pemain di Open List.</td></tr>`
      : sortedActive
        .map((reg, idx) => {
          const nominal = resolveRegistrationFee(reg, activeEvent);
          return `
                        <tr>
                          <td class="px-2 py-1.5 text-slate-500">${idx + 1}</td>
                          <td class="px-2 py-1.5 font-semibold text-slate-900">${escapeHtml(reg.player?.name || 'Pemain')}</td>
                          <td class="px-2 py-1.5 font-bold text-slate-700">${escapeHtml(reg.registered_position)}</td>
                          <td class="px-2 py-1.5 text-slate-700">${escapeHtml(reg.assigned_team || '-')}</td>
                          <td class="px-2 py-1.5 text-right font-semibold text-slate-800">${escapeHtml(formatRupiahFull(nominal))}</td>
                          <td class="px-2 py-1.5 text-center text-slate-900">
                            <span class="inline-flex items-center gap-1.5 font-semibold">
                              <span class="inline-block h-3.5 w-3.5 border border-slate-800"></span>
                              <span>Lunas</span>
                            </span>
                          </td>
                        </tr>
                      `;
        })
        .join('')
    }
          </tbody>
        </table>
      </div>

      ${waitingList.length > 0
      ? `
            <div class="mt-4">
              <h2 class="mb-1.5 text-xs font-extrabold text-[#78350F] uppercase">Antrean Waiting List (${waitingList.length})</h2>
              <table class="w-full border-collapse text-xs">
                <thead>
                  <tr class="border-y border-slate-400 bg-slate-100 text-left text-[10px] font-extrabold text-slate-700 uppercase">
                    <th class="px-2 py-1.5 w-8">No</th>
                    <th class="px-2 py-1.5">Nama Pemain</th>
                    <th class="px-2 py-1.5 w-16">Posisi</th>
                    <th class="px-2 py-1.5 w-28">Keterangan</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-200">
                  ${waitingList
        .map(
          (reg, idx) => `
                        <tr>
                          <td class="px-2 py-1.5 text-slate-500">${idx + 1}</td>
                          <td class="px-2 py-1.5 font-semibold text-slate-900">${escapeHtml(reg.player?.name || 'Pemain')}</td>
                          <td class="px-2 py-1.5 font-bold text-slate-700">${escapeHtml(reg.registered_position)}</td>
                          <td class="px-2 py-1.5 text-slate-600">Waiting List</td>
                        </tr>
                      `
        )
        .join('')}
                </tbody>
              </table>
            </div>
          `
      : ''
    }
    </section>
  `;
}

function renderAdminKasTab({ activeEvent, registrations }) {
  if (!activeEvent) {
    return `<div class="rounded-2xl bg-white p-6 text-sm text-slate-600 shadow-sm">Buat event terlebih dahulu di tab Pengaturan Event.</div>`;
  }

  const { active, waitingList } = splitRegistrations(registrations);
  const summary = calculatePaymentSummary(registrations);
  const feeRegular = getExpectedFee('CB', activeEvent);
  const feeGoalkeeper = getExpectedFee('GK', activeEvent);

  return `
    ${renderKasPrintReport({ activeEvent, active, waitingList, feeRegular, feeGoalkeeper })}

    <div class="space-y-4 print:hidden">
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div class="rounded-2xl border border-[#BFE0C8] bg-[#EBF3ED] p-4">
          <p class="text-xs font-bold text-[#1E4D2B] uppercase">Total Kas Masuk</p>
          <p class="mt-1 text-2xl font-black text-[#14331C]">${escapeHtml(formatRupiahFull(summary.totalCollected))}</p>
        </div>
        <div class="rounded-2xl border border-[#EAD5A8] bg-[#F9F3E6] p-4">
          <p class="text-xs font-bold text-[#78350F] uppercase">Status Lunas (Aktif)</p>
          <p class="mt-1 text-2xl font-black text-[#78350F]">${summary.paidActiveCount} / ${summary.totalActiveCount}</p>
        </div>
        <div class="rounded-2xl border border-[#CBD5E1] bg-[#EEF1F4] p-4">
          <p class="text-xs font-bold text-slate-700 uppercase">Antrean Waiting List</p>
          <p class="mt-1 text-2xl font-black text-slate-900">${waitingList.length} Pemain</p>
        </div>
      </div>

      <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h2 class="text-sm font-extrabold text-[#1E4D2B] uppercase">
            Daftar Pemain Aktif &amp; Pencatatan Iuran (${active.length})
          </h2>
          <button
            type="button"
            id="print-kas-btn"
            class="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#CFA259] px-3.5 py-2 text-xs font-extrabold text-[#14331C] shadow-xs transition-colors hover:bg-[#BE9147]"
          >
            <i class="fa-solid fa-print" aria-hidden="true"></i>
            <span>Cetak Open List &amp; Kas</span>
          </button>
        </div>
        <p class="mt-2.5 text-xs font-semibold text-slate-500">
          Iuran event: Pemain reguler <span class="font-extrabold text-slate-700">${escapeHtml(formatRupiahFull(feeRegular))}</span>
          • Kiper (GK) <span class="font-extrabold text-slate-700">${escapeHtml(formatRupiahFull(feeGoalkeeper))}</span>
          — berlaku untuk semua pendaftar yang belum lunas.
        </p>

        <div class="mt-3 divide-y divide-slate-100">
          ${active.length === 0
      ? `<p class="py-6 text-center text-xs text-slate-500">Belum ada pemain di Open List.</p>`
      : active
        .map((reg, idx) => {
          const name = reg.player?.name || 'Pemain';
          const defaultNominal = resolveRegistrationFee(reg, activeEvent);
          return `
                      <div class="flex flex-wrap items-center justify-between gap-3 py-3" data-reg-row="${escapeHtml(reg.id)}">
                        <div class="flex min-w-[180px] items-center gap-2.5">
                          <span class="w-5 text-xs font-bold text-slate-400">${idx + 1}.</span>
                          <span class="rounded bg-[#EBF3ED] px-2 py-0.5 text-[11px] font-extrabold text-[#1E4D2B]">
                            ${escapeHtml(reg.registered_position)}
                          </span>
                          <div>
                            <p class="text-sm font-bold text-slate-900">${escapeHtml(name)}</p>
                            <p class="text-[11px] text-slate-500">${reg.registered_position === 'GK' ? 'Kiper (GK) • ' : ''}Jersey: ${escapeHtml(reg.assigned_team || 'Belum dibagi')}</p>
                          </div>
                        </div>

                        <div class="flex flex-wrap items-center gap-2">
                          <div class="relative w-32">
                            <input
                              type="number"
                              min="0"
                              step="5000"
                              id="pay-amt-${escapeHtml(reg.id)}"
                              value="${defaultNominal}"
                              placeholder=" "
                              class="${floatingInputClass('min-h-10 px-2.5 pt-3.5 pb-1.5 text-base font-bold text-slate-800 sm:text-sm')}"
                            />
                            <label for="pay-amt-${escapeHtml(reg.id)}" class="${floatingLabelClass()}">Nominal Iuran</label>
                          </div>
                          <button
                            type="button"
                            data-toggle-pay="${escapeHtml(reg.id)}"
                            data-current-paid="${reg.payment_status ? 'true' : 'false'}"
                            class="inline-flex min-h-10 items-center rounded-lg px-3 py-2 text-xs font-extrabold text-white transition-colors ${reg.payment_status
              ? 'bg-[#1E4D2B] hover:bg-[#14331C]'
              : 'bg-[#B91C1C] hover:bg-[#991B1B]'
            }"
                          >
                            ${reg.payment_status ? 'LUNAS' : 'Tandai Lunas'}
                          </button>
                          <button
                            type="button"
                            data-save-pay="${escapeHtml(reg.id)}"
                            class="inline-flex min-h-10 items-center rounded-lg border border-slate-300 bg-[#F4F5F3] px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200"
                            title="Simpan nominal"
                          >
                            Simpan
                          </button>
                          <button
                            type="button"
                            data-remove-reg="${escapeHtml(reg.id)}"
                            class="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#F4C7CD] bg-[#FCECEE] text-[#881337] hover:bg-[#F9D8DD]"
                            aria-label="Hapus ${escapeHtml(name)}"
                          >
                            <i class="fa-solid fa-trash text-xs" aria-hidden="true"></i>
                          </button>
                        </div>
                      </div>
                    `;
        })
        .join('')
    }
        </div>
      </section>

      <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h2 class="border-b border-slate-100 pb-3 text-sm font-extrabold text-[#78350F] uppercase">
          Antrean Waiting List (${waitingList.length})
        </h2>
        <div class="mt-3 divide-y divide-slate-100">
          ${waitingList.length === 0
      ? `<p class="py-4 text-center text-xs text-slate-500">Tidak ada pemain di Waiting List.</p>`
      : waitingList
        .map(
          (reg, idx) => `
                      <div class="flex flex-wrap items-center justify-between gap-2 py-2.5">
                        <div class="flex items-center gap-2.5">
                          <span class="text-xs font-bold text-slate-500">${idx + 1}.</span>
                          <span class="rounded bg-[#F9F3E6] px-2 py-0.5 text-[11px] font-extrabold text-[#78350F]">
                            ${escapeHtml(reg.registered_position)}
                          </span>
                          <span class="text-sm font-bold text-slate-800">${escapeHtml(reg.player?.name || 'Pemain')}</span>
                        </div>
                        <div class="flex items-center gap-2">
                          <button
                            type="button"
                            data-promote-wl="${escapeHtml(reg.id)}"
                            class="inline-flex items-center gap-1.5 rounded-lg bg-[#1E4D2B] min-h-10 px-3 py-2 text-xs font-bold text-white hover:bg-[#14331C]"
                          >
                            <i class="fa-solid fa-arrow-up text-[10px]" aria-hidden="true"></i>
                            <span>Promosikan</span>
                          </button>
                          <button
                            type="button"
                            data-remove-reg="${escapeHtml(reg.id)}"
                            class="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#F4C7CD] bg-[#FCECEE] text-[#881337]"
                            aria-label="Hapus dari WL"
                          >
                            <i class="fa-solid fa-trash text-xs" aria-hidden="true"></i>
                          </button>
                        </div>
                      </div>
                    `
        )
        .join('')
    }
        </div>
      </section>
    </div>
  `;
}

function renderAdminTeamsTab({ activeEvent, registrations, swapSourceId }) {
  if (!activeEvent) {
    return `<div class="rounded-2xl bg-white p-6 text-sm text-slate-600 shadow-sm">Belum ada event aktif.</div>`;
  }

  const jerseys = activeEvent.active_jerseys || [];
  const activeRegs = registrations.filter((r) => !r.is_wl);

  return `
    <div class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <h2 class="text-sm font-extrabold text-[#1E4D2B] uppercase">Generator & Penukaran Tim</h2>
          <p class="mt-0.5 text-xs text-slate-600">
            ${swapSourceId
      ? 'Mode Tukar Aktif: Klik pemain kedua berposisi sama untuk menukar timnya. Posisi mengikuti data pendaftaran dan tidak bisa diubah.'
      : 'Acak pemain merata per posisi, atau klik dua pemain berposisi sama untuk menukar tim secara manual. Posisi pemain terkunci sesuai data pendaftaran.'
    }
          </p>
        </div>

        <button
          type="button"
          id="shuffle-teams-btn"
          class="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#CFA259] px-4 py-2.5 text-xs font-extrabold text-[#14331C] shadow-sm hover:bg-[#BE9147] sm:text-sm"
        >
          <i class="fa-solid fa-shuffle" aria-hidden="true"></i>
          <span>Acak Tim Berimbang</span>
        </button>
      </div>

      <div class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        ${jerseys
      .map((jersey) => {
        const style = getJerseyStyle(jersey);
        const players = activeRegs.filter((r) => r.assigned_team === jersey);
        const captain = players.find((r) => r.is_captain);

        return `
              <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div
                  class="flex items-center justify-between rounded-xl border px-3 py-2"
                  style="background-color: ${style.pastelBg}; border-color: ${style.pastelBorder}; color: ${style.pastelText};"
                >
                  <span class="flex items-center gap-2 text-sm font-extrabold uppercase">
                    <i class="fa-solid fa-shirt" style="color: ${style.jerseyHex};" aria-hidden="true"></i>
                    <span>${escapeHtml(jersey)}</span>
                  </span>
                  <span class="text-xs font-bold">${players.length}/11</span>
                </div>

                <p class="mt-2 flex items-center gap-1.5 text-[11px] font-bold text-[#78350F]">
                  <i class="fa-solid fa-crown text-[10px]" aria-hidden="true"></i>
                  <span>${captain ? `Kapten: ${escapeHtml(captain.player?.name || 'Pemain')}` : 'Belum ada kapten'}</span>
                </p>

                <div class="mt-3 space-y-1.5">
                  ${players.length === 0
            ? `<p class="py-4 text-center text-xs text-slate-500">Belum ada pemain.</p>`
            : players
              .map((reg) => {
                const isSource = reg.id === swapSourceId;
                return `
                              <button
                                type="button"
                                data-swap-player="${escapeHtml(reg.id)}"
                                class="flex min-h-10 w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs transition-colors ${isSource
                    ? 'border-[#CFA259] bg-[#F9F3E6] ring-2 ring-[#CFA259]'
                    : 'border-slate-200 bg-white hover:bg-[#EBF3ED]'
                  }"
                              >
                                <span class="flex min-w-0 items-center gap-2">
                                  <span class="rounded bg-[#EEF1F4] px-1.5 py-0.5 font-extrabold text-[#1E4D2B]">
                                    ${escapeHtml(reg.pitch_slot || reg.registered_position)}
                                  </span>
                                  <span class="truncate font-bold text-slate-900">${escapeHtml(reg.player?.name || 'Pemain')}</span>
                                  ${reg.is_captain ? `<span class="inline-flex shrink-0 items-center gap-1 rounded border border-[#EAD5A8] bg-[#F9F3E6] px-1.5 py-0.5 text-[10px] font-extrabold text-[#78350F]"><i class="fa-solid fa-crown text-[9px]" aria-hidden="true"></i>Kapten</span>` : ''}
                                </span>
                                <i class="fa-solid fa-right-left text-slate-400" aria-hidden="true"></i>
                              </button>
                            `;
              })
              .join('')
          }
                </div>

                <form data-captain-form="${escapeHtml(jersey)}" class="mt-3 border-t border-slate-100 pt-3">
                  <div class="flex items-stretch gap-2">
                    ${renderFloatingDropdown({
                      id: `captain-${jersey}`,
                      name: 'registration_id',
                      label: `Kapten Tim ${jersey}`,
                      required: true,
                      disabled: players.length === 0,
                      value: players.find((reg) => reg.is_captain)?.id || players[0]?.id || '',
                      options: players.length
                        ? players.map((reg) => ({
                            value: reg.id,
                            label: `${reg.player?.name || 'Pemain'} (${reg.pitch_slot || reg.registered_position})`,
                          }))
                        : [{ value: '', label: 'Belum ada pemain' }],
                      wrapperClass: 'min-w-0 flex-1',
                      triggerExtraClass: 'min-h-10',
                    })}
                    <button
                      type="submit"
                      ${players.length ? '' : 'disabled'}
                      class="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#CFA259] px-3 py-2 text-xs font-extrabold text-[#14331C] transition-colors hover:bg-[#BE9147] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <i class="fa-solid fa-crown text-xs" aria-hidden="true"></i>
                      <span>Tetapkan</span>
                    </button>
                  </div>
                  ${captain
            ? `<button
                           type="button"
                           data-clear-captain="${escapeHtml(jersey)}"
                           class="mt-1.5 inline-flex min-h-8 items-center gap-1 text-[11px] font-bold text-[#881337] underline decoration-[#F4C7CD] underline-offset-4 hover:text-[#991B1B]"
                         >
                           <i class="fa-solid fa-xmark text-[10px]" aria-hidden="true"></i>
                           <span>Lepas Kapten</span>
                         </button>`
            : ''
          }
                </form>
              </section>
            `;
      })
      .join('')}
      </div>
    </div>
  `;
}

function renderAdminMatchesTab({ activeEvent, registrations, matches, goals }) {
  if (!activeEvent) {
    return `<div class="rounded-2xl bg-white p-6 text-sm text-slate-600 shadow-sm">Belum ada event aktif.</div>`;
  }

  const activeRegs = registrations.filter((r) => !r.is_wl);

  return `
    <div class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <h2 class="text-sm font-extrabold text-[#1E4D2B] uppercase">Jadwal, Timer & Pencatatan Gol</h2>
          <p class="mt-0.5 text-xs text-slate-600">
            Format aktif: <span class="font-bold">${activeEvent.match_format === 'knockout' ? 'Knockout' : 'Round Robin'}</span> (${activeEvent.team_count} Tim)
          </p>
        </div>

        <form id="generate-schedule-form" class="flex items-center gap-2">
          <div class="relative w-28">
            <input
              type="number"
              id="default-duration-input"
              name="duration_minutes"
              min="1"
              max="120"
              value="15"
              placeholder=" "
              class="${floatingInputClass('min-h-10 px-2.5 pt-3.5 pb-1.5 text-center text-base font-bold sm:text-sm')}"
            />
            <label for="default-duration-input" class="${floatingLabelClass()}">Durasi (menit)</label>
          </div>
          <button
            type="submit"
            class="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#1E4D2B] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[#14331C]"
          >
            <i class="fa-solid fa-calendar-check" aria-hidden="true"></i>
            <span>Buat Jadwal Otomatis</span>
          </button>
        </form>
      </div>

      ${matches.length === 0
      ? `<div class="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 shadow-sm">Belum ada jadwal pertandingan. Klik "Buat Jadwal Otomatis".</div>`
      : matches
        .map((m) => {
          const timer = computeMatchTimer(m);
          const matchGoals = goals.filter((g) => g.match_id === m.id);
          const homeRegs = activeRegs.filter((r) => r.assigned_team === m.home_team);

          return `
                  <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                      <div class="flex items-center gap-2">
                        <span class="rounded bg-[#EBF3ED] px-2 py-0.5 text-[11px] font-extrabold text-[#1E4D2B] uppercase">
                          ${escapeHtml(formatStageLabel(m.stage))} #${m.match_order}
                        </span>
                        <h3 class="text-sm font-extrabold text-slate-900 uppercase">
                          ${escapeHtml(m.home_team)} (${m.home_score}) vs (${m.away_score}) ${escapeHtml(m.away_team)}
                        </h3>
                      </div>

                      <div class="flex items-center gap-2">
                        ${renderFloatingDropdown({
                          id: `match-status-${m.id}`,
                          label: 'Status',
                          value: m.status || 'scheduled',
                          selectAttrs: `data-match-status="${escapeHtml(m.id)}"`,
                          options: [
                            { value: 'scheduled', label: 'Terjadwal' },
                            { value: 'live', label: 'Berlangsung (Live)' },
                            { value: 'finished', label: 'Selesai' },
                          ],
                          wrapperClass: 'w-44',
                          triggerExtraClass: 'min-h-10 px-3 pt-3.5 pb-1.5 text-xs font-bold text-slate-800',
                          menuAlign: 'right',
                        })}
                      </div>
                    </div>

                    <!-- Match Timer Bar -->
                    <div class="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EAD5A8] bg-[#F9F3E6] p-3">
                      <div class="flex items-center gap-3">
                        <span class="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#1E4D2B] text-white">
                          <i class="fa-solid fa-stopwatch" aria-hidden="true"></i>
                        </span>
                        <div>
                          <div class="flex items-center gap-2">
                            <span
                              data-timer-clock="${escapeHtml(m.id)}"
                              class="font-mono text-xl font-black text-[#14331C]"
                            >
                              ${formatClock(timer.elapsedSeconds)}
                            </span>
                            <span class="text-xs font-bold text-[#78350F]">
                              / ${formatClock(m.duration_minutes * 60)}
                            </span>
                          </div>
                          <p class="text-[11px] font-semibold text-[#78350F]">
                            Sisa waktu: <span data-timer-remaining="${escapeHtml(m.id)}">${formatClock(timer.remainingSeconds)}</span>
                          </p>
                        </div>
                      </div>

                      <div class="flex flex-wrap items-center gap-1.5">
                        ${m.timer_running
              ? `<button
                                 type="button"
                                 data-timer-action="pause"
                                 data-match-id="${escapeHtml(m.id)}"
                                 class="inline-flex items-center gap-1.5 rounded-lg bg-[#78350F] min-h-10 px-3 py-2 text-xs font-extrabold text-white hover:bg-[#5E290B]"
                               >
                                 <i class="fa-solid fa-pause" aria-hidden="true"></i>
                                 <span>Jeda</span>
                               </button>`
              : `<button
                                 type="button"
                                 data-timer-action="start"
                                 data-match-id="${escapeHtml(m.id)}"
                                 class="inline-flex items-center gap-1.5 rounded-lg bg-[#1E4D2B] min-h-10 px-3 py-2 text-xs font-extrabold text-white hover:bg-[#14331C]"
                               >
                                 <i class="fa-solid fa-play" aria-hidden="true"></i>
                                 <span>Mulai</span>
                               </button>`
            }
                        <button
                          type="button"
                          data-timer-action="reset"
                          data-match-id="${escapeHtml(m.id)}"
                          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white min-h-10 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
                        >
                          <i class="fa-solid fa-rotate-left" aria-hidden="true"></i>
                          <span>Reset</span>
                        </button>
                      </div>
                    </div>

                    <!-- Record Goal Form -->
                    <form data-goal-form="${escapeHtml(m.id)}" data-home-team="${escapeHtml(m.home_team)}" data-away-team="${escapeHtml(m.away_team)}" class="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-center">
                      <div class="sm:col-span-3">
                        ${renderFloatingDropdown({
                          id: `goal-team-${m.id}`,
                          name: 'team_name',
                          label: 'Tim Pencetak',
                          value: m.home_team,
                          options: [
                            { value: m.home_team, label: m.home_team },
                            { value: m.away_team, label: m.away_team },
                          ],
                          triggerExtraClass: 'min-h-10 px-2.5 pt-3.5 pb-1.5 text-xs font-bold',
                        })}
                      </div>

                      <div class="sm:col-span-5">
                        ${renderFloatingDropdown({
                          id: `goal-player-${m.id}`,
                          name: 'player_id',
                          label: 'Nama Pemain',
                          required: true,
                          value: homeRegs[0]?.player_id || '',
                          options: homeRegs.map((r) => ({
                            value: r.player_id,
                            label: `${r.player?.name || 'Pemain'} (${r.registered_position})`,
                            group: m.home_team,
                          })),
                          triggerExtraClass: 'min-h-10 px-2.5 pt-3.5 pb-1.5 text-xs font-bold',
                        })}
                      </div>

                      <div class="flex items-center gap-1.5 py-2 sm:col-span-2">
                        <input type="checkbox" id="og-${escapeHtml(m.id)}" name="is_own_goal" class="h-4 w-4 accent-[#1E4D2B]" />
                        <label for="og-${escapeHtml(m.id)}" class="text-xs font-bold text-slate-700">Own Goal</label>
                      </div>

                      <div class="sm:col-span-2">
                        <button
                          type="submit"
                          class="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-[#1E4D2B] px-3 py-2 text-xs font-extrabold text-white hover:bg-[#14331C]"
                        >
                          <i class="fa-solid fa-futbol" aria-hidden="true"></i>
                          <span>+ Gol</span>
                        </button>
                      </div>
                    </form>

                    ${matchGoals.length > 0
              ? `<div class="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2.5">
                             ${matchGoals
                .map(
                  (g) => `
                                   <span class="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-[#F4F5F3] px-2.5 py-1 text-xs font-semibold text-slate-800">
                                     <i class="fa-solid fa-futbol text-[10px] text-[#1E4D2B]" aria-hidden="true"></i>
                                     <span>${escapeHtml(g.player?.name || 'Pemain')} (${escapeHtml(g.team_name)})${g.is_own_goal ? ' [OG]' : ''}</span>
                                     <button
                                       type="button"
                                       data-delete-goal="${escapeHtml(g.id)}"
                                       class="ml-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#B91C1C] hover:bg-[#FCECEE] hover:text-[#991B1B]"
                                       aria-label="Hapus gol ${escapeHtml(g.player?.name || 'Pemain')}"
                                     >
                                       <i class="fa-solid fa-xmark" aria-hidden="true"></i>
                                     </button>
                                   </span>
                                 `
                )
                .join('')}
                           </div>`
              : ''
            }
                  </section>
                `;
        })
        .join('')
    }
    </div>
  `;
}

function renderAdminBroadcastTab({ events = [], shortLinks = [], shortLinksLoading = false, shortLinksError = null }) {
  const eligibleEvents = events.filter((evt) => evt.status !== 'finished');
  const baseUrl = globalThis.location
    ? `${globalThis.location.origin}${globalThis.location.pathname.replace(/\/s\/[^/]+\/?$/, '')}`
    : '';
  const defaultExpiry = eligibleEvents[0]?.event_date ? `${eligibleEvents[0].event_date}T23:59` : '';

  return `
    <div class="space-y-4">
      <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h2 class="text-sm font-extrabold text-[#1E4D2B] uppercase">Buat Link Broadcast</h2>

        <form id="short-link-form" class="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div class="relative">
            <input
              type="text"
              id="short-link-campaign"
              name="campaign_name"
              maxlength="80"
              placeholder=" "
              class="${floatingInputClass('min-h-10')}"
            />
            <label for="short-link-campaign" class="${floatingLabelClass()}">Nama Kampanye (opsional)</label>
          </div>

          <div class="relative">
            <input
              type="text"
              id="short-link-code"
              name="code"
              maxlength="20"
              autocomplete="off"
              spellcheck="false"
              placeholder=" "
              aria-describedby="short-link-code-help"
              class="${floatingInputClass('min-h-10')}"
            />
            <label for="short-link-code" class="${floatingLabelClass()}">Alias Link (opsional)</label>
          </div>

          ${renderFloatingDropdown({
            id: 'short-link-event',
            name: 'event_id',
            label: 'Event Tujuan',
            required: true,
            value: eligibleEvents[0]?.id || '',
            options: eligibleEvents.map((evt) => ({
              value: evt.id,
              label: `${evt.title} (${formatEventDate(evt.event_date)})`,
              attrs: `data-event-date="${escapeHtml(evt.event_date || '')}"`,
            })),
            triggerExtraClass: 'min-h-10',
          })}

          <div class="relative">
            <input
              type="datetime-local"
              id="short-link-expires-at"
              name="expires_at"
              value="${escapeHtml(defaultExpiry)}"
              placeholder=" "
              class="${floatingInputClass('min-h-10')}"
            />
            <label for="short-link-expires-at" class="${floatingLabelClass({ alwaysFloat: true })}">Kedaluwarsa (opsional)</label>
          </div>

          <div id="short-link-form-error" role="alert" class="hidden rounded-xl border border-[#F4C7CD] bg-[#FCECEE] p-3 text-xs font-semibold text-[#881337] sm:col-span-2"></div>

          <button
            type="submit"
            class="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#1E4D2B] px-4 py-3 text-sm font-extrabold text-white transition-colors hover:bg-[#14331C] disabled:cursor-not-allowed disabled:opacity-60 sm:col-span-2"
          >
            <i class="fa-solid fa-link" aria-hidden="true"></i>
            <span>Buat Link</span>
          </button>
        </form>
      </section>

      <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <h2 class="border-b border-slate-100 pb-3 text-sm font-extrabold text-[#1E4D2B] uppercase">Daftar Link Broadcast</h2>

        ${shortLinksLoading
      ? `<p class="flex items-center justify-center gap-2 py-8 text-xs font-semibold text-slate-500"><i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i><span>Memuat link broadcast...</span></p>`
      : shortLinksError
        ? `<div role="alert" class="mt-3 rounded-xl border border-[#F4C7CD] bg-[#FCECEE] p-4 text-xs font-semibold text-[#881337]">${escapeHtml(shortLinksError)}</div>`
        : shortLinks.length === 0
          ? `<p class="py-6 text-center text-xs text-slate-500">Belum ada link broadcast. Buat link pertamamu lewat form di atas.</p>`
          : `<div class="mt-3">
                    <table class="broadcast-table w-full border-collapse text-left">
                      <thead>
                        <tr class="border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wide text-slate-500">
                          <th scope="col" class="py-2.5 pr-3 font-extrabold">Link</th>
                          <th scope="col" class="py-2.5 pr-3 font-extrabold">Event</th>
                          <th scope="col" class="py-2.5 pr-3 font-extrabold">Status</th>
                          <th scope="col" class="py-2.5 pr-3 font-extrabold">Klik</th>
                          <th scope="col" class="py-2.5 pr-3 font-extrabold">Kedaluwarsa</th>
                          <th scope="col" class="w-28 py-2.5 text-center font-extrabold"><span class="sr-only">Aksi</span></th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-slate-100">
                        ${shortLinks
            .map((link, idx) => {
              const event = events.find((evt) => evt.id === link.event_id) || null;
              const status = getShortLinkStatus(link);
              const shortUrl = buildShortLinkUrl(link.code, baseUrl);
              const message = event ? buildBroadcastMessage(event, shortUrl) : '';
              const menuPosition =
                idx >= shortLinks.length - 2 ? 'bottom-full mb-1' : 'top-full mt-1';
              return `
                              <tr data-short-link-row="${escapeHtml(link.id)}">
                                <td class="py-3 pr-3 align-top">
                                  <p class="text-sm font-extrabold break-all text-slate-900">/s/${escapeHtml(link.code)}</p>
                                  ${link.campaign_name ? `<p class="mt-0.5 text-[11px] text-slate-500">${escapeHtml(link.campaign_name)}</p>` : ''}
                                </td>
                                <td class="py-3 pr-3 align-top" data-label="Event">
                                  <p class="text-sm font-bold text-slate-800">${escapeHtml(event?.title || 'Event terhapus')}</p>
                                  <p class="mt-0.5 text-[11px] text-slate-500">${escapeHtml(formatEventDate(event?.event_date))}</p>
                                </td>
                                <td class="py-3 pr-3 align-top" data-label="Status">
                                  <span class="inline-flex rounded border px-1.5 py-0.5 text-[10px] font-extrabold ${escapeHtml(status.classes)}">${escapeHtml(status.label)}</span>
                                </td>
                                <td class="py-3 pr-3 align-top" data-label="Klik">
                                  <p class="text-sm font-extrabold text-slate-900">${Number(link.clicks_count || 0).toLocaleString('id-ID')}</p>
                                  <p class="mt-0.5 text-[11px] text-slate-500">${link.last_clicked_at ? `Terakhir ${escapeHtml(formatShortLinkDateTime(link.last_clicked_at))}` : 'Belum pernah diklik'}</p>
                                </td>
                                <td class="py-3 pr-3 align-top text-xs font-semibold text-slate-600" data-label="Kedaluwarsa">
                                  ${link.expires_at ? escapeHtml(formatShortLinkDateTime(link.expires_at)) : 'Tanpa kedaluwarsa'}
                                </td>
                                <td class="py-3 align-top">
                                  <div class="flex items-center justify-center gap-1.5">
                                    <button
                                      type="button"
                                      data-copy-share-url="${escapeHtml(shortUrl)}"
                                      aria-label="Salin link /s/${escapeHtml(link.code)}"
                                      title="Salin link"
                                      class="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#BFE0C8] bg-[#EBF3ED] text-[#1E4D2B] hover:bg-[#DCECE0]"
                                    >
                                      <i class="fa-solid fa-copy text-xs" aria-hidden="true"></i>
                                    </button>
                                    <div class="relative inline-block" data-short-menu-wrap>
                                      <button
                                        type="button"
                                        data-short-menu-toggle="${escapeHtml(link.id)}"
                                        aria-haspopup="menu"
                                        aria-expanded="false"
                                        aria-label="Menu aksi link /s/${escapeHtml(link.code)}"
                                        class="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                                      >
                                        <i class="fa-solid fa-ellipsis-vertical text-sm" aria-hidden="true"></i>
                                      </button>
                                      <div
                                        data-short-menu="${escapeHtml(link.id)}"
                                        role="menu"
                                        aria-label="Aksi link /s/${escapeHtml(link.code)}"
                                        class="absolute ${menuPosition} right-0 z-30 hidden w-52 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-left shadow-xl"
                                      >
                                        <a
                                          href="https://wa.me/?text=${escapeHtml(encodeURIComponent(message))}"
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          role="menuitem"
                                          class="flex w-full items-center gap-2 px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-[#EBF3ED]"
                                        >
                                          <i class="fa-brands fa-whatsapp text-sm" aria-hidden="true"></i>
                                          <span>Share WhatsApp</span>
                                        </a>
                                        <button
                                          type="button"
                                          role="menuitem"
                                          data-share-native
                                          data-share-title="${escapeHtml(event?.title || '')}"
                                          data-share-text="${escapeHtml(encodeURIComponent(message))}"
                                          data-share-url="${escapeHtml(shortUrl)}"
                                          class="flex w-full items-center gap-2 px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-[#EBF3ED]"
                                        >
                                          <i class="fa-solid fa-share-nodes text-xs" aria-hidden="true"></i>
                                          <span>Bagikan...</span>
                                        </button>
                                        <button
                                          type="button"
                                          role="menuitem"
                                          data-short-toggle-active="${escapeHtml(link.id)}"
                                          data-current-active="${link.is_active === false ? 'false' : 'true'}"
                                          class="flex w-full items-center gap-2 px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-[#EBF3ED]"
                                        >
                                          <i class="fa-solid ${link.is_active === false ? 'fa-eye' : 'fa-eye-slash'} text-xs" aria-hidden="true"></i>
                                          <span>${link.is_active === false ? 'Aktifkan' : 'Nonaktifkan'}</span>
                                        </button>
                                        <button
                                          type="button"
                                          role="menuitem"
                                          data-short-edit-expiry="${escapeHtml(link.id)}"
                                          data-short-expires-at="${escapeHtml(link.expires_at || '')}"
                                          class="flex w-full items-center gap-2 px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-[#EBF3ED]"
                                        >
                                          <i class="fa-regular fa-calendar text-xs" aria-hidden="true"></i>
                                          <span>Ubah Kedaluwarsa</span>
                                        </button>
                                        <button
                                          type="button"
                                          role="menuitem"
                                          data-delete-short-open="${escapeHtml(link.id)}"
                                          data-delete-short-code="${escapeHtml(link.code)}"
                                          class="flex w-full items-center gap-2 px-3.5 py-2.5 text-xs font-bold text-[#881337] hover:bg-[#FCECEE]"
                                        >
                                          <i class="fa-solid fa-trash text-xs" aria-hidden="true"></i>
                                          <span>Hapus</span>
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            `;
            })
            .join('')}
                      </tbody>
                    </table>
                  </div>`
    }
      </section>

      <dialog id="short-expiry-dialog" aria-labelledby="short-expiry-title" class="m-auto w-[min(92dvw,26rem)] rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
        <h3 id="short-expiry-title" class="text-base font-extrabold text-[#14331C]">Ubah Kedaluwarsa</h3>
        <form id="short-expiry-form" class="mt-3">
          <input type="hidden" id="short-expiry-link-id" value="" />
          <div class="relative">
            <input
              type="datetime-local"
              id="short-expiry-input"
              placeholder=" "
              class="${floatingInputClass('min-h-10')}"
            />
            <label for="short-expiry-input" class="${floatingLabelClass({ alwaysFloat: true })}">Berlaku sampai</label>
          </div>
          <p class="mt-1.5 text-[11px] text-slate-500">Kosongkan untuk tanpa kedaluwarsa.</p>
          <div class="mt-4 flex flex-wrap justify-end gap-2">
            <button type="button" id="short-expiry-clear" class="inline-flex min-h-10 items-center rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100">Hapus Kedaluwarsa</button>
            <button type="button" id="short-expiry-cancel" class="inline-flex min-h-10 items-center rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100">Batal</button>
            <button type="submit" class="inline-flex min-h-10 items-center rounded-xl bg-[#1E4D2B] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[#14331C]">Simpan</button>
          </div>
        </form>
      </dialog>

      <dialog id="delete-short-link-dialog" aria-labelledby="delete-short-link-title" class="m-auto w-[min(92dvw,26rem)] rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
        <h3 id="delete-short-link-title" class="text-base font-extrabold text-[#881337]">Hapus Link?</h3>
        <p id="delete-short-link-message" class="mt-2 text-xs font-medium text-slate-600"></p>
        <div class="mt-5 flex justify-end gap-2">
          <button type="button" id="delete-short-link-cancel" autofocus class="inline-flex min-h-10 items-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100">Batal</button>
          <button type="button" id="delete-short-link-confirm" class="inline-flex min-h-10 items-center rounded-xl bg-[#B91C1C] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#991B1B]">Ya, Hapus Link</button>
        </div>
      </dialog>
    </div>
  `;
}

function renderAdminEventTab({ activeEvent, events = [], eventFormMode = 'none', editingEventId = null }) {
  const editingEvent =
    eventFormMode === 'edit' ? events.find((evt) => evt.id === editingEventId) || null : null;
  const currentEventId = activeEvent?.id || null;
  // Form event mengikuti event yang sedang diedit lewat menu titik-tiga,
  // bukan event aktif dari dropdown navbar.
  activeEvent = editingEvent;
  const isEdit = Boolean(activeEvent);
  const selectedJerseys = activeEvent?.active_jerseys || ['Merah', 'Biru', 'Hitam'];
  const feeRegularValue = getExpectedFee('CB', activeEvent);
  const feeGoalkeeperValue = getExpectedFee('GK', activeEvent);

  return `
    <div class="space-y-5">
      <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <button
          type="button"
          id="open-create-event-btn"
          data-event-create-open
          aria-expanded="${eventFormMode === 'create' ? 'true' : 'false'}"
          class="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#CFA259] px-6 py-4 text-base font-black text-[#14331C] shadow-sm transition-colors hover:bg-[#BE9147]"
        >
          <i class="fa-solid fa-plus" aria-hidden="true"></i>
          <span>Tambah Event</span>
        </button>
      </section>

      ${eventFormMode !== 'none' ? `
      <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div class="border-b border-slate-100 pb-3">
          <h2 class="text-sm font-extrabold text-[#1E4D2B] uppercase sm:text-base">
            ${isEdit ? 'Ubah Pengaturan Event' : 'Buat Event Baru'}
          </h2>
          <p class="mt-0.5 text-xs text-slate-500">
            Atur jadwal, lapangan, jumlah tim, warna jersey aktif, status pendaftaran, dan iuran per pemain.
          </p>
        </div>

        <form id="admin-event-form" class="mt-4 space-y-4" data-mode="${isEdit ? 'edit' : 'create'}">
          <input type="hidden" name="event_id" value="${escapeHtml(activeEvent?.id || '')}" />

          <div class="relative">
            <input
              type="text"
              id="evt-title"
              name="title"
              required
              value="${escapeHtml(activeEvent?.title)}"
              placeholder=" "
              class="${floatingInputClass()}"
            />
            <label for="evt-title" class="${floatingLabelClass()}">Judul Event</label>
          </div>

          <div class="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div class="relative">
              <input
                type="date"
                id="evt-date"
                name="event_date"
                required
                value="${escapeHtml(activeEvent?.event_date || new Date().toISOString().slice(0, 10))}"
                placeholder=" "
                class="${floatingInputClass()}"
              />
              <label for="evt-date" class="${floatingLabelClass({ alwaysFloat: true })}">Tanggal</label>
            </div>

            <div class="relative">
              <input
                type="text"
                id="evt-venue"
                name="venue"
                required
                value="${escapeHtml(activeEvent?.venue)}"
                placeholder=" "
                class="${floatingInputClass()}"
              />
              <label for="evt-venue" class="${floatingLabelClass()}">Lapangan / Venue</label>
            </div>
          </div>

          <div class="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            ${renderFloatingDropdown({
              id: 'evt-teams',
              name: 'team_count',
              label: 'Jumlah Tim',
              value: String(activeEvent?.team_count || 3),
              options: [
                { value: '2', label: '2 Tim (22)' },
                { value: '3', label: '3 Tim (33)' },
                { value: '4', label: '4 Tim (44)' },
              ],
            })}

            ${renderFloatingDropdown({
              id: 'evt-format',
              name: 'match_format',
              label: 'Format Laga',
              value: activeEvent?.match_format === 'knockout' ? 'knockout' : 'round_robin',
              options: [
                { value: 'round_robin', label: 'Round Robin' },
                { value: 'knockout', label: 'Knockout (4 Tim)' },
              ],
            })}

            ${renderFloatingDropdown({
              id: 'evt-status',
              name: 'status',
              label: 'Status',
              value: activeEvent?.status || 'open',
              options: [
                { value: 'open', label: 'Open List' },
                { value: 'ongoing', label: 'Berlangsung' },
                { value: 'finished', label: 'Selesai' },
              ],
            })}
          </div>

          <fieldset>
            <legend class="text-xs font-bold text-slate-700">Iuran per Pemain</legend>
            <div class="mt-2.5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div class="relative">
                <input
                  type="number"
                  id="evt-fee-regular"
                  name="fee_regular"
                  min="0"
                  step="5000"
                  inputmode="numeric"
                  required
                  value="${escapeHtml(String(feeRegularValue))}"
                  placeholder=" "
                  class="${floatingInputClass()}"
                />
                <label for="evt-fee-regular" class="${floatingLabelClass()}">Pemain Reguler (Rp)</label>
              </div>
              <div>
                <div class="relative">
                  <input
                    type="number"
                    id="evt-fee-goalkeeper"
                    name="fee_goalkeeper"
                    min="0"
                    step="5000"
                    inputmode="numeric"
                    required
                    value="${escapeHtml(String(feeGoalkeeperValue))}"
                    placeholder=" "
                    class="${floatingInputClass()}"
                  />
                  <label for="evt-fee-goalkeeper" class="${floatingLabelClass()}">Kiper (GK) (Rp)</label>
                </div>

              </div>
            </div>
            <p class="mt-2 text-[11px] text-slate-500">
              Nominal ini langsung terisi sebagai iuran setiap pendaftar baru dan diterapkan ke semua pendaftar yang belum lunas saat event disimpan.
            </p>
          </fieldset>

          <fieldset>
            <legend class="text-xs font-bold text-slate-700">Warna Jersey Aktif (pilih sesuai jumlah tim)</legend>
            <div class="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              ${JERSEY_INVENTORY.map((jersey) => {
    const checked = selectedJerseys.includes(jersey);
    const style = getJerseyStyle(jersey);
    return `
                  <label class="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-bold has-[:checked]:border-[#1E4D2B] has-[:checked]:bg-[#EBF3ED]">
                    <input type="checkbox" name="active_jerseys" value="${jersey}" ${checked ? 'checked' : ''} class="h-4 w-4 accent-[#1E4D2B]" />
                    <span class="h-3 w-3 shrink-0 rounded-full border border-black/20" style="background-color: ${style.jerseyHex};"></span>
                    <span>${jersey}</span>
                  </label>
                `;
  }).join('')}
            </div>
          </fieldset>

          <div class="flex flex-col gap-2.5 pt-2 sm:flex-row">
            <button
              type="submit"
              class="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#1E4D2B] px-4 py-3 text-sm font-extrabold text-white hover:bg-[#14331C]"
            >
              <i class="fa-solid fa-floppy-disk" aria-hidden="true"></i>
              <span>${isEdit ? 'Simpan Perubahan' : 'Buat Event Baru'}</span>
            </button>
            <button
              type="button"
              id="cancel-event-form-btn"
              class="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-extrabold text-slate-700 hover:bg-slate-100"
            >
              <i class="fa-solid fa-xmark" aria-hidden="true"></i>
              <span>Batal</span>
            </button>
          </div>
        </form>
      </section>
      ` : ''}

      <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div class="border-b border-slate-100 pb-3">
          <h2 class="text-sm font-extrabold text-[#1E4D2B] uppercase">Daftar Event</h2>
        </div>

        <div class="mt-3">
          <table class="w-full border-collapse text-left">
            <thead>
              <tr class="border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wide text-slate-500">
                <th scope="col" class="py-2.5 pr-3 font-extrabold">Nama Event</th>
                <th scope="col" class="w-12 py-2.5 text-center font-extrabold"><span class="sr-only">Aksi</span></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
          ${events.length === 0
      ? `<tr><td colspan="2" class="py-6 text-center text-xs text-slate-500">Belum ada event tersimpan.</td></tr>`
      : events
        .map((evt) => {
          const isCurrent = currentEventId === evt.id;
          const statusMeta = getStatusBadgeMeta(evt.status);
          return `
                      <tr data-event-row="${escapeHtml(evt.id)}">
                        <td class="max-w-0 py-3 pr-3">
                          <div class="flex min-w-0 flex-wrap items-center gap-1.5">
                            <span class="truncate text-sm font-bold text-slate-900">${escapeHtml(evt.title)}</span>
                            ${isCurrent
              ? `<span class="rounded bg-[#EBF3ED] px-1.5 py-0.5 text-[10px] font-extrabold text-[#1E4D2B]">Aktif</span>`
              : ''
            }
                            <span class="rounded border px-1.5 py-0.5 text-[10px] font-extrabold ${escapeHtml(statusMeta.classes)}">${escapeHtml(statusMeta.label)}</span>
                          </div>
                        </td>
                        <td class="py-3 text-center align-top">
                          <div class="relative inline-block" data-event-menu-wrap>
                            <button
                              type="button"
                              data-event-menu-toggle="${escapeHtml(evt.id)}"
                              aria-haspopup="menu"
                              aria-expanded="false"
                              aria-label="Menu aksi ${escapeHtml(evt.title)}"
                              class="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                            >
                              <i class="fa-solid fa-ellipsis-vertical text-sm" aria-hidden="true"></i>
                            </button>
                            <div
                              data-event-menu="${escapeHtml(evt.id)}"
                              role="menu"
                              aria-label="Aksi event ${escapeHtml(evt.title)}"
                              class="absolute top-full right-0 z-30 mt-1 hidden w-44 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-left shadow-xl"
                            >
                              <button
                                type="button"
                                role="menuitem"
                                data-edit-event-open="${escapeHtml(evt.id)}"
                                class="flex w-full items-center gap-2 px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-[#EBF3ED]"
                              >
                                <i class="fa-solid fa-pen text-[11px]" aria-hidden="true"></i>
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                data-delete-event-open="${escapeHtml(evt.id)}"
                                data-delete-event-title="${escapeHtml(evt.title)}"
                                class="flex w-full items-center gap-2 px-3.5 py-2.5 text-xs font-bold text-[#881337] hover:bg-[#FCECEE]"
                              >
                                <i class="fa-solid fa-trash text-[11px]" aria-hidden="true"></i>
                                <span>Hapus</span>
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    `;
        })
        .join('')
    }
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <dialog id="delete-event-dialog" aria-labelledby="delete-event-title" class="m-auto w-[min(92dvw,26rem)] rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
      <h3 id="delete-event-title" class="text-base font-extrabold text-[#881337]">Hapus Event?</h3>
      <p id="delete-event-message" class="mt-2 text-xs font-medium text-slate-600"></p>
      <div class="mt-5 flex justify-end gap-2">
        <button
          type="button"
          id="delete-event-cancel"
          autofocus
          class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
        >
          Batal
        </button>
        <button
          type="button"
          id="delete-event-confirm"
          class="rounded-xl bg-[#B91C1C] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#991B1B]"
        >
          Ya, Hapus Event
        </button>
      </div>
    </dialog>
  `;
}

export function bindAdminEvents(
  container,
  { state, adminPin, swapSourceId, onPinSuccess, onLogout, onChangeTab, onSetSwapSource, onOpenCreateEvent, onOpenEditEvent, onCloseEventForm, onRefresh, onRefreshShortLinks, onNotify, dataService }
) {
  const pinForm = container.querySelector('#admin-pin-form');
  if (pinForm) {
    const pinInput = pinForm.querySelector('#admin-pin-input');
    const pinBoxesWrap = pinForm.querySelector('[data-pin-boxes]');
    const pinBoxes = Array.from(pinForm.querySelectorAll('[data-pin-box]'));
    const toggleBtn = pinForm.querySelector('#toggle-pin-visibility');
    const errorBox = pinForm.querySelector('#admin-pin-error');
    let showPin = false;
    let submitting = false;

    const renderPinBoxes = () => {
      const val = String(pinInput.value || '').replace(/[^0-9]/g, '').slice(0, 4);
      if (pinInput.value !== val) pinInput.value = val;
      pinBoxes.forEach((box, idx) => {
        const filled = idx < val.length;
        const active = idx === val.length;
        box.className = `w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border-2 flex items-center justify-center transition-all ${
          active
            ? 'scale-105 border-[#1E4D2B] bg-white shadow-sm ring-4 ring-[#1E4D2B]/15'
            : filled
              ? 'border-[#14331C] bg-[#EBF3ED]/55 shadow-xs'
              : 'border-slate-200 bg-slate-50/70'
        }`;
        if (filled) {
          box.innerHTML = showPin
            ? `<span class="font-mono text-xl font-black text-[#14331C]">${escapeHtml(val[idx])}</span>`
            : `<div class="h-3.5 w-3.5 rounded-full bg-[#14331C]"></div>`;
        } else if (active) {
          box.innerHTML = `<div class="h-6 w-0.5 animate-pulse rounded-full bg-[#1E4D2B]"></div>`;
        } else {
          box.innerHTML = '';
        }
      });
    };

    const verifyPin = async (entered) => {
      if (submitting) return;
      submitting = true;
      errorBox.classList.add('hidden');
      try {
        const ok = await dataService.verifyAdminPin(entered);
        if (!ok) {
          errorBox.textContent = 'PIN salah. Periksa kembali kode 4 digit Anda.';
          errorBox.classList.remove('hidden');
          pinInput.value = '';
          renderPinBoxes();
          pinBoxesWrap?.classList.add('animate-shake');
          setTimeout(() => pinBoxesWrap?.classList.remove('animate-shake'), 500);
          pinInput.focus();
          return;
        }
        onPinSuccess(entered);
      } catch (err) {
        errorBox.textContent = err.message;
        errorBox.classList.remove('hidden');
      } finally {
        submitting = false;
      }
    };

    pinBoxesWrap?.addEventListener('click', () => {
      pinInput.focus();
    });

    pinInput?.addEventListener('input', () => {
      errorBox.classList.add('hidden');
      renderPinBoxes();
      if (pinInput.value.length === 4) {
        setTimeout(() => verifyPin(pinInput.value), 150);
      }
    });

    toggleBtn?.addEventListener('click', () => {
      showPin = !showPin;
      toggleBtn.setAttribute('aria-pressed', showPin ? 'true' : 'false');
      toggleBtn.innerHTML = showPin
        ? `<i class="fa-solid fa-eye-slash" aria-hidden="true"></i>`
        : `<i class="fa-solid fa-eye" aria-hidden="true"></i>`;
      renderPinBoxes();
    });

    pinForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const entered = String(pinInput.value || '').trim();
      await verifyPin(entered);
    });

    pinInput?.focus();
    return;
  }

  container.querySelector('#admin-logout-btn')?.addEventListener('click', onLogout);

  container.querySelectorAll('[data-admin-tab]').forEach((btn) => {
    btn.addEventListener('click', () => onChangeTab(btn.getAttribute('data-admin-tab')));
  });

  bindShareOpenList(container, { onNotify });
  bindFloatingDropdowns(container);

  // Tab: Kas & WL
  container.querySelector('#print-kas-btn')?.addEventListener('click', () => {
    window.print();
  });

  container.querySelectorAll('[data-toggle-pay]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const regId = btn.getAttribute('data-toggle-pay');
      const currentlyPaid = btn.getAttribute('data-current-paid') === 'true';
      const amtInput = container.querySelector(`#pay-amt-${regId}`);
      const amount = Number(amtInput?.value || 0);
      setButtonBusy(btn, true, 'Memproses...');
      try {
        await dataService.updatePayment(adminPin, regId, !currentlyPaid, amount);
        onNotify('Status iuran diperbarui.');
        await onRefresh();
      } catch (err) {
        setButtonBusy(btn, false);
        onNotify(err.message, true);
      }
    });
  });

  container.querySelectorAll('[data-save-pay]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const regId = btn.getAttribute('data-save-pay');
      const amtInput = container.querySelector(`#pay-amt-${regId}`);
      const payBtn = container.querySelector(`[data-toggle-pay="${regId}"]`);
      const isPaid = payBtn?.getAttribute('data-current-paid') === 'true';
      const amount = Number(amtInput?.value || 0);
      setButtonBusy(btn, true, 'Menyimpan...');
      try {
        await dataService.updatePayment(adminPin, regId, isPaid, amount);
        onNotify('Nominal iuran tersimpan.');
        await onRefresh();
      } catch (err) {
        setButtonBusy(btn, false);
        onNotify(err.message, true);
      }
    });
  });

  container.querySelectorAll('[data-promote-wl]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      setButtonBusy(btn, true, 'Memproses...');
      try {
        await dataService.promoteWl(adminPin, btn.getAttribute('data-promote-wl'));
        onNotify('Pemain Waiting List berhasil dipromosikan.');
        await onRefresh();
      } catch (err) {
        setButtonBusy(btn, false);
        onNotify(err.message, true);
      }
    });
  });

  container.querySelectorAll('[data-remove-reg]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      setButtonBusy(btn, true, 'Menghapus...');
      try {
        await dataService.removeRegistration(adminPin, btn.getAttribute('data-remove-reg'));
        onNotify('Pendaftar dihapus dari daftar.');
        await onRefresh();
      } catch (err) {
        setButtonBusy(btn, false);
        onNotify(err.message, true);
      }
    });
  });

  // Tab: Teams
  container.querySelector('#shuffle-teams-btn')?.addEventListener('click', async (e) => {
    if (!state.activeEvent) return;
    const assigned = assignBalancedTeams(state.registrations, state.activeEvent.active_jerseys);
    const btn = e.currentTarget;
    setButtonBusy(btn, true, 'Mengacak...');
    try {
      await dataService.assignTeams(adminPin, state.activeEvent.id, assigned, true);
      onSetSwapSource(null);
      onNotify('Pembagian tim berimbang berhasil disimpan. Kapten direset — tetapkan kapten tiap tim.');
      await onRefresh();
    } catch (err) {
      setButtonBusy(btn, false);
      onNotify(err.message, true);
    }
  });

  container.querySelectorAll('[data-swap-player]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const clickedId = btn.getAttribute('data-swap-player');
      if (!swapSourceId) {
        onSetSwapSource(clickedId);
        return;
      }
      if (swapSourceId === clickedId) {
        onSetSwapSource(null);
        return;
      }

      const sourceReg = state.registrations.find((r) => r.id === swapSourceId);
      const clickedReg = state.registrations.find((r) => r.id === clickedId);
      if (
        sourceReg &&
        clickedReg &&
        sourceReg.registered_position !== clickedReg.registered_position
      ) {
        onNotify(
          `Posisi terkunci sesuai pendaftaran: pemain kedua harus berposisi ${sourceReg.registered_position}.`,
          true
        );
        return;
      }

      const swappedAll = swapPlayerSlots(state.registrations, swapSourceId, clickedId);
      if (wouldCreateCaptainConflict(swappedAll)) {
        onNotify(
          'Penukaran ini membuat satu tim memiliki dua kapten. Tukar dengan kapten tim tujuan atau lepas kaptennya dulu.',
          true
        );
        return;
      }

      const swapped = swappedAll.filter((r) => r.id === swapSourceId || r.id === clickedId);
      setButtonBusy(btn, true, 'Menukar...');
      try {
        await dataService.assignTeams(adminPin, state.activeEvent.id, swapped, false);
        onSetSwapSource(null);
        onNotify('Tim kedua pemain berhasil ditukar. Posisi tetap mengikuti data pendaftaran.');
        await onRefresh();
      } catch (err) {
        setButtonBusy(btn, false);
        onNotify(err.message, true);
      }
    });
  });

  // Tab: Teams — form kapten per tim
  container.querySelectorAll('[data-captain-form]').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!state.activeEvent) return;
      const team = form.getAttribute('data-captain-form');
      const registrationId = String(new FormData(form).get('registration_id') || '');
      if (!registrationId) return;
      if (form.dataset.submitting) return;
      form.dataset.submitting = '1';
      const submitBtn = form.querySelector('[type="submit"]');
      setButtonBusy(submitBtn, true, 'Menyimpan...');
      try {
        await dataService.assignTeamCaptain(adminPin, state.activeEvent.id, registrationId);
        onNotify(`Kapten tim ${team} ditetapkan.`);
        await onRefresh();
      } catch (err) {
        delete form.dataset.submitting;
        setButtonBusy(submitBtn, false);
        onNotify(err.message, true);
      }
    });
  });

  container.querySelectorAll('[data-clear-captain]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!state.activeEvent) return;
      const team = btn.getAttribute('data-clear-captain');
      setButtonBusy(btn, true, 'Memproses...');
      try {
        await dataService.clearTeamCaptain(adminPin, state.activeEvent.id, team);
        onNotify(`Kapten tim ${team} dilepas.`);
        await onRefresh();
      } catch (err) {
        setButtonBusy(btn, false);
        onNotify(err.message, true);
      }
    });
  });

  // Tab: Matches & Timer
  container.querySelector('#generate-schedule-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.activeEvent) return;
    if (e.target.dataset.submitting) return;
    e.target.dataset.submitting = '1';
    const fd = new FormData(e.target);
    const duration = Number(fd.get('duration_minutes') || 15);
    const fixtures = generateSchedule(
      state.activeEvent.active_jerseys,
      state.activeEvent.match_format,
      duration
    );
    const submitBtn = e.target.querySelector('[type="submit"]');
    setButtonBusy(submitBtn, true, 'Membuat...');
    try {
      await dataService.generateMatches(adminPin, state.activeEvent.id, fixtures);
      onNotify('Jadwal pertandingan berhasil dibuat.');
      await onRefresh();
    } catch (err) {
      delete e.target.dataset.submitting;
      setButtonBusy(submitBtn, false);
      onNotify(err.message, true);
    }
  });

  container.querySelectorAll('[data-match-status]').forEach((select) => {
    select.addEventListener('change', async (e) => {
      const trigger = select.closest('[data-floating-dropdown]')?.querySelector('[data-dropdown-trigger]');
      setButtonBusy(select, true);
      setButtonBusy(trigger, true);
      try {
        await dataService.updateMatchStatus(
          adminPin,
          select.getAttribute('data-match-status'),
          e.target.value
        );
        onNotify('Status pertandingan diperbarui.');
        await onRefresh();
      } catch (err) {
        setButtonBusy(select, false);
        setButtonBusy(trigger, false);
        onNotify(err.message, true);
      }
    });
  });

  container.querySelectorAll('[data-timer-action]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const action = btn.getAttribute('data-timer-action');
      const matchId = btn.getAttribute('data-match-id');
      setButtonBusy(btn, true, 'Memproses...');
      try {
        await dataService.controlMatchTimer(adminPin, matchId, action);
        await onRefresh();
      } catch (err) {
        setButtonBusy(btn, false);
        onNotify(err.message, true);
      }
    });
  });

  // Filter pemain pencetak gol per tim: ganti Tim Pencetak (atau Own Goal)
  // -> dropdown pemain dibangun ulang hanya berisi pemain tim tersebut
  // (Own Goal: pemain lawan yang mencetak ke gawang sendiri).
  container.querySelectorAll('[data-goal-form]').forEach((form) => {
    const matchId = form.getAttribute('data-goal-form');
    const homeTeam = form.getAttribute('data-home-team');
    const awayTeam = form.getAttribute('data-away-team');
    const teamSelect = form.querySelector('[name="team_name"]');
    const ogCheckbox = form.querySelector('[name="is_own_goal"]');

    const rebuildPlayerDropdown = () => {
      const creditedTeam = teamSelect?.value || homeTeam;
      const scoringTeam = ogCheckbox?.checked
        ? (creditedTeam === homeTeam ? awayTeam : homeTeam)
        : creditedTeam;
      const regs = (state.registrations || []).filter(
        (r) => !r.is_wl && r.assigned_team === scoringTeam
      );
      const wrapper = form.querySelector(`[data-floating-dropdown="goal-player-${matchId}"]`);
      if (!wrapper) return;
      const tmp = document.createElement('div');
      tmp.innerHTML = renderFloatingDropdown({
        id: `goal-player-${matchId}`,
        name: 'player_id',
        label: 'Nama Pemain',
        required: true,
        value: regs[0]?.player_id || '',
        options: regs.map((r) => ({
          value: r.player_id,
          label: `${r.player?.name || 'Pemain'} (${r.registered_position})`,
          group: scoringTeam,
        })),
        wrapperClass: 'sm:col-span-5',
        triggerExtraClass: 'min-h-10 px-2.5 pt-3.5 pb-1.5 text-xs font-bold',
      });
      wrapper.replaceWith(tmp.firstElementChild);
      bindFloatingDropdowns(container);
    };

    teamSelect?.addEventListener('change', rebuildPlayerDropdown);
    ogCheckbox?.addEventListener('change', rebuildPlayerDropdown);
  });

  container.querySelectorAll('[data-goal-form]').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const matchId = form.getAttribute('data-goal-form');
      const fd = new FormData(form);
      const teamName = String(fd.get('team_name'));
      const playerId = String(fd.get('player_id'));
      const isOwnGoal = fd.get('is_own_goal') === 'on';
      if (form.dataset.submitting) return;
      form.dataset.submitting = '1';
      const submitBtn = form.querySelector('[type="submit"]');
      setButtonBusy(submitBtn, true, 'Mencatat...');
      try {
        await dataService.recordGoal(adminPin, matchId, playerId, teamName, isOwnGoal);
        onNotify('Gol berhasil dicatat.');
        await onRefresh();
      } catch (err) {
        delete form.dataset.submitting;
        setButtonBusy(submitBtn, false);
        onNotify(err.message, true);
      }
    });
  });

  container.querySelectorAll('[data-delete-goal]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      setButtonBusy(btn, true);
      try {
        await dataService.deleteGoal(adminPin, btn.getAttribute('data-delete-goal'));
        onNotify('Gol dihapus dan skor disesuaikan.');
        await onRefresh();
      } catch (err) {
        setButtonBusy(btn, false);
        onNotify(err.message, true);
      }
    });
  });

  // Tab: Event — menu titik tiga pada tabel CRUD event
  const closeEventMenus = () => {
    container.querySelectorAll('[data-event-menu]').forEach((menu) => menu.classList.add('hidden'));
    container
      .querySelectorAll('[data-event-menu-toggle]')
      .forEach((btn) => btn.setAttribute('aria-expanded', 'false'));
  };

  container.querySelectorAll('[data-event-menu-toggle]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const menu = container.querySelector(
        `[data-event-menu="${btn.getAttribute('data-event-menu-toggle')}"]`
      );
      if (!menu) return;
      const willOpen = menu.classList.contains('hidden');
      closeEventMenus();
      if (willOpen) {
        menu.classList.remove('hidden');
        btn.setAttribute('aria-expanded', 'true');
      }
    });
  });

  // Satu handler di document (dipasang sekali per container) untuk klik luar & Esc.
  if (!container.dataset.eventMenuOutsideBound) {
    container.dataset.eventMenuOutsideBound = 'true';
    document.addEventListener('click', (e) => {
      if (!e.target.closest?.('[data-event-menu-wrap]')) {
        container.querySelectorAll('[data-event-menu]').forEach((menu) => menu.classList.add('hidden'));
        container
          .querySelectorAll('[data-event-menu-toggle]')
          .forEach((btn) => btn.setAttribute('aria-expanded', 'false'));
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      container.querySelectorAll('[data-event-menu]').forEach((menu) => menu.classList.add('hidden'));
      container
        .querySelectorAll('[data-event-menu-toggle]')
        .forEach((btn) => btn.setAttribute('aria-expanded', 'false'));
    });
  }

  container.querySelector('#open-create-event-btn')?.addEventListener('click', () => {
    onOpenCreateEvent?.();
  });

  container.querySelectorAll('[data-edit-event-open]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onOpenEditEvent?.(btn.getAttribute('data-edit-event-open'));
    });
  });

  container.querySelector('#cancel-event-form-btn')?.addEventListener('click', () => {
    onCloseEventForm?.();
  });

  // Tab: Event Form
  const eventForm = container.querySelector('#admin-event-form');
  if (eventForm) {
    const submitEvent = async () => {
      const fd = new FormData(eventForm);
      const teamCount = Number(fd.get('team_count'));
      const jerseys = fd.getAll('active_jerseys').map(String);
      if (jerseys.length !== teamCount) {
        onNotify(`Pilih tepat ${teamCount} warna jersey sesuai jumlah tim.`, true);
        return;
      }

      const feeRegular = Number(fd.get('fee_regular'));
      const feeGoalkeeper = Number(fd.get('fee_goalkeeper'));
      if (
        !Number.isFinite(feeRegular) || feeRegular < 0 ||
        !Number.isFinite(feeGoalkeeper) || feeGoalkeeper < 0
      ) {
        onNotify('Nominal iuran pemain dan kiper harus angka 0 atau lebih.', true);
        return;
      }

      const payload = {
        id: fd.get('event_id') || null,
        title: String(fd.get('title')).trim(),
        event_date: String(fd.get('event_date')),
        venue: String(fd.get('venue')).trim(),
        team_count: teamCount,
        active_jerseys: jerseys,
        match_format: String(fd.get('match_format')),
        status: String(fd.get('status')),
        fee_regular: Math.trunc(feeRegular),
        fee_goalkeeper: Math.trunc(feeGoalkeeper),
      };

      if (eventForm.dataset.submitting) return;
      eventForm.dataset.submitting = '1';
      const submitBtn = eventForm.querySelector('[type="submit"]');
      setButtonBusy(submitBtn, true, 'Menyimpan...');
      try {
        await dataService.upsertEvent(adminPin, payload);
        onNotify(
          payload.id
            ? 'Pengaturan event diperbarui. Iuran diterapkan ke semua pendaftar yang belum lunas.'
            : 'Event baru berhasil dibuat.'
        );
        onCloseEventForm?.();
        await onRefresh(true);
      } catch (err) {
        delete eventForm.dataset.submitting;
        setButtonBusy(submitBtn, false);
        onNotify(err.message, true);
      }
    };

    eventForm.addEventListener('submit', (e) => {
      e.preventDefault();
      submitEvent();
    });
  }

  // Tab: Link Broadcast — menu titik tiga, form buat link, dialog kedaluwarsa & hapus
  const closeShortMenus = () => {
    container.querySelectorAll('[data-short-menu]').forEach((menu) => menu.classList.add('hidden'));
    container
      .querySelectorAll('[data-short-menu-toggle]')
      .forEach((btn) => btn.setAttribute('aria-expanded', 'false'));
  };

  container.querySelectorAll('[data-short-menu-toggle]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const menu = container.querySelector(
        `[data-short-menu="${btn.getAttribute('data-short-menu-toggle')}"]`
      );
      if (!menu) return;
      const willOpen = menu.classList.contains('hidden');
      closeShortMenus();
      if (willOpen) {
        menu.classList.remove('hidden');
        btn.setAttribute('aria-expanded', 'true');
      }
    });
  });

  if (!container.dataset.shortMenuOutsideBound) {
    container.dataset.shortMenuOutsideBound = 'true';
    document.addEventListener('click', (e) => {
      if (!e.target.closest?.('[data-short-menu-wrap]')) {
        container.querySelectorAll('[data-short-menu]').forEach((menu) => menu.classList.add('hidden'));
        container
          .querySelectorAll('[data-short-menu-toggle]')
          .forEach((btn) => btn.setAttribute('aria-expanded', 'false'));
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      container.querySelectorAll('[data-short-menu]').forEach((menu) => menu.classList.add('hidden'));
      container
        .querySelectorAll('[data-short-menu-toggle]')
        .forEach((btn) => btn.setAttribute('aria-expanded', 'false'));
    });
  }

  const shortLinkForm = container.querySelector('#short-link-form');
  if (shortLinkForm) {
    const shortFormError = container.querySelector('#short-link-form-error');
    const shortEventSelect = container.querySelector('#short-link-event');
    const shortExpiryInput = container.querySelector('#short-link-expires-at');
    let expiryManuallyEdited = false;

    const showShortFormError = (message) => {
      if (!shortFormError) return;
      shortFormError.textContent = message;
      shortFormError.classList.remove('hidden');
    };

    shortExpiryInput?.addEventListener('input', () => {
      expiryManuallyEdited = true;
    });

    shortEventSelect?.addEventListener('change', () => {
      if (expiryManuallyEdited || !shortExpiryInput) return;
      const eventDate = shortEventSelect.selectedOptions?.[0]?.dataset?.eventDate;
      if (eventDate) {
        shortExpiryInput.value = `${eventDate}T23:59`;
      }
    });

    shortLinkForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      shortFormError?.classList.add('hidden');

      const fd = new FormData(shortLinkForm);
      const validationError = getShortCodeValidationError(fd.get('code'));
      if (validationError) {
        showShortFormError(validationError);
        container.querySelector('#short-link-code')?.focus();
        return;
      }

      const expiresRaw = String(fd.get('expires_at') || '').trim();
      const expiresDate = expiresRaw ? new Date(expiresRaw) : null;
      if (expiresDate && Number.isNaN(expiresDate.getTime())) {
        showShortFormError('Tanggal kedaluwarsa tidak valid.');
        return;
      }

      if (shortLinkForm.dataset.submitting) return;
      shortLinkForm.dataset.submitting = '1';
      const submitBtn = shortLinkForm.querySelector('[type="submit"]');
      setButtonBusy(submitBtn, true, 'Membuat...');
      try {
        await dataService.createShortLink(adminPin, {
          code: String(fd.get('code') || '').trim(),
          campaignName: String(fd.get('campaign_name') || '').trim(),
          eventId: String(fd.get('event_id') || ''),
          expiresAt: expiresDate ? expiresDate.toISOString() : null,
        });
        onNotify('Link broadcast berhasil dibuat.');
        shortLinkForm.reset();
        expiryManuallyEdited = false;
        await onRefreshShortLinks?.();
      } catch (err) {
        delete shortLinkForm.dataset.submitting;
        setButtonBusy(submitBtn, false);
        showShortFormError(err.message || 'Gagal membuat link broadcast.');
      }
    });
  }

  container.querySelectorAll('[data-short-toggle-active]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const linkId = btn.getAttribute('data-short-toggle-active');
      const nextActive = btn.getAttribute('data-current-active') !== 'true';
      closeShortMenus();
      setButtonBusy(btn, true);
      try {
        await dataService.setShortLinkActive(adminPin, linkId, nextActive);
        onNotify(nextActive ? 'Link diaktifkan.' : 'Link dinonaktifkan.');
        await onRefreshShortLinks?.();
      } catch (err) {
        setButtonBusy(btn, false);
        onNotify(err.message, true);
      }
    });
  });

  const expiryDialog = container.querySelector('#short-expiry-dialog');
  const expiryForm = container.querySelector('#short-expiry-form');
  const expiryLinkIdInput = container.querySelector('#short-expiry-link-id');
  const expiryInput = container.querySelector('#short-expiry-input');

  container.querySelectorAll('[data-short-edit-expiry]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeShortMenus();
      if (!expiryDialog || !expiryLinkIdInput || !expiryInput) return;
      expiryLinkIdInput.value = btn.getAttribute('data-short-edit-expiry') || '';
      expiryInput.value = toDateTimeLocalValue(btn.getAttribute('data-short-expires-at') || '');
      expiryDialog.showModal();
    });
  });

  container.querySelector('#short-expiry-cancel')?.addEventListener('click', () => {
    expiryDialog?.close();
  });

  container.querySelector('#short-expiry-clear')?.addEventListener('click', () => {
    if (expiryInput) expiryInput.value = '';
    expiryForm?.requestSubmit();
  });

  expiryForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const linkId = expiryLinkIdInput?.value || '';
    if (!linkId) return;
    const raw = String(expiryInput?.value || '').trim();
    const date = raw ? new Date(raw) : null;
    if (date && Number.isNaN(date.getTime())) {
      onNotify('Tanggal kedaluwarsa tidak valid.', true);
      return;
    }
    if (expiryForm.dataset.submitting) return;
    expiryForm.dataset.submitting = '1';
    const submitBtn = expiryForm.querySelector('[type="submit"]');
    setButtonBusy(submitBtn, true, 'Menyimpan...');
    try {
      await dataService.updateShortLinkExpiry(adminPin, linkId, date ? date.toISOString() : null);
      expiryDialog?.close();
      onNotify('Kedaluwarsa link diperbarui.');
      await onRefreshShortLinks?.();
    } catch (err) {
      delete expiryForm.dataset.submitting;
      setButtonBusy(submitBtn, false);
      onNotify(err.message, true);
    }
  });

  const deleteShortDialog = container.querySelector('#delete-short-link-dialog');
  const deleteShortMsg = container.querySelector('#delete-short-link-message');
  const deleteShortCancelBtn = container.querySelector('#delete-short-link-cancel');
  const deleteShortConfirmBtn = container.querySelector('#delete-short-link-confirm');
  let pendingDeleteShortId = null;

  container.querySelectorAll('[data-delete-short-open]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeShortMenus();
      pendingDeleteShortId = btn.getAttribute('data-delete-short-open');
      const code = btn.getAttribute('data-delete-short-code') || 'ini';
      if (deleteShortMsg) {
        deleteShortMsg.textContent = `Anda yakin ingin menghapus link /s/${code}? Link ini tidak akan bisa dibuka lagi.`;
      }
      deleteShortDialog?.showModal();
    });
  });

  deleteShortCancelBtn?.addEventListener('click', () => {
    pendingDeleteShortId = null;
    deleteShortDialog?.close();
  });

  deleteShortConfirmBtn?.addEventListener('click', async () => {
    if (!pendingDeleteShortId) return;
    setButtonBusy(deleteShortConfirmBtn, true, 'Menghapus...');
    try {
      await dataService.deleteShortLink(adminPin, pendingDeleteShortId);
      deleteShortDialog?.close();
      pendingDeleteShortId = null;
      onNotify('Link broadcast berhasil dihapus.');
      await onRefreshShortLinks?.();
    } catch (err) {
      setButtonBusy(deleteShortConfirmBtn, false);
      onNotify(err.message, true);
    }
  });

  const deleteDialog = container.querySelector('#delete-event-dialog');
  const deleteMsg = container.querySelector('#delete-event-message');
  const deleteCancelBtn = container.querySelector('#delete-event-cancel');
  const deleteConfirmBtn = container.querySelector('#delete-event-confirm');
  let pendingDeleteEventId = null;

  container.querySelectorAll('[data-delete-event-open]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeEventMenus();
      pendingDeleteEventId = btn.getAttribute('data-delete-event-open');
      const title = btn.getAttribute('data-delete-event-title') || 'event ini';
      if (deleteMsg) {
        deleteMsg.textContent = `Anda yakin ingin menghapus "${title}"? Seluruh pendaftar, jadwal, dan catatan gol di event ini akan ikut terhapus.`;
      }
      deleteDialog?.showModal();
    });
  });

  deleteCancelBtn?.addEventListener('click', () => {
    pendingDeleteEventId = null;
    deleteDialog?.close();
  });

  deleteConfirmBtn?.addEventListener('click', async () => {
    if (!pendingDeleteEventId) return;
    setButtonBusy(deleteConfirmBtn, true, 'Menghapus...');
    try {
      await dataService.deleteEvent(adminPin, pendingDeleteEventId);
      deleteDialog?.close();
      pendingDeleteEventId = null;
      onNotify('Event berhasil dihapus.');
      onCloseEventForm?.();
      await onRefresh(true);
    } catch (err) {
      setButtonBusy(deleteConfirmBtn, false);
      onNotify(err.message, true);
    }
  });
}
