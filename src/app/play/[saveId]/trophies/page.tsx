import { getCachedClientAndUser } from '@/lib/supabase/session'
import { redirect } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Award, CalendarClock, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TrophyIllustration } from '@/components/domain/TrophyIllustration'
import { ClubCrest } from '@/components/domain/ClubCrest'
import { ShareCareerButton } from '@/components/domain/ShareCareerButton'
import { BallonDorModal } from '@/components/domain/BallonDorModal'
import { NATIONAL_TOURNAMENTS } from '@/lib/constants/nationalTeams'
import { generateSeasonAwardsAction } from '../actions'

export default async function TrophiesPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params
  const { supabase, user } = await getCachedClientAndUser()
  if (!user) redirect('/saves')

  const { data: save } = await supabase
    .from('saves')
    .select('id, current_date, current_season, managers!inner(name, club_id, clubs(name))')
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save) redirect('/saves')
  const mgr: any = (save as any).managers?.[0]
  const mgrClub = Array.isArray(mgr?.clubs) ? mgr.clubs[0] : mgr?.clubs

  const currentDate = save.current_date || '2026-01-01'
  const currentYear = Number(currentDate.slice(0, 4)) || 2026
  const currentSeason = Number(save.current_season || currentYear)

  const [{ data: competitions }, { data: history }, { data: awards }] = await Promise.all([
    supabase
      .from('competitions')
      .select('id, name, slug, scope, reputation, countries(name)')
      .in('scope', ['NATIONAL', 'CONTINENTAL', 'INTERNATIONAL', 'STATE'])
      .order('reputation', { ascending: false }),
    supabase
      .from('manager_career_history')
      .select('competition_name, season_year, club_name, final_position')
      .eq('save_id', saveId)
      .eq('final_position', 1)
      .order('season_year', { ascending: true }),
    supabase
      .from('save_season_awards')
      .select('*')
      .eq('save_id', saveId)
      .order('season_year', { ascending: false }),
  ])

  const AWARD_LABELS: Record<string, string> = {
    BALLON_DOR: '🏆 Bola de Ouro',
    TOP_SCORER: '⚽ Artilheiro do Ano',
    GOLDEN_GLOVE: '🧤 Luva de Ouro',
    YOUNG_PLAYER: '🌟 Revelação Sub-21',
    BEST_MANAGER: '👔 Técnico do Ano',
  }

  // Regra oficial da Bola de Ouro (ciclo europeu):
  // Realizada sempre em 30 de Julho (2 meses após o encerramento da temporada europeia em Maio!)
  // Ex: Temporada europeia 2025/26 -> 30/07/2026; 2026/27 -> 30/07/2027
  const awardedSeasons = new Set((awards || []).map((a: any) => Number(a.season_year)))
  const eligibleAwardSeason = currentYear
  const ceremonyDateForCurrentYear = `${currentYear}-07-30`
  const canRunCeremony =
    currentDate >= ceremonyDateForCurrentYear &&
    !awardedSeasons.has(eligibleAwardSeason)

  const nextCeremonyYear = awardedSeasons.has(currentYear) || currentDate > ceremonyDateForCurrentYear
    ? currentYear + 1
    : currentYear
  const nextCeremonyDateBR = `30/07/${nextCeremonyYear}`

  // Adiciona os 9 Troféus Oficiais de Seleções (Masculino & Feminino) no topo da galeria
  const nationalCompCards = NATIONAL_TOURNAMENTS.map((nt) => ({
    id: nt.id,
    name: nt.name,
    slug: nt.slug,
    scope: nt.gender === 'WOMEN' ? 'SELEÇÃO FEMININA' : 'SELEÇÃO MASCULINA',
    reputation: nt.reputation,
    countries: { name: nt.confederation === 'WORLD' ? 'FIFA' : nt.confederation },
  }))

  // Deduplica competições redundantes (ex: UEFA Champions League rep 98 sem slug, Copa Libertadores da América)
  const seenNames = new Set<string>()
  const uniqueCompetitions = [...nationalCompCards, ...(competitions || [])].filter((comp: any) => {
    const n = String(comp.name || '').toLowerCase()
    if (n === 'campeonato estadual' || n === 'supercopa nacional') return false
    const canonical = n
      .replace(' da américa', '')
      .replace(' da america', '')
      .trim()
    if (seenNames.has(canonical)) return false
    seenNames.add(canonical)
    return true
  })

  // Agrupa conquistas por competição -> por clube (com quantidade e anos)
  const wonByComp = new Map<string, { total: number; byClub: Map<string, number[]> }>()
  for (const h of history || []) {
    const entry = wonByComp.get(h.competition_name) || { total: 0, byClub: new Map<string, number[]>() }
    entry.total += 1
    const clubName = h.club_name || 'Clube'
    const years = entry.byClub.get(clubName) || []
    years.push(h.season_year)
    entry.byClub.set(clubName, years)
    wonByComp.set(h.competition_name, entry)
  }

  const totalTitles = (history || []).length

  return (
    <main className="flex-1 overflow-auto flex flex-col p-4 md:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight flex items-center gap-2">
            <Award className="h-7 w-7 text-primary" />
            Galeria de Troféus
          </h2>
          <p className="text-muted-foreground mt-1">
            Taças oficiais nacionais, estaduais, continentais e mundiais com histórico detalhado por clube e ano.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ShareCareerButton
            clubName={mgrClub?.name || 'Meu Clube'}
            managerName={mgr?.name || 'Treinador'}
            seasonYear={currentSeason}
            titlesCount={totalTitles}
          />
          <Badge variant="outline" className="text-amber-300 border-amber-400/50 bg-amber-500/10 px-4 py-1.5 text-sm font-black w-fit">
            Total na Carreira: {totalTitles} {totalTitles === 1 ? 'Título' : 'Títulos'}
          </Badge>
        </div>
      </div>

      {/* Cerimônia de Prêmios da Temporada (Bola de Ouro) — 03 de Janeiro do ano seguinte */}
      <Card className="bg-card/40 border-amber-500/25">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <TrophyIllustration slug="ballon-dor" name="Bola de Ouro" className="w-14 h-14 shrink-0" />
            <div>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-amber-400" />
                Prêmios Individuais da Temporada (Bola de Ouro)
              </CardTitle>
              <CardDescription>
                Realizada automaticamente todo dia <strong className="text-amber-300">30 de Julho</strong> (2 meses após o encerramento da temporada europeia).
              </CardDescription>
            </div>
          </div>

          {canRunCeremony ? (
            <form action={generateSeasonAwardsAction.bind(null, saveId)}>
              <Button type="submit" size="sm" className="font-bold gap-1.5 bg-amber-500 hover:bg-amber-400 text-black">
                <Sparkles className="h-4 w-4" /> Realizar Cerimônia {eligibleAwardSeason}
              </Button>
            </form>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <BallonDorModal
                saveId={saveId}
                managerName={mgr?.name || 'Treinador'}
                awards={(awards || []) as any}
                showReplayButton={true}
              />
              <Badge
                variant="outline"
                className="border-amber-500/40 bg-amber-500/10 text-amber-300 px-3 py-2 text-xs font-semibold gap-1.5 w-fit"
              >
                <CalendarClock className="h-3.5 w-3.5" />
                Próxima Cerimônia ({nextCeremonyYear}): {nextCeremonyDateBR}
              </Badge>
            </div>
          )}
        </CardHeader>
        <CardContent>
          {!awards || awards.length === 0 ? (
            <p className="text-sm text-muted-foreground py-3">
              A cerimônia da Bola de Ouro ({nextCeremonyYear}) acontecerá em{' '}
              <strong className="text-amber-300">{nextCeremonyDateBR}</strong>, dois meses após o encerramento da temporada europeia.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {awards.map((aw: any) => (
                <div
                  key={aw.id}
                  className="p-3.5 rounded-xl border border-amber-500/25 bg-background/50 space-y-1"
                >
                  <div className="text-[11px] font-bold text-amber-400">
                    {AWARD_LABELS[aw.award_type] || aw.award_type} • Temp. {aw.season_year}
                  </div>
                  <div className="font-black text-base leading-tight">{aw.winner_name}</div>
                  <div className="text-xs text-muted-foreground">
                    {aw.club_name} {aw.stat_label ? `• ${aw.stat_label}` : ''}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {uniqueCompetitions.map((comp: any) => {
          const entry = wonByComp.get(comp.name)
          const isWon = Boolean(entry && entry.total > 0)
          const clubEntries = entry ? Array.from(entry.byClub.entries()) : []
          return (
            <Card
              key={comp.id}
              className={`bg-card/40 border-border transition-all ${
                isWon ? 'border-amber-400/60 shadow-lg shadow-amber-500/10' : 'opacity-90 hover:opacity-100'
              }`}
            >
              <CardHeader className="flex flex-row items-center gap-4 pb-2">
                <TrophyIllustration
                  slug={comp.slug || comp.id}
                  name={comp.name}
                  className="w-14 h-14 shrink-0"
                />
                <div className="min-w-0">
                  <CardTitle className="text-base leading-tight truncate">{comp.name}</CardTitle>
                  <CardDescription className="text-xs mt-0.5">
                    {comp.countries?.name || comp.scope} • Rep. {comp.reputation}
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="pt-2 space-y-2">
                {isWon && entry ? (
                  <>
                    <Badge className="bg-amber-500/20 text-amber-300 border-amber-400/40 font-bold">
                      Total Conquistado: {entry.total}x
                    </Badge>
                    <div className="space-y-1.5 pt-1">
                      {clubEntries.map(([clubName, years]) => (
                        <div
                          key={clubName}
                          className="flex items-center justify-between gap-2 text-xs p-1.5 rounded-lg bg-background/50 border border-border/60"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <ClubCrest name={clubName} size={20} />
                            <span className="font-bold truncate">{clubName}</span>
                          </div>
                          <span className="text-amber-300 font-bold shrink-0">
                            {years.length}x ({years.join(', ')})
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <Badge variant="outline" className="text-muted-foreground text-xs">
                    Ainda não conquistado
                  </Badge>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>
    </main>
  )
}
