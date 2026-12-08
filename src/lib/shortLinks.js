import { formatEventDate } from '../utils/dom.js';
import { formatRupiahFull, getExpectedFee } from './quota.js';

export const SHORT_CODE_MIN_LENGTH = 3;
export const SHORT_CODE_MAX_LENGTH = 20;
export const SHORT_CODE_PATTERN = /^[A-Z0-9_-]{3,20}$/;

// 32 simbol tanpa 0/O/1/I agar kode hasil generate tidak tertukar saat dibaca/diketik ulang.
export const SHORT_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const RESERVED_SHORT_CODES = new Set([
  'ADMIN',
  'DASHBOARD',
  'OPEN-LIST',
  'STARTING-XI',
  'TOP-SKOR',
  'S',
  '404',
  'API',
]);

export function normalizeShortCode(value) {
  return String(value ?? '').trim().toUpperCase();
}

export function isReservedShortCode(value) {
  return RESERVED_SHORT_CODES.has(normalizeShortCode(value));
}

/**
 * Validasi alias buatan admin. String kosong dianggap valid oleh pemanggil
 * karena berarti "generate otomatis" — bukan alias yang akan disimpan.
 * Mengembalikan pesan error Bahasa Indonesia, atau null bila valid/kosong.
 */
export function getShortCodeValidationError(value) {
  const code = normalizeShortCode(value);
  if (!code) return null;
  if (code.length < SHORT_CODE_MIN_LENGTH || code.length > SHORT_CODE_MAX_LENGTH) {
    return `Alias harus ${SHORT_CODE_MIN_LENGTH}-${SHORT_CODE_MAX_LENGTH} karakter.`;
  }
  if (!SHORT_CODE_PATTERN.test(code)) {
    return 'Alias hanya boleh huruf, angka, tanda hubung (-), atau garis bawah (_).';
  }
  if (RESERVED_SHORT_CODES.has(code)) {
    return `Alias "${code}" adalah kata cadangan dan tidak bisa dipakai.`;
  }
  return null;
}

export function isValidShortCode(value) {
  return getShortCodeValidationError(value) === null;
}

export function generateShortCode(rng = Math.random) {
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    const index = Math.min(
      SHORT_CODE_ALPHABET.length - 1,
      Math.max(0, Math.floor(rng() * SHORT_CODE_ALPHABET.length))
    );
    code += SHORT_CODE_ALPHABET[index];
  }
  return code;
}

/**
 * Status tampil link pendek. Aktif hanya jika toggle menyala DAN belum kedaluwarsa.
 */
export function getShortLinkStatus(link, now = new Date()) {
  if (link?.is_active === false) {
    return {
      id: 'inactive',
      label: 'Nonaktif',
      classes: 'border-[#F4C7CD] bg-[#FCECEE] text-[#881337]',
    };
  }
  if (link?.expires_at && new Date(link.expires_at).getTime() <= now.getTime()) {
    return {
      id: 'expired',
      label: 'Kedaluwarsa',
      classes: 'border-[#CBD5E1] bg-[#EEF1F4] text-slate-600',
    };
  }
  return {
    id: 'active',
    label: 'Aktif',
    classes: 'border-[#BFE0C8] bg-[#EBF3ED] text-[#1E4D2B]',
  };
}

function trimTrailingSlash(url) {
  return String(url ?? '').replace(/\/+$/, '');
}

/** URL panjang Open List untuk satu event (deep-link yang dipakai tombol share publik). */
export function buildOpenListShareUrl(eventId, baseUrl) {
  const base = trimTrailingSlash(baseUrl || '');
  return eventId ? `${base}/#open-list?event=${encodeURIComponent(eventId)}` : `${base}/#open-list`;
}

/** URL pendek publik untuk satu kode, format path yang tidak bergantung domain. */
export function buildShortLinkUrl(code, baseUrl) {
  const base = trimTrailingSlash(baseUrl || '');
  return `${base}/s/${encodeURIComponent(normalizeShortCode(code))}`;
}

/**
 * Teks broadcast (WhatsApp/native share) dari data event tujuan.
 * Sengaja tanpa jumlah kuota — pembaca diajak masuk ke web untuk melihatnya.
 * Emoji hanya hidup di teks pesan ini, bukan di tampilan UI.
 */
export function buildBroadcastMessage(event, url) {
  const title = event?.title || 'Sembada Warrior';
  const lines = [
    `⚽ *${title}*`,
    'Halo! Pendaftaran fun football dibuka.',
    `📅 ${formatEventDate(event?.event_date)}`,
  ];
  if (event?.venue) {
    lines.push(`📍 ${event.venue}`);
  }
  lines.push(
    `💰 Iuran: reguler ${formatRupiahFull(getExpectedFee('CB', event))} • kiper/GK ${formatRupiahFull(getExpectedFee('GK', event))}`,
    `👉 Daftar di sini: ${url}`
  );
  return lines.join('\n');
}
