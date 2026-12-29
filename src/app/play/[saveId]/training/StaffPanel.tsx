'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dumbbell, GraduationCap, Shield, Sparkles, Star, Users } from 'lucide-react'
import { formatMoneyFromEUR, type CurrencyCode } from '@/lib/formatters'
import { applySeasonDevelopmentAction, hireStaffMemberAction } from './actions'

export function StaffPanel({
  saveId,
  currency,
  assistantLevel,
  fitnessLevel,
  gkLevel,
  youthDevLevel,
}: {
  saveId: string
  currency: CurrencyCode
  assistantLevel: number
  fitnessLevel: number
  gkLevel: number
  youthDevLevel: number
}) {
  const router = useRouter()
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  const avgStaff = (assistantLevel + fitnessLevel + gkLevel + youthDevLevel) / 4
  const ceilingNote =
    avgStaff < 2.5
      ? 'Comissão fraca: atletas travam abaixo do potencial máximo (-4 OVR).'
      : avgStaff < 3.5
      ? 'Comissão sólida: atletas atingem 100% do potencial previsto.'
      : avgStaff < 4.5
      ? 'Comissão avançada: atletas podem superar o potencial em até +3 OVR!'
      : 'Comissão de Elite Mundial (5★): evolução extraordinária até +6 OVR acima do potencial!'

  const roles = [
    {
      key: 'ASSISTANT' as const,
      title: 'Auxiliar Tático',
      desc: 'Acelera assimilação tática e evolução mental',
      level: assistantLevel,
      icon: Users,
    },
    {
      key: 'FITNESS' as const,
      title: 'Preparador Físico',
      desc: 'Melhora recuperação entre jogos e atributos físicos',
      level: fitnessLevel,
      icon: Dumbbell,
    },
    {
      key: 'GK_COACH' as const,
      title: 'Treinador de Goleiros',
      desc: 'Evolução acelerada dos 8 atributos específicos de GK',
      level: gkLevel,
      icon: Shield,
    },
    {
      key: 'YOUTH_DEV' as const,
      title: 'Coord. de Desenvolvimento',
      desc: 'Destrava o teto de potencial de jovens e titulares',
      level: youthDevLevel,
      icon: GraduationCap,
    },
  ]

  const handleHire = async (role: 'ASSISTANT' | 'FITNESS' | 'GK_COACH' | 'YOUTH_DEV') => {
    setBusy(role)
    setMsg(null)
    const res = await hireStaffMemberAction(saveId, role)
    setBusy(null)
    if (res?.error) setMsg(`Erro: ${res.error}`)
    else {
      setMsg(`Comissão técnica reforçada para ${res.newLevel}★!`)
      router.refresh()
    }
  }

  const handleRunDevelopment = async () => {
    setBusy('DEV')
    setMsg(null)
    const res = await applySeasonDevelopmentAction(saveId)
    setBusy(null)
    if (res?.error) setMsg(`Erro: ${res.error}`)
    else {
      setMsg(
        `Evolução aplicada em ${res.evolved} jogadores!${res.breakthrough ? ` Destaque: ${res.breakthrough}` : ''}`
      )
      router.refresh()
    }
  }

  return (
    <Card className="bg-card/40 border-border">
      <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Star className="h-5 w-5 text-amber-400" />
            Comissão Técnica ({avgStaff.toFixed(1)}★)
          </CardTitle>
          <CardDescription>{ceilingNote}</CardDescription>
        </div>
        <Button
          type="button"
          size="sm"
          disabled={busy !== null}
          onClick={handleRunDevelopment}
          className="font-bold gap-1.5"
        >
          <Sparkles className="h-4 w-4" />
          {busy === 'DEV' ? 'Avaliando elenco...' : 'Aplicar Ciclo de Evolução'}
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {msg && (
          <div className="p-3 rounded-lg bg-primary/15 border border-primary/30 text-sm font-medium text-primary">
            {msg}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {roles.map((r) => {
            const Icon = r.icon
            const cost = r.level * 900000
            const isMax = r.level >= 5
            return (
              <div
                key={r.key}
                className="p-4 rounded-xl border border-border bg-background/40 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Icon className="h-5 w-5 text-primary" />
                    <Badge variant="secondary" className="text-amber-400 font-bold">
                      {'★'.repeat(r.level)}
                    </Badge>
                  </div>
                  <div className="font-bold text-sm">{r.title}</div>
                  <p className="text-xs text-muted-foreground">{r.desc}</p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant={isMax ? 'outline' : 'secondary'}
                  disabled={isMax || busy !== null}
                  onClick={() => handleHire(r.key)}
                  className="w-full text-xs font-bold"
                >
                  {isMax
                    ? 'Elite Mundial (5★)'
                    : busy === r.key
                    ? 'Contratando...'
                    : `Subir p/ ${r.level + 1}★ (${formatMoneyFromEUR(cost, currency)})`}
                </Button>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
