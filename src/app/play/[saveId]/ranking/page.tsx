import { getCachedClientAndUser } from '@/lib/supabase/session'
import { redirect } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Crown, UserCheck } from 'lucide-react'
import { ClubCrest } from '@/components/domain/ClubCrest'
import {
  FREE_AGENT_LEGENDS,
  getRealManagerForClub,
} from '@/lib/constants/realClubManagers'

function unwrap<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? val[0] || null : val
}

export default async function RankingPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params
  const { supabase, user } = await getCachedClientAndUser()
  if (!user) redirect('/saves')

  const { data: save } = await supabase
    .from('saves')
    .select('id, managers!inner(name, reputation, club_id, clubs(name, countries(name, code)))')
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save || !save.managers || save.managers.length === 0) {
    redirect('/saves')
  }

  const userManager: any = save.managers[0]
  const userClubId = userManager.club_id
  const userClubObj = unwrap(userManager.clubs)
  const userClubName = userClubObj?.name || 'Seu Clube'
  const userCountryName = unwrap(userClubObj?.countries)?.name || '—'
  const userNameNorm = String(userManager.name || '').trim().toLowerCase()

  const { data: allClubs } = await supabase
    .from('clubs')
    .select('id, name, reputation, countries!inner(name, code)')
    .order('reputation', { ascending: false })
    .limit(420)

  const aiEntries: {
    name: string
    club: string
    country: string
    rep: number
    isUser: boolean
    isFreeAgent?: boolean
  }[] = []

  let displacedManager: { name: string; rep: number } | null = null

  for (const c of (allClubs || []) as any[]) {
    const country = unwrap(c.countries)
    const mgr = getRealManagerForClub(c.name, Number(c.reputation || 60), country?.code || 'BRA')
    const isSameAsUser = mgr.name.trim().toLowerCase() === userNameNorm

    if (c.id === userClubId) {
      // Se o usuário escolheu jogar COM o técnico real do clube, ele É o usuário (não vira agente livre nem duplica!)
      if (!isSameAsUser) {
        displacedManager = { name: mgr.name, rep: mgr.rep }
        aiEntries.push({
          name: mgr.name,
          club: `Sem Clube (ex-${c.name})`,
          country: country?.name || '—',
          rep: mgr.rep,
          isUser: false,
          isFreeAgent: true,
        })
      }
    } else if (!isSameAsUser) {
      aiEntries.push({
        name: mgr.name,
        club: c.name,
        country: country?.name || '—',
        rep: mgr.rep,
        isUser: false,
      })
    }
  }

  for (const leg of FREE_AGENT_LEGENDS) {
    if (leg.name.trim().toLowerCase() === userNameNorm) continue
    aiEntries.push({
      name: leg.name,
      club: 'Sem Clube (Livre no Mercado)',
      country: leg.country,
      rep: leg.rep,
      isUser: false,
      isFreeAgent: true,
    })
  }

  const ranking = [
    ...aiEntries,
    {
      name: userManager.name,
      club: userClubName,
      country: userCountryName,
      rep: userManager.reputation || 20,
      isUser: true,
      isFreeAgent: false,
    },
  ].sort((a, b) => b.rep - a.rep)

  const userPos = ranking.findIndex((r) => r.isUser) + 1

  return (
    <main className="flex-1 overflow-auto flex flex-col p-4 md:p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight flex items-center gap-2">
            <Crown className="h-7 w-7 text-primary" />
            Ranking Mundial de Técnicos ({ranking.length})
          </h2>
          <p className="text-muted-foreground mt-1">
            Sua posição atual no universo: <span className="text-primary font-bold">#{userPos}</span> de {ranking.length} treinadores ativos
          </p>
        </div>
      </div>

      {displacedManager ? (
        <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs flex items-center gap-2.5">
          <UserCheck className="h-4 w-4 text-amber-400 shrink-0" />
          <span>
            Ao criar seu próprio treinador no <strong>{userClubName}</strong>, o técnico anterior{' '}
            <strong>{displacedManager.name}</strong> (Rep. {displacedManager.rep}) ficou{' '}
            <strong>Livre no Mercado</strong> e pode ser contratado por outros clubes.
          </span>
        </div>
      ) : (
        <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-xs flex items-center gap-2.5">
          <UserCheck className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>
            Você está comandando o <strong>{userClubName}</strong> com seu técnico real oficial:{' '}
            <strong>{userManager.name}</strong>.
          </span>
        </div>
      )}

      <Card className="bg-card/40 border-border">
        <CardHeader>
          <CardTitle>Classificação Global por Reputação</CardTitle>
          <CardDescription>Técnicos reais de todos os 404 clubes de 16 países + agentes livres</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="relative w-full overflow-auto max-h-[65vh]">
            <table className="w-full caption-bottom text-sm">
              <thead className="sticky top-0 bg-card z-10">
                <tr className="border-b border-border text-muted-foreground">
                  <th className="h-10 px-3 text-left">#</th>
                  <th className="h-10 px-3 text-left">Treinador</th>
                  <th className="h-10 px-3 text-left">Clube</th>
                  <th className="h-10 px-3 text-left">País</th>
                  <th className="h-10 px-3 text-right">Reputação</th>
                </tr>
              </thead>
              <tbody>
                {ranking.map((row, idx) => (
                  <tr
                    key={`${row.name}-${row.club}-${idx}`}
                    className={`border-b border-border/50 ${
                      row.isUser ? 'bg-primary/15 font-bold' : ''
                    }`}
                  >
                    <td className="p-3">{idx + 1}º</td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <span>{row.name}</span>
                        {row.isUser && <Badge>Você</Badge>}
                        {row.isFreeAgent && (
                          <Badge variant="outline" className="text-[10px] border-amber-400/50 text-amber-300">
                            Livre
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        {!row.isFreeAgent && <ClubCrest name={row.club} size={20} />}
                        <span>{row.club}</span>
                      </div>
                    </td>
                    <td className="p-3 text-muted-foreground">{row.country}</td>
                    <td className="p-3 text-right font-black text-primary">{row.rep}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </main>
  )
}
