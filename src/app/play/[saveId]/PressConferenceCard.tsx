'use client'

import { useState, useTransition } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Mic } from 'lucide-react'
import { holdPressConference } from './actions'

export function PressConferenceCard({ saveId }: { saveId: string }) {
  const [isPending, startTransition] = useTransition()
  const [feedback, setFeedback] = useState<string | null>(null)

  const handleSpeak = (tone: 'PRAISE' | 'DEMAND' | 'CALM') => {
    setFeedback(null)
    startTransition(async () => {
      const res = await holdPressConference(saveId, tone)
      if (!res.success) setFeedback(res.error)
      else setFeedback(res.message)
    })
  }

  return (
    <Card className="bg-card/40 border-white/5 shadow-xl">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Mic className="h-4 w-4 text-primary" />
          Coletiva de Imprensa
        </CardTitle>
        <CardDescription className="text-xs">
          Fale com os jornalistas para influenciar a moral do elenco e a diretoria
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2.5">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" disabled={isPending} onClick={() => handleSpeak('PRAISE')}>
            Elogiar elenco
          </Button>
          <Button size="sm" variant="outline" disabled={isPending} onClick={() => handleSpeak('DEMAND')}>
            Cobrar título
          </Button>
          <Button size="sm" variant="ghost" disabled={isPending} onClick={() => handleSpeak('CALM')}>
            Blindar grupo
          </Button>
        </div>
        {feedback && <p className="text-xs text-primary font-medium">{feedback}</p>}
      </CardContent>
    </Card>
  )
}
