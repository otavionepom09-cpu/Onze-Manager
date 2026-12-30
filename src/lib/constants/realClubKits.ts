export type KitPattern =
  | 'solid'
  | 'vertical_stripes'
  | 'horizontal_hoops'
  | 'diagonal_sash'
  | 'chest_band'
  | 'tricolor_chest'
  | 'center_stripe'
  | 'sleeves_contrast'
  | 'halves'

export interface KitDesign {
  primary: string
  secondary: string
  accent: string
  shorts: string
  pattern: KitPattern
  numberColor: string
}

export interface ClubKits {
  home: KitDesign
  away: KitDesign
  gk: KitDesign
  brandLabel?: string
}

const DEFAULT_GK_YELLOW: KitDesign = {
  primary: '#eab308',
  secondary: '#111827',
  accent: '#111827',
  shorts: '#111827',
  pattern: 'solid',
  numberColor: '#111827',
}

const DEFAULT_GK_GREEN: KitDesign = {
  primary: '#16a34a',
  secondary: '#052e16',
  accent: '#ffffff',
  shorts: '#052e16',
  pattern: 'solid',
  numberColor: '#ffffff',
}

const DEFAULT_GK_SKY: KitDesign = {
  primary: '#0284c7',
  secondary: '#0f172a',
  accent: '#ffffff',
  shorts: '#0f172a',
  pattern: 'solid',
  numberColor: '#ffffff',
}

const REAL_CLUB_KITS: Record<string, ClubKits> = {
  // === BRASIL ===
  corinthians: {
    home: { primary: '#f8fafc', secondary: '#111111', accent: '#111111', shorts: '#111111', pattern: 'solid', numberColor: '#111111' },
    away: { primary: '#111111', secondary: '#f8fafc', accent: '#f8fafc', shorts: '#f8fafc', pattern: 'vertical_stripes', numberColor: '#f8fafc' },
    gk: { primary: '#2563eb', secondary: '#0f172a', accent: '#ffffff', shorts: '#0f172a', pattern: 'solid', numberColor: '#ffffff' },
  },
  flamengo: {
    home: { primary: '#c8102e', secondary: '#111111', accent: '#ffffff', shorts: '#f8fafc', pattern: 'horizontal_hoops', numberColor: '#ffffff' },
    away: { primary: '#f8fafc', secondary: '#c8102e', accent: '#111111', shorts: '#111111', pattern: 'chest_band', numberColor: '#111111' },
    gk: DEFAULT_GK_YELLOW,
  },
  palmeiras: {
    home: { primary: '#006437', secondary: '#ffffff', accent: '#facc15', shorts: '#f8fafc', pattern: 'solid', numberColor: '#ffffff' },
    away: { primary: '#f8fafc', secondary: '#006437', accent: '#006437', shorts: '#006437', pattern: 'solid', numberColor: '#006437' },
    gk: DEFAULT_GK_SKY,
  },
  'são paulo': {
    home: { primary: '#f8fafc', secondary: '#dc2626', accent: '#111111', shorts: '#f8fafc', pattern: 'tricolor_chest', numberColor: '#111111' },
    away: { primary: '#dc2626', secondary: '#111111', accent: '#ffffff', shorts: '#111111', pattern: 'vertical_stripes', numberColor: '#ffffff' },
    gk: DEFAULT_GK_SKY,
  },
  santos: {
    home: { primary: '#f8fafc', secondary: '#111111', accent: '#d4af37', shorts: '#f8fafc', pattern: 'solid', numberColor: '#111111' },
    away: { primary: '#111111', secondary: '#f8fafc', accent: '#d4af37', shorts: '#111111', pattern: 'vertical_stripes', numberColor: '#facc15' },
    gk: DEFAULT_GK_SKY,
  },
  'vasco da gama': {
    home: { primary: '#111111', secondary: '#f8fafc', accent: '#dc2626', shorts: '#111111', pattern: 'diagonal_sash', numberColor: '#ffffff' },
    away: { primary: '#f8fafc', secondary: '#111111', accent: '#dc2626', shorts: '#f8fafc', pattern: 'diagonal_sash', numberColor: '#111111' },
    gk: DEFAULT_GK_GREEN,
  },
  botafogo: {
    home: { primary: '#111111', secondary: '#f8fafc', accent: '#ffffff', shorts: '#111111', pattern: 'vertical_stripes', numberColor: '#ffffff' },
    away: { primary: '#f8fafc', secondary: '#111111', accent: '#111111', shorts: '#f8fafc', pattern: 'solid', numberColor: '#111111' },
    gk: DEFAULT_GK_YELLOW,
  },
  fluminense: {
    home: { primary: '#7f1d1d', secondary: '#15803d', accent: '#ffffff', shorts: '#f8fafc', pattern: 'vertical_stripes', numberColor: '#ffffff' },
    away: { primary: '#f8fafc', secondary: '#7f1d1d', accent: '#15803d', shorts: '#7f1d1d', pattern: 'tricolor_chest', numberColor: '#7f1d1d' },
    gk: DEFAULT_GK_SKY,
  },
  grêmio: {
    home: { primary: '#0284c7', secondary: '#111111', accent: '#ffffff', shorts: '#111111', pattern: 'vertical_stripes', numberColor: '#ffffff' },
    away: { primary: '#f8fafc', secondary: '#0284c7', accent: '#111111', shorts: '#f8fafc', pattern: 'chest_band', numberColor: '#0284c7' },
    gk: DEFAULT_GK_YELLOW,
  },
  internacional: {
    home: { primary: '#dc2626', secondary: '#ffffff', accent: '#ffffff', shorts: '#f8fafc', pattern: 'solid', numberColor: '#ffffff' },
    away: { primary: '#f8fafc', secondary: '#dc2626', accent: '#dc2626', shorts: '#dc2626', pattern: 'diagonal_sash', numberColor: '#dc2626' },
    gk: DEFAULT_GK_GREEN,
  },
  cruzeiro: {
    home: { primary: '#1d4ed8', secondary: '#ffffff', accent: '#ffffff', shorts: '#f8fafc', pattern: 'solid', numberColor: '#ffffff' },
    away: { primary: '#f8fafc', secondary: '#1d4ed8', accent: '#1d4ed8', shorts: '#1d4ed8', pattern: 'solid', numberColor: '#1d4ed8' },
    gk: DEFAULT_GK_YELLOW,
  },
  'atlético mineiro': {
    home: { primary: '#111111', secondary: '#f8fafc', accent: '#facc15', shorts: '#111111', pattern: 'vertical_stripes', numberColor: '#facc15' },
    away: { primary: '#f8fafc', secondary: '#111111', accent: '#111111', shorts: '#f8fafc', pattern: 'solid', numberColor: '#111111' },
    gk: DEFAULT_GK_GREEN,
  },
  bahia: {
    home: { primary: '#f8fafc', secondary: '#1d4ed8', accent: '#dc2626', shorts: '#1d4ed8', pattern: 'tricolor_chest', numberColor: '#1d4ed8' },
    away: { primary: '#1d4ed8', secondary: '#dc2626', accent: '#ffffff', shorts: '#dc2626', pattern: 'vertical_stripes', numberColor: '#ffffff' },
    gk: DEFAULT_GK_YELLOW,
  },
  'athletico paranaense': {
    home: { primary: '#dc2626', secondary: '#111111', accent: '#ffffff', shorts: '#111111', pattern: 'diagonal_sash', numberColor: '#ffffff' },
    away: { primary: '#111111', secondary: '#dc2626', accent: '#ffffff', shorts: '#111111', pattern: 'diagonal_sash', numberColor: '#ffffff' },
    gk: DEFAULT_GK_SKY,
  },
  fortaleza: {
    home: { primary: '#1d4ed8', secondary: '#dc2626', accent: '#ffffff', shorts: '#1d4ed8', pattern: 'horizontal_hoops', numberColor: '#ffffff' },
    away: { primary: '#f8fafc', secondary: '#1d4ed8', accent: '#dc2626', shorts: '#f8fafc', pattern: 'tricolor_chest', numberColor: '#1d4ed8' },
    gk: DEFAULT_GK_YELLOW,
  },
  'red bull bragantino': {
    home: { primary: '#f8fafc', secondary: '#dc2626', accent: '#1e3a8a', shorts: '#dc2626', pattern: 'sleeves_contrast', numberColor: '#1e3a8a' },
    away: { primary: '#111111', secondary: '#dc2626', accent: '#ffffff', shorts: '#111111', pattern: 'solid', numberColor: '#ffffff' },
    gk: DEFAULT_GK_SKY,
  },

  // === ESPANHA ===
  'real madrid': {
    home: { primary: '#f8fafc', secondary: '#d4af37', accent: '#111827', shorts: '#f8fafc', pattern: 'solid', numberColor: '#111827' },
    away: { primary: '#1e293b', secondary: '#f97316', accent: '#ffffff', shorts: '#1e293b', pattern: 'solid', numberColor: '#ffffff' },
    gk: DEFAULT_GK_GREEN,
  },
  barcelona: {
    home: { primary: '#1e3a8a', secondary: '#991b1b', accent: '#facc15', shorts: '#1e3a8a', pattern: 'halves', numberColor: '#facc15' },
    away: { primary: '#111827', secondary: '#991b1b', accent: '#38bdf8', shorts: '#111827', pattern: 'solid', numberColor: '#ffffff' },
    gk: DEFAULT_GK_GREEN,
  },
  'atlético de madrid': {
    home: { primary: '#dc2626', secondary: '#f8fafc', accent: '#1e3a8a', shorts: '#1e3a8a', pattern: 'vertical_stripes', numberColor: '#1e3a8a' },
    away: { primary: '#1e3a8a', secondary: '#38bdf8', accent: '#ffffff', shorts: '#1e3a8a', pattern: 'solid', numberColor: '#ffffff' },
    gk: DEFAULT_GK_YELLOW,
  },

  // === INGLATERRA ===
  'manchester city': {
    home: { primary: '#38bdf8', secondary: '#ffffff', accent: '#1e3a8a', shorts: '#f8fafc', pattern: 'solid', numberColor: '#1e3a8a' },
    away: { primary: '#1e293b', secondary: '#facc15', accent: '#38bdf8', shorts: '#1e293b', pattern: 'horizontal_hoops', numberColor: '#facc15' },
    gk: DEFAULT_GK_YELLOW,
  },
  arsenal: {
    home: { primary: '#dc2626', secondary: '#f8fafc', accent: '#1e3a8a', shorts: '#f8fafc', pattern: 'sleeves_contrast', numberColor: '#ffffff' },
    away: { primary: '#111827', secondary: '#dc2626', accent: '#16a34a', shorts: '#111827', pattern: 'solid', numberColor: '#ffffff' },
    gk: DEFAULT_GK_SKY,
  },
  liverpool: {
    home: { primary: '#b91c1c', secondary: '#facc15', accent: '#ffffff', shorts: '#b91c1c', pattern: 'solid', numberColor: '#ffffff' },
    away: { primary: '#1e293b', secondary: '#14b8a6', accent: '#ffffff', shorts: '#1e293b', pattern: 'solid', numberColor: '#ffffff' },
    gk: DEFAULT_GK_GREEN,
  },
  chelsea: {
    home: { primary: '#1d4ed8', secondary: '#ffffff', accent: '#f97316', shorts: '#1d4ed8', pattern: 'solid', numberColor: '#ffffff' },
    away: { primary: '#f8fafc', secondary: '#1d4ed8', accent: '#f97316', shorts: '#f8fafc', pattern: 'solid', numberColor: '#1d4ed8' },
    gk: DEFAULT_GK_YELLOW,
  },
  'manchester united': {
    home: { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shorts: '#f8fafc', pattern: 'solid', numberColor: '#ffffff' },
    away: { primary: '#1e3a8a', secondary: '#f8fafc', accent: '#dc2626', shorts: '#1e3a8a', pattern: 'solid', numberColor: '#ffffff' },
    gk: DEFAULT_GK_GREEN,
  },
  'tottenham hotspur': {
    home: { primary: '#f8fafc', secondary: '#1e293b', accent: '#1e293b', shorts: '#1e293b', pattern: 'sleeves_contrast', numberColor: '#1e293b' },
    away: { primary: '#38bdf8', secondary: '#1e293b', accent: '#ffffff', shorts: '#1e293b', pattern: 'solid', numberColor: '#1e293b' },
    gk: DEFAULT_GK_YELLOW,
  },

  // === EUROPA & AMÉRICA DO SUL ===
  'paris saint-germain': {
    home: { primary: '#172554', secondary: '#dc2626', accent: '#ffffff', shorts: '#172554', pattern: 'center_stripe', numberColor: '#ffffff' },
    away: { primary: '#f8fafc', secondary: '#172554', accent: '#dc2626', shorts: '#f8fafc', pattern: 'center_stripe', numberColor: '#172554' },
    gk: DEFAULT_GK_GREEN,
  },
  'bayern munich': {
    home: { primary: '#dc2626', secondary: '#991b1b', accent: '#ffffff', shorts: '#dc2626', pattern: 'solid', numberColor: '#ffffff' },
    away: { primary: '#111827', secondary: '#38bdf8', accent: '#ffffff', shorts: '#111827', pattern: 'solid', numberColor: '#ffffff' },
    gk: DEFAULT_GK_SKY,
  },
  'borussia dortmund': {
    home: { primary: '#facc15', secondary: '#111111', accent: '#111111', shorts: '#111111', pattern: 'vertical_stripes', numberColor: '#111111' },
    away: { primary: '#111111', secondary: '#facc15', accent: '#facc15', shorts: '#111111', pattern: 'solid', numberColor: '#facc15' },
    gk: DEFAULT_GK_SKY,
  },
  'inter milan': {
    home: { primary: '#1d4ed8', secondary: '#111111', accent: '#facc15', shorts: '#111111', pattern: 'vertical_stripes', numberColor: '#ffffff' },
    away: { primary: '#f8fafc', secondary: '#1d4ed8', accent: '#111111', shorts: '#f8fafc', pattern: 'solid', numberColor: '#1d4ed8' },
    gk: DEFAULT_GK_YELLOW,
  },
  'ac milan': {
    home: { primary: '#dc2626', secondary: '#111111', accent: '#ffffff', shorts: '#f8fafc', pattern: 'vertical_stripes', numberColor: '#ffffff' },
    away: { primary: '#f8fafc', secondary: '#dc2626', accent: '#111111', shorts: '#f8fafc', pattern: 'solid', numberColor: '#dc2626' },
    gk: DEFAULT_GK_GREEN,
  },
  juventus: {
    home: { primary: '#f8fafc', secondary: '#111111', accent: '#facc15', shorts: '#111111', pattern: 'vertical_stripes', numberColor: '#facc15' },
    away: { primary: '#facc15', secondary: '#1e3a8a', accent: '#111111', shorts: '#1e3a8a', pattern: 'solid', numberColor: '#1e3a8a' },
    gk: DEFAULT_GK_SKY,
  },
  'river plate': {
    home: { primary: '#f8fafc', secondary: '#dc2626', accent: '#111111', shorts: '#111111', pattern: 'diagonal_sash', numberColor: '#111111' },
    away: { primary: '#111111', secondary: '#dc2626', accent: '#ffffff', shorts: '#111111', pattern: 'diagonal_sash', numberColor: '#ffffff' },
    gk: DEFAULT_GK_GREEN,
  },
  'boca juniors': {
    home: { primary: '#1e3a8a', secondary: '#facc15', accent: '#facc15', shorts: '#1e3a8a', pattern: 'chest_band', numberColor: '#facc15' },
    away: { primary: '#facc15', secondary: '#1e3a8a', accent: '#1e3a8a', shorts: '#facc15', pattern: 'chest_band', numberColor: '#1e3a8a' },
    gk: DEFAULT_GK_SKY,
  },
}

function hashClub(name: string): number {
  let h = 0
  for (let i = 0; i < name.length; i++) {
    h = (h * 31 + name.charCodeAt(i)) >>> 0
  }
  return h
}

const FALLBACK_COLORS = ['#10b981', '#2563eb', '#dc2626', '#7c3aed', '#ea580c', '#0284c7', '#16a34a', '#ca8a04']

export function getRealClubKits(clubName: string): ClubKits {
  const key = (clubName || '').trim().toLowerCase()
  if (REAL_CLUB_KITS[key]) return REAL_CLUB_KITS[key]
  for (const [k, v] of Object.entries(REAL_CLUB_KITS)) {
    if (key.includes(k) || k.includes(key)) return v
  }
  const h = hashClub(key || 'club')
  const primary = FALLBACK_COLORS[h % FALLBACK_COLORS.length]
  const patterns: KitPattern[] = ['solid', 'vertical_stripes', 'horizontal_hoops', 'diagonal_sash', 'sleeves_contrast']
  return {
    home: {
      primary,
      secondary: '#f8fafc',
      accent: '#facc15',
      shorts: '#111827',
      pattern: patterns[h % patterns.length],
      numberColor: '#ffffff',
    },
    away: {
      primary: '#f8fafc',
      secondary: primary,
      accent: primary,
      shorts: primary,
      pattern: 'solid',
      numberColor: primary,
    },
    gk: DEFAULT_GK_YELLOW,
  }
}
