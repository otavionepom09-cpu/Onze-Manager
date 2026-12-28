'use client'

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { convertFromEUR, formatCurrencyCompact, type CurrencyCode } from '@/lib/formatters'

interface LedgerItem {
  category: string
  amount: number
}

const CATEGORY_LABELS: Record<string, string> = {
  TICKETS: 'Bilheteria',
  TRANSFERS: 'Transferências',
  WAGES: 'Salários',
  INFRASTRUCTURE: 'Obras',
  SPONSORSHIP: 'Patrocínio',
  PRIZE: 'Premiações',
  OTHER: 'Outros',
}

export function FinancesChart({
  ledger,
  currency,
}: {
  ledger: LedgerItem[]
  currency: CurrencyCode
}) {
  if (!ledger || ledger.length === 0) return null

  const map = new Map<string, { category: string; receitas: number; despesas: number }>()
  for (const item of ledger) {
    const label = CATEGORY_LABELS[item.category] || item.category
    const cur = map.get(label) || { category: label, receitas: 0, despesas: 0 }
    const val = convertFromEUR(Math.abs(Number(item.amount) || 0), currency)
    if (Number(item.amount) >= 0) cur.receitas += val
    else cur.despesas += val
    map.set(label, cur)
  }

  const data = Array.from(map.values())

  return (
    <Card className="bg-card/40 border-border">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Receitas vs. Despesas por Categoria</CardTitle>
        <CardDescription>Resumo visual em {currency === 'BRL' ? 'Reais (R$)' : 'Euros (€)'}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
              <XAxis dataKey="category" stroke="#94a3b8" fontSize={11} />
              <YAxis
                stroke="#94a3b8"
                fontSize={11}
                tickFormatter={(v) =>
                  new Intl.NumberFormat('pt-BR', { notation: 'compact' }).format(Number(v))
                }
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
                formatter={(val: any) =>
                  new Intl.NumberFormat('pt-BR', {
                    style: 'currency',
                    currency,
                    maximumFractionDigits: 0,
                  }).format(Number(val) || 0)
                }
              />
              <Bar dataKey="receitas" name="Receitas" fill="#22c55e" radius={[6, 6, 0, 0]} />
              <Bar dataKey="despesas" name="Despesas" fill="#ef4444" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}
