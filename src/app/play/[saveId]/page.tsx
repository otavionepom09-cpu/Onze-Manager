import { getCachedClientAndUser } from '@/lib/supabase/session'
import { redirect } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Calendar as CalendarIcon, Users, Euro, Shield, Forward, Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { advanceCalendar, advanceToNextMatch } from './actions'
import { ActionSubmitButton } from '@/components/layout/ActionSubmitButton'
import { ClubCrest } from '@/components/domain/ClubCrest'
import { ManagerAvatar } from '@/components/domain/ManagerAvatar'
import { getClubTheme } from '@/lib/constants/clubColors'
import { getDerbyName } from '@/lib/constants/rivalries'
import { getLeagueRuleSet } from '@/lib/constants/leagueRules'
import { getStateChampionshipRule } from '@/lib/constants/stateChampionships'
import {
  CHAMPIONS_COMP_ID,
  getOfficialDrawSchedule,
  INTERCONTINENTAL_COMP_ID,
  LIBERTADORES_COMP_ID,
  SUPER_WORLD_CUP_COMP_ID,
  SUPERCUP_COMP_ID,
} from '@/lib/game/autoDrawCompetitions'
import { ensureStateChampionshipDrawn, STATE_COMP_ID } from '@/lib/game/autoDrawState'
import {
  ClubCompetitionsViewer,
  type ClubCompTab,
  type KnockoutMatchRow,
  type StandingRow,
} from './ClubCompetitionsViewer'
import Link from 'next/link'

import { formatDateBR, formatMoneyFromEUR, getClubCurrency } from '@/lib/formatters'
import { StadiumCard } from './StadiumCard'
import { PressConferenceCard } from './PressConferenceCard'
import { ManagerOnboardingGuide } from './ManagerOnboardingGuide'
import { EarlyChampionBanner, type ClinchedTitleInfo } from './EarlyChampionBanner'
import { ShareCareerButton } from '@/components/domain/ShareCareerButton'
import { BallonDorModal } from '@/components/domain/BallonDorModal'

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

  // Garante que o Estadual brasileiro esteja automaticamente sorteado ao abrir a Visão Geral
  if (userCountryCode === 'BRA') {
    await ensureStateChampionshipDrawn(
      supabase,
      saveId,
      userClubId,
      currentSeason,
      save.current_date || `${currentSeason}-01-01`
    )
  }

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
    { data: latestAwards },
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
      .select('id, competition_id, match_date, played, stage, home_team_id, away_team_id, home_score, away_score, home_team:clubs!home_team_id(name, short_name), away_team:clubs!away_team_id(name, short_name), competitions(id, name, slug)')
      .eq('save_id', saveId)
      .eq('season_year', currentSeason)
      .in('stage', ['GROUP_STAGE', 'PRELIMINARY', 'ROUND_OF_16', 'QUARTER_FINAL', 'SEMI_FINAL', 'FINAL'])
      .order('match_date', { ascending: true }),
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
    supabase
      .from('save_season_awards')
      .select('season_year, award_type, winner_name, club_name, metric_label')
      .eq('save_id', saveId)
      .order('season_year', { ascending: false })
      .limit(10),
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
  const drawSched = getOfficialDrawSchedule(currentSeason, userCountryCode)
  const isLibCountry = ['BRA', 'ARG', 'MEX', 'USA', 'COL', 'URU', 'CHI'].includes(userCountryCode)

  const normalizedStandings: StandingRow[] = (standings || []).map((team: any) => {
    const c = unwrap(team.clubs) as any
    return {
      club_id: team.club_id,
      club_name: c?.name || 'Clube',
      short_name: c?.short_name || null,
      points: Number(team.points || 0),
      played: Number(team.played || 0),
      won: Number(team.won || 0),
      drawn: Number(team.drawn || 0),
      lost: Number(team.lost || 0),
      goals_for: Number(team.goals_for || 0),
      goals_against: Number(team.goals_against || 0),
    }
  })

  // Agrupa todos os jogos mata-mata da temporada por competição
  const knockoutByComp = new Map<string, KnockoutMatchRow[]>()
  const compMetaById = new Map<string, { name: string; slug: string }>()
  for (const m of (clubSeasonMatches || []) as any[]) {
    if (!m.competition_id) continue
    const h = unwrap(m.home_team) as any
    const a = unwrap(m.away_team) as any
    const cm = unwrap(m.competitions) as any
    if (cm) compMetaById.set(m.competition_id, { name: cm.name, slug: cm.slug || cm.name })
    const list = knockoutByComp.get(m.competition_id) || []
    list.push({
      id: m.id,
      match_date: m.match_date,
      played: Boolean(m.played),
      stage: m.stage || 'ROUND_OF_16',
      home_team_id: m.home_team_id,
      away_team_id: m.away_team_id,
      home_name: h?.name || 'Casa',
      home_short: h?.short_name || null,
      away_name: a?.name || 'Fora',
      away_short: a?.short_name || null,
      home_score: m.home_score,
      away_score: m.away_score,
    })
    knockoutByComp.set(m.competition_id, list)
  }

  const FEDERATION_MAP: Record<string, string> = {
    BRA: 'CBF',
    ESP: 'RFEF',
    ENG: 'FA',
    GER: 'DFB',
    ITA: 'FIGC',
    FRA: 'FFF',
    POR: 'FPF (Portugal)',
    NED: 'KNVB',
    ARG: 'AFA',
    MEX: 'FMF',
    USA: 'USSF / MLS',
    KSA: 'SAFF',
    JPN: 'JFA',
    COL: 'Dimayor',
    URU: 'AUF',
    CHI: 'ANFP',
  }
  const fedName = FEDERATION_MAP[userCountryCode] || 'Federação Nacional'

  const compTabs: ClubCompTab[] = []

  // 1. Liga Nacional principal
  compTabs.push({
    id: userCompId || 'league',
    kind: 'LEAGUE',
    name: leagueName,
    slug: userLeagueMeta?.slug || leagueName,
    status: userPosition ? `${userPosition}º colocado` : 'Em andamento',
  })

  // 2. Campeonato Estadual (Brasil)
  if (userCountryCode === 'BRA') {
    const ms = knockoutByComp.get(STATE_COMP_ID) || []
    compTabs.push({
      id: STATE_COMP_ID,
      kind: 'KNOCKOUT',
      name: stateRule.name,
      slug: stateRule.trophySlug,
      status: ms.length > 0 ? `${ms.length} jogos` : 'Sorteio 01/01',
      subtitle: `${stateRule.federation} • ${stateRule.format}`,
      drawDate: drawSched.stateDrawDate,
      federation: stateRule.federation,
      matches: ms,
    })
  }

  // 3. Copa Nacional (Copa do Brasil / DFB-Pokal / Coppa Italia / Copa del Rey / FA Cup...)
  if (nationalCupMeta?.id) {
    const ms = knockoutByComp.get(nationalCupMeta.id) || []
    compTabs.push({
      id: nationalCupMeta.id,
      kind: 'KNOCKOUT',
      name: nationalCupMeta.name,
      slug: nationalCupMeta.slug || nationalCupMeta.name,
      status: ms.length > 0 ? 'Chaveamento ativo' : `Sorteio ${formatDateBR(drawSched.nationalCupDrawDate).slice(0, 5)}`,
      subtitle: isLibCountry
        ? 'Mata-mata nacional • Campeão garante vaga direta na Libertadores'
        : 'Mata-mata nacional • Campeão garante vaga direta na UEFA Europa League',
      drawDate: drawSched.nationalCupDrawDate,
      federation: fedName,
      matches: ms,
    })
  }

  // 4. Supercopa Nacional (com o nome oficial de cada país!)
  {
    const superCupNames: Record<string, string> = {
      BRA: 'Supercopa do Brasil',
      ESP: 'Supercopa de España',
      ENG: 'FA Community Shield',
      ITA: 'Supercoppa Italiana',
      GER: 'DFL-Supercup',
      FRA: 'Trophée des Champions',
      POR: 'Supertaça Cândido de Oliveira',
      NED: 'Johan Cruyff Shield',
      ARG: 'Supercopa Argentina',
      MEX: 'Campeón de Campeones',
      USA: 'MLS Supercup',
      KSA: 'Saudi Super Cup',
      JPN: 'Japanese Super Cup',
      COL: 'Superliga Colombiana',
      URU: 'Supercopa Uruguaya',
      CHI: 'Supercopa de Chile',
    }
    const ms = knockoutByComp.get(SUPERCUP_COMP_ID) || []
    compTabs.push({
      id: SUPERCUP_COMP_ID,
      kind: 'KNOCKOUT',
      name: superCupNames[userCountryCode] || 'Supercopa Nacional',
      slug: userCountryCode === 'BRA' ? 'br-supercopa' : userCountryCode === 'ESP' ? 'es-supercopa' : userCountryCode === 'ENG' ? 'en-community-shield' : 'supercopa',
      status: ms.length > 0 ? 'Final definida' : `Sorteio ${formatDateBR(drawSched.superCupDrawDate).slice(0, 5)}`,
      subtitle: 'Decisão em jogo único entre o campeão da liga e o campeão da copa nacional',
      drawDate: drawSched.superCupDrawDate,
      federation: fedName,
      matches: ms,
    })
  }

  // 5. Competição Continental Principal (Libertadores / Champions League)
  {
    const mainContId = isLibCountry ? LIBERTADORES_COMP_ID : CHAMPIONS_COMP_ID
    const ms = knockoutByComp.get(mainContId) || []
    compTabs.push({
      id: mainContId,
      kind: 'KNOCKOUT',
      name: isLibCountry ? 'Copa Libertadores / Pré' : 'UEFA Champions League',
      slug: isLibCountry ? 'conmebol-libertadores' : 'uefa-champions-league',
      status: ms.length > 0 ? 'Em disputa' : `Sorteio ${formatDateBR(drawSched.prelimContinentalDrawDate).slice(0, 5)}`,
      subtitle: isLibCountry
        ? 'Pré-Libertadores + Fase Principal da América'
        : 'Play-offs + Fase Principal da Champions League',
      drawDate: drawSched.prelimContinentalDrawDate,
      federation: isLibCountry ? 'CONMEBOL' : 'UEFA',
      matches: ms,
    })
  }

  // 6. Qualquer outra copa já ativa (Sul-Americana, Europa League, Intercontinental, Super Mundial)
  for (const [cid, ms] of knockoutByComp.entries()) {
    if (compTabs.some((t) => t.id === cid)) continue
    const meta = compMetaById.get(cid)
    if (!meta) continue
    compTabs.push({
      id: cid,
      kind: 'KNOCKOUT',
      name: meta.name,
      slug: meta.slug,
      status: 'Em disputa',
      subtitle:
        cid === SUPER_WORLD_CUP_COMP_ID
          ? 'Super Mundial de Clubes da FIFA'
          : cid === INTERCONTINENTAL_COMP_ID
          ? 'Copa Intercontinental da FIFA'
          : 'Torneio Internacional',
      matches: ms,
    })
  }

  // Detector de Título Antecipado na Liga (ex: faltando rodadas, 2º colocado não pode mais alcançar!)
  // OU Final de Copa/Continental/Estadual vencida nesta temporada
  let clinchedTitle: ClinchedTitleInfo | null = null
  const tableRows = (standings || []) as any[]
  const myRankIdx = tableRows.findIndex((r) => r.club_id === userClubId)
  if (myRankIdx === 0 && tableRows.length >= 2) {
    const totalTeams = Math.max(tableRows.length, 16)
    const totalRounds = (totalTeams - 1) * 2
    const myPlayed = Number(tableRows[0].played || 0)
    const myPts = Number(tableRows[0].points || 0)
    const secondPts = Number(tableRows[1].points || 0)
    const secondPlayed = Number(tableRows[1].played || 0)
    const secondMaxPts = secondPts + Math.max(0, totalRounds - secondPlayed) * 3
    const roundsLeft = Math.max(0, totalRounds - myPlayed)
    if (myPlayed >= Math.floor(totalRounds * 0.65) && myPts > secondMaxPts) {
      clinchedTitle = {
        key: `league_${currentSeason}_${userLeagueMeta?.slug || 'liga'}`,
        competitionName: userLeagueMeta?.name || 'Campeonato Nacional',
        competitionSlug: userLeagueMeta?.slug || '',
        isEarlyTitle: roundsLeft > 0,
        roundsLeft,
        summaryLine:
          roundsLeft > 0
            ? `Matematicamente inalcançável com ${myPts} pontos (${roundsLeft} rodadas de antecedência)! A festa já começou na sua casa!`
            : `Campanha histórica com ${myPts} pontos! Título oficial eternizado na Galeria de Troféus!`,
      }
    }
  }

  // Também checa se o clube venceu alguma Final de mata-mata na temporada atual
  if (!clinchedTitle) {
    for (const m of (clubSeasonMatches || []) as any[]) {
      if (!m.played) continue
      const stg = String(m.stage || '').toUpperCase()
      if (!stg.includes('FINAL') || stg.includes('SEMI') || stg.includes('QUARTA') || stg.includes('OITAVA')) continue
      const isHome = m.home_team_id === userClubId
      const isAway = m.away_team_id === userClubId
      if (!isHome && !isAway) continue
      const myScore = isHome ? Number(m.home_score || 0) : Number(m.away_score || 0)
      const oppScore = isHome ? Number(m.away_score || 0) : Number(m.home_score || 0)
      if (myScore > oppScore) {
        const compObj = unwrap(m.competitions) as any
        clinchedTitle = {
          key: `cup_${currentSeason}_${m.id}`,
          competitionName: compObj?.name || 'Copa Oficial',
          competitionSlug: compObj?.slug || '',
          isEarlyTitle: false,
          roundsLeft: 0,
          summaryLine: `Vitória na Grande Final (${m.home_score} x ${m.away_score})! Erga a taça diante da sua torcida!`,
        }
        break
      }
    }
  }

  const upcomingDerby = nextMatch ? getDerbyName(nextHome?.name, nextAway?.name) : null
  const nextOpponentName = nextMatch
    ? nextMatch.home_team_id === userClubId
      ? nextAway?.name || null
      : nextHome?.name || null
    : null

  return (
    <main className="flex-1 overflow-auto flex flex-col bg-background/95">
        {upcomingDerby && nextMatch && (
          <div className="mx-4 sm:mx-6 mt-4 p-4 rounded-2xl border border-amber-500/55 bg-gradient-to-r from-red-950/60 via-amber-950/40 to-[#0B1220] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg shadow-amber-500/10">
            <div className="space-y-0.5">
              <div className="text-xs font-black uppercase tracking-widest text-amber-300">
                🔥 SEMANA DE CLÁSSICO: {upcomingDerby}
              </div>
              <p className="text-xs text-slate-200">
                <strong>{nextHome?.name} × {nextAway?.name}</strong> ({formatDateBR(nextMatch.match_date)}) — Estádio 98% lotado, jogo muito mais pegado, desgaste físico elevado e coletiva especial ativada!
              </p>
            </div>
            <Link href={`/play/${save.id}/match/${nextMatch.id}`} className="shrink-0">
              <Button size="sm" className="font-black bg-amber-400 hover:bg-amber-300 text-slate-950 gap-1.5">
                <Play className="h-3.5 w-3.5" /> Entrar no Clássico
              </Button>
            </Link>
          </div>
        )}
        <BallonDorModal
          saveId={saveId}
          managerName={manager.name}
          awards={(latestAwards || []) as any}
        />
        <EarlyChampionBanner
          saveId={saveId}
          clubName={clubName}
          managerName={manager.name}
          seasonYear={currentSeason}
          clinched={clinchedTitle}
        />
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
                <ShareCareerButton
                  clubName={clubName}
                  managerName={manager.name}
                  seasonYear={currentSeason}
                  position={myRankIdx >= 0 ? myRankIdx + 1 : null}
                  variant="secondary"
                />
                <div className="flex items-center gap-2 bg-black/30 backdrop-blur-md border border-white/10 text-white px-4 py-2 rounded-full font-medium shadow-xl">
                  <CalendarIcon className="h-4 w-4 text-primary" />
                  {formatDateBR(save.current_date)}
                </div>
                <form
                  action={advanceCalendar.bind(null, save.id)}
                  title="Gestão diária no CT: +3% físico, +1% moral e eventos exclusivos de treino/marketing (perdidos ao pular direto para o jogo)"
                >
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

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7 items-start">
            {/* Centro Interativo de Competições do Clube (Liga + Copa + Supercopa + Estadual + Continental direto na Visão Geral!) */}
            <div className="lg:col-span-4">
              <ClubCompetitionsViewer
                saveId={saveId}
                clubName={clubName}
                userClubId={userClubId}
                currentSeason={currentSeason}
                tabs={compTabs}
                standings={normalizedStandings}
                leagueRules={leagueRules}
              />
            </div>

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

                <PressConferenceCard
                  saveId={save.id}
                  derbyName={upcomingDerby}
                  nextOpponentName={nextOpponentName}
                />

              </CardContent>
            </Card>
          </div>
        </div>
      </main>
  )
}
