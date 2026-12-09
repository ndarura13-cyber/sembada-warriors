import { renderMatchdayCard } from '../components/matchdayCard.js';
import { renderTopScorerCard, bindTopScorerExportEvents } from '../components/topScorerCard.js';
import { escapeHtml } from '../utils/dom.js';

function computeYears(topScorers) {
  return Array.from(
    new Set([
      new Date().getFullYear(),
      ...topScorers.map((s) => Number(s.season_year)),
    ])
  ).sort((a, b) => b - a);
}

/** Resolusi tahun aktif untuk view Top Skor (dipakai render dan binding di main.js). */
export function resolveTopSkorYear(state, selectedYear) {
  const years = computeYears(state.topScorers);
  const activeYear = years.includes(Number(selectedYear)) ? Number(selectedYear) : years[0];
  return { years, activeYear };
}

export function renderTopSkorView({ state, selectedYear }) {
  const { activeEvent, matches, topScorers } = state;
  const { years, activeYear } = resolveTopSkorYear(state, selectedYear);
  const filteredScorers = topScorers.filter((s) => Number(s.season_year) === activeYear);

  return `
    <div class="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
      <section class="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5 lg:col-span-7">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h1 id="top-skor-heading" class="text-base font-extrabold text-[#1E4D2B] uppercase">
              Papan Top Skor Tahunan (${activeYear})
            </h1>
            <p class="mt-0.5 text-xs text-slate-500">
              Akumulasi gol resmi sepanjang musim (tidak termasuk gol bunuh diri).
            </p>
          </div>

          <div class="flex items-center gap-2">
            <label for="season-year-select" class="text-xs font-bold text-slate-700">Musim:</label>
            <select
              id="season-year-select"
              class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-[#1E4D2B]"
            >
              ${years
                .map(
                  (y) => `<option value="${y}" ${y === activeYear ? 'selected' : ''}>${y}</option>`
                )
                .join('')}
            </select>
          </div>
        </div>

        <div
          tabindex="0"
          role="region"
          aria-labelledby="top-skor-heading"
          class="mt-4 max-h-[520px] overflow-auto rounded-xl border border-slate-200"
        >
          <table class="w-full min-w-[560px] border-collapse text-left text-sm">
            <thead class="sticky top-0 z-10 bg-[#1E4D2B] text-xs text-white">
              <tr>
                <th scope="col" class="whitespace-nowrap px-3.5 py-3 font-bold">Peringkat</th>
                <th scope="col" class="whitespace-nowrap px-3.5 py-3 font-bold">Nama Pemain</th>
                <th scope="col" class="whitespace-nowrap px-3.5 py-3 font-bold">Posisi</th>
                <th scope="col" class="whitespace-nowrap px-3.5 py-3 text-center font-bold">Event</th>
                <th scope="col" class="whitespace-nowrap px-3.5 py-3 text-right font-bold">Total Gol</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              ${
                filteredScorers.length === 0
                  ? `<tr><td colspan="5" class="px-4 py-8 text-left text-xs text-slate-500 sm:text-center">Belum ada gol tercatat untuk musim ${activeYear}.</td></tr>`
                  : filteredScorers
                      .map((row, idx) => {
                        const isLeader = idx === 0;
                        return `
                          <tr class="${isLeader ? 'bg-[#F9F3E6]/75' : 'hover:bg-[#F4F5F3]/60'}">
                            <th scope="row" class="px-3.5 py-3 font-black text-[#1E4D2B]">
                              ${
                                isLeader
                                  ? `<span class="inline-flex items-center gap-1.5 text-[#78350F]"><i class="fa-solid fa-trophy text-[#CFA259]" aria-hidden="true"></i><span>#${idx + 1}</span></span>`
                                  : `#${idx + 1}`
                              }
                            </th>
                            <td class="px-3.5 py-3 font-bold text-slate-900">${escapeHtml(row.player_name)}</td>
                            <td class="px-3.5 py-3">
                              <span class="rounded bg-[#EBF3ED] px-2 py-0.5 text-xs font-extrabold text-[#1E4D2B]">
                                ${escapeHtml(row.primary_position)}
                              </span>
                            </td>
                            <td class="px-3.5 py-3 text-center font-semibold text-slate-600">${row.events_played_with_goals}</td>
                            <td class="px-3.5 py-3 text-right font-black text-[#1E4D2B]">${row.total_goals}</td>
                          </tr>
                        `;
                      })
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </section>

      <div class="lg:col-span-5">
        ${renderMatchdayCard({ activeEvent, matches, showStandings: true })}
        <div class="mt-5">
          ${renderTopScorerCard({ activeEvent, scorers: filteredScorers, year: activeYear })}
        </div>
      </div>
    </div>
  `;
}

export function bindTopSkorEvents(
  container,
  { onSelectYear, activeEvent, scorers, year, onNotify }
) {
  const select = container.querySelector('#season-year-select');
  select?.addEventListener('change', (e) => {
    onSelectYear(Number(e.target.value));
  });

  bindTopScorerExportEvents(container, { activeEvent, scorers, year, onNotify });
}
