'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Building2 } from 'lucide-react'
import { expandStadium } from './infrastructureActions'
import { formatCurrencyCompact, formatMoneyFromEUR, type CurrencyCode } from '@/lib/formatters'
import { useState } from 'react'
import { useToast } from '@/components/ui/ToastProvider'

const EXPAND_COST_EUR = 1_000_000

export function StadiumCard({
  saveId,
  capacity,
  stadiumName,
  currency = 'EUR',
}: {
  saveId: string
  capacity: number
  stadiumName: string
  currency?: CurrencyCode
}) {
  const toast = useToast()
  const [isExpanding, setIsExpanding] = useState(false)
  const costLabel = formatMoneyFromEUR(EXPAND_COST_EUR, currency)
  const costCompact = formatCurrencyCompact(EXPAND_COST_EUR, currency)

  const handleExpand = async () => {
    if (confirm(`Expandir o estádio em +2.000 lugares custará ${costLabel}. Deseja continuar?`)) {
      setIsExpanding(true)
      try {
        const res = await expandStadium(saveId)
        if (res.error) {
          toast.error(res.error, 'Erro ao expandir estádio')
        } else {
          toast.success('Estádio expandido em +2.000 lugares! Sua bilheteria aumentará.', 'Estádio ampliado')
        }
      } catch {
        toast.error('Erro ao expandir estádio.')
      }
      setIsExpanding(false)
    }
  }

  return (
    <Card className="bg-card/40 backdrop-blur-md border-white/5 shadow-xl hover:shadow-primary/5 transition-all duration-300 group flex flex-col h-full">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground group-hover:text-primary transition-colors">
          Estádio
        </CardTitle>
        <div className="p-2 bg-primary/10 rounded-full group-hover:bg-primary/20 transition-colors">
          <Building2 className="h-4 w-4 text-primary" />
        </div>
      </CardHeader>
      <CardContent className="space-y-4 flex-1 flex flex-col justify-between">
        <div>
          <div className="text-3xl font-black tracking-tight">
            {capacity.toLocaleString('pt-BR')}
          </div>
          <p className="text-xs text-muted-foreground mt-1">Capacidade atual ({stadiumName})</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="w-full text-xs font-semibold border-primary/20 hover:bg-primary/10 hover:text-primary transition-colors"
          onClick={handleExpand}
          disabled={isExpanding}
        >
          {isExpanding ? 'Expandindo...' : `Expandir (+2k) - ${costCompact}`}
        </Button>
      </CardContent>
    </Card>
  )
}
