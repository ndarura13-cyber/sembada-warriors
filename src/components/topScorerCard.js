import html2canvas from 'html2canvas-pro';
import { escapeHtml } from '../utils/dom.js';

/** Warna kartu podium per peringkat — inline style agar konsisten saat di-render html2canvas. */
const PODIUM_STYLES = {
  1: { bg: '#CFA259', text: '#14331C', medal: '#78350F', ring: 'rgba(255,255,255,0.55)', label: 'Juara 1' },
  2: { bg: '#D7DEEA', text: '#1E3A8A', medal: '#475569', ring: 'rgba(255,255,255,0.4)', label: 'Juara 2' },
  3: { bg: '#C8935A', text: '#3B2410', medal: '#5B3A1E', ring: 'rgba(255,255,255,0.4)', label: 'Juara 3' },
};

function renderPodiumCard(row, rank, center) {
  const s = PODIUM_STYLES[rank];
  const medalIcon = rank === 1 ? 'fa-solid fa-trophy' : 'fa-solid fa-medal';
  const goals = Number(row.total_goals || 0);
  return `
    <div class="${center ? 'flex-[1.3]' : 'flex-1'} min-w-0">
      <div
        class="relative flex flex-col items-center rounded-2xl text-center ${center ? 'px-3 py-5' : 'px-2.5 py-3.5'}"
        style="background-color: ${s.bg}; border: 2px solid ${s.ring};"
      >
        <div class="mb-1.5 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide" style="color: ${s.medal};">
          <i class="${medalIcon}" style="color: ${s.medal};" aria-hidden="true"></i>
          <span>${s.label}</span>
        </div>

        <div class="w-full truncate text-base font-black sm:text-lg" style="color: ${s.text};">
          ${escapeHtml(row.player_name || 'Pemain')}
        </div>
        <span class="mt-1 inline-flex rounded bg-white/70 px-1.5 py-0.5 text-[10px] font-extrabold" style="color: ${s.text};">
          ${escapeHtml(row.primary_position || '-')}
        </span>

        <div class="mt-3 flex flex-col items-center">
          <span class="text-3xl font-black leading-none" style="color: ${s.text};">${goals}</span>
          <span class="text-[10px] font-bold uppercase tracking-widest" style="color: ${s.text}; opacity: 0.65;">Gol</span>
        </div>
      </div>
    </div>
  `;
}

/**
 * Kartu Top Skor yang dapat diekspor jadi PNG:
 * podium 1st-3rd berjajar di atas (urutan tampilan 2nd - 1st - 3rd),
 * disusul tabel "Pencetak Gol Lainnya" di bawahnya.
 * `scorers` harus sudah terurut dari gol terbanyak.
 */
export function renderTopScorerCard({ activeEvent, scorers = [], year }) {
  const podiumRows = scorers.slice(0, 3);
  const restRows = scorers.slice(3);

  // Urutan tampilan podium: 2nd (kiri) - 1st (tengah, lebih tinggi) - 3rd (kanan).
  const display = [];
  if (podiumRows.length === 1) {
    display.push({ row: podiumRows[0], rank: 1, center: true });
  } else {
    if (podiumRows.length >= 2) display.push({ row: podiumRows[1], rank: 2, center: false });
    display.push({ row: podiumRows[0], rank: 1, center: true });
    if (podiumRows.length >= 3) display.push({ row: podiumRows[2], rank: 3, center: false });
  }

  const startRank = podiumRows.length + 1;

  return `
    <section class="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5">
      <div
        id="top-scorer-export-area"
        class="mx-auto max-w-[520px] overflow-hidden rounded-2xl"
        style="background-color: #1E4D2B;"
      >
        <div class="flex items-center gap-2.5 border-b border-white/15 bg-[#14331C] px-4 py-3">
          <img src="/logo.png" alt="" class="h-8 w-8 rounded-full border border-[#CFA259] bg-white object-cover" />
          <div class="leading-tight">
            <p class="text-sm font-black uppercase tracking-wide text-white">Sembada Warrior</p>
            <p class="text-[11px] font-bold text-[#CFA259]">Top Skor ${escapeHtml(String(year))}</p>
          </div>
          ${
            activeEvent
              ? `<span class="ml-auto rounded-full border border-[#CFA259]/50 bg-[#1E4D2B] px-2.5 py-1 text-[10px] font-extrabold uppercase text-[#CFA259]">Musim ${escapeHtml(String(year))}</span>`
              : ''
          }
        </div>

        <div class="px-4 pt-4">
          <p class="mb-2.5 text-center text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#CFA259]">
            Top Pencetak Gol
          </p>
          ${
            podiumRows.length
              ? `<div class="flex items-end gap-2.5 sm:gap-3">
                   ${display.map((item) => renderPodiumCard(item.row, item.rank, item.center)).join('')}
                 </div>`
              : `<p class="rounded-xl border border-white/15 bg-[#14331C] py-6 text-center text-xs font-semibold text-[#EBF3ED]">Belum ada gol tercatat untuk musim ${escapeHtml(String(year))}.</p>`
          }
        </div>

        ${
          restRows.length
            ? `<div class="px-4 pb-5 pt-3">
                 <p class="mb-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#CFA259]">
                   Pencetak Gol Lainnya
                 </p>
                 <div class="overflow-hidden rounded-xl border border-white/15">
                   <table class="w-full border-collapse text-left text-xs" style="background-color: #14331C;">
                     <thead>
                       <tr class="border-b border-white/15 text-[11px] uppercase tracking-wide text-[#CFA259]">
                         <th scope="col" class="px-3 py-2 font-bold">Peringkat</th>
                         <th scope="col" class="px-3 py-2 font-bold">Pemain</th>
                         <th scope="col" class="px-3 py-2 font-bold">Posisi</th>
                         <th scope="col" class="px-3 py-2 text-right font-bold">Gol</th>
                       </tr>
                     </thead>
                     <tbody>
                       ${restRows
                         .map((row, idx) => {
                           const isLast = idx === restRows.length - 1;
                           return `
                             <tr class="${isLast ? '' : 'border-b border-white/10'} text-[#EBF3ED]">
                               <td class="px-3 py-2 font-black text-[#CFA259]">#${startRank + idx}</td>
                               <td class="px-3 py-2 font-bold text-white">${escapeHtml(row.player_name || 'Pemain')}</td>
                               <td class="px-3 py-2">
                                 <span class="rounded bg-[#1E4D2B] px-1.5 py-0.5 text-[10px] font-extrabold text-[#CFA259]">${escapeHtml(row.primary_position || '-')}</span>
                               </td>
                               <td class="px-3 py-2 text-right text-sm font-black text-white">${Number(row.total_goals || 0)}</td>
                             </tr>
                           `;
                         })
                         .join('')}
                     </tbody>
                   </table>
                 </div>
               </div>`
            : ''
        }
      </div>

      <button
        type="button"
        id="download-top-skor-btn"
        class="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#CFA259] px-4 py-3 text-sm font-extrabold text-[#14331C] shadow-sm transition-colors hover:bg-[#BE9147] disabled:cursor-not-allowed disabled:opacity-60"
      >
        <i class="fa-solid fa-download" aria-hidden="true"></i>
        <span>Download Top Skor (PNG)</span>
      </button>
    </section>
  `;
}

export function bindTopScorerExportEvents(container, { activeEvent, year, onNotify } = {}) {
  const downloadBtn = container.querySelector('#download-top-skor-btn');
  downloadBtn?.addEventListener('click', async () => {
    const target = container.querySelector('#top-scorer-export-area');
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
      link.download = `top-skor-${String(year || 'tahun')}${
        activeEvent?.title ? `-${slugify(activeEvent.title)}` : ''
      }.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      onNotify?.('Top Skor PNG berhasil diunduh dan siap dibagikan.');
    } catch (err) {
      onNotify?.(`Gagal membuat PNG: ${err.message}`, true);
    } finally {
      downloadBtn.disabled = false;
      downloadBtn.innerHTML = originalHtml;
    }
  });
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
}
