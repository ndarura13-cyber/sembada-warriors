import { renderOpenListSummaryCards } from '../components/openListCard.js';
import { renderStartingXiCard, bindStartingXiEvents } from '../components/startingXiCard.js';
import { renderMatchdayCard } from '../components/matchdayCard.js';
import { bindShareOpenList } from '../components/shareOpenList.js';
import { escapeHtml } from '../utils/dom.js';

export function renderDashboardView({ state, selectedTeam }) {
  const { activeEvent, registrations, matches, topScorers } = state;
  const currentYear = activeEvent?.event_date
    ? new Date(activeEvent.event_date).getFullYear()
    : new Date().getFullYear();

  const yearTopScorers = topScorers
    .filter((s) => Number(s.season_year) === currentYear)
    .slice(0, 5);

  return `
    <div class="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
      <h1 class="sr-only">Dashboard Sembada Warrior</h1>
      <!-- Left Column: Open List & Waiting List -->
      <div class="order-2 lg:order-1 lg:col-span-4">
        ${renderOpenListSummaryCards({ activeEvent, registrations, showJoinButton: true, activeShortLinkCode: state.activeShortLinkCode || null })}
      </div>

      <!-- Center Column: Starting XI Pitch (prioritized first on mobile like Preview.jpeg) -->
      <div class="order-1 lg:order-2 lg:col-span-5">
        ${renderStartingXiCard({ activeEvent, registrations, selectedTeam })}
      </div>

      <!-- Right Column: Top Skor & Trofeo Matchday -->
      <div class="order-3 space-y-4 lg:col-span-3">
        <section class="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5">
          <div class="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <h2 class="text-sm font-extrabold text-[#1E4D2B] uppercase">
              TOP SKOR ${currentYear}
            </h2>
            <button
              type="button"
              data-goto="top-skor"
              class="text-xs font-bold text-[#1E4D2B] underline decoration-[#CFA259] decoration-2 underline-offset-4 hover:text-[#14331C]"
            >
              Lihat Semua
            </button>
          </div>

          <ol class="mt-3 space-y-2">
            ${
              yearTopScorers.length === 0
                ? `<li class="py-3 text-center text-xs text-slate-500">Belum ada gol tercatat di tahun ${currentYear}.</li>`
                : yearTopScorers
                    .map(
                      (row, idx) => `
                        <li class="flex items-center justify-between rounded-xl px-2.5 py-2 ${
                          idx === 0
                            ? 'border border-[#EAD5A8] bg-[#F9F3E6]'
                            : 'bg-[#F4F5F3]/70'
                        }">
                          <div class="flex min-w-0 items-center gap-2">
                            <span class="text-sm font-black text-[#1E4D2B]">${idx + 1}.</span>
                            <span class="truncate text-sm font-extrabold tracking-tight text-slate-900 uppercase">
                              ${escapeHtml(row.player_name)}
                            </span>
                          </div>
                          <span class="shrink-0 text-sm font-extrabold text-[#1E4D2B]">
                            ${row.total_goals} Gol
                          </span>
                        </li>
                      `
                    )
                    .join('')
            }
          </ol>
        </section>

        ${renderMatchdayCard({ activeEvent, matches, showStandings: true })}
      </div>
    </div>
  `;
}

export function bindDashboardEvents(container, { state, selectedTeam, onSelectTeam, onNavigate, onNotify }) {
  bindShareOpenList(container, { onNotify });
  bindStartingXiEvents(container, {
    activeEvent: state.activeEvent,
    selectedTeam,
    onSelectTeam,
    onNotify,
  });

  container.querySelectorAll('[data-goto]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onNavigate(btn.getAttribute('data-goto'));
    });
  });
}
