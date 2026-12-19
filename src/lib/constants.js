/**
 * Domain constants for Sembada Warrior 4-3-3 formations and jersey inventory.
 */

export const POSITIONS = ['GK', 'CB', 'WB', 'CM', 'WF', 'CF'];

export const DRAFT_ORDER = ['CF', 'WF', 'CM', 'WB', 'CB', 'GK'];

export const TEAMS = ['Biru', 'Kuning', 'Hijau'];

export const TEAM_COLORS = {
  Biru: '#1D4ED8',
  Kuning: '#D97706',
  Hijau: '#1E4D2B',
};

export const POSITION_META = {
  GK: { code: 'GK', label: 'Penjaga Gawang', perTeam: 1 },
  CB: { code: 'CB', label: 'Bek Tengah', perTeam: 2 },
  WB: { code: 'WB', label: 'Bek Sayap', perTeam: 2 },
  CM: { code: 'CM', label: 'Gelandang Tengah', perTeam: 3 },
  WF: { code: 'WF', label: 'Penyerang Sayap', perTeam: 2 },
  CF: { code: 'CF', label: 'Penyerang Tengah', perTeam: 1 },
};

export const PITCH_SLOTS = [
  'GK',
  'CB_L',
  'CB_R',
  'WB_L',
  'WB_R',
  'CM_L',
  'CM_C',
  'CM_R',
  'WF_L',
  'WF_R',
  'CF',
];

export const POSITION_TO_SLOTS = {
  GK: ['GK'],
  CB: ['CB_L', 'CB_R'],
  WB: ['WB_L', 'WB_R'],
  CM: ['CM_L', 'CM_C', 'CM_R'],
  WF: ['WF_L', 'WF_R'],
  CF: ['CF'],
};

/**
 * 4-3-3 pitch coordinates (percentage x, y from top-left of pitch container).
 * Top = Attack (CF/WF), Bottom = GK.
 */
export const PITCH_COORDINATES = {
  CF: { x: 50, y: 14, pos: 'CF' },
  WF_L: { x: 20, y: 23, pos: 'WF' },
  WF_R: { x: 80, y: 23, pos: 'WF' },
  CM_L: { x: 24, y: 47, pos: 'CM' },
  CM_C: { x: 50, y: 49, pos: 'CM' },
  CM_R: { x: 76, y: 47, pos: 'CM' },
  WB_L: { x: 16, y: 69, pos: 'WB' },
  CB_L: { x: 37, y: 74, pos: 'CB' },
  CB_R: { x: 63, y: 74, pos: 'CB' },
  WB_R: { x: 84, y: 69, pos: 'WB' },
  GK: { x: 50, y: 89, pos: 'GK' },
};

export const JERSEY_INVENTORY = ['Merah', 'Biru', 'Hitam', 'Putih', 'Kuning', 'Hijau'];

export const JERSEY_STYLES = {
  Merah: {
    name: 'Merah',
    jerseyHex: '#B91C1C',
    jerseyStroke: '#FFFFFF',
    textOnBadge: '#FFFFFF',
    pastelBg: '#FCECEE',
    pastelBorder: '#F4C7CD',
    pastelText: '#881337',
  },
  Biru: {
    name: 'Biru',
    jerseyHex: '#1D4ED8',
    jerseyStroke: '#FFFFFF',
    textOnBadge: '#FFFFFF',
    pastelBg: '#EAF2FA',
    pastelBorder: '#BDD7F2',
    pastelText: '#1E3A8A',
  },
  Hitam: {
    name: 'Hitam',
    jerseyHex: '#1F2937',
    jerseyStroke: '#CFA259',
    textOnBadge: '#FFFFFF',
    pastelBg: '#EEF1F4',
    pastelBorder: '#CBD5E1',
    pastelText: '#111827',
  },
  Putih: {
    name: 'Putih',
    jerseyHex: '#F8FAFC',
    jerseyStroke: '#1E4D2B',
    textOnBadge: '#1E4D2B',
    pastelBg: '#F4F6F5',
    pastelBorder: '#D1D5DB',
    pastelText: '#1F2937',
  },
  Kuning: {
    name: 'Kuning',
    jerseyHex: '#D97706',
    jerseyStroke: '#1F2937',
    textOnBadge: '#FFFFFF',
    pastelBg: '#F9F3E6',
    pastelBorder: '#EAD5A8',
    pastelText: '#78350F',
  },
  Hijau: {
    name: 'Hijau',
    jerseyHex: '#1E4D2B',
    jerseyStroke: '#CFA259',
    textOnBadge: '#FFFFFF',
    pastelBg: '#EBF3ED',
    pastelBorder: '#BFE0C8',
    pastelText: '#1E4D2B',
  },
};

export function getJerseyStyle(name) {
  return JERSEY_STYLES[name] || JERSEY_STYLES.Hijau;
}
