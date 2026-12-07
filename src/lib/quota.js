import { POSITIONS, POSITION_META } from './constants.js';

/**
 * Computes maximum player slots per position for the given team count.
 */
export function getPositionQuotas(teamCount = 3) {
  const safeCount = Number(teamCount) || 3;
  return POSITIONS.reduce((acc, pos) => {
    acc[pos] = POSITION_META[pos].perTeam * safeCount;
    return acc;
  }, {});
}

/**
 * Splits registrations into FIFO-sorted active open list and waiting list,
 * and tallies active counts per position.
 */
export function splitRegistrations(registrations = []) {
  const sortFifo = (a, b) =>
    new Date(a.registered_at || 0).getTime() - new Date(b.registered_at || 0).getTime();

  const active = registrations.filter((r) => !r.is_wl).sort(sortFifo);
  const waitingList = registrations.filter((r) => Boolean(r.is_wl)).sort(sortFifo);

  const countsByPosition = POSITIONS.reduce((acc, pos) => {
    acc[pos] = 0;
    return acc;
  }, {});

  for (const reg of active) {
    if (Object.hasOwn(countsByPosition, reg.registered_position)) {
      countsByPosition[reg.registered_position] += 1;
    }
  }

  return { active, waitingList, countsByPosition };
}

/**
 * Returns true if the active quota for a position is reached or exceeded.
 */
export function isPositionFull(registrations, position, teamCount = 3) {
  const quotas = getPositionQuotas(teamCount);
  const { countsByPosition } = splitRegistrations(registrations);
  return (countsByPosition[position] || 0) >= (quotas[position] || 0);
}

/**
 * Computes cash collection summary from event registrations.
 */
export function calculatePaymentSummary(registrations = []) {
  let totalCollected = 0;
  let paidActiveCount = 0;
  let unpaidActiveCount = 0;
  let totalActiveCount = 0;

  for (const reg of registrations) {
    if (reg.payment_status) {
      totalCollected += Number(reg.payment_amount || 0);
    }
    if (!reg.is_wl) {
      totalActiveCount += 1;
      if (reg.payment_status) paidActiveCount += 1;
      else unpaidActiveCount += 1;
    }
  }

  return { totalCollected, paidActiveCount, unpaidActiveCount, totalActiveCount };
}

export const DEFAULT_FEE_REGULAR = 50000;
export const DEFAULT_FEE_GOALKEEPER = 30000;

/**
 * Nominal iuran yang diharapkan untuk satu posisi pada sebuah event.
 * Kiper (GK) memakai iuran kiper, posisi lain memakai iuran pemain reguler.
 * Event lama tanpa kolom iuran memakai default 50000 / 30000.
 */
export function getExpectedFee(position, event = null) {
  const raw = position === 'GK' ? event?.fee_goalkeeper : event?.fee_regular;
  if (raw !== null && raw !== undefined && raw !== '' && Number.isFinite(Number(raw))) {
    return Math.max(0, Number(raw));
  }
  return position === 'GK' ? DEFAULT_FEE_GOALKEEPER : DEFAULT_FEE_REGULAR;
}

/**
 * Nominal yang ditampilkan untuk satu pendaftar:
 * - yang sudah lunas selalu memakai nominal yang benar-benar tercatat;
 * - yang belum lunas memakai nominal tercatat bila sudah terisi,
 *   selain itu memakai iuran event sesuai posisinya (GK vs reguler).
 */
export function resolveRegistrationFee(reg, event = null) {
  const amount = Math.max(0, Number(reg?.payment_amount || 0));
  if (reg?.payment_status) return amount;
  if (amount > 0) return amount;
  return getExpectedFee(reg?.registered_position, event);
}

export function formatRupiahShort(amount) {
  const value = Number(amount || 0);
  if (value === 0) return 'Gratis';
  if (value >= 1000 && value % 1000 === 0) {
    return `Rp ${value / 1000}k`;
  }
  return `Rp ${value.toLocaleString('id-ID')}`;
}

export function formatRupiahFull(amount) {
  return `Rp ${Number(amount || 0).toLocaleString('id-ID')}`;
}
