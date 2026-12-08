import { renderStartingXiCard, bindStartingXiEvents } from '../components/startingXiCard.js';
import { PITCH_SLOTS, getJerseyStyle } from '../lib/constants.js';
import { escapeHtml } from '../utils/dom.js';

export function renderStartingXiView({ state, selectedTeam }) {
  const { activeEvent, registrations } = state;
  if (!activeEvent) {
    return `
      <div class="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <p class="text-sm text-slate-600">Belum ada event aktif.</p>
      </div>
    `;
  }

  const jerseys = activeEvent.active_jerseys || [];
  const currentTeam = jerseys.includes(selectedTeam) ? selectedTeam : jerseys[0];
  const slotOrder = new Map(PITCH_SLOTS.map((slot, idx) => [slot, idx]));
  const roster = registrations
    .filter((r) => !r.is_wl && r.assigned_team === currentTeam)
    .sort(
      (a, b) =>
        (slotOrder.get(a.pitch_slot) ?? PITCH_SLOTS.length) -
        (slotOrder.get(b.pitch_slot) ?? PITCH_SLOTS.length)
    );

  return `
    <div class="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
      <div class="lg:col-span-7">
        ${renderStartingXiCard({ activeEvent, registrations, selectedTeam: currentTeam })}
      </div>

      <section class="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5 lg:col-span-5">
        <div class="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 class="text-base font-extrabold text-[#1E4D2B] uppercase">
              Skuad ${escapeHtml(currentTeam)}
            </h2>
            <p class="text-xs text-slate-500">Susunan pemain formasi 4-3-3</p>
          </div>
          <span
            class="inline-flex h-8 w-8 items-center justify-center rounded-full border border-black/15"
            style="background-color: ${getJerseyStyle(currentTeam).jerseyHex};"
            aria-hidden="true"
          >
            <i class="fa-solid fa-shirt text-xs" style="color: ${getJerseyStyle(currentTeam).textOnBadge};"></i>
          </span>
        </div>

        <ul class="mt-3 divide-y divide-slate-100">
          ${
            roster.length === 0
              ? `<li class="py-6 text-center text-xs text-slate-500">Tim belum dibagi oleh Admin.</li>`
              : roster
                  .map(
                    (reg, idx) => `
                      <li class="flex items-center justify-between py-2.5 text-sm">
                        <div class="flex items-center gap-2.5">
                          <span class="w-5 text-xs font-bold text-slate-400">${idx + 1}.</span>
                          <span class="rounded bg-[#EBF3ED] px-2 py-0.5 text-[11px] font-extrabold text-[#1E4D2B]">
                            ${escapeHtml(reg.pitch_slot || reg.registered_position)}
                          </span>
                          <span class="font-bold text-slate-800">${escapeHtml(reg.player?.name || 'Pemain')}</span>
                          ${reg.is_captain ? `<span class="inline-flex shrink-0 items-center gap-1 rounded border border-[#EAD5A8] bg-[#F9F3E6] px-1.5 py-0.5 text-[10px] font-extrabold text-[#78350F]"><i class="fa-solid fa-crown text-[9px]" aria-hidden="true"></i>Kapten</span>` : ''}
                        </div>
                        <span class="text-xs font-semibold text-slate-500">${escapeHtml(reg.registered_position)}</span>
                      </li>
                    `
                  )
                  .join('')
          }
        </ul>
      </section>
    </div>
  `;
}

export function bindStartingXiViewEvents(container, { state, selectedTeam, onSelectTeam, onNotify }) {
  bindStartingXiEvents(container, {
    activeEvent: state.activeEvent,
    selectedTeam,
    onSelectTeam,
    onNotify,
  });
}
