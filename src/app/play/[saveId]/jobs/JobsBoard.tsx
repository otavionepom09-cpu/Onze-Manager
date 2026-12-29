'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Briefcase, Building2, CheckCircle2, Loader2, Wallet } from 'lucide-react'
import { ClubCrest } from '@/components/domain/ClubCrest'
import { CountryFlag } from '@/components/domain/CountryFlag'
import { formatCurrencyCompact, getClubCurrency } from '@/lib/formatters'
import { acceptJobOffer } from './actions'

interface JobClub {
  id: string
  name: string
  short_name: string | null
  reputation: number
  finance_balance: number
  stadium_capacity: number
  countryName: string
  countryCode: string
  leagueName: string
}

export function JobsBoard({
  saveId,
  managerRep,
  currentClubId,
  clubs,
}: {
  saveId: string
  managerRep: number
  currentClubId: string
  clubs: JobClub[]
}) {
  const router = useRouter()
  const [countryFilter, setCountryFilter] = useState<'ALL' | 'BRA' | 'ESP' | 'ENG'>('ALL')
  const [busyClubId, setBusyClubId] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const filtered = clubs.filter(
    (c) => c.id !== currentClubId && (countryFilter === 'ALL' || c.countryCode === countryFilter)
  )

  const handleAccept = (club: JobClub) => {
    if (!confirm(`Deseja deixar seu clube atual e assumir o comando do ${club.name}?`)) return
    setErrorMsg(null)
    setBusyClubId(club.id)
    startTransition(async () => {
      const res = await acceptJobOffer(saveId, club.id)
      setBusyClubId(null)
      if (!res.success) {
        setErrorMsg(res.error)
        return
      }
      router.push(`/play/${saveId}`)
      router.refresh()
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight flex items-center gap-2">
            <Briefcase className="h-7 w-7 text-primary" />
            Mercado de Técnicos
          </h2>
          <p className="text-muted-foreground mt-1">
            Sua reputação atual (<strong className="text-primary">{managerRep}</strong>) libera propostas de clubes até reputação{' '}
            <strong>{Math.min(100, managerRep + 18)}</strong>.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { code: 'ALL', label: 'Todas as Ligas' },
            { code: 'BRA', label: 'Brasil' },
            { code: 'ESP', label: 'Espanha' },
            { code: 'ENG', label: 'Inglaterra' },
          ].map((f) => (
            <Button
              key={f.code}
              type="button"
              size="sm"
              variant={countryFilter === f.code ? 'default' : 'outline'}
              onClick={() => setCountryFilter(f.code as any)}
              className="gap-1.5"
            >
              {f.code !== 'ALL' && <CountryFlag code={f.code} className="w-4 h-3" />}
              {f.label}
            </Button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-destructive/15 border border-destructive/30 text-destructive text-sm">
          {errorMsg}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((club) => {
          const eligible = club.reputation <= managerRep + 18
          const clubCurr = getClubCurrency(club.countryCode)
          const busy = isPending && busyClubId === club.id

          return (
            <Card
              key={club.id}
              className={`bg-card/40 border-border flex flex-col justify-between ${
                eligible ? 'hover:border-primary/50 transition-colors' : 'opacity-65'
              }`}
            >
              <CardHeader className="pb-3">
                <div className="flex items-center gap-3">
                  <ClubCrest name={club.name} shortName={club.short_name} size={42} />
                  <div className="min-w-0">
                    <CardTitle className="text-base truncate">{club.name}</CardTitle>
                    <CardDescription className="text-xs truncate">
                      {club.countryName} • {club.leagueName}
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t border-border/60">
                  <div>
                    <div className="text-muted-foreground">Reputação</div>
                    <div className="font-bold text-foreground">{club.reputation}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground flex items-center gap-1">
                      <Wallet className="h-3 w-3" /> Caixa
                    </div>
                    <div className="font-bold text-primary">
                      {formatCurrencyCompact(club.finance_balance, clubCurr)}
                    </div>
                  </div>
                  <div>
                    <div className="text-muted-foreground flex items-center gap-1">
                      <Building2 className="h-3 w-3" /> Estádio
                    </div>
                    <div className="font-bold">{club.stadium_capacity.toLocaleString('pt-BR')}</div>
                  </div>
                </div>

                {eligible ? (
                  <Button
                    type="button"
                    size="sm"
                    disabled={isPending}
                    onClick={() => handleAccept(club)}
                    className="w-full gap-1.5 font-bold"
                  >
                    {busy ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Assinando...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Assumir Clube
                      </>
                    )}
                  </Button>
                ) : (
                  <Badge variant="outline" className="w-full justify-center py-1.5 text-xs text-muted-foreground">
                    Requer Rep. {club.reputation - 18}+
                  </Badge>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
