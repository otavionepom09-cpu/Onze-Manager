'use client'

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dumbbell, Save } from 'lucide-react'
import { saveTrainingPlan } from './actions'
import { useToast } from '@/components/ui/ToastProvider'

const FOCUS_OPTIONS = [
  { value: 'BALANCED', label: 'Equilibrado', desc: 'Desenvolvimento uniforme entre físico, técnico e tático.' },
  { value: 'PHYSICAL', label: 'Preparação Física', desc: 'Prioriza velocidade, resistência, força e aceleração.' },
  { value: 'TECHNICAL', label: 'Técnico', desc: 'Aprimora passe, finalização, drible e primeiro toque.' },
  { value: 'TACTICAL', label: 'Tático', desc: 'Foco em decisões, posicionamento, antecipação e entrosamento.' },
  { value: 'RECOVERY', label: 'Recuperação', desc: 'Reduz fadiga acumulada e previne lesões entre jogos.' },
  { value: 'YOUTH', label: 'Desenvolvimento de Jovens', desc: 'Acelera a evolução de atletas até 23 anos.' },
] as const

const INTENSITY_OPTIONS = [
  { value: 'LIGHT', label: 'Leve', desc: 'Baixo desgaste físico, ideal em semanas com 2 jogos.' },
  { value: 'NORMAL', label: 'Normal', desc: 'Equilíbrio entre ganho de atributos e condicionamento.' },
  { value: 'INTENSE', label: 'Intensa', desc: 'Evolução máxima, mas exige mais resistência física.' },
] as const

export function TrainingManager({
  saveId,
  initialFocus,
  initialIntensity,
  avgFitness,
  youngPlayersCount,
}: {
  saveId: string
  initialFocus: (typeof FOCUS_OPTIONS)[number]['value']
  initialIntensity: (typeof INTENSITY_OPTIONS)[number]['value']
  avgFitness: number
  youngPlayersCount: number
}) {
  const toast = useToast()
  const [focus, setFocus] = useState(initialFocus)
  const [intensity, setIntensity] = useState(initialIntensity)
  const [isSaving, setIsSaving] = useState(false)

  const handleSave = async () => {
    setIsSaving(true)
    const res = await saveTrainingPlan({
      saveId,
      collective_focus: focus,
      intensity,
    })
    setIsSaving(false)
    if (res?.error) toast.error(res.error, 'Erro ao salvar treino')
    else toast.success('Plano de treinamento atualizado com sucesso!', 'Treinamento salvo')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight flex items-center gap-2">
            <Dumbbell className="h-7 w-7 text-primary" />
            Treinamento
          </h2>
          <p className="text-muted-foreground mt-1">
            Defina a rotina semanal do elenco, intensidade e recuperação física.
          </p>
        </div>
        <Button onClick={handleSave} disabled={isSaving} size="lg" className="gap-2 font-bold">
          <Save className="h-4 w-4" />
          {isSaving ? 'Salvando...' : 'Salvar Treino'}
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="bg-card/40 border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Condicionamento Médio</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-primary">{avgFitness}%</div>
            <p className="text-xs text-muted-foreground mt-1">Prontidão física atual do elenco</p>
          </CardContent>
        </Card>
        <Card className="bg-card/40 border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Jovens em Formação (≤ 23 anos)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black">{youngPlayersCount}</div>
            <p className="text-xs text-muted-foreground mt-1">Atletas elegíveis para evolução acelerada</p>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-card/40 border-border">
        <CardHeader>
          <CardTitle>Foco Coletivo</CardTitle>
          <CardDescription>Escolha a prioridade dos treinos na semana</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-3">
          {FOCUS_OPTIONS.map((opt) => {
            const active = focus === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setFocus(opt.value)}
                className={`p-4 rounded-xl border text-left transition-all ${
                  active
                    ? 'border-primary bg-primary/10 ring-1 ring-primary'
                    : 'border-border bg-background/40 hover:border-primary/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm">{opt.label}</span>
                  {active && <Badge>Ativo</Badge>}
                </div>
                <p className="text-xs text-muted-foreground mt-1.5">{opt.desc}</p>
              </button>
            )
          })}
        </CardContent>
      </Card>

      <Card className="bg-card/40 border-border">
        <CardHeader>
          <CardTitle>Intensidade</CardTitle>
          <CardDescription>Equilibre ganho técnico e desgaste muscular</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-3">
          {INTENSITY_OPTIONS.map((opt) => {
            const active = intensity === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setIntensity(opt.value)}
                className={`p-4 rounded-xl border text-left transition-all ${
                  active
                    ? 'border-primary bg-primary/10 ring-1 ring-primary'
                    : 'border-border bg-background/40 hover:border-primary/40'
                }`}
              >
                <div className="font-bold text-sm">{opt.label}</div>
                <p className="text-xs text-muted-foreground mt-1">{opt.desc}</p>
              </button>
            )
          })}
        </CardContent>
      </Card>
    </div>
  )
}
