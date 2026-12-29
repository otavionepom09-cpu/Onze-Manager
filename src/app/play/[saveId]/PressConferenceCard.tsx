'use client'

import { useState, useTransition } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Flame, Mic, ShieldCheck, Sparkles, Trophy } from 'lucide-react'
import { holdPressConference } from './actions'
import { useToast } from '@/components/ui/ToastProvider'

const PRESS_QUESTIONS = [
  'Repórter: "Treinador, a torcida cobra evolução imediata em campo. Qual é o recado para o vestiário antes da próxima partida?"',
  'Repórter: "A diretoria acompanha de perto o desempenho na tabela. O elenco tem condições de brigar por títulos nesta temporada?"',
  'Repórter: "Os rivais estão se reforçando no mercado. Como você avalia o momento mental do seu grupo?"',
]

export function PressConferenceCard({ saveId }: { saveId: string }) {
  const [isPending, startTransition] = useTransition()
  const [feedback, setFeedback] = useState<string | null>(null)
  const [qIdx, setQIdx] = useState(0)
  const toast = useToast()

  const handleSpeak = (tone: 'PRAISE' | 'DEMAND' | 'CALM') => {
    setFeedback(null)
    startTransition(async () => {
      const res = await holdPressConference(saveId, tone)
      if (!res.success) {
        setFeedback(res.error)
        toast.error(res.error, 'Coletiva de Imprensa')
      } else {
        setFeedback(res.message)
        toast.success(res.message, 'Manchete publicada na Imprensa')
        setQIdx((prev) => (prev + 1) % PRESS_QUESTIONS.length)
      }
    })
  }

  return (
    <Card className="bg-card/40 border-white/10 shadow-xl">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm font-bold flex items-center gap-2">
            <Mic className="h-4 w-4 text-primary" />
            Coletiva de Imprensa (Pré / Pós-Jogo)
          </CardTitle>
          <Badge variant="outline" className="text-[10px] border-primary/40 text-primary">
            AO VIVO
          </Badge>
        </div>
        <CardDescription className="text-xs italic text-foreground/80 pt-1">
          {PRESS_QUESTIONS[qIdx]}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={isPending}
            onClick={() => handleSpeak('PRAISE')}
            className="gap-1.5 text-xs font-semibold justify-start"
          >
            <Sparkles className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
            Elogiar elenco (+Moral)
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={isPending}
            onClick={() => handleSpeak('DEMAND')}
            className="gap-1.5 text-xs font-semibold justify-start"
          >
            <Trophy className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            Cobrar título (+Diretoria)
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={isPending}
            onClick={() => handleSpeak('CALM')}
            className="gap-1.5 text-xs font-semibold justify-start"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-sky-400 shrink-0" />
            Blindar grupo (+Torcida)
          </Button>
        </div>
        {feedback && (
          <div className="p-2.5 rounded-lg bg-primary/10 border border-primary/25 text-xs text-primary font-medium flex items-center gap-2">
            <Flame className="h-3.5 w-3.5 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
