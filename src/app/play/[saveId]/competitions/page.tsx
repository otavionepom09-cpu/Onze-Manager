import { getCachedClientAndUser } from '@/lib/supabase/session'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CalendarClock, Crown, Flame, Footprints, Globe2, Play, Sparkles, Swords, Trophy } from 'lucide-react'
import { ClubCrest } from '@/components/domain/ClubCrest'
import { CountryFlag } from '@/components/domain/CountryFlag'
import { TrophyIllustration } from '@/components/domain/TrophyIllustration'
import { formatDateBR } from '@/lib/formatters'
import { getLeagueRuleSet, getZoneForPosition } from '@/lib/constants/leagueRules'
import { getStateChampionshipRule } from '@/lib/constants/stateChampionships'
import { getOfficialDrawSchedule, processAutomaticDrawsAndStages } from '@/lib/game/autoDrawCompetitions'
import {
  advanceCupStageAction,
  advancePreliminaryToMainAction,
  startContinentalCupAction,
  startIntercontinentalCupAction,
  startNationalCupAction,
  startPreliminaryContinentalAction,
  startSecondaryContinentalAction,
  startStateChampionshipAction,
  startSuperClubWorldCupAction,
  startSuperCupAction,
} from '../actions'

function unwrapOne<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? val[0] || null : val
}

export default async function CompetitionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ saveId: string }>
  searchParams: Promise<{ comp?: string; country?: string }>
}) {
  const { saveId } = await params
  const { comp, country: selectedCountryParam } = await searchParams
  const { supabase, user } = await getCachedClientAndUser()
  if (!user) redirect('/saves')

  const { data: save } = await supabase
    .from('saves')
    .select('id, current_date, current_season, managers!inner(club_id, clubs(country_id, state_code, default_competition_id, countries(code, name)))')
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save || !save.managers || save.managers.length === 0) {
    redirect('/saves')
  }

  const manager: any = save.managers[0]
  const userClubId = manager.club_id
  const userClubObj = unwrapOne(manager.clubs)
  const userCountryId = userClubObj?.country_id
  const userCountryCode = unwrapOne(userClubObj?.countries)?.code || 'BRA'
  const userStateCode = userClubObj?.state_code || 'SP'
  const stateRule = getStateChampionshipRule(userStateCode)
  const currentSeason = save.current_season || 2026
  const currentDate = save.current_date || `${currentSeason}-01-01`
  const drawSchedule = getOfficialDrawSchedule(currentSeason, userCountryCode)

  // Executa automaticamente qualquer sorteio oficial cuja data já foi atingida + avanço automático de fases concluídas!
  await processAutomaticDrawsAndStages(supabase, saveId, userClubId, currentSeason, currentDate)

  // Carrega os 16 países com ligas domésticas ativas (excluindo países continentais não-jogáveis)
  const { data: allCountries } = await supabase
    .from('countries')
    .select('id, name, code, is_playable')
    .eq('is_playable', true)
    .order('name', { ascending: true })

  const activeCountry =
    (selectedCountryParam
      ? (allCountries || []).find((c) => c.code.toUpperCase() === selectedCountryParam.toUpperCase())
      : null) ||
    (allCountries || []).find((c) => c.id === userCountryId) ||
    (allCountries || [])[0]

  const viewCountryId = activeCountry?.id || userCountryId
  const viewCountryCode = activeCountry?.code || userCountryCode

  const isLibertadoresCountry = ['BRA', 'ARG', 'MEX', 'USA', 'COL', 'URU', 'CHI'].includes(userCountryCode)
  const continentalCompId = isLibertadoresCountry
    ? '99999999-9999-4999-a999-000000000001'
    : '99999999-9999-4999-a999-000000000002'
  const continentalName = isLibertadoresCountry
    ? 'Copa Libertadores da América'
    : 'UEFA Champions League'

  const { data: leagues } = await supabase
    .from('competitions')
    .select('id, name, tier, country_id')
    .eq('country_id', viewCountryId)
    .eq('type', 'LEAGUE')
    .eq('scope', 'NATIONAL')
    .order('tier', { ascending: true })

  const activeCompId =
    (comp && (leagues || []).some((l) => l.id === comp) ? comp : null) ||
    (viewCountryId === userCountryId ? unwrapOne(manager.clubs)?.default_competition_id : null) ||
    leagues?.[0]?.id ||
    ''

  const [{ data: standings }, { data: playedMatches }, { data: nationalCup }] = await Promise.all([
    activeCompId
      ? supabase
          .from('save_competition_teams')
          .select('*, clubs(id, name, short_name)')
          .eq('save_id', saveId)
          .eq('competition_id', activeCompId)
          .eq('season_year', currentSeason)
          .order('points', { ascending: false })
          .order('won', { ascending: false })
          .order('goals_for', { ascending: false })
      : Promise.resolve({ data: [] }),
    activeCompId
      ? supabase
          .from('save_matches')
          .select('events, home_team_id, away_team_id')
          .eq('save_id', saveId)
          .eq('competition_id', activeCompId)
          .eq('season_year', currentSeason)
          .eq('played', true)
      : Promise.resolve({ data: [] }),
    supabase
      .from('competitions')
      .select('id, name')
      .eq('country_id', userCountryId)
      .eq('type', 'CUP')
      .eq('scope', 'NATIONAL')
      .order('reputation', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ])

  const stateCompId = '99999999-9999-4999-a999-000000000003'
  const superCupCompId = '99999999-9999-4999-a999-000000000004'
  const intercontinentalCompId = '99999999-9999-4999-a999-000000000005'
  const superWorldCupCompId = '99999999-9999-4999-a999-000000000006'
  const secondarySlug = isLibertadoresCountry ? 'conmebol-sul-americana' : 'uefa-europa-league'
  const secondaryName = isLibertadoresCountry ? 'Copa Sul-Americana' : 'UEFA Europa League'
  const prelimName = isLibertadoresCountry ? 'Pré-Libertadores' : 'Play-offs da Champions'
  const matchSelect =
    'id, match_date, played, stage, home_team_id, away_team_id, home_score, away_score, home_team:clubs!home_team_id(name, short_name), away_team:clubs!away_team_id(name, short_name)'

  const { data: secondaryCompRow } = await supabase
    .from('competitions')
    .select('id, name')
    .eq('slug', secondarySlug)
    .maybeSingle()

  const secondaryCompId = secondaryCompRow?.id || ''

  const [
    { data: cupMatches },
    { data: continentalMatches },
    { data: secondaryMatches },
    { data: stateMatches },
    { data: superCupMatches },
    { data: intercontinentalMatches },
    { data: superWorldCupMatches },
  ] = await Promise.all([
    nationalCup
      ? supabase
          .from('save_matches')
          .select(matchSelect)
          .eq('save_id', saveId)
          .eq('competition_id', nationalCup.id)
          .eq('season_year', currentSeason)
          .order('match_date', { ascending: true })
      : Promise.resolve({ data: [] }),
    supabase
      .from('save_matches')
      .select(matchSelect)
      .eq('save_id', saveId)
      .eq('competition_id', continentalCompId)
      .eq('season_year', currentSeason)
      .order('match_date', { ascending: true }),
    secondaryCompId
      ? supabase
          .from('save_matches')
          .select(matchSelect)
          .eq('save_id', saveId)
          .eq('competition_id', secondaryCompId)
          .eq('season_year', currentSeason)
          .order('match_date', { ascending: true })
      : Promise.resolve({ data: [] }),
    userCountryCode === 'BRA'
      ? supabase
          .from('save_matches')
          .select(matchSelect)
          .eq('save_id', saveId)
          .eq('competition_id', stateCompId)
          .eq('season_year', currentSeason)
          .order('match_date', { ascending: true })
      : Promise.resolve({ data: [] }),
    supabase
      .from('save_matches')
      .select(matchSelect)
      .eq('save_id', saveId)
      .eq('competition_id', superCupCompId)
      .eq('season_year', currentSeason)
      .order('match_date', { ascending: true }),
    supabase
      .from('save_matches')
      .select(matchSelect)
      .eq('save_id', saveId)
      .eq('competition_id', intercontinentalCompId)
      .eq('season_year', currentSeason)
      .order('match_date', { ascending: true }),
    supabase
      .from('save_matches')
      .select(matchSelect)
      .eq('save_id', saveId)
      .eq('competition_id', superWorldCupCompId)
      .eq('season_year', currentSeason)
      .order('match_date', { ascending: true }),
  ])

  const STAGE_LABELS: Record<string, string> = {
    PRELIMINARY: prelimName,
    ROUND_OF_16: 'Oitavas',
    QUARTER_FINAL: 'Quartas',
    SEMI_FINAL: 'Semifinal',
    FINAL: 'FINAL',
  }
  const prelimMatches = (continentalMatches || []).filter((m: any) => m.stage === 'PRELIMINARY')
  const mainContinentalMatches = (continentalMatches || []).filter((m: any) => m.stage !== 'PRELIMINARY')
  const canAdvance = (list: any[] | null) =>
    (list || []).length > 0 && (list || []).every((m: any) => m.played)
  const canAdvanceNationalCup = Boolean(nationalCup) && canAdvance(cupMatches)
  const canAdvancePrelim =
    prelimMatches.length > 0 &&
    mainContinentalMatches.length === 0 &&
    prelimMatches.every((m: any) => m.played)
  const canAdvanceContinental = canAdvance(mainContinentalMatches)
  const canAdvanceSecondary = Boolean(secondaryCompId) && canAdvance(secondaryMatches)
  const canAdvanceState = canAdvance(stateMatches)
  const canAdvanceSuperCup = canAdvance(superCupMatches)
  const canAdvanceIntercontinental = canAdvance(intercontinentalMatches)
  const canAdvanceSuperWorldCup = canAdvance(superWorldCupMatches)

  const clubNameMap = new Map<string, { name: string; short_name?: string | null }>()
  for (const row of (standings || []) as any[]) {
    const c = unwrapOne(row.clubs)
    if (c) clubNameMap.set(row.club_id, { name: c.name, short_name: c.short_name })
  }

  // Agrega Artilharia e Líderes de Assistência a partir dos eventos reais da temporada
  const scorersMap = new Map<string, { id: string; name: string; teamId: string; goals: number }>()
  const assistsMap = new Map<string, { id: string; name: string; teamId: string; assists: number }>()

  for (const m of (playedMatches || []) as any[]) {
    const evs = Array.isArray(m.events) ? m.events : []
    for (const ev of evs) {
      if (ev.type === 'GOAL') {
        if (ev.player_id && ev.player_id !== 'unknown' && ev.player_name) {
          const prev = scorersMap.get(ev.player_id) || {
            id: ev.player_id,
            name: ev.player_name,
            teamId: ev.team_id,
            goals: 0,
          }
          prev.goals += 1
          scorersMap.set(ev.player_id, prev)
        }
        if (ev.assist_player_id && ev.assist_player_name) {
          const prev = assistsMap.get(ev.assist_player_id) || {
            id: ev.assist_player_id,
            name: ev.assist_player_name,
            teamId: ev.team_id,
            assists: 0,
          }
          prev.assists += 1
          assistsMap.set(ev.assist_player_id, prev)
        }
      }
    }
  }

  const topScorers = Array.from(scorersMap.values())
    .sort((a, b) => b.goals - a.goals)
    .slice(0, 15)
  const topAssists = Array.from(assistsMap.values())
    .sort((a, b) => b.assists - a.assists)
    .slice(0, 15)

  const activeLeague = leagues?.find((l) => l.id === activeCompId)
  const totalStandingsTeams = (standings || []).length || 20
  const leagueRules = getLeagueRuleSet(
    activeLeague?.name || '',
    viewCountryCode,
    activeLeague?.tier,
    totalStandingsTeams
  )

  return (
    <main className="flex-1 overflow-auto flex flex-col p-4 md:p-6 space-y-5">
      <div>
        <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight flex items-center gap-2">
          <Trophy className="h-7 w-7 text-primary" />
          Competições do Mundo — Temporada {currentSeason}
        </h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Acompanhe todas as ligas do universo rodando em paralelo (Brasil, Espanha, Inglaterra e demais ligas mundiais), artilharia, copas e estaduais.
        </p>
      </div>

      {/* Seletor Global de Países (Mundo Vivo) */}
      <div className="space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          Explorar Ligas por País (Universo Global em Andamento)
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(allCountries || []).map((c) => {
            const isSelected = c.id === viewCountryId
            return (
              <Link
                key={c.id}
                href={`/play/${saveId}/competitions?country=${c.code}`}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-all ${
                  isSelected
                    ? 'border-primary bg-primary/15 text-primary shadow-sm'
                    : 'border-border/70 bg-card/40 text-muted-foreground hover:text-foreground hover:border-primary/40'
                }`}
              >
                <CountryFlag code={c.code} className="w-4 h-3" />
                <span>{c.name}</span>
              </Link>
            )
          })}
        </div>
      </div>

      {/* Divisões do País Selecionado */}
      <div className="flex flex-wrap gap-2">
        {(leagues || []).map((l) => (
          <Link key={l.id} href={`/play/${saveId}/competitions?country=${viewCountryCode}&comp=${l.id}`}>
            <Badge
              variant={l.id === activeCompId ? 'default' : 'outline'}
              className="px-3 py-1.5 text-xs cursor-pointer"
            >
              {l.name}
            </Badge>
          </Link>
        ))}
      </div>

      <Tabs defaultValue="standings" className="space-y-4">
        <TabsList>
          <TabsTrigger value="standings" className="gap-1.5">
            <Trophy className="h-4 w-4" /> Classificação
          </TabsTrigger>
          <TabsTrigger value="scorers" className="gap-1.5">
            <Flame className="h-4 w-4" /> Artilharia ({topScorers.length})
          </TabsTrigger>
          <TabsTrigger value="assists" className="gap-1.5">
            <Footprints className="h-4 w-4" /> Assistências ({topAssists.length})
          </TabsTrigger>
          <TabsTrigger value="cup" className="gap-1.5">
            <Swords className="h-4 w-4" /> {nationalCup?.name || 'Copa Nacional'}
          </TabsTrigger>
          <TabsTrigger value="continental" className="gap-1.5">
            <Globe2 className="h-4 w-4 text-amber-400" /> {isLibertadoresCountry ? 'Libertadores / Pré' : 'Champions / Play-off'}
          </TabsTrigger>
          <TabsTrigger value="secondary" className="gap-1.5">
            <Globe2 className="h-4 w-4 text-sky-400" /> {isLibertadoresCountry ? 'Sul-Americana' : 'Europa League'}
          </TabsTrigger>
          {userCountryCode === 'BRA' && (
            <TabsTrigger value="state" className="gap-1.5">
              <Trophy className="h-4 w-4 text-emerald-400" /> Estadual
            </TabsTrigger>
          )}
          <TabsTrigger value="supercup" className="gap-1.5">
            <Sparkles className="h-4 w-4 text-sky-400" /> Supercopa
          </TabsTrigger>
          <TabsTrigger value="intercontinental" className="gap-1.5">
            <Globe2 className="h-4 w-4 text-indigo-400" /> Intercontinental
          </TabsTrigger>
          <TabsTrigger value="superworldcup" className="gap-1.5 font-bold text-amber-300">
            <Crown className="h-4 w-4 text-amber-400" /> Super Mundial
          </TabsTrigger>
        </TabsList>

        <TabsContent value="standings">
          <Card className="bg-card/40 border-border">
            <CardHeader>
              <CardTitle>{activeLeague?.name || 'Classificação'}</CardTitle>
              <CardDescription>
                Temporada {currentSeason} • Zonas oficiais de classificação continental, acesso e rebaixamento
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="relative w-full overflow-auto">
                <table className="w-full caption-bottom text-sm">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="h-10 px-3 text-left w-16">#</th>
                      <th className="h-10 px-3 text-left">Clube</th>
                      <th className="h-10 px-3 text-center hidden sm:table-cell">Zona</th>
                      <th className="h-10 px-3 text-center">Pts</th>
                      <th className="h-10 px-3 text-center">J</th>
                      <th className="h-10 px-3 text-center">V</th>
                      <th className="h-10 px-3 text-center">E</th>
                      <th className="h-10 px-3 text-center">D</th>
                      <th className="h-10 px-3 text-center">SG</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(standings || []).map((team: any, idx: number) => {
                      const pos = idx + 1
                      const club = unwrapOne(team.clubs)
                      const zone = getZoneForPosition(pos, totalStandingsTeams, leagueRules)
                      const isUser = team.club_id === userClubId
                      return (
                        <tr
                          key={team.club_id}
                          className={`border-b border-border/50 transition-colors ${
                            isUser
                              ? 'bg-primary/15 font-bold'
                              : zone
                              ? zone.rowClass
                              : ''
                          }`}
                        >
                          <td className="p-0">
                            <div className="flex items-center gap-2.5 h-full py-3 pr-2">
                              <span
                                className={`w-1.5 h-7 rounded-r-full shrink-0 ${
                                  zone ? zone.barClass : 'bg-transparent'
                                }`}
                                title={zone?.label || 'Permanência'}
                              />
                              <span className="font-bold tabular-nums">{pos}º</span>
                            </div>
                          </td>
                          <td className="p-3">
                            <div className="flex items-center gap-2.5">
                              <ClubCrest
                                name={club?.name || 'Clube'}
                                shortName={club?.short_name}
                                size={24}
                              />
                              <span className="truncate">{club?.name}</span>
                            </div>
                          </td>
                          <td className="p-3 text-center hidden sm:table-cell">
                            {zone ? (
                              <Badge
                                variant="outline"
                                className={`text-[10px] font-bold px-1.5 py-0 ${zone.badgeClass}`}
                                title={zone.label}
                              >
                                {zone.shortBadge}
                              </Badge>
                            ) : (
                              <span className="text-[11px] text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="p-3 text-center font-bold text-primary">{team.points}</td>
                          <td className="p-3 text-center">{team.played}</td>
                          <td className="p-3 text-center">{team.won}</td>
                          <td className="p-3 text-center">{team.drawn}</td>
                          <td className="p-3 text-center">{team.lost}</td>
                          <td className="p-3 text-center">{team.goals_for - team.goals_against}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* Legenda Explicativa Oficial da Liga */}
              <div className="p-4 rounded-xl border border-border/70 bg-background/50 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Critérios & Zonas Oficiais — {activeLeague?.name || 'Liga'}
                </div>
                <div className="flex flex-wrap gap-3 text-xs">
                  {leagueRules.zones.map((z) => {
                    const rangeLabel =
                      z.from < 0
                        ? `${Math.max(1, totalStandingsTeams + z.from + 1)}º–${totalStandingsTeams}º`
                        : z.from === z.to
                        ? `${z.from}º`
                        : `${z.from}º–${z.to}º`
                    return (
                      <div key={z.id} className="flex items-center gap-2">
                        <span className={`w-3 h-3 rounded-sm shrink-0 ${z.dotClass}`} />
                        <span className="font-semibold text-foreground">{rangeLabel}:</span>
                        <span className="text-muted-foreground">{z.label}</span>
                      </div>
                    )
                  })}
                </div>
                {leagueRules.cupQualificationNote && (
                  <p className="text-xs text-muted-foreground pt-2 border-t border-border/60 leading-relaxed">
                    <strong className="text-foreground">Vagas via Copas:</strong> {leagueRules.cupQualificationNote}
                  </p>
                )}
                {leagueRules.preliminaryNote && (
                  <p className="text-xs text-teal-300/90 leading-relaxed">
                    <strong>Fase Preliminar:</strong> {leagueRules.preliminaryNote}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="scorers">
          <Card className="bg-card/40 border-border">
            <CardHeader>
              <CardTitle>Artilharia — {activeLeague?.name}</CardTitle>
              <CardDescription>Goleadores da temporada {currentSeason}</CardDescription>
            </CardHeader>
            <CardContent>
              {topScorers.length === 0 ? (
                <p className="text-sm text-muted-foreground py-8 text-center">
                  Nenhum gol registrado ainda nesta temporada. Dispute as primeiras rodadas!
                </p>
              ) : (
                <div className="space-y-2">
                  {topScorers.map((p, idx) => {
                    const club = clubNameMap.get(p.teamId)
                    return (
                      <div
                        key={p.id}
                        className={`flex items-center justify-between p-3 rounded-lg border border-border bg-background/40 text-sm ${
                          p.teamId === userClubId ? 'border-primary/40 bg-primary/10' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-black text-muted-foreground w-6">{idx + 1}º</span>
                          <ClubCrest name={club?.name || 'Clube'} shortName={club?.short_name} size={26} />
                          <div>
                            <div className="font-bold">{p.name}</div>
                            <div className="text-xs text-muted-foreground">{club?.name || 'Clube'}</div>
                          </div>
                        </div>
                        <Badge className="text-sm font-black px-3">{p.goals} ⚽</Badge>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="assists">
          <Card className="bg-card/40 border-border">
            <CardHeader>
              <CardTitle>Líderes de Assistências — {activeLeague?.name}</CardTitle>
              <CardDescription>Maiores garçons da temporada {currentSeason}</CardDescription>
            </CardHeader>
            <CardContent>
              {topAssists.length === 0 ? (
                <p className="text-sm text-muted-foreground py-8 text-center">
                  Nenhuma assistência registrada ainda nesta temporada.
                </p>
              ) : (
                <div className="space-y-2">
                  {topAssists.map((p, idx) => {
                    const club = clubNameMap.get(p.teamId)
                    return (
                      <div
                        key={p.id}
                        className={`flex items-center justify-between p-3 rounded-lg border border-border bg-background/40 text-sm ${
                          p.teamId === userClubId ? 'border-primary/40 bg-primary/10' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-black text-muted-foreground w-6">{idx + 1}º</span>
                          <ClubCrest name={club?.name || 'Clube'} shortName={club?.short_name} size={26} />
                          <div>
                            <div className="font-bold">{p.name}</div>
                            <div className="text-xs text-muted-foreground">{club?.name || 'Clube'}</div>
                          </div>
                        </div>
                        <Badge variant="secondary" className="text-sm font-black px-3">
                          {p.assists} 👟
                        </Badge>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="cup">
          <Card className="bg-card/40 border-border">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle>{nationalCup?.name || 'Copa Nacional'} — {currentSeason}</CardTitle>
                <CardDescription>
                  Mata-mata nacional •{' '}
                  <strong className="text-emerald-400">
                    {userCountryCode === 'BRA'
                      ? 'Campeão garante vaga direta na Fase de Grupos da Libertadores'
                      : 'Campeão garante vaga direta na UEFA Europa League'}
                  </strong>
                </CardDescription>
              </div>
              {(!cupMatches || cupMatches.length === 0) && (
                <Badge variant="outline" className="gap-1.5 border-primary/40 bg-primary/10 text-primary px-3 py-1.5 text-xs font-semibold">
                  <CalendarClock className="h-3.5 w-3.5" />
                  Sorteio Oficial {userCountryCode === 'BRA' ? 'da CBF' : userCountryCode === 'ESP' ? 'da RFEF' : 'da FA'}: {formatDateBR(drawSchedule.nationalCupDrawDate)}
                </Badge>
              )}
              {canAdvanceNationalCup && nationalCup && (
                <form action={advanceCupStageAction.bind(null, saveId, nationalCup.id)}>
                  <Button type="submit" size="sm" className="font-bold gap-1.5">
                    <Trophy className="h-4 w-4" /> Avançar Fase / Coroar Campeão
                  </Button>
                </form>
              )}
            </CardHeader>
            <CardContent className="space-y-2">
              {!cupMatches || cupMatches.length === 0 ? (
                <p className="text-sm text-muted-foreground py-8 text-center">
                  O sorteio oficial da <strong>{nationalCup?.name || 'Copa Nacional'}</strong> será realizado automaticamente pela federação em{' '}
                  <strong className="text-primary">{formatDateBR(drawSchedule.nationalCupDrawDate)}</strong>. Avance o calendário e acompanhe no Jornal e no Celular do Treinador!
                </p>
              ) : (
                cupMatches.map((m: any) => {
                  const h = unwrapOne(m.home_team)
                  const a = unwrapOne(m.away_team)
                  const isUser = m.home_team_id === userClubId || m.away_team_id === userClubId
                  return (
                    <div
                      key={m.id}
                      className={`flex items-center justify-between gap-2 p-3 rounded-lg border text-sm ${
                        isUser ? 'border-primary/50 bg-primary/10' : 'border-border bg-background/40'
                      }`}
                    >
                      <div className="flex items-center gap-2 flex-wrap font-semibold">
                        <ClubCrest name={h?.name || 'Casa'} shortName={h?.short_name} size={22} />
                        <span>{h?.name}</span>
                        {m.played ? (
                          <Badge variant="secondary" className="font-black">
                            {m.home_score} × {m.away_score}
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">vs</span>
                        )}
                        <ClubCrest name={a?.name || 'Fora'} shortName={a?.short_name} size={22} />
                        <span>{a?.name}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {!m.played && isUser && (
                          <Link href={`/play/${saveId}/match/${m.id}`}>
                            <Button size="sm" className="h-7 gap-1 text-xs font-bold">
                              <Play className="h-3 w-3" /> Jogar
                            </Button>
                          </Link>
                        )}
                        <Badge variant="outline">{formatDateBR(m.match_date)}</Badge>
                      </div>
                    </div>
                  )
                })
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="continental" className="space-y-4">
          <Card className="bg-card/40 border-amber-500/20">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Globe2 className="h-5 w-5 text-amber-400" />
                  {continentalName} &amp; {prelimName} — {currentSeason}
                </CardTitle>
                <CardDescription>
                  Dispute a fase preliminar ({prelimName}) para garantir vaga nas Oitavas ou sorteie direto a Fase Principal. Eliminados na Pré caem para a {secondaryName}!
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                {(!continentalMatches || continentalMatches.length === 0) && (
                  <Badge variant="outline" className="gap-1.5 border-amber-500/40 bg-amber-500/10 text-amber-300 px-3 py-1.5 text-xs font-semibold">
                    <CalendarClock className="h-3.5 w-3.5" />
                    Sorteio {userCountryCode === 'BRA' ? 'CONMEBOL' : 'UEFA'} ({prelimName}): {formatDateBR(drawSchedule.prelimContinentalDrawDate)}
                  </Badge>
                )}
                {canAdvancePrelim && (
                  <form action={advancePreliminaryToMainAction.bind(null, saveId)}>
                    <Button type="submit" size="sm" className="font-bold gap-1.5 bg-teal-500 hover:bg-teal-400 text-black">
                      <Trophy className="h-4 w-4" /> Avançar Classificados da Pré p/ Oitavas
                    </Button>
                  </form>
                )}
                {canAdvanceContinental && (
                  <form action={advanceCupStageAction.bind(null, saveId, continentalCompId)}>
                    <Button type="submit" size="sm" className="font-bold gap-1.5 bg-amber-500 hover:bg-amber-400 text-black">
                      <Trophy className="h-4 w-4" /> Avançar Fase / Coroar Campeão
                    </Button>
                  </form>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {!continentalMatches || continentalMatches.length === 0 ? (
                <p className="text-sm text-muted-foreground py-8 text-center">
                  O sorteio oficial da <strong>{prelimName}</strong> será realizado automaticamente pela{' '}
                  <strong>{userCountryCode === 'BRA' ? 'CONMEBOL' : 'UEFA'}</strong> em{' '}
                  <strong className="text-amber-300">{formatDateBR(drawSchedule.prelimContinentalDrawDate)}</strong>. Os 4 vencedores avançam às Oitavas da {continentalName} e os eliminados caem para a {secondaryName}!
                </p>
              ) : (
                <>
                  {prelimMatches.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-300">
                        <span className="w-2.5 h-2.5 rounded-sm bg-teal-500" />
                        Fase Preliminar — {prelimName} (Vencedores → Oitavas • Eliminados → {secondaryName})
                      </div>
                      {prelimMatches.map((m: any) => {
                        const h = unwrapOne(m.home_team)
                        const a = unwrapOne(m.away_team)
                        const isUser = m.home_team_id === userClubId || m.away_team_id === userClubId
                        return (
                          <div
                            key={m.id}
                            className={`flex items-center justify-between gap-2 p-3 rounded-lg border text-sm ${
                              isUser ? 'border-teal-400/60 bg-teal-500/10' : 'border-border bg-background/40'
                            }`}
                          >
                            <div className="flex items-center gap-2 flex-wrap font-semibold">
                              <Badge variant="outline" className="text-[10px] border-teal-500/40 text-teal-300">
                                {prelimName}
                              </Badge>
                              <ClubCrest name={h?.name || 'Casa'} shortName={h?.short_name} size={22} />
                              <span>{h?.name}</span>
                              {m.played ? (
                                <Badge variant="secondary" className="font-black">
                                  {m.home_score} × {m.away_score}
                                </Badge>
                              ) : (
                                <span className="text-xs text-muted-foreground">vs</span>
                              )}
                              <ClubCrest name={a?.name || 'Fora'} shortName={a?.short_name} size={22} />
                              <span>{a?.name}</span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {!m.played && isUser && (
                                <Link href={`/play/${saveId}/match/${m.id}`}>
                                  <Button size="sm" className="h-7 gap-1 text-xs font-bold">
                                    <Play className="h-3 w-3" /> Jogar
                                  </Button>
                                </Link>
                              )}
                              <Badge variant="outline">{formatDateBR(m.match_date)}</Badge>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {mainContinentalMatches.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                        <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                        Fase Principal — {continentalName}
                      </div>
                      {mainContinentalMatches.map((m: any) => {
                        const h = unwrapOne(m.home_team)
                        const a = unwrapOne(m.away_team)
                        const isUser = m.home_team_id === userClubId || m.away_team_id === userClubId
                        return (
                          <div
                            key={m.id}
                            className={`flex items-center justify-between gap-2 p-3 rounded-lg border text-sm ${
                              isUser ? 'border-amber-400/60 bg-amber-500/10' : 'border-border bg-background/40'
                            }`}
                          >
                            <div className="flex items-center gap-2 flex-wrap font-semibold">
                              <Badge variant="outline" className="text-[10px]">
                                {STAGE_LABELS[m.stage] || m.stage}
                              </Badge>
                              <ClubCrest name={h?.name || 'Casa'} shortName={h?.short_name} size={22} />
                              <span>{h?.name}</span>
                              {m.played ? (
                                <Badge variant="secondary" className="font-black">
                                  {m.home_score} × {m.away_score}
                                </Badge>
                              ) : (
                                <span className="text-xs text-muted-foreground">vs</span>
                              )}
                              <ClubCrest name={a?.name || 'Fora'} shortName={a?.short_name} size={22} />
                              <span>{a?.name}</span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {!m.played && isUser && (
                                <Link href={`/play/${saveId}/match/${m.id}`}>
                                  <Button size="sm" className="h-7 gap-1 text-xs font-bold">
                                    <Play className="h-3 w-3" /> Jogar
                                  </Button>
                                </Link>
                              )}
                              <Badge variant="outline">{formatDateBR(m.match_date)}</Badge>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="secondary">
          <Card className="bg-card/40 border-sky-500/20">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Globe2 className="h-5 w-5 text-sky-400" />
                  {secondaryName} — {currentSeason}
                </CardTitle>
                <CardDescription>
                  Classificados da zona azul da liga + clubes eliminados na {prelimName}. Campeão garante vaga direta na {continentalName}!
                </CardDescription>
              </div>
              {(!secondaryMatches || secondaryMatches.length === 0) && (
                <Badge variant="outline" className="gap-1.5 border-sky-500/40 bg-sky-500/10 text-sky-300 px-3 py-1.5 text-xs font-semibold">
                  <CalendarClock className="h-3.5 w-3.5" />
                  Sorteio Automático após a {prelimName} ({formatDateBR(drawSchedule.secondaryContinentalDrawDate)})
                </Badge>
              )}
              {canAdvanceSecondary && (
                <form action={advanceCupStageAction.bind(null, saveId, secondaryCompId)}>
                  <Button type="submit" size="sm" className="font-bold gap-1.5 bg-sky-500 hover:bg-sky-400 text-black">
                    <Trophy className="h-4 w-4" /> Avançar Fase / Coroar Campeão
                  </Button>
                </form>
              )}
            </CardHeader>
            <CardContent className="space-y-2">
              {!secondaryMatches || secondaryMatches.length === 0 ? (
                <p className="text-sm text-muted-foreground py-8 text-center">
                  A <strong>{secondaryName}</strong> será sorteada automaticamente pela confederação assim que a fase preliminar da {prelimName} for concluída, recebendo os clubes eliminados!
                </p>
              ) : (
                secondaryMatches.map((m: any) => {
                  const h = unwrapOne(m.home_team)
                  const a = unwrapOne(m.away_team)
                  const isUser = m.home_team_id === userClubId || m.away_team_id === userClubId
                  return (
                    <div
                      key={m.id}
                      className={`flex items-center justify-between gap-2 p-3 rounded-lg border text-sm ${
                        isUser ? 'border-sky-400/60 bg-sky-500/10' : 'border-border bg-background/40'
                      }`}
                    >
                      <div className="flex items-center gap-2 flex-wrap font-semibold">
                        <Badge variant="outline" className="text-[10px]">
                          {STAGE_LABELS[m.stage] || m.stage}
                        </Badge>
                        <ClubCrest name={h?.name || 'Casa'} shortName={h?.short_name} size={22} />
                        <span>{h?.name}</span>
                        {m.played ? (
                          <Badge variant="secondary" className="font-black">
                            {m.home_score} × {m.away_score}
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">vs</span>
                        )}
                        <ClubCrest name={a?.name || 'Fora'} shortName={a?.short_name} size={22} />
                        <span>{a?.name}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {!m.played && isUser && (
                          <Link href={`/play/${saveId}/match/${m.id}`}>
                            <Button size="sm" className="h-7 gap-1 text-xs font-bold">
                              <Play className="h-3 w-3" /> Jogar
                            </Button>
                          </Link>
                        )}
                        <Badge variant="outline">{formatDateBR(m.match_date)}</Badge>
                      </div>
                    </div>
                  )
                })
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {userCountryCode === 'BRA' && (
          <TabsContent value="state">
            <Card className="bg-card/40 border-emerald-500/20">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <TrophyIllustration slug={stateRule.trophySlug} name={stateRule.name} className="w-12 h-12 shrink-0" />
                  <div>
                    <CardTitle>{stateRule.name} — {currentSeason}</CardTitle>
                    <CardDescription>
                      {stateRule.federation} • Sorteio automático em 01/01 (Jan–Mar)
                    </CardDescription>
                    <p className="text-[11px] text-emerald-300/90 mt-1">
                      <strong>Formato Oficial:</strong> {stateRule.format} — {stateRule.knockoutSummary}
                    </p>
                  </div>
                </div>
                {(!stateMatches || stateMatches.length === 0) && (
                  <form action={startStateChampionshipAction.bind(null, saveId)}>
                    <Button type="submit" size="sm" className="font-bold gap-1.5">
                      <Trophy className="h-4 w-4" /> Sortear Estadual
                    </Button>
                  </form>
                )}
                {canAdvanceState && (
                  <form action={advanceCupStageAction.bind(null, saveId, stateCompId)}>
                    <Button type="submit" size="sm" className="font-bold gap-1.5">
                      <Trophy className="h-4 w-4" /> Avançar Fase / Coroar Campeão
                    </Button>
                  </form>
                )}
              </CardHeader>
              <CardContent className="space-y-2">
                {!stateMatches || stateMatches.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-8 text-center">
                    O Campeonato Estadual ainda não foi sorteado nesta temporada. Clique em &quot;Sortear Estadual&quot; acima!
                  </p>
                ) : (
                  stateMatches.map((m: any) => {
                    const h = unwrapOne(m.home_team)
                    const a = unwrapOne(m.away_team)
                    const isUser = m.home_team_id === userClubId || m.away_team_id === userClubId
                    return (
                      <div
                        key={m.id}
                        className={`flex items-center justify-between gap-2 p-3 rounded-lg border text-sm ${
                          isUser ? 'border-emerald-400/60 bg-emerald-500/10' : 'border-border bg-background/40'
                        }`}
                      >
                        <div className="flex items-center gap-2 flex-wrap font-semibold">
                          <Badge variant="outline" className="text-[10px]">
                            {STAGE_LABELS[m.stage] || m.stage}
                          </Badge>
                          <ClubCrest name={h?.name || 'Casa'} shortName={h?.short_name} size={22} />
                          <span>{h?.name}</span>
                          {m.played ? (
                            <Badge variant="secondary" className="font-black">
                              {m.home_score} × {m.away_score}
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">vs</span>
                          )}
                          <ClubCrest name={a?.name || 'Fora'} shortName={a?.short_name} size={22} />
                          <span>{a?.name}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {!m.played && isUser && (
                            <Link href={`/play/${saveId}/match/${m.id}`}>
                              <Button size="sm" className="h-7 gap-1 text-xs font-bold">
                                <Play className="h-3 w-3" /> Jogar
                              </Button>
                            </Link>
                          )}
                          <Badge variant="outline">{formatDateBR(m.match_date)}</Badge>
                        </div>
                      </div>
                    )
                  })
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {[
          {
            value: 'supercup',
            title: `Supercopa Nacional — ${currentSeason}`,
            desc: 'Decisão em jogo único entre campeões nacionais (€ 2,5M ao campeão)',
            matches: superCupMatches,
            canAdv: canAdvanceSuperCup,
            compId: superCupCompId,
            drawDate: drawSchedule.superCupDrawDate,
            federation: userCountryCode === 'BRA' ? 'CBF' : userCountryCode === 'ESP' ? 'RFEF' : 'FA',
            border: 'border-sky-500/25',
            btnClass: '',
          },
          {
            value: 'intercontinental',
            title: `Copa Intercontinental da FIFA — ${currentSeason}`,
            desc: 'Antigo Mundial de Clubes anual: campeões continentais em Semifinal e Final (€ 15M)',
            matches: intercontinentalMatches,
            canAdv: canAdvanceIntercontinental,
            compId: intercontinentalCompId,
            drawDate: drawSchedule.intercontinentalDrawDate,
            federation: 'FIFA',
            border: 'border-indigo-500/25',
            btnClass: '',
          },
          {
            value: 'superworldcup',
            title: `Super Mundial de Clubes da FIFA — ${currentSeason}`,
            desc: 'O MAIOR TORNEIO DE CLUBES DA HISTÓRIA — 16 potências mundiais reais valendo € 40M e a taça suprema!',
            matches: superWorldCupMatches,
            canAdv: canAdvanceSuperWorldCup,
            compId: superWorldCupCompId,
            drawDate: drawSchedule.superWorldCupDrawDate,
            federation: 'FIFA',
            border: 'border-amber-400/50 bg-gradient-to-br from-card/60 via-card/40 to-amber-500/10',
            btnClass: 'bg-amber-500 hover:bg-amber-400 text-black',
          },
        ].map((tab) => (
          <TabsContent key={tab.value} value={tab.value}>
            <Card className={`bg-card/40 ${tab.border}`}>
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    {tab.value === 'superworldcup' && <Crown className="h-5 w-5 text-amber-400" />}
                    {tab.title}
                  </CardTitle>
                  <CardDescription>{tab.desc}</CardDescription>
                </div>
                {(!tab.matches || tab.matches.length === 0) && (
                  <Badge variant="outline" className="gap-1.5 border-amber-500/40 bg-amber-500/10 text-amber-300 px-3 py-1.5 text-xs font-semibold">
                    <CalendarClock className="h-3.5 w-3.5" />
                    Sorteio Oficial {tab.federation}: {formatDateBR(tab.drawDate)}
                  </Badge>
                )}
                {tab.canAdv && (
                  <form action={advanceCupStageAction.bind(null, saveId, tab.compId)}>
                    <Button type="submit" size="sm" className={`font-bold gap-1.5 ${tab.btnClass}`}>
                      <Trophy className="h-4 w-4" /> Avançar Fase / Coroar Campeão
                    </Button>
                  </form>
                )}
              </CardHeader>
              <CardContent className="space-y-2">
                {!tab.matches || tab.matches.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-8 text-center">
                    O sorteio oficial da <strong>{tab.federation}</strong> acontecerá automaticamente em{' '}
                    <strong className="text-amber-300">{formatDateBR(tab.drawDate)}</strong>. Continue avançando a temporada!
                  </p>
                ) : (
                  tab.matches.map((m: any) => {
                    const h = unwrapOne(m.home_team)
                    const a = unwrapOne(m.away_team)
                    const isUser = m.home_team_id === userClubId || m.away_team_id === userClubId
                    return (
                      <div
                        key={m.id}
                        className={`flex items-center justify-between gap-2 p-3 rounded-lg border text-sm ${
                          isUser ? 'border-amber-400/60 bg-amber-500/10' : 'border-border bg-background/40'
                        }`}
                      >
                        <div className="flex items-center gap-2 flex-wrap font-semibold">
                          <Badge variant="outline" className="text-[10px]">
                            {STAGE_LABELS[m.stage] || m.stage}
                          </Badge>
                          <ClubCrest name={h?.name || 'Casa'} shortName={h?.short_name} size={22} />
                          <span>{h?.name}</span>
                          {m.played ? (
                            <Badge variant="secondary" className="font-black">
                              {m.home_score} × {m.away_score}
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">vs</span>
                          )}
                          <ClubCrest name={a?.name || 'Fora'} shortName={a?.short_name} size={22} />
                          <span>{a?.name}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {!m.played && isUser && (
                            <Link href={`/play/${saveId}/match/${m.id}`}>
                              <Button size="sm" className="h-7 gap-1 text-xs font-bold">
                                <Play className="h-3 w-3" /> Jogar
                              </Button>
                            </Link>
                          )}
                          <Badge variant="outline">{formatDateBR(m.match_date)}</Badge>
                        </div>
                      </div>
                    )
                  })
                )}
              </CardContent>
            </Card>
          </TabsContent>
        ))}
      </Tabs>
    </main>
  )
}
