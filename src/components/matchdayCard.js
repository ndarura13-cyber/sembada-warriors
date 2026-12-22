import { getJerseyStyle } from '../lib/constants.js';
import { calculateStandings, computeMatchTimer, formatClock, formatStageLabel } from '../lib/matches.js';
import { escapeHtml } from '../utils/dom.js';

function getMatchStatusLabel(status) {
  if (status === 'finished') return { text: 'Selesai', cls: 'bg-[#EEF1F4] text-slate-700' };
  if (status === 'live') return { text: 'Berlangsung', cls: 'bg-[#EBF3ED] text-[#1E4D2B]' };
  return { text: 'Terjadwal', cls: 'bg-[#F9F3E6] text-[#78350F]' };
}

export function renderMatchdayCard({ activeEvent, matches = [], showStandings = true }) {
  if (!activeEvent) return '';

  const jerseys = activeEvent.active_jerseys || [];
  const standings = calculateStandings(jerseys, matches);
  const liveMatch = matches.find((m) => m.timer_running) || matches.find((m) => m.status === 'live');
  const title =
    activeEvent.team_count === 3 && activeEvent.match_format === 'round_robin'
      ? 'TROFEO MATCHDAY'
      : 'JADWAL MATCHDAY';

  return `
    <section class="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5">
      <div class="flex items-center justify-between border-b border-slate-100 pb-2.5">
        <h2 class="text-sm font-extrabold text-[#1E4D2B] uppercase">${title}</h2>
        <span class="rounded-full border border-[#BFE0C8] bg-[#EBF3ED] px-2 py-0.5 text-[11px] font-bold text-[#1E4D2B]">
          ${activeEvent.match_format === 'knockout' ? 'Knockout' : 'Liga Mini'}
        </span>
      </div>

      ${
        liveMatch
          ? (() => {
              const t = computeMatchTimer(liveMatch);
              const homeStyle = getJerseyStyle(liveMatch.home_team);
              const awayStyle = getJerseyStyle(liveMatch.away_team);
              // Timer menyala di mobile: scoreboard sticky di bawah navbar
              // supaya skor & waktu selalu terlihat saat halaman di-scroll.
              const stickyClass = liveMatch.timer_running ? 'sticky top-[124px] z-20 shadow-lg sm:static sm:shadow-none' : '';
              return `
                <div class="mt-3 ${stickyClass} w-full min-w-0 rounded-[28px]" data-live-scoreboard="${escapeHtml(liveMatch.id)}">
                  <div class="relative flex w-full min-w-0 select-none flex-col items-center">
                    <div class="z-10 w-[64%] rounded-t-[20px] bg-[#1E4D2B] px-4 pt-2 pb-1.5 text-center shadow-sm sm:w-[44%] sm:px-8 sm:pt-2.5 sm:pb-2 sm:rounded-t-[28px] lg:w-[64%]">
                      <span class="block truncate text-sm font-extrabold uppercase tracking-widest text-[#CFA259] sm:text-xl lg:text-sm">${escapeHtml(formatStageLabel(liveMatch.stage))}</span>
                    </div>

                    <div class="relative z-20 flex h-16 w-full min-w-0 items-center justify-between rounded-[24px] border border-slate-200 bg-white px-2 shadow-md sm:h-24 sm:rounded-[38px] sm:px-4 lg:h-16 lg:rounded-[24px] lg:px-2">
                      <div class="flex min-w-0 flex-1 items-center justify-center gap-1.5 pr-1.5 sm:gap-2 sm:pr-3 lg:pr-1.5">
                        <span class="h-3 w-3 shrink-0 rounded-full border border-black/15 sm:h-4 sm:w-4 lg:hidden" style="background-color: ${homeStyle.jerseyHex};" aria-hidden="true"></span>
                        <span class="truncate text-center text-sm font-black uppercase leading-[1.1] tracking-tight text-slate-900 sm:text-2xl lg:text-[13px]" title="${escapeHtml(liveMatch.home_team)}">${escapeHtml(liveMatch.home_team)}</span>
                      </div>
                      <div class="flex h-full shrink-0 items-center justify-center rounded-[18px] bg-[#14331C] px-3 text-2xl font-black tabular-nums tracking-wider text-white shadow-inner sm:rounded-[34px] sm:px-10 sm:text-4xl lg:rounded-[18px] lg:px-2.5 lg:text-2xl">
                        ${liveMatch.home_score} - ${liveMatch.away_score}
                      </div>
                      <div class="flex min-w-0 flex-1 items-center justify-center gap-1.5 pl-1.5 sm:gap-2 sm:pl-3 lg:pl-1.5">
                        <span class="truncate text-center text-sm font-black uppercase leading-[1.1] tracking-tight text-slate-900 sm:text-2xl lg:text-[13px]" title="${escapeHtml(liveMatch.away_team)}">${escapeHtml(liveMatch.away_team)}</span>
                        <span class="h-3 w-3 shrink-0 rounded-full border border-black/15 sm:h-4 sm:w-4 lg:hidden" style="background-color: ${awayStyle.jerseyHex};" aria-hidden="true"></span>
                      </div>
                    </div>

                    <div class="z-10 w-[64%] rounded-b-[20px] bg-[#1E4D2B] px-4 pt-1.5 pb-2.5 text-center shadow-sm sm:w-[44%] sm:px-8 sm:pt-2 sm:pb-3 sm:rounded-b-[28px] lg:w-[64%]">
                      <span
                        data-timer-clock="${escapeHtml(liveMatch.id)}"
                        class="text-sm font-extrabold tracking-widest tabular-nums sm:text-xl lg:text-sm ${t.isOvertime ? 'text-red-300' : 'text-white'}"
                      >${formatClock(t.elapsedSeconds)}</span>
                      <span class="text-xs font-semibold tabular-nums text-white/60 sm:text-sm">/ ${formatClock(liveMatch.duration_minutes * 60)}</span>
                    </div>
                  </div>
                </div>
              `;
            })()
          : ''
      }

      <div class="mt-3 divide-y divide-slate-100">
        ${
          matches.length === 0
            ? `<p class="py-4 text-center text-xs text-slate-500">Jadwal pertandingan belum dibuat oleh Admin.</p>`
            : matches
                .map((m) => {
                  const homeStyle = getJerseyStyle(m.home_team);
                  const awayStyle = getJerseyStyle(m.away_team);
                  const statusMeta = getMatchStatusLabel(m.status);
                  const timer = computeMatchTimer(m);
                  const showTimer = m.status === 'live' || m.timer_elapsed_seconds > 0;

                  return `
                    <div class="py-3">
                      <div class="mb-1 flex items-center justify-between text-[11px] text-slate-500">
                        <span class="font-semibold uppercase">${escapeHtml(formatStageLabel(m.stage))} #${m.match_order}</span>
                        <span class="rounded px-2 py-0.5 text-[10px] font-bold ${statusMeta.cls}">
                          ${statusMeta.text}
                        </span>
                      </div>

                      <div class="flex items-center justify-between gap-2">
                        <div class="flex min-w-0 flex-1 items-center gap-1.5">
                          <span
                            class="h-3 w-3 shrink-0 rounded-full border border-black/15"
                            style="background-color: ${homeStyle.jerseyHex};"
                            aria-hidden="true"
                          ></span>
                          <span class="truncate text-xs font-extrabold text-slate-800 uppercase sm:text-sm">
                            ${escapeHtml(m.home_team)}
                          </span>
                        </div>

                        <div class="flex shrink-0 items-center gap-1.5">
                          ${
                            m.status === 'scheduled'
                              ? `<span class="rounded-full bg-[#F9F3E6] px-2.5 py-0.5 text-xs font-extrabold text-[#78350F]">VS</span>`
                              : `<span class="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-300 bg-white text-xs font-extrabold text-[#1E4D2B]">${m.home_score}</span>
                                 <span class="text-xs font-bold text-slate-400">-</span>
                                 <span class="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-300 bg-white text-xs font-extrabold text-[#1E4D2B]">${m.away_score}</span>`
                          }
                        </div>

                        <div class="flex min-w-0 flex-1 items-center justify-end gap-1.5">
                          <span class="truncate text-xs font-extrabold text-slate-800 uppercase sm:text-sm">
                            ${escapeHtml(m.away_team)}
                          </span>
                          <span
                            class="h-3 w-3 shrink-0 rounded-full border border-black/15"
                            style="background-color: ${awayStyle.jerseyHex};"
                            aria-hidden="true"
                          ></span>
                        </div>
                      </div>

                      ${
                        showTimer
                          ? `<div class="mt-1 text-center font-mono text-[11px] font-semibold text-slate-500">
                               Waktu: <span data-timer-clock="${escapeHtml(m.id)}">${formatClock(timer.elapsedSeconds)}</span> / ${formatClock(m.duration_minutes * 60)}
                             </div>`
                          : ''
                      }
                    </div>
                  `;
                })
                .join('')
        }
      </div>

      ${
        showStandings && activeEvent.match_format === 'round_robin' && standings.length > 0
          ? `
            <div class="mt-3 border-t border-slate-100 pt-3">
              <h3 class="mb-2 text-xs font-extrabold text-[#1E4D2B] uppercase">Klasemen Sementara</h3>
              <div tabindex="0" role="region" aria-label="Klasemen sementara" class="overflow-x-auto">
                <table class="w-full text-left text-xs">
                  <thead>
                    <tr class="border-b border-slate-200 text-[11px] text-slate-500">
                      <th scope="col" class="py-1.5 font-bold">Tim</th>
                      <th scope="col" class="py-1.5 text-center font-bold">M</th>
                      <th scope="col" class="py-1.5 text-center font-bold">SG</th>
                      <th scope="col" class="py-1.5 text-right font-bold">Poin</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100">
                    ${standings
                      .map((row) => {
                        const style = getJerseyStyle(row.team);
                        return `
                          <tr>
                            <td class="py-1.5 font-bold text-slate-800">
                              <span class="inline-flex items-center gap-1.5">
                                <span class="h-2.5 w-2.5 rounded-full border border-black/15" style="background-color: ${style.jerseyHex};" aria-hidden="true"></span>
                                <span>${escapeHtml(row.team)}</span>
                              </span>
                            </td>
                            <td class="py-1.5 text-center text-slate-600">${row.played}</td>
                            <td class="py-1.5 text-center text-slate-600">${row.gd > 0 ? `+${row.gd}` : row.gd}</td>
                            <td class="py-1.5 text-right font-extrabold text-[#1E4D2B]">${row.points}</td>
                          </tr>
                        `;
                      })
                      .join('')}
                  </tbody>
                </table>
              </div>
            </div>
          `
          : ''
      }
    </section>
  `;
}
