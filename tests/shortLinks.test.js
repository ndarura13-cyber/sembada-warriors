import { describe, it, expect } from 'vitest';
import {
  buildBroadcastMessage,
  buildOpenListShareUrl,
  buildShortLinkUrl,
  generateShortCode,
  getShortCodeValidationError,
  getShortLinkStatus,
  isReservedShortCode,
  normalizeShortCode,
  SHORT_CODE_ALPHABET,
} from '../src/lib/shortLinks.js';
import { parseHashRoute } from '../src/utils/dom.js';

describe('short link codes', () => {
  it('normalizes codes to trimmed uppercase', () => {
    expect(normalizeShortCode(' warriors-17 ')).toBe('WARRIORS-17');
    expect(normalizeShortCode(null)).toBe('');
    expect(normalizeShortCode(undefined)).toBe('');
  });

  it('validates alias length, characters, and reserved words', () => {
    expect(getShortCodeValidationError('')).toBeNull();
    expect(getShortCodeValidationError('ABC-1_X')).toBeNull();
    expect(getShortCodeValidationError('AB')).toContain('3-20');
    expect(getShortCodeValidationError('A'.repeat(21))).toContain('3-20');
    expect(getShortCodeValidationError('ADA SPASI')).toContain('huruf');
    expect(getShortCodeValidationError('APA!')).toContain('huruf');
    expect(getShortCodeValidationError('admin')).toContain('cadangan');
    expect(isReservedShortCode('Open-List')).toBe(true);
    expect(isReservedShortCode('WARRIORS')).toBe(false);
  });

  it('generates 6-character codes from the unambiguous alphabet', () => {
    expect(generateShortCode(() => 0)).toBe('AAAAAA');
    expect(generateShortCode(() => 0.999)).toBe('999999');
    for (let i = 0; i < 20; i += 1) {
      const code = generateShortCode();
      expect(code).toHaveLength(6);
      expect([...code].every((ch) => SHORT_CODE_ALPHABET.includes(ch))).toBe(true);
      expect(code).not.toMatch(/[0O1I]/);
    }
  });
});

describe('short link status and urls', () => {
  const now = new Date('2026-12-07T00:00:00Z');

  it('is active only when toggled on and not expired', () => {
    expect(getShortLinkStatus({ is_active: true, expires_at: null }, now).id).toBe('active');
    expect(getShortLinkStatus({ is_active: true, expires_at: '2026-12-08T00:00:00Z' }, now).id).toBe('active');
    expect(getShortLinkStatus({ is_active: false, expires_at: null }, now).id).toBe('inactive');
    expect(getShortLinkStatus({ is_active: true, expires_at: '2026-12-06T00:00:00Z' }, now).id).toBe('expired');
    expect(getShortLinkStatus({ is_active: false, expires_at: '2026-12-06T00:00:00Z' }, now).label).toBe('Nonaktif');
  });

  it('builds short and long urls with trailing-slash tolerant bases', () => {
    expect(buildShortLinkUrl(' warriors ', 'https://sw.vercel.app/')).toBe('https://sw.vercel.app/s/WARRIORS');
    expect(buildOpenListShareUrl('evt 1', 'https://sw.vercel.app/')).toBe(
      'https://sw.vercel.app/#open-list?event=evt%201'
    );
    expect(buildOpenListShareUrl(null, 'https://sw.vercel.app')).toBe('https://sw.vercel.app/#open-list');
  });

  it('parses hash routes with optional event deep-link', () => {
    const routes = ['dashboard', 'open-list', 'starting-xi', 'top-skor', 'admin'];
    expect(parseHashRoute('#open-list?event=evt-1', routes)).toEqual({ route: 'open-list', eventId: 'evt-1' });
    expect(parseHashRoute('#open-list', routes)).toEqual({ route: 'open-list', eventId: null });
    expect(parseHashRoute('#ngawur?event=evt-1', routes)).toEqual({ route: 'dashboard', eventId: null });
    expect(parseHashRoute('', routes)).toEqual({ route: 'dashboard', eventId: null });
  });
});

describe('broadcast message', () => {
  it('includes event details and fees but deliberately no quota, with WA emojis', () => {
    const event = {
      title: 'Sembada Warrior #17',
      event_date: '2026-12-20',
      venue: 'Ngabeyan Kartasura',
      fee_regular: 50000,
      fee_goalkeeper: 30000,
    };
    const message = buildBroadcastMessage(event, 'https://sw.vercel.app/s/WARRIORS');
    expect(message).toContain('*Sembada Warrior #17*');
    expect(message).toContain('Des 2026');
    expect(message).toContain('Ngabeyan Kartasura');
    expect(message).toContain('Rp 50.000');
    expect(message).toContain('Rp 30.000');
    expect(message).toContain('https://sw.vercel.app/s/WARRIORS');
    expect(message).toMatch(/\p{Extended_Pictographic}/u);
    expect(message.toLowerCase()).not.toContain('kuota');
    expect(message.toLowerCase()).not.toContain('sisa');
  });
});
