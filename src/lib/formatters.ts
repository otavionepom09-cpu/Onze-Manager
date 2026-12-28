/**
 * Formata uma data ISO `YYYY-MM-DD` (ou timestamp) no padrão brasileiro
 * sem deslocamento de fuso horário (evita mostrar o dia anterior em UTC-3).
 */
export function formatDateBR(dateStr: string | null | undefined): string {
  if (!dateStr) return '--/--/----'
  const datePart = dateStr.split('T')[0]
  const parts = datePart.split('-')
  if (parts.length !== 3) return dateStr
  const [year, month, day] = parts
  return `${day}/${month}/${year}`
}

/**
 * Soma N dias a uma data `YYYY-MM-DD` sem depender do fuso local.
 */
export function addDaysISO(dateStr: string, days: number): string {
  const [year, month, day] = dateStr.split('T')[0].split('-').map(Number)
  const utc = new Date(Date.UTC(year, month - 1, day))
  utc.setUTCDate(utc.getUTCDate() + days)
  return utc.toISOString().split('T')[0]
}

export type CurrencyCode = 'BRL' | 'EUR'

/**
 * Taxa canônica usada pelo motor econômico do Onze Manager.
 * Todos os valores no banco são armazenados em EUR para consistência global;
 * clubes do Brasil operam e exibem automaticamente em BRL (R$).
 */
export const EUR_TO_BRL_RATE = 6.0

export function getClubCurrency(countryCode?: string | null): CurrencyCode {
  if (!countryCode) return 'EUR'
  return countryCode.toUpperCase() === 'BRA' ? 'BRL' : 'EUR'
}

export function convertFromEUR(eurValue: number, targetCurrency: CurrencyCode): number {
  const value = Number(eurValue) || 0
  if (targetCurrency === 'BRL') {
    return Math.round(value * EUR_TO_BRL_RATE)
  }
  return Math.round(value)
}

export function formatMoneyFromEUR(eurValue: number, currency: CurrencyCode): string {
  const converted = convertFromEUR(eurValue, currency)
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(converted)
}

export function formatCurrencyEUR(value: number): string {
  return formatMoneyFromEUR(value, 'EUR')
}

export function formatCurrencyCompact(value: number, currency: CurrencyCode = 'EUR'): string {
  const converted = convertFromEUR(value, currency)
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency,
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(converted)
}

export function getDualCurrencyDisplay(
  eurValue: number,
  counterpartyCurrency: CurrencyCode,
  userCurrency: CurrencyCode
): { primary: string; converted: string | null } {
  if (counterpartyCurrency === userCurrency) {
    return {
      primary: formatMoneyFromEUR(eurValue, userCurrency),
      converted: null,
    }
  }
  return {
    primary: formatMoneyFromEUR(eurValue, counterpartyCurrency),
    converted: formatMoneyFromEUR(eurValue, userCurrency),
  }
}
