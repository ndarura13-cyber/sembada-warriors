import { describe, it, expect } from 'vitest';
import {
  getPositionQuotas,
  splitRegistrations,
  calculatePaymentSummary,
  isPositionFull,
} from '../src/lib/quota.js';

describe('quota & Open List FIFO logic', () => {
  it('computes 4-3-3 quotas for 3 teams (33 slots) and 4 teams (44 slots)', () => {
    const q3 = getPositionQuotas(3);
    expect(q3).toEqual({ GK: 3, CB: 6, WB: 6, CM: 9, WF: 6, CF: 3 });

    const q4 = getPositionQuotas(4);
    expect(q4).toEqual({ GK: 4, CB: 8, WB: 8, CM: 12, WF: 8, CF: 4 });
  });

  it('splits active open list and FIFO waiting list sorted by registered_at', () => {
    const regs = [
      { id: '2', registered_position: 'GK', is_wl: false, registered_at: '2026-12-01T08:05:00Z' },
      { id: '1', registered_position: 'GK', is_wl: false, registered_at: '2026-12-01T08:00:00Z' },
      { id: '4', registered_position: 'GK', is_wl: true, registered_at: '2026-12-01T08:15:00Z' },
      { id: '3', registered_position: 'GK', is_wl: true, registered_at: '2026-12-01T08:10:00Z' },
    ];
    const { active, waitingList, countsByPosition } = splitRegistrations(regs);
    expect(active.map((r) => r.id)).toEqual(['1', '2']);
    expect(waitingList.map((r) => r.id)).toEqual(['3', '4']);
    expect(countsByPosition.GK).toBe(2);
  });

  it('detects when a position quota is full', () => {
    const regs = [
      { registered_position: 'GK', is_wl: false },
      { registered_position: 'GK', is_wl: false },
      { registered_position: 'GK', is_wl: true },
    ];
    expect(isPositionFull(regs, 'GK', 2)).toBe(true);
    expect(isPositionFull(regs, 'GK', 3)).toBe(false);
  });

  it('calculates payment summary including free (Rp 0) paid GK slots', () => {
    const regs = [
      { is_wl: false, payment_status: true, payment_amount: 50000 },
      { is_wl: false, payment_status: true, payment_amount: 0 },
      { is_wl: false, payment_status: false, payment_amount: 50000 },
      { is_wl: true, payment_status: true, payment_amount: 50000 },
    ];
    const summary = calculatePaymentSummary(regs);
    expect(summary.totalCollected).toBe(100000);
    expect(summary.paidActiveCount).toBe(2);
    expect(summary.unpaidActiveCount).toBe(1);
  });
});
