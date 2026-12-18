import { POSITIONS, POSITION_META } from '../lib/constants.js';
import { getPositionQuotas, splitRegistrations } from '../lib/quota.js';
import { findPlayerMatch } from '../lib/playerAutofill.js';
import { renderOpenListSummaryCards } from '../components/openListCard.js';
import { bindShareOpenList } from '../components/shareOpenList.js';
import { escapeHtml, floatingInputClass, floatingLabelClass } from '../utils/dom.js';

export function renderOpenListView({ state }) {
  const { activeEvent, registrations, players } = state;
  const quotas = activeEvent ? getPositionQuotas(activeEvent.team_count) : {};
  const { countsByPosition } = splitRegistrations(registrations);
  const initialPos = 'CM';
  const isEventOpen = activeEvent?.status === 'open';

  return `
    <div class="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
      <!-- Registration Form -->
      <section class="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5 lg:col-span-5">
        <div class="border-b border-slate-100 pb-3">
          <h1 class="text-base font-extrabold text-[#1E4D2B] uppercase">
            Pendaftaran Open List
          </h1>
          <p class="mt-1 text-xs text-slate-600">
            ${
              activeEvent
                ? `Event: <span class="font-bold text-[#1E4D2B]">${escapeHtml(activeEvent.title)}</span> (${escapeHtml(activeEvent.team_count)} Tim)`
                : 'Belum ada event aktif saat ini.'
            }
          </p>
        </div>

        ${
          !activeEvent
            ? `<p class="py-6 text-sm text-slate-600">Panitia belum membuka event baru.</p>`
            : !isEventOpen
              ? `<div class="mt-4 rounded-xl border border-[#F4C7CD] bg-[#FCECEE] p-4 text-sm font-semibold text-[#881337]">
                   <i class="fa-solid fa-lock mr-2" aria-hidden="true"></i>
                   Pendaftaran untuk event ini sudah ditutup (${escapeHtml(activeEvent.status)}).
                 </div>`
              : `
                <form id="open-list-form" class="mt-4 space-y-4">
                  <div>
                    <div class="relative">
                      <input
                        type="text"
                        id="player-name-input"
                        name="player_name"
                        list="known-players-datalist"
                        required
                        minlength="2"
                        maxlength="50"
                        autocomplete="name"
                        autocorrect="off"
                        spellcheck="false"
                        enterkeyhint="next"
                        value=""
                        placeholder=" "
                        aria-describedby="player-verify-status"
                        class="${floatingInputClass('text-base font-normal shadow-xs')}"
                      />
                      <label for="player-name-input" class="${floatingLabelClass()}">
                        Nama Lengkap / Panggilan Lapangan <span class="text-[#B91C1C]" aria-hidden="true">*</span>
                      </label>
                    </div>
                    <datalist id="known-players-datalist">
                      ${players
                        .map((p) => `<option value="${escapeHtml(p.name)}"></option>`)
                        .join('')}
                    </datalist>

                    <div id="player-verify-status" class="mt-2 min-h-[24px] text-xs" aria-live="polite"></div>
                    <div id="player-suggestions-box" class="mt-1.5 flex flex-wrap gap-1.5"></div>
                  </div>

                  <fieldset>
                    <legend class="text-sm font-bold text-slate-800">
                      Pilih Posisi Utama (Formasi 4-3-3)
                    </legend>
                    <div class="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      ${POSITIONS.map((pos) => {
                        const used = countsByPosition[pos] || 0;
                        const max = quotas[pos] || 0;
                        const isFull = used >= max;
                        const remaining = Math.max(0, max - used);
                        const checked = pos === initialPos;

                        return `
                          <label
                            class="relative flex cursor-pointer flex-col rounded-xl border p-2.5 transition-colors has-[:checked]:border-[#1E4D2B] has-[:checked]:bg-[#EBF3ED] has-[:checked]:ring-2 has-[:checked]:ring-[#1E4D2B]/30 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#CFA259] ${
                              isFull
                                ? 'border-[#EAD5A8] bg-[#F9F3E6]/65'
                                : 'border-slate-200 bg-white hover:border-[#1E4D2B]/50'
                            }"
                          >
                            <div class="flex items-center justify-between gap-1">
                              <span class="text-sm font-extrabold text-[#1E4D2B]">${pos}</span>
                              <input
                                type="radio"
                                name="position"
                                value="${pos}"
                                ${checked ? 'checked' : ''}
                                class="h-4 w-4 accent-[#1E4D2B]"
                              />
                            </div>
                            <span class="mt-0.5 text-[11px] font-medium text-slate-600">
                              ${escapeHtml(POSITION_META[pos].label)}
                            </span>
                            <span class="mt-1.5 inline-flex w-fit items-center rounded px-1.5 py-0.5 text-[10px] font-extrabold ${
                              isFull
                                ? 'bg-[#EAD5A8] text-[#78350F]'
                                : 'bg-[#EBF3ED] text-[#1E4D2B]'
                            }">
                              ${isFull ? `Penuh (${used}/${max}) • WL` : `Sisa ${remaining} (${used}/${max})`}
                            </span>
                          </label>
                        `;
                      }).join('')}
                    </div>
                  </fieldset>

                  <div id="open-list-feedback" role="status" aria-live="polite" class="hidden rounded-xl border p-3 text-xs font-semibold"></div>

                  <button
                    type="submit"
                    id="open-list-submit-btn"
                    class="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1E4D2B] px-4 py-3 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-[#14331C] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <i class="fa-solid fa-paper-plane" aria-hidden="true"></i>
                    <span>Daftarkan Sekarang</span>
                  </button>
                </form>
              `
        }
      </section>

      <!-- Live Open List & Waiting List -->
      <div class="lg:col-span-7">
        ${renderOpenListSummaryCards({ activeEvent, registrations, showJoinButton: false, activeShortLinkCode: state.activeShortLinkCode || null })}
      </div>
    </div>
  `;
}

export function bindOpenListEvents(container, { state, onRegister, onRefresh, onNotify }) {
  bindShareOpenList(container, { onNotify });
  const form = container.querySelector('#open-list-form');
  if (!form) return;

  const nameInput = form.querySelector('#player-name-input');
  const statusBox = form.querySelector('#player-verify-status');
  const suggestionsBox = form.querySelector('#player-suggestions-box');
  const feedbackEl = form.querySelector('#open-list-feedback');
  const submitBtn = form.querySelector('#open-list-submit-btn');

  const updateVerificationUI = () => {
    const query = nameInput.value;
    const { exactMatch, suggestions } = findPlayerMatch(query, state.players);

    if (!query.trim()) {
      statusBox.innerHTML = `<span class="text-slate-500">Ketik nama untuk verifikasi otomatis terhadap daftar pemain terdaftar.</span>`;
      suggestionsBox.innerHTML = '';
      return;
    }

    if (exactMatch) {
      statusBox.innerHTML = `
        <span class="inline-flex items-center gap-1.5 rounded-full border border-[#BFE0C8] bg-[#EBF3ED] px-2.5 py-0.5 font-bold text-[#1E4D2B]">
          <i class="fa-solid fa-circle-check" aria-hidden="true"></i>
          <span>Terverifikasi di database (${escapeHtml(exactMatch.name)} - ${escapeHtml(exactMatch.primary_position)})</span>
        </span>
      `;
      suggestionsBox.innerHTML = '';
    } else {
      statusBox.innerHTML = `
        <span class="inline-flex items-center gap-1.5 rounded-full border border-[#BDD7F2] bg-[#EAF2FA] px-2.5 py-0.5 font-semibold text-[#1E3A8A]">
          <i class="fa-solid fa-user-plus" aria-hidden="true"></i>
          <span>Nama baru (belum ada di database, akan disimpan saat daftar).</span>
        </span>
      `;
      suggestionsBox.innerHTML = suggestions
        .map(
          (p) => `
            <button
              type="button"
              data-pick-player="${escapeHtml(p.name)}"
              data-pick-pos="${escapeHtml(p.primary_position)}"
              class="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-[#F4F5F3] px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:border-[#1E4D2B] hover:bg-[#EBF3ED] hover:text-[#1E4D2B]"
            >
              <span>Gunakan: ${escapeHtml(p.name)}</span>
              <span class="text-[10px] opacity-75">(${escapeHtml(p.primary_position)})</span>
            </button>
          `
        )
        .join('');

      suggestionsBox.querySelectorAll('[data-pick-player]').forEach((btn) => {
        btn.addEventListener('click', () => {
          nameInput.value = btn.getAttribute('data-pick-player');
          const pos = btn.getAttribute('data-pick-pos');
          const radio = form.querySelector(`input[name="position"][value="${pos}"]`);
          if (radio) radio.checked = true;
          updateVerificationUI();
        });
      });
    }
  };

  updateVerificationUI();
  nameInput.addEventListener('input', updateVerificationUI);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(form);
    const playerName = String(formData.get('player_name') || '').trim();
    const position = String(formData.get('position') || 'CM');

    if (playerName.length < 2) {
      nameInput.focus();
      return;
    }

    submitBtn.disabled = true;
    const oldHtml = submitBtn.innerHTML;
    submitBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i><span>Memproses...</span>`;
    feedbackEl.classList.add('hidden');

    try {
      const res = await onRegister(state.activeEvent.id, playerName, position);
      const enteredWl = Boolean(res?.registration?.is_wl);

      feedbackEl.className = `rounded-xl border p-3 text-xs font-semibold ${
        enteredWl
          ? 'border-[#EAD5A8] bg-[#F9F3E6] text-[#78350F]'
          : 'border-[#BFE0C8] bg-[#EBF3ED] text-[#1E4D2B]'
      }`;
      feedbackEl.textContent = enteredWl
        ? `${playerName} masuk antrean Waiting List (${position}) karena kuota posisi penuh.`
        : `${playerName} berhasil masuk Open List pada posisi ${position}.`;
      feedbackEl.classList.remove('hidden');

      await onRefresh();
    } catch (err) {
      feedbackEl.className = 'rounded-xl border border-[#F4C7CD] bg-[#FCECEE] p-3 text-xs font-semibold text-[#881337]';
      feedbackEl.textContent = err.message || 'Gagal mendaftarkan pemain.';
      feedbackEl.classList.remove('hidden');
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = oldHtml;
    }
  });
}
