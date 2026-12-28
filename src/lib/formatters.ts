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

export function formatCurrencyEUR(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(value)
}

export function formatCurrencyCompact(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'EUR',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value)
}
