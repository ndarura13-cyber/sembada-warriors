import { buildBroadcastMessage } from '../lib/shortLinks.js';
import { escapeHtml } from '../utils/dom.js';

/**
 * Baris tombol share untuk satu event: WhatsApp (tautan wa.me dengan pesan
 * template terisi), native share sheet bila tersedia, dan Salin Link.
 * URL yang dibagikan adalah URL panjang berparameter event; teksnya sendiri
 * dibangun dari data event tujuan lewat buildBroadcastMessage().
 */
export function renderShareOpenList({ event, url }) {
  if (!event || !url) return '';

  const message = buildBroadcastMessage(event, url);
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(message)}`;

  return `
    <div class="mt-4 border-t border-slate-100 pt-3">
      <div class="flex flex-wrap justify-center gap-2">
        <a
          href="${escapeHtml(whatsappHref)}"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#1E4D2B] px-3 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#14331C]"
        >
          <i class="fa-brands fa-whatsapp text-sm" aria-hidden="true"></i>
          <span>WhatsApp</span>
        </a>
        <button
          type="button"
          data-share-native
          data-share-title="${escapeHtml(event.title || '')}"
          data-share-text="${escapeHtml(encodeURIComponent(message))}"
          data-share-url="${escapeHtml(url)}"
          class="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-extrabold text-slate-700 transition-colors hover:bg-slate-100"
        >
          <i class="fa-solid fa-share-nodes text-xs" aria-hidden="true"></i>
          <span>Bagikan</span>
        </button>
        <button
          type="button"
          data-copy-share-url="${escapeHtml(url)}"
          class="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[#BFE0C8] bg-[#EBF3ED] px-3 py-2 text-xs font-extrabold text-[#1E4D2B] transition-colors hover:bg-[#DCECE0]"
        >
          <i class="fa-solid fa-link text-xs" aria-hidden="true"></i>
          <span>Salin Link</span>
        </button>
      </div>
    </div>
  `;
}

async function copyTextToClipboard(text) {
  if (navigator?.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand?.('copy');
  textarea.remove();
  if (!copied) {
    throw new Error('Clipboard tidak tersedia');
  }
}

export function bindShareOpenList(container, { onNotify } = {}) {
  container.querySelectorAll('[data-copy-share-url]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const url = btn.getAttribute('data-copy-share-url') || '';
      try {
        await copyTextToClipboard(url);
        onNotify?.('Link disalin.');
      } catch {
        onNotify?.('Gagal menyalin link. Salin manual dari bilah alamat.', true);
      }
    });
  });

  container.querySelectorAll('[data-share-native]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const title = btn.getAttribute('data-share-title') || '';
      const encodedText = btn.getAttribute('data-share-text') || '';
      let text = encodedText;
      try {
        text = decodeURIComponent(encodedText);
      } catch {
        text = encodedText;
      }
      const url = btn.getAttribute('data-share-url') || '';
      if (navigator?.share) {
        try {
          await navigator.share({ title, text });
          return;
        } catch (err) {
          if (err?.name === 'AbortError') return; // pengguna membatalkan sendiri
          // Jatuh ke salin link di bawah.
        }
      }
      try {
        await copyTextToClipboard(url);
        onNotify?.('Berbagi tidak tersedia di browser ini — link disalin.');
      } catch {
        onNotify?.('Gagal membagikan atau menyalin link.', true);
      }
    });
  });
}
