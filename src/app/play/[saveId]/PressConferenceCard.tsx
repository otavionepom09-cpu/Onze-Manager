'use client'

import { useState, useTransition } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Flame, Mic, ShieldCheck, Sparkles, Trophy } from 'lucide-react'
import { holdPressConference } from './actions'
import { useToast } from '@/components/ui/ToastProvider'

const NORMAL_QUESTIONS = [
  'Repórter: "Treinador, a torcida cobra evolução imediata em campo. Qual é o recado para o vestiário antes da próxima partida?"',
  'Repórter: "A diretoria acompanha de perto o desempenho na tabela. O elenco tem condições de brigar por títulos nesta temporada?"',
  'Repórter: "Os rivais estão se reforçando no mercado. Como você avalia o momento mental do seu grupo?"',
]

export function PressConferenceCard({
  saveId,
  derbyName,
  nextOpponentName,
}: {
  saveId: string
  derbyName?: string | null
  nextOpponentName?: string | null
}) {
  const [isPending, startTransition] = useTransition()
  const [feedback, setFeedback] = useState<string | null>(null)
  const [qIdx, setQIdx] = useState(0)
  const toast = useToast()

  const derbyQuestions = derbyName
    ? [
        `Repórter: "SEMANA DE ${derbyName.toUpperCase()}! O técnico do ${nextOpponentName || 'rival'} disse que entra favorito. Qual é a sua resposta?"`,
        `Repórter: "Estádio lotado e clima fervendo para o ${derbyName}. Seu time vai entrar para impor respeito desde o primeiro minuto?"`,
        `Repórter: "Clássico não se joga, clássico se ganha! Como está a cabeça do elenco para enfrentar o ${nextOpponentName || 'arquirrival'}?"`,
      ]
    : NORMAL_QUESTIONS

  const handleSpeak = (tone: 'PRAISE' | 'DEMAND' | 'CALM') => {
    setFeedback(null)
    startTransition(async () => {
      const res = await holdPressConference(saveId, tone)
      if (!res.success) {
        setFeedback(res.error)
        toast.error(res.error, 'Coletiva de Imprensa')
      } else {
        const msg = derbyName
          ? `🔥 [${derbyName}] ${res.message}`
          : res.message
        setFeedback(msg)
        toast.success(msg, derbyName ? `Clima quente para o ${derbyName}!` : 'Manchete publicada na Imprensa')
        setQIdx((prev) => (prev + 1) % derbyQuestions.length)
      }
    })
  }

  return (
    <Card
      className={
        derbyName
          ? 'bg-gradient-to-b from-amber-950/35 to-card/60 border-amber-500/45 shadow-xl shadow-amber-500/10'
          : 'bg-card/40 border-white/10 shadow-xl'
      }
    >
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm font-bold flex items-center gap-2">
            <Mic className={`h-4 w-4 ${derbyName ? 'text-amber-400' : 'text-primary'}`} />
            {derbyName ? `Coletiva Especial: ${derbyName}` : 'Coletiva de Imprensa (Pré / Pós-Jogo)'}
          </CardTitle>
          <Badge
            variant="outline"
            className={`text-[10px] font-black ${
              derbyName
                ? 'border-amber-400/60 text-amber-300 bg-amber-500/15 animate-pulse'
                : 'border-primary/40 text-primary'
            }`}
          >
            {derbyName ? '🔥 CLÁSSICO' : 'AO VIVO'}
          </Badge>
        </div>
        <CardDescription className="text-xs italic text-foreground/85 pt-1">
          {derbyQuestions[qIdx % derbyQuestions.length]}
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
            {derbyName ? 'Inflamar vestiário' : 'Elogiar elenco (+Moral)'}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={isPending}
            onClick={() => handleSpeak('DEMAND')}
            className={`gap-1.5 text-xs font-semibold justify-start ${
              derbyName ? 'border-amber-500/50 text-amber-300 hover:bg-amber-500/15' : ''
            }`}
          >
            {derbyName ? (
              <Flame className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            ) : (
              <Trophy className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            )}
            {derbyName ? 'Provocar o rival 🔥' : 'Cobrar título (+Diretoria)'}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={isPending}
            onClick={() => handleSpeak('CALM')}
            className="gap-1.5 text-xs font-semibold justify-start"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-sky-400 shrink-0" />
            {derbyName ? 'Esfriar o clima' : 'Blindar grupo (+Torcida)'}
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
