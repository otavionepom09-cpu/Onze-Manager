import type { Locale } from '@/lib/i18n/translations'

export type PositionSector = 'ALL' | 'GK' | 'DEF' | 'MID' | 'ATT'

const POSITION_ACRONYMS: Record<Locale, Record<string, string>> = {
  'pt-BR': {
    GK: 'GOL',
    CB: 'ZAG',
    RB: 'LD',
    LB: 'LE',
    RWB: 'ALD',
    LWB: 'ALE',
    DM: 'VOL',
    CM: 'MC',
    AM: 'MEI',
    RM: 'MD',
    LM: 'ME',
    RW: 'PD',
    LW: 'PE',
    CF: 'SA',
    ST: 'ATA',
  },
  en: {
    GK: 'GK',
    CB: 'CB',
    RB: 'RB',
    LB: 'LB',
    RWB: 'RWB',
    LWB: 'LWB',
    DM: 'DM',
    CM: 'CM',
    AM: 'AM',
    RM: 'RM',
    LM: 'LM',
    RW: 'RW',
    LW: 'LW',
    CF: 'CF',
    ST: 'ST',
  },
  es: {
    GK: 'POR',
    CB: 'DFC',
    RB: 'LD',
    LB: 'LI',
    RWB: 'CAD',
    LWB: 'CAI',
    DM: 'MCD',
    CM: 'MC',
    AM: 'MCO',
    RM: 'MD',
    LM: 'MI',
    RW: 'ED',
    LW: 'EI',
    CF: 'SD',
    ST: 'DC',
  },
}

const POSITION_ORDER: Record<string, number> = {
  GK: 1,
  CB: 2,
  RB: 3,
  RWB: 4,
  LB: 5,
  LWB: 6,
  DM: 7,
  CM: 8,
  RM: 9,
  LM: 10,
  AM: 11,
  RW: 12,
  LW: 13,
  CF: 14,
  ST: 15,
}

export function getLocalizedPosition(pos: string, locale: Locale): string {
  const key = (pos || '').toUpperCase()
  return POSITION_ACRONYMS[locale]?.[key] || POSITION_ACRONYMS['pt-BR'][key] || key
}

export function getPositionSector(pos: string): Exclude<PositionSector, 'ALL'> {
  const p = (pos || '').toUpperCase()
  if (p === 'GK') return 'GK'
  if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(p)) return 'DEF'
  if (['DM', 'CM', 'AM', 'LM', 'RM'].includes(p)) return 'MID'
  return 'ATT'
}

export function getPositionOrder(pos: string): number {
  return POSITION_ORDER[(pos || '').toUpperCase()] ?? 99
}

export function getSectorLabels(locale: Locale): { id: PositionSector; label: string }[] {
  if (locale === 'en') {
    return [
      { id: 'ALL', label: 'All' },
      { id: 'GK', label: 'Goalkeepers' },
      { id: 'DEF', label: 'Defenders' },
      { id: 'MID', label: 'Midfielders' },
      { id: 'ATT', label: 'Forwards' },
    ]
  }
  if (locale === 'es') {
    return [
      { id: 'ALL', label: 'Todos' },
      { id: 'GK', label: 'Porteros' },
      { id: 'DEF', label: 'Defensas' },
      { id: 'MID', label: 'Centrocampistas' },
      { id: 'ATT', label: 'Delanteros' },
    ]
  }
  return [
    { id: 'ALL', label: 'Todos' },
    { id: 'GK', label: 'Goleiros' },
    { id: 'DEF', label: 'Defensores' },
    { id: 'MID', label: 'Meio-Campistas' },
    { id: 'ATT', label: 'Atacantes' },
  ]
}
