'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { GraduationCap, Loader2, Sparkles, UserPlus } from 'lucide-react'
import { promoteYouthPlayer, triggerYouthIntake } from './actions'
import { useLocale } from '@/components/i18n/LocaleProvider'
import { getLocalizedPosition } from '@/lib/i18n/positions'

interface Prospect {
  id: string
  first_name: string
  last_name: string
  age: number
  position: string
  overall: number
  potential: number
  promoted: boolean
  season_year: number
}

export function YouthAcademyClient({
  saveId,
  seasonYear,
  prospects,
}: {
  saveId: string
  seasonYear: number
  prospects: Prospect[]
}) {
  const router = useRouter()
  const { locale } = useLocale()
  const [isPending, startTransition] = useTransition()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const handleIntake = () => {
    setMsg(null)
    startTransition(async () => {
      const res = await triggerYouthIntake(saveId)
      if (res?.error) setMsg({ type: 'err', text: res.error })
      else {
        setMsg({ type: 'ok', text: 'Fornada da base concluída! 5 novas promessas descobertas.' })
        router.refresh()
      }
    })
  }

  const handlePromote = (prospect: Prospect) => {
    setMsg(null)
    setBusyId(prospect.id)
    startTransition(async () => {
      const res = await promoteYouthPlayer(saveId, prospect.id)
      setBusyId(null)
      if (res?.error) setMsg({ type: 'err', text: res.error })
      else {
        setMsg({
          type: 'ok',
          text: `${prospect.first_name} ${prospect.last_name} foi promovido ao elenco profissional!`,
        })
        router.refresh()
      }
    })
  }

  const activeProspects = prospects.filter((p) => !p.promoted)

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight flex items-center gap-2">
            <GraduationCap className="h-7 w-7 text-primary" />
            Categoria de Base (Sub-20)
          </h2>
          <p className="text-muted-foreground mt-1">
            Revele jovens talentos (Newgens) na temporada {seasonYear} e promova joias ao profissional.
          </p>
        </div>

        <Button
          type="button"
          size="lg"
          disabled={isPending}
          onClick={handleIntake}
          className="gap-2 font-bold"
        >
          {isPending && !busyId ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Observando base...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" /> Fazer Peneira ({seasonYear})
            </>
          )}
        </Button>
      </div>

      {msg && (
        <div
          className={`p-3 rounded-lg border text-sm ${
            msg.type === 'ok'
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
              : 'bg-destructive/15 border-destructive/30 text-destructive'
          }`}
        >
          {msg.text}
        </div>
      )}

      {activeProspects.length === 0 ? (
        <Card className="bg-card/40 border-dashed border-border">
          <CardContent className="py-14 text-center space-y-3">
            <GraduationCap className="h-10 w-10 text-primary mx-auto opacity-80" />
            <div className="font-bold text-lg">Nenhuma promessa aguardando promoção</div>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              Clique em &quot;Fazer Peneira&quot; para revelar a fornada anual de jovens talentos (16 a 18 anos) do seu clube.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {activeProspects.map((p) => (
            <Card key={p.id} className="bg-card/40 border-border hover:border-primary/40 transition-colors">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="outline" className="font-black">
                    {getLocalizedPosition(p.position, locale)}
                  </Badge>
                  <Badge variant="secondary">{p.age} anos</Badge>
                </div>
                <CardTitle className="text-lg pt-1">
                  {p.first_name} {p.last_name}
                </CardTitle>
                <CardDescription>Fornada {p.season_year}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-background/50 text-center">
                  <div>
                    <div className="text-[11px] text-muted-foreground">Overall Atual</div>
                    <div className="text-2xl font-black text-foreground">{p.overall}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-muted-foreground">Potencial</div>
                    <div className="text-2xl font-black text-primary">{p.potential}</div>
                  </div>
                </div>

                <Button
                  type="button"
                  size="sm"
                  disabled={isPending}
                  onClick={() => handlePromote(p)}
                  className="w-full gap-1.5 font-bold"
                >
                  {busyId === p.id ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Promovendo...
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-3.5 w-3.5" /> Promover ao Profissional
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
