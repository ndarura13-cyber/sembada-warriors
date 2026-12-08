import { POSITIONS } from '../lib/constants.js';
import {
  formatRupiahShort,
  getPositionQuotas,
  splitRegistrations,
} from '../lib/quota.js';
import { buildOpenListShareUrl, buildShortLinkUrl } from '../lib/shortLinks.js';
import { renderShareOpenList } from './shareOpenList.js';
import { escapeHtml } from '../utils/dom.js';

export function renderOpenListSummaryCards({ activeEvent, registrations, showJoinButton = true, activeShortLinkCode = null }) {
  if (!activeEvent) {
    return `
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p class="text-sm text-slate-600">Belum ada event aktif.</p>
      </div>
    `;
  }

  const quotas = getPositionQuotas(activeEvent.team_count);
  const { active, waitingList, countsByPosition } = splitRegistrations(registrations);
  const maxTotal = activeEvent.team_count * 11;
  const shareBaseUrl = globalThis.location
    ? `${globalThis.location.origin}${globalThis.location.pathname}`
    : '';
  const shareUrl = activeShortLinkCode
    ? buildShortLinkUrl(activeShortLinkCode, shareBaseUrl)
    : buildOpenListShareUrl(activeEvent.id, shareBaseUrl);

  return `
    <div class="space-y-4">
      <section class="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5">
        <div class="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 class="text-sm font-extrabold tracking-tight text-[#1E4D2B] uppercase">
              OPEN LIST - ${escapeHtml(activeEvent.title)}
            </h2>
            <p class="mt-0.5 text-xs text-slate-500">
              Terisi <span class="font-bold text-[#1E4D2B]">${active.length}/${maxTotal}</span> pemain
            </p>
          </div>
          ${
            showJoinButton
              ? `<button
                   type="button"
                   data-goto="open-list"
                   class="inline-flex items-center gap-1.5 rounded-lg bg-[#EBF3ED] px-2.5 py-1.5 text-xs font-bold text-[#1E4D2B] border border-[#BFE0C8] hover:bg-[#DCECE0]"
                 >
                   <i class="fa-solid fa-user-plus text-[11px]" aria-hidden="true"></i>
                   <span>Daftar</span>
                 </button>`
              : ''
          }
        </div>

        <div class="mt-3">
          <p class="text-xs font-semibold text-slate-600">Kuota Posisi:</p>
          <div class="mt-2 grid grid-cols-6 gap-1.5 text-center">
            ${POSITIONS.map((pos) => {
              const count = countsByPosition[pos] || 0;
              const max = quotas[pos] || 0;
              const full = count >= max;
              return `
                <div class="rounded-lg border px-1 py-1.5 ${
                  full
                    ? 'border-[#EAD5A8] bg-[#F9F3E6] text-[#78350F]'
                    : 'border-[#BFE0C8] bg-[#EBF3ED] text-[#1E4D2B]'
                }">
                  <div class="text-[11px] font-extrabold">${pos}</div>
                  <div class="text-xs font-bold">${count}/${max}</div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <ul class="scrollbar-thin mt-3 max-h-[330px] divide-y divide-slate-100 overflow-y-auto pr-1">
          ${
            active.length === 0
              ? `<li class="py-6 text-center text-xs text-slate-500">Belum ada pemain terdaftar.</li>`
              : active
                  .map((reg, index) => {
                    const name = reg.player?.name || 'Pemain';
                    const isPaid = Boolean(reg.payment_status);
                    return `
                      <li class="flex items-center justify-between gap-2 py-2 text-sm">
                        <div class="flex min-w-0 items-center gap-2">
                          <span class="w-5 text-right text-xs font-semibold text-slate-400">${index + 1}.</span>
                          <span class="inline-flex w-8 justify-center rounded bg-[#EEF1F4] px-1 py-0.5 text-[10px] font-extrabold text-[#1E4D2B]">
                            ${escapeHtml(reg.registered_position)}
                          </span>
                          <span class="truncate font-semibold text-slate-800">${escapeHtml(name)}</span>
                        </div>
                        <div class="flex shrink-0 items-center gap-1.5">
                          ${
                            isPaid
                              ? `<span class="rounded bg-[#1E4D2B] px-2 py-0.5 text-[10px] font-bold text-white">LUNAS</span>
                                 <span class="min-w-[52px] text-right text-xs font-semibold text-slate-600">${escapeHtml(formatRupiahShort(reg.payment_amount))}</span>`
                              : `<span class="rounded bg-[#B91C1C] px-2 py-0.5 text-[10px] font-bold text-white">BELUM</span>`
                          }
                        </div>
                      </li>
                    `;
                  })
                  .join('')
          }
        </ul>

        ${renderShareOpenList({ event: activeEvent, url: shareUrl })}
      </section>

      <section class="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5">
        <div class="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <h3 class="text-sm font-extrabold text-[#1E4D2B] uppercase">
            WAITING LIST (WL)
          </h3>
          <span class="rounded-full border border-[#EAD5A8] bg-[#F9F3E6] px-2 py-0.5 text-[11px] font-bold text-[#78350F]">
            ${waitingList.length} Antrean
          </span>
        </div>

        <ul class="mt-2.5 divide-y divide-slate-100">
          ${
            waitingList.length === 0
              ? `<li class="py-3 text-center text-xs text-slate-500">Tidak ada antrean Waiting List.</li>`
              : waitingList
                  .map((reg, idx) => {
                    const name = reg.player?.name || 'Pemain';
                    const isPaid = Boolean(reg.payment_status);
                    return `
                      <li class="flex items-center justify-between gap-2 py-2 text-sm">
                        <div class="flex min-w-0 items-center gap-2">
                          <span class="text-xs font-bold text-slate-500">${idx + 1}.</span>
                          <span class="inline-flex w-8 justify-center rounded bg-[#F9F3E6] px-1 py-0.5 text-[10px] font-extrabold text-[#78350F]">
                            ${escapeHtml(reg.registered_position)}
                          </span>
                          <span class="truncate font-semibold text-slate-800">${escapeHtml(name)}</span>
                        </div>
                        <span class="rounded px-2 py-0.5 text-[10px] font-bold text-white ${
                          isPaid ? 'bg-[#1E4D2B]' : 'bg-[#B91C1C]'
                        }">
                          ${isPaid ? 'LUNAS' : 'BELUM'}
                        </span>
                      </li>
                    `;
                  })
                  .join('')
          }
        </ul>
      </section>
    </div>
  `;
}
