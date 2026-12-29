/**
 * Janelas Oficiais de Transferência por País (16 países jogáveis) + Cláusula de Multa Rescisória.
 */

export interface TransferWindowRange {
  name: string
  startMM: number
  startDD: number
  endMM: number
  endDD: number
}

export interface TransferWindowStatus {
  isOpen: boolean
  isDeadlineDay: boolean
  windowName: string
  daysRemaining: number
  closeDateFormatted: string
  nextOpenDateFormatted: string
  countryName: string
}

const COUNTRY_WINDOWS: Record<string, { countryName: string; windows: TransferWindowRange[] }> = {
  BRA: {
    countryName: 'Brasil (CBF)',
    windows: [
      { name: '1ª Janela Nacional', startMM: 1, startDD: 1, endMM: 3, endDD: 7 },
      { name: '2ª Janela Nacional (Meio de Ano)', startMM: 7, startDD: 10, endMM: 9, endDD: 2 },
    ],
  },
  ESP: {
    countryName: 'Espanha (LaLiga)',
    windows: [
      { name: 'Janela de Inverno Europeu', startMM: 1, startDD: 1, endMM: 2, endDD: 3 },
      { name: 'Janela de Verão Europeu', startMM: 7, startDD: 1, endMM: 9, endDD: 1 },
    ],
  },
  ENG: {
    countryName: 'Inglaterra (FA / Premier League)',
    windows: [
      { name: 'Janela de Inverno Europeu', startMM: 1, startDD: 1, endMM: 2, endDD: 3 },
      { name: 'Janela de Verão Europeu', startMM: 6, startDD: 14, endMM: 9, endDD: 1 },
    ],
  },
  ITA: {
    countryName: 'Itália (FIGC / Serie A)',
    windows: [
      { name: 'Janela de Inverno Europeu', startMM: 1, startDD: 1, endMM: 2, endDD: 3 },
      { name: 'Janela de Verão Europeu', startMM: 7, startDD: 1, endMM: 9, endDD: 1 },
    ],
  },
  GER: {
    countryName: 'Alemanha (DFL / Bundesliga)',
    windows: [
      { name: 'Janela de Inverno Europeu', startMM: 1, startDD: 1, endMM: 2, endDD: 3 },
      { name: 'Janela de Verão Europeu', startMM: 7, startDD: 1, endMM: 9, endDD: 1 },
    ],
  },
  FRA: {
    countryName: 'França (LFP / Ligue 1)',
    windows: [
      { name: 'Janela de Inverno Europeu', startMM: 1, startDD: 1, endMM: 2, endDD: 3 },
      { name: 'Janela de Verão Europeu', startMM: 6, startDD: 16, endMM: 9, endDD: 1 },
    ],
  },
  POR: {
    countryName: 'Portugal (Liga Portugal)',
    windows: [
      { name: 'Janela de Inverno Europeu', startMM: 1, startDD: 1, endMM: 2, endDD: 3 },
      { name: 'Janela de Verão Europeu', startMM: 7, startDD: 1, endMM: 9, endDD: 2 },
    ],
  },
  NED: {
    countryName: 'Países Baixos (KNVB)',
    windows: [
      { name: 'Janela de Inverno Europeu', startMM: 1, startDD: 1, endMM: 2, endDD: 4 },
      { name: 'Janela de Verão Europeu', startMM: 6, startDD: 16, endMM: 9, endDD: 2 },
    ],
  },
  ARG: {
    countryName: 'Argentina (AFA)',
    windows: [
      { name: 'Janela de Verão Argentino', startMM: 1, startDD: 1, endMM: 2, endDD: 20 },
      { name: 'Janela de Inverno Argentino', startMM: 6, startDD: 1, endMM: 8, endDD: 31 },
    ],
  },
  MEX: {
    countryName: 'México (Liga MX)',
    windows: [
      { name: 'Janela Clausura', startMM: 1, startDD: 1, endMM: 2, endDD: 2 },
      { name: 'Janela Apertura', startMM: 6, startDD: 15, endMM: 9, endDD: 14 },
    ],
  },
  USA: {
    countryName: 'Estados Unidos (MLS)',
    windows: [
      { name: 'Primary Transfer Window', startMM: 1, startDD: 1, endMM: 4, endDD: 23 },
      { name: 'Secondary Transfer Window', startMM: 7, startDD: 18, endMM: 8, endDD: 14 },
    ],
  },
  KSA: {
    countryName: 'Arábia Saudita (SPL)',
    windows: [
      { name: 'Janela de Inverno Saudita', startMM: 1, startDD: 1, endMM: 1, endDD: 31 },
      { name: 'Janela de Verão Saudita', startMM: 7, startDD: 18, endMM: 9, endDD: 2 },
    ],
  },
  COL: {
    countryName: 'Colômbia (Dimayor)',
    windows: [
      { name: '1ª Janela Colombiana', startMM: 1, startDD: 1, endMM: 3, endDD: 1 },
      { name: '2ª Janela Colombiana', startMM: 7, startDD: 1, endMM: 8, endDD: 15 },
    ],
  },
  URU: {
    countryName: 'Uruguai (AUF)',
    windows: [
      { name: '1ª Janela Uruguaia', startMM: 1, startDD: 1, endMM: 2, endDD: 28 },
      { name: '2ª Janela Uruguaia', startMM: 7, startDD: 1, endMM: 8, endDD: 15 },
    ],
  },
  CHI: {
    countryName: 'Chile (ANFP)',
    windows: [
      { name: '1ª Janela Chilena', startMM: 1, startDD: 1, endMM: 3, endDD: 6 },
      { name: '2ª Janela Chilena', startMM: 6, startDD: 20, endMM: 8, endDD: 7 },
    ],
  },
  JPN: {
    countryName: 'Japão (J.League)',
    windows: [
      { name: '1ª Janela Japonesa', startMM: 1, startDD: 1, endMM: 3, endDD: 26 },
      { name: '2ª Janela Japonesa', startMM: 7, startDD: 8, endMM: 8, endDD: 21 },
    ],
  },
}

function fmtDDMMYYYY(d: Date): string {
  const dd = String(d.getUTCDate()).padStart(2, '0')
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0')
  const yyyy = d.getUTCFullYear()
  return `${dd}/${mm}/${yyyy}`
}

export function getTransferWindowStatus(
  countryCode?: string | null,
  currentDateISO = '2026-01-01'
): TransferWindowStatus {
  const code = (countryCode || 'BRA').toUpperCase()
  const cfg = COUNTRY_WINDOWS[code] || COUNTRY_WINDOWS.BRA

  const [yStr, mStr, dStr] = currentDateISO.split('-')
  const year = Number(yStr) || 2026
  const month = Number(mStr) || 1
  const day = Number(dStr) || 1
  const currMs = Date.UTC(year, month - 1, day)

  for (const w of cfg.windows) {
    const startMs = Date.UTC(year, w.startMM - 1, w.startDD)
    const endMs = Date.UTC(year, w.endMM - 1, w.endDD)
    if (currMs >= startMs && currMs <= endMs) {
      const daysRemaining = Math.max(0, Math.round((endMs - currMs) / 86_400_000))
      return {
        isOpen: true,
        isDeadlineDay: daysRemaining <= 2,
        windowName: w.name,
        daysRemaining,
        closeDateFormatted: fmtDDMMYYYY(new Date(endMs)),
        nextOpenDateFormatted: '',
        countryName: cfg.countryName,
      }
    }
  }

  // Janela fechada — encontrar próxima abertura
  let nextOpenMs = Number.POSITIVE_INFINITY
  let nextName = cfg.windows[0].name
  for (const yOffset of [0, 1]) {
    for (const w of cfg.windows) {
      const startMs = Date.UTC(year + yOffset, w.startMM - 1, w.startDD)
      if (startMs > currMs && startMs < nextOpenMs) {
        nextOpenMs = startMs
        nextName = w.name
      }
    }
  }

  return {
    isOpen: false,
    isDeadlineDay: false,
    windowName: nextName,
    daysRemaining: 0,
    closeDateFormatted: '',
    nextOpenDateFormatted: fmtDDMMYYYY(new Date(nextOpenMs)),
    countryName: cfg.countryName,
  }
}

export function calculateReleaseClauseEur(
  valueEur: number,
  overall: number,
  countryCode?: string | null
): number {
  const code = (countryCode || '').toUpperCase()
  const base = Math.max(500_000, Number(valueEur || 1_000_000))
  const countryMult = code === 'ESP' ? 2.25 : code === 'BRA' ? 1.85 : 1.95
  const starMult = overall >= 86 ? 1.15 : overall >= 80 ? 1.05 : 1.0
  return Math.round((base * countryMult * starMult) / 100_000) * 100_000
}
