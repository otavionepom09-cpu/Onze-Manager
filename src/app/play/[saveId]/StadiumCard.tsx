'use client'

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Building2 } from 'lucide-react'
import { expandStadium } from './infrastructureActions'
import { useState } from 'react'

export function StadiumCard({ 
  saveId, 
  capacity, 
  stadiumName 
}: { 
  saveId: string, 
  capacity: number,
  stadiumName: string
}) {
  const [isExpanding, setIsExpanding] = useState(false)

  const handleExpand = async () => {
    if (confirm("Expandir o estádio em +2.000 lugares custará € 1.000.000. Deseja continuar?")) {
      setIsExpanding(true)
      try {
        const res = await expandStadium(saveId)
        if (res.error) {
          alert(res.error)
        } else {
          alert("Estádio expandido com sucesso! Você ganhará mais dinheiro de bilheteria.")
        }
      } catch (e) {
        alert("Erro ao expandir estádio.")
      }
      setIsExpanding(false)
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">Estádio</CardTitle>
        <Building2 className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent className="space-y-3">
        <div>
          <div className="text-2xl font-bold">{capacity.toLocaleString('pt-BR')}</div>
          <p className="text-xs text-muted-foreground">Capacidade atual ({stadiumName})</p>
        </div>
        <Button 
          variant="outline" 
          size="sm" 
          className="w-full text-xs" 
          onClick={handleExpand}
          disabled={isExpanding}
        >
          {isExpanding ? 'Expandindo...' : 'Expandir (+2k) - € 1M'}
        </Button>
      </CardContent>
    </Card>
  )
}
