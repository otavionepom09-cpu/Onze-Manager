import { getCachedClientAndUser } from '@/lib/supabase/session'
import { redirect } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Trophy, Calendar as CalendarIcon, Users, Euro, Shield, Forward, Play, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { advanceCalendar, advanceToNextMatch } from './actions'
import { ActionSubmitButton } from '@/components/layout/ActionSubmitButton'
import { ClubCrest } from '@/components/domain/ClubCrest'
import { TrophyIllustration } from '@/components/domain/TrophyIllustration'
import { ManagerAvatar } from '@/components/domain/ManagerAvatar'
import { getClubTheme } from '@/lib/constants/clubColors'
import { getLeagueRuleSet, getZoneForPosition } from '@/lib/constants/leagueRules'
import { getStateChampionshipRule } from '@/lib/constants/stateChampionships'
import Link from 'next/link'

import { formatDateBR, formatMoneyFromEUR, getClubCurrency } from '@/lib/formatters'
import { StadiumCard } from './StadiumCard'
import { PressConferenceCard } from './PressConferenceCard'
import { ManagerOnboardingGuide } from './ManagerOnboardingGuide'

function unwrap<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? val[0] || null : val
}

export default async function DashboardPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params
  const { supabase, user } = await getCachedClientAndUser()
  if (!user) redirect('/saves')

  // Fetch save info & Manager (isolated to current user)
  const { data: save } = await supabase
    .from('saves')
    .select(`
      id,
      name,
      current_date,
      current_season,
      managers(id, name, avatar_key, club_id, clubs(country_id, state_code, default_competition_id, countries(code), league:competitions!default_competition_id(id, name, slug, tier)))
    `)
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save || !save.managers || save.managers.length === 0) {
    redirect('/saves')
  }

  const manager: any = save.managers[0]
  const userClubId = manager.club_id
  const userClubInfo = unwrap(manager.clubs) as any
  const userCompId = userClubInfo?.default_competition_id
  const userCountryId = userClubInfo?.country_id
  const userCountryCode = unwrap(userClubInfo?.countries)?.code || 'BRA'
  const userStateCode = userClubInfo?.state_code || 'SP'
  const userLeagueMeta = unwrap(userClubInfo?.league) as any
  const userCurrency = getClubCurrency(userCountryCode)
  const currentSeason = save.current_season || 2026
  const stateRule = getStateChampionshipRule(userStateCode)

  // Executa todas as consultas do dashboard em PARALELO e filtra a tabela pela liga do clube!
  const standingsQuery = supabase
    .from('save_competition_teams')
    .select('club_id, points, played, won, drawn, lost, goals_for, goals_against, clubs(name, short_name)')
    .eq('save_id', saveId)
    .eq('season_year', currentSeason)
    .order('points', { ascending: false })
    .order('won', { ascending: false })
    .order('goals_for', { ascending: false })
    .limit(24)

  if (userCompId) {
    standingsQuery.eq('competition_id', userCompId)
  }

  const [
    { data: clubData },
    { data: squad },
    { data: standings },
    { data: nextMatch },
    { data: lastMatch },
    { data: clubSeasonMatches },
    { data: nationalCupMeta },
  ] = await Promise.all([
    supabase
      .from('save_clubs')
      .select('finance_balance, stadium_capacity, clubs(name, short_name, stadium_name)')
      .eq('save_id', saveId)
      .eq('club_id', userClubId)
      .single(),
    supabase
      .from('save_players')
      .select('current_overall, players(overall)')
      .eq('save_id', saveId)
      .eq('club_id', userClubId),
    standingsQuery,
    supabase
      .from('save_matches')
      .select('id, match_date, home_team_id, away_team_id, home_team:clubs!home_team_id(name), away_team:clubs!away_team_id(name)')
      .eq('save_id', saveId)
      .or(`home_team_id.eq.${userClubId},away_team_id.eq.${userClubId}`)
      .eq('played', false)
      .order('match_date', { ascending: true })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('save_matches')
      .select('id, match_date, home_team_id, away_team_id, home_score, away_score, events, match_report, home_team:clubs!home_team_id(name), away_team:clubs!away_team_id(name)')
      .eq('save_id', saveId)
      .or(`home_team_id.eq.${userClubId},away_team_id.eq.${userClubId}`)
      .eq('played', true)
      .order('match_date', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('save_matches')
      .select('competition_id, stage, played, competitions(id, name, slug)')
      .eq('save_id', saveId)
      .eq('season_year', currentSeason)
      .or(`home_team_id.eq.${userClubId},away_team_id.eq.${userClubId}`),
    userCountryId
      ? supabase
          .from('competitions')
          .select('id, name, slug')
          .eq('country_id', userCountryId)
          .eq('type', 'CUP')
          .eq('scope', 'NATIONAL')
          .order('reputation', { ascending: false })
          .limit(1)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ])

  const clubMeta = unwrap(clubData?.clubs)
  const clubName = clubMeta?.name || 'Clube Desconhecido'
  const clubTheme = getClubTheme(clubName)
  const financeBalance = clubData?.finance_balance || 0
  const stadiumCapacity = clubData?.stadium_capacity || 10000
  const stadiumName = clubMeta?.stadium_name || 'Estádio'
  const lastHome = unwrap(lastMatch?.home_team)
  const lastAway = unwrap(lastMatch?.away_team)
  const nextHome = unwrap(nextMatch?.home_team)
  const nextAway = unwrap(nextMatch?.away_team)
  const players = squad || []

  // Calculate team average overall
  const squadOverall = players.length > 0 
    ? Math.round(players.reduce((acc: number, sp: any) => acc + (sp.current_overall ?? sp.players.overall), 0) / players.length)
    : 0

  const totalStandingsTeams = (standings || []).length || 20
  const leagueName = userLeagueMeta?.name || 'Liga Nacional'
  const leagueRules = getLeagueRuleSet(
    leagueName,
    userCountryCode,
    userLeagueMeta?.tier,
    totalStandingsTeams
  )
  const userPositionIdx = (standings || []).findIndex((t) => t.club_id === userClubId)
  const userPosition = userPositionIdx >= 0 ? userPositionIdx + 1 : null

  // Mapeia TODAS as competições que o clube do usuário disputa na temporada
  const activeCompsMap = new Map<
    string,
    { id: string; name: string; slug: string; status: string; href: string }
  >()

  // 1. Liga Nacional principal
  activeCompsMap.set(userCompId || 'league', {
    id: userCompId || 'league',
    name: leagueName,
    slug: userLeagueMeta?.slug || leagueName,
    status: userPosition ? `${userPosition}º colocado` : 'Em andamento',
    href: `/play/${saveId}/competitions`,
  })

  // 2. Campeonato Estadual (para clubes brasileiros)
  const stateCompId = '99999999-9999-4999-a999-000000000003'
  if (userCountryCode === 'BRA') {
    const stateMatchCount = (clubSeasonMatches || []).filter((m: any) => m.competition_id === stateCompId).length
    activeCompsMap.set(stateCompId, {
      id: stateCompId,
      name: stateRule.name,
      slug: stateRule.trophySlug,
      status: stateMatchCount > 0 ? 'Chaveamento ativo' : 'Jan–Mar',
      href: `/play/${saveId}/competitions`,
    })
  }

  // 3. Copa Nacional (Copa do Brasil / Copa del Rey / FA Cup)
  if (nationalCupMeta?.id) {
    const cupMatchCount = (clubSeasonMatches || []).filter((m: any) => m.competition_id === nationalCupMeta.id).length
    activeCompsMap.set(nationalCupMeta.id, {
      id: nationalCupMeta.id,
      name: nationalCupMeta.name,
      slug: nationalCupMeta.slug || nationalCupMeta.name,
      status: cupMatchCount > 0 ? 'Em disputa' : 'Disponível p/ sorteio',
      href: `/play/${saveId}/competitions`,
    })
  }

  // 4. Todas as outras competições em que o clube já tem jogos nesta temporada (Libertadores, Pré, Sul-Americana, Champions, Supercopa, Intercontinental, Super Mundial)
  const STAGE_NAMES: Record<string, string> = {
    PRELIMINARY: 'Fase Preliminar',
    ROUND_OF_16: 'Oitavas de Final',
    QUARTER_FINAL: 'Quartas de Final',
    SEMI_FINAL: 'Semifinal',
    FINAL: 'FINAL',
  }
  for (const m of (clubSeasonMatches || []) as any[]) {
    if (!m.competition_id || activeCompsMap.has(m.competition_id)) continue
    const cMeta = unwrap(m.competitions) as any
    if (!cMeta) continue
    activeCompsMap.set(m.competition_id, {
      id: m.competition_id,
      name: cMeta.name,
      slug: cMeta.slug || cMeta.name,
      status: STAGE_NAMES[m.stage] || 'Em disputa',
      href: `/play/${saveId}/competitions`,
    })
  }

  // 5. Mostra também o principal torneio continental do país como atalho se ainda não sorteado
  const mainContId =
    userCountryCode === 'BRA'
      ? '99999999-9999-4999-a999-000000000001'
      : '99999999-9999-4999-a999-000000000002'
  if (!activeCompsMap.has(mainContId) && (userLeagueMeta?.tier || 1) === 1) {
    activeCompsMap.set(mainContId, {
      id: mainContId,
      name: userCountryCode === 'BRA' ? 'Copa Libertadores / Pré' : 'UEFA Champions League',
      slug: userCountryCode === 'BRA' ? 'conmebol-libertadores' : 'uefa-champions-league',
      status: 'Pronto p/ sorteio',
      href: `/play/${saveId}/competitions`,
    })
  }

  const clubCompetitions = Array.from(activeCompsMap.values())

  return (
    <main className="flex-1 overflow-auto flex flex-col bg-background/95">
        {/* Hero Header com as Cores Oficiais do Clube */}
        <header className="relative w-full min-h-[12rem] sm:min-h-[14rem] overflow-hidden shrink-0 border-b border-white/10 flex flex-col justify-end">
          <div className="absolute inset-0" style={{ background: clubTheme.bannerGradient }} />
          <div className="absolute bottom-0 inset-x-0 h-1 z-20" style={{ background: clubTheme.stripeCss }} />
          <div className="absolute inset-0 bg-[url('/noise.png')] opacity-20 mix-blend-overlay" />
          
          <div className="relative flex flex-col justify-end p-4 sm:p-6 md:p-8 z-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="animate-in fade-in slide-in-from-left-4 duration-700 flex items-center gap-4">
                <ClubCrest name={clubName} shortName={clubMeta?.short_name} size={64} />
                <ManagerAvatar
                  avatarKey={manager.avatar_key}
                  size={56}
                  className="ring-2 ring-white/40 shadow-xl hidden sm:block"
                />
                <div>
                  <h1 className="text-3xl md:text-5xl font-extrabold text-white drop-shadow-md tracking-tight">
                    {clubName}
                  </h1>
                  <p className="text-primary-foreground/80 mt-1 flex items-center gap-2 font-medium">
                    <Users className="h-4 w-4" />
                    Treinador: {manager.name}
                  </p>
                </div>
              </div>
              
              <div className="flex flex-wrap items-center gap-2.5 animate-in fade-in slide-in-from-right-4 duration-700">
                <div className="flex items-center gap-2 bg-black/30 backdrop-blur-md border border-white/10 text-white px-4 py-2 rounded-full font-medium shadow-xl">
                  <CalendarIcon className="h-4 w-4 text-primary" />
                  {formatDateBR(save.current_date)}
                </div>
                <form action={advanceCalendar.bind(null, save.id)}>
                  <ActionSubmitButton loadingText="Avançando..." variant="secondary" size="lg" className="gap-2 font-bold">
                    +1 Dia
                  </ActionSubmitButton>
                </form>
                {nextMatch ? (
                  <Link href={`/play/${save.id}/match/${nextMatch.id}`}>
                    <Button size="lg" className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90 font-bold shadow-[0_0_15px_rgba(34,197,94,0.4)] transition-all hover:scale-105 active:scale-95">
                      <Play className="h-4 w-4" />
                      Jogar Partida
                    </Button>
                  </Link>
                ) : null}
                <form action={advanceToNextMatch.bind(null, save.id)}>
                  <ActionSubmitButton loadingText="Simulando..." variant="outline" size="lg" className="gap-2 font-bold bg-black/25 border-white/15 text-white hover:bg-white/10">
                    Simular Rápido
                    <Forward className="h-4 w-4" />
                  </ActionSubmitButton>
                </form>
              </div>
            </div>
          </div>
        </header>

        {/* Dashboard Content */}
        <div className="p-6 md:p-8 space-y-8 flex-1 animate-in fade-in slide-in-from-bottom-8 duration-700 delay-150 fill-mode-both">
          <ManagerOnboardingGuide saveId={saveId} />

          {/* Main KPI Cards */}
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            <Card className="bg-card/40 backdrop-blur-md border-white/5 shadow-xl hover:shadow-primary/5 transition-all duration-300 hover:-translate-y-1 group">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground group-hover:text-primary transition-colors">Força do Elenco</CardTitle>
                <div className="p-2 bg-primary/10 rounded-full group-hover:bg-primary/20 transition-colors">
                  <Shield className="h-4 w-4 text-primary" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-black tracking-tight">{squadOverall}</div>
                <p className="text-xs text-muted-foreground mt-1">Média geral de {players.length} jogadores</p>
              </CardContent>
            </Card>
            
            <Card className="bg-card/40 backdrop-blur-md border-white/5 shadow-xl hover:shadow-primary/5 transition-all duration-300 hover:-translate-y-1 group">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground group-hover:text-primary transition-colors">Finanças</CardTitle>
                <div className="p-2 bg-primary/10 rounded-full group-hover:bg-primary/20 transition-colors">
                  <Euro className="h-4 w-4 text-primary" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-black tracking-tight text-primary">{formatMoneyFromEUR(financeBalance, userCurrency)}</div>
                <p className="text-xs text-muted-foreground mt-1">Orçamento disponível para mercado</p>
              </CardContent>
            </Card>

            <div className="hover:-translate-y-1 transition-all duration-300">
              <StadiumCard 
                saveId={saveId} 
                capacity={stadiumCapacity} 
                stadiumName={stadiumName}
                currency={userCurrency}
              />
            </div>
          </div>

          {/* Competições em que o seu clube está participando */}
          <Card className="bg-card/40 backdrop-blur-md border-white/5 shadow-xl">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-primary" />
                  Competições do {clubName} ({currentSeason})
                </CardTitle>
                <CardDescription className="text-xs">
                  Acesso rápido aos torneios que seu clube disputa nesta temporada
                </CardDescription>
              </div>
              <Link href={`/play/${saveId}/competitions`}>
                <Button variant="ghost" size="sm" className="gap-1 text-xs text-primary font-bold">
                  Ver todas as ligas e artilharia <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {clubCompetitions.map((c) => (
                  <Link
                    key={c.id}
                    href={c.href}
                    className="flex items-center gap-3 p-3 rounded-xl border border-border/70 bg-background/50 hover:border-primary/50 hover:bg-primary/5 transition-all"
                  >
                    <TrophyIllustration slug={c.slug} name={c.name} className="w-11 h-11 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-bold text-xs sm:text-sm truncate">{c.name}</div>
                      <Badge variant="outline" className="mt-1 text-[10px] py-0 px-1.5 text-primary border-primary/40">
                        {c.status}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
            {/* Classification Table — idêntica à de Competições com zonas coloridas e legenda oficial */}
            <Card className="lg:col-span-4 bg-card/40 border-border">
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
                <div>
                  <CardTitle className="text-lg">Classificação — {leagueName}</CardTitle>
                  <CardDescription className="text-xs">
                    Temporada {currentSeason} • Zonas oficiais
                  </CardDescription>
                </div>
                <Link href={`/play/${saveId}/competitions`}>
                  <Button variant="outline" size="sm" className="text-xs h-8">
                    Detalhes
                  </Button>
                </Link>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="relative w-full overflow-auto">
                  <table className="w-full caption-bottom text-sm">
                    <thead className="[&_tr]:border-b">
                      <tr className="border-b border-border text-muted-foreground">
                        <th className="h-10 px-2.5 text-left w-14">#</th>
                        <th className="h-10 px-2.5 text-left">Clube</th>
                        <th className="h-10 px-2 text-center hidden sm:table-cell">Zona</th>
                        <th className="h-10 px-2 text-center">Pts</th>
                        <th className="h-10 px-2 text-center">J</th>
                        <th className="h-10 px-2 text-center">V</th>
                        <th className="h-10 px-2 text-center">E</th>
                        <th className="h-10 px-2 text-center">D</th>
                        <th className="h-10 px-2 text-center">SG</th>
                      </tr>
                    </thead>
                    <tbody className="[&_tr:last-child]:border-0">
                      {standings?.map((team: any, idx: number) => {
                        const pos = idx + 1
                        const club = unwrap(team.clubs) as any
                        const zone = getZoneForPosition(pos, totalStandingsTeams, leagueRules)
                        const isUser = team.club_id === userClubId
                        return (
                          <tr
                            key={team.club_id}
                            className={`border-b border-border/50 transition-colors ${
                              isUser ? 'bg-primary/15 font-bold' : zone ? zone.rowClass : ''
                            }`}
                          >
                            <td className="p-0">
                              <div className="flex items-center gap-2 py-2.5 pr-1">
                                <span
                                  className={`w-1.5 h-6 rounded-r-full shrink-0 ${
                                    zone ? zone.barClass : 'bg-transparent'
                                  }`}
                                  title={zone?.label || 'Permanência'}
                                />
                                <span className="font-bold tabular-nums text-xs">{pos}º</span>
                              </div>
                            </td>
                            <td className="p-2.5">
                              <div className="flex items-center gap-2">
                                <ClubCrest name={club?.name || 'Clube'} shortName={club?.short_name} size={22} />
                                <span className="truncate">{club?.name}</span>
                              </div>
                            </td>
                            <td className="p-2 text-center hidden sm:table-cell">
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
                            <td className="p-2 text-center font-bold text-primary">{team.points}</td>
                            <td className="p-2 text-center">{team.played}</td>
                            <td className="p-2 text-center">{team.won}</td>
                            <td className="p-2 text-center">{team.drawn}</td>
                            <td className="p-2 text-center">{team.lost}</td>
                            <td className="p-2 text-center">{team.goals_for - team.goals_against}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Legenda Oficial Compacta */}
                <div className="p-3 rounded-xl border border-border/70 bg-background/50 flex flex-wrap gap-3 text-[11px]">
                  {leagueRules.zones.map((z) => {
                    const rangeLabel =
                      z.from < 0
                        ? `${Math.max(1, totalStandingsTeams + z.from + 1)}º–${totalStandingsTeams}º`
                        : z.from === z.to
                        ? `${z.from}º`
                        : `${z.from}º–${z.to}º`
                    return (
                      <div key={z.id} className="flex items-center gap-1.5">
                        <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${z.dotClass}`} />
                        <span className="font-semibold text-foreground">{rangeLabel}:</span>
                        <span className="text-muted-foreground">{z.label}</span>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Matches Context */}
            <Card className="lg:col-span-3">
              <CardHeader>
                <CardTitle>Agenda</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                
                {lastMatch && (
                  <div className="animate-in fade-in slide-in-from-right-8 duration-700 delay-500 fill-mode-both">
                    <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
                      Última Partida
                    </h3>
                    <div className="flex flex-col items-center justify-center p-6 border border-white/5 rounded-xl bg-card/40 backdrop-blur-md shadow-xl hover:shadow-primary/5 transition-all">
                      <div className="text-xs font-medium text-muted-foreground mb-4 uppercase tracking-wider">{formatDateBR(lastMatch.match_date)}</div>
                      <div className="flex items-center gap-4 w-full justify-center">
                        <span className={`font-bold text-lg ${lastMatch.home_team_id === userClubId ? 'text-primary' : 'text-foreground/80'}`}>{lastHome?.name}</span>
                        <span className="text-2xl font-black px-4 py-2 bg-background/80 border border-white/10 rounded-lg shadow-inner">{lastMatch.home_score}</span>
                        <span className="text-xs text-muted-foreground font-bold">X</span>
                        <span className="text-2xl font-black px-4 py-2 bg-background/80 border border-white/10 rounded-lg shadow-inner">{lastMatch.away_score}</span>
                        <span className={`font-bold text-lg ${lastMatch.away_team_id === userClubId ? 'text-primary' : 'text-foreground/80'}`}>{lastAway?.name}</span>
                      </div>
                      {lastMatch.events && lastMatch.events.length > 0 && (
                        <div className="mt-6 pt-4 border-t border-white/5 w-full text-xs text-muted-foreground/80 space-y-1.5 text-center">
                          {lastMatch.events.filter((e: any) => e.type === 'GOAL').map((e: any, idx: number) => (
                            <div key={idx} className="flex items-center justify-center gap-1.5">
                              <span className="text-primary text-[10px]">⚽</span> {e.player_name} <span className="opacity-50">({e.minute}&apos;)</span>
                            </div>
                          ))}
                        </div>
                      )}
                      {lastMatch.match_report?.homeStats && (
                        <div className="mt-4 pt-3 border-t border-white/5 w-full text-[11px] text-muted-foreground space-y-1">
                          <div className="flex justify-between">
                            <span>{lastMatch.match_report.homeStats.possession}%</span>
                            <span>Posse de bola</span>
                            <span>{lastMatch.match_report.awayStats.possession}%</span>
                          </div>
                          <div className="flex justify-between">
                            <span>{lastMatch.match_report.homeStats.shots} ({lastMatch.match_report.homeStats.shotsOnTarget})</span>
                            <span>Finalizações (Alvo)</span>
                            <span>{lastMatch.match_report.awayStats.shots} ({lastMatch.match_report.awayStats.shotsOnTarget})</span>
                          </div>
                          {lastMatch.match_report.mvp && (
                            <div className="pt-2 text-center text-primary font-semibold">
                              MVP: {lastMatch.match_report.mvp.name} ({lastMatch.match_report.mvp.rating})
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div>
                  <h3 className="text-sm font-medium text-muted-foreground mb-3">Próxima Partida</h3>
                  {nextMatch ? (
                    <div className="flex flex-col items-center justify-center p-6 border-2 border-primary/20 rounded-lg bg-primary/5 space-y-4">
                      <div className="text-xs font-semibold uppercase tracking-wider text-primary">
                        {formatDateBR(nextMatch.match_date)}
                      </div>
                      <div className="flex items-center gap-3 w-full justify-center text-base">
                        <div className="flex items-center gap-2">
                          <ClubCrest name={nextHome?.name || 'Casa'} size={32} />
                          <span className={`font-bold ${nextMatch.home_team_id === userClubId ? 'text-primary' : ''}`}>{nextHome?.name}</span>
                        </div>
                        <span className="text-muted-foreground text-xs font-bold">VS</span>
                        <div className="flex items-center gap-2">
                          <span className={`font-bold ${nextMatch.away_team_id === userClubId ? 'text-primary' : ''}`}>{nextAway?.name}</span>
                          <ClubCrest name={nextAway?.name || 'Fora'} size={32} />
                        </div>
                      </div>
                      <Link href={`/play/${save.id}/match/${nextMatch.id}`} className="w-full">
                        <Button className="w-full gap-2 font-bold">
                          <Play className="h-4 w-4" />
                          Ir para Dia de Jogo (Ao Vivo)
                        </Button>
                      </Link>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-8 text-center border-2 border-dashed rounded-lg">
                      <h3 className="font-bold text-lg mb-1">Nenhum jogo agendado</h3>
                      <p className="text-sm text-muted-foreground">
                        A temporada ainda não começou ou terminou.
                      </p>
                    </div>
                  )}
                </div>

                <PressConferenceCard saveId={save.id} />

              </CardContent>
            </Card>
          </div>
        </div>
      </main>
  )
}
