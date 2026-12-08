import html2canvas from 'html2canvas-pro';
import { PITCH_COORDINATES, getJerseyStyle } from '../lib/constants.js';
import { escapeHtml } from '../utils/dom.js';

export function renderStartingXiCard({ activeEvent, registrations, selectedTeam }) {
  if (!activeEvent) {
    return `
      <div class="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <p class="text-sm text-slate-600">Pilih atau buat event untuk melihat Starting XI.</p>
      </div>
    `;
  }

  const jerseys = activeEvent.active_jerseys?.length
    ? activeEvent.active_jerseys
    : ['Merah', 'Biru', 'Hitam'];
  const currentTeam = jerseys.includes(selectedTeam) ? selectedTeam : jerseys[0];
  const jerseyStyle = getJerseyStyle(currentTeam);

  const teamPlayers = registrations.filter(
    (r) => !r.is_wl && r.assigned_team === currentTeam
  );
  const bySlot = new Map(teamPlayers.map((r) => [r.pitch_slot, r]));

  const gridColsClass =
    { 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-4' }[jerseys.length] || 'grid-cols-3';

  return `
    <section class="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5">
      <h2 class="mb-3 w-full rounded-lg bg-[#CFA259] py-2 text-center text-sm font-extrabold tracking-wide text-[#14331C] uppercase sm:sr-only">
        Starting XI
      </h2>

      <div
        role="group"
        aria-label="Pilih warna jersey tim"
        class="grid ${gridColsClass} overflow-hidden rounded-xl border border-slate-200 bg-[#F4F5F3]"
      >
        ${jerseys
          .map((jersey) => {
            const isSelected = jersey === currentTeam;
            const style = getJerseyStyle(jersey);
            return `
              <button
                type="button"
                data-team-tab="${escapeHtml(jersey)}"
                aria-pressed="${isSelected ? 'true' : 'false'}"
                class="flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-extrabold uppercase tracking-wide transition-colors sm:text-sm ${
                  isSelected
                    ? 'jersey-tab-active'
                    : 'text-slate-700 hover:bg-[#EBF3ED]'
                }"
              >
                <span
                  class="inline-block h-3 w-3 rounded-full border border-black/20"
                  style="background-color: ${style.jerseyHex};"
                  aria-hidden="true"
                ></span>
                <span>${escapeHtml(jersey)}</span>
              </button>
            `;
          })
          .join('')}
      </div>

      <div id="starting-xi-export-area" class="mt-3 overflow-hidden rounded-xl border-2 border-[#14331C] bg-[#1E4D2B] shadow-inner">
        <div class="flex items-center justify-between border-b border-white/15 bg-[#14331C] px-3.5 py-2 text-white">
          <div class="flex items-center gap-2">
            <img src="/logo.png" alt="" class="h-6 w-6 rounded-full border border-[#CFA259] bg-white object-cover" />
            <span class="text-xs font-extrabold tracking-wide uppercase">${escapeHtml(activeEvent.title)}</span>
          </div>
          <span
            class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold uppercase"
            style="background-color: ${jerseyStyle.pastelBg}; border-color: ${jerseyStyle.pastelBorder}; color: ${jerseyStyle.pastelText};"
          >
            <i class="fa-solid fa-shirt text-[10px]" aria-hidden="true"></i>
            <span>${escapeHtml(currentTeam)} (4-3-3)</span>
          </span>
        </div>

        <div class="pitch-surface relative mx-auto aspect-[4/5] w-full max-w-[480px] select-none overflow-hidden">
          <!-- Pitch Markings SVG -->
          <svg
            viewBox="0 0 400 500"
            class="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <rect x="14" y="14" width="372" height="472" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2" />
            <line x1="14" y1="250" x2="386" y2="250" stroke="rgba(255,255,255,0.45)" stroke-width="2" />
            <circle cx="200" cy="250" r="46" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2" />
            <circle cx="200" cy="250" r="3" fill="rgba(255,255,255,0.65)" />
            <!-- Top penalty box -->
            <rect x="110" y="14" width="180" height="66" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2" />
            <rect x="150" y="14" width="100" height="24" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2" />
            <path d="M 158 80 A 46 46 0 0 0 242 80" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2" />
            <!-- Bottom penalty box -->
            <rect x="110" y="420" width="180" height="66" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2" />
            <rect x="150" y="462" width="100" height="24" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2" />
            <path d="M 158 420 A 46 46 0 0 1 242 420" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2" />
            <!-- Corner arcs -->
            <path d="M 14 26 A 12 12 0 0 0 26 14" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2" />
            <path d="M 374 14 A 12 12 0 0 0 386 26" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2" />
            <path d="M 14 474 A 12 12 0 0 1 26 486" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2" />
            <path d="M 374 486 A 12 12 0 0 1 386 474" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2" />
          </svg>

          ${Object.entries(PITCH_COORDINATES)
            .map(([slotKey, coord]) => {
              const reg = bySlot.get(slotKey);
              const playerName = reg?.player?.name || 'Kosong';
              const isAssigned = Boolean(reg);
              const iconBg = isAssigned ? jerseyStyle.jerseyHex : '#355E40';
              const isWhiteJersey = isAssigned && currentTeam === 'Putih';

              return `
                <div
                  class="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
                  style="left: ${coord.x}%; top: ${coord.y}%;"
                >
                  <!-- Stacked Jersey Icon + Position Badge -->
                  <div class="relative flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#CFA259] bg-[#14331C]/90 shadow-md sm:h-12 sm:w-12">
                    <i
                      class="fa-solid fa-shirt text-2xl sm:text-[26px]"
                      style="color: ${iconBg}; ${isWhiteJersey ? 'filter: drop-shadow(0 0 1px #1E4D2B);' : ''}"
                      aria-hidden="true"
                    ></i>
                    <span
                      class="absolute inset-0 flex items-center justify-center text-[10px] font-black tracking-tight ${
                        isWhiteJersey ? 'text-[#14331C]' : 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]'
                      }"
                    >
                      ${coord.pos}
                    </span>
                    ${
                      reg?.is_captain
                        ? `<span class="absolute -top-1.5 -right-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full border border-white bg-[#CFA259] text-[9px] font-black text-[#14331C] shadow" title="Kapten" aria-label="Kapten">C</span>`
                        : ''
                    }
                  </div>

                  <!-- Player Name Below -->
                  <span
                    class="mt-1 max-w-[68px] truncate rounded px-1.5 py-0.5 text-center text-[10px] font-extrabold shadow-sm sm:max-w-[96px] sm:px-2 sm:text-[11px] ${
                      isAssigned
                        ? 'bg-white text-[#14331C]'
                        : 'bg-white/75 text-slate-600 italic'
                    }"
                    title="${escapeHtml(playerName)}${reg?.is_captain ? ' (Kapten)' : ''}"
                  >
                    ${escapeHtml(playerName)}${reg?.is_captain ? ' (C)' : ''}
                  </span>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>

      <button
        type="button"
        id="download-lineup-btn"
        class="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#CFA259] px-4 py-3 text-sm font-extrabold text-[#14331C] shadow-sm transition-colors hover:bg-[#BE9147] disabled:cursor-not-allowed disabled:opacity-60"
      >
        <i class="fa-solid fa-download" aria-hidden="true"></i>
        <span>Download Line-Up (PNG)</span>
      </button>
    </section>
  `;
}

export function bindStartingXiEvents(container, { activeEvent, selectedTeam, onSelectTeam, onNotify }) {
  container.querySelectorAll('[data-team-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onSelectTeam(btn.getAttribute('data-team-tab'));
    });
  });

  const downloadBtn = container.querySelector('#download-lineup-btn');
  downloadBtn?.addEventListener('click', async () => {
    const target = container.querySelector('#starting-xi-export-area');
    if (!target) return;

    const originalHtml = downloadBtn.innerHTML;
    downloadBtn.disabled = true;
    downloadBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i><span>Memproses PNG...</span>`;

    try {
      const canvas = await html2canvas(target, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#1E4D2B',
      });
      const link = document.createElement('a');
      const slugTitle = (activeEvent?.title || 'sembada-warrior')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      const slugTeam = (selectedTeam || 'tim').toLowerCase();
      link.download = `starting-xi-${slugTitle}-${slugTeam}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      onNotify?.('Line-up PNG berhasil diunduh dan siap dibagikan.');
    } catch (err) {
      onNotify?.(`Gagal membuat PNG: ${err.message}`, true);
    } finally {
      downloadBtn.disabled = false;
      downloadBtn.innerHTML = originalHtml;
    }
  });
}
