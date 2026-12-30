import { getCachedClientAndUser } from '@/lib/supabase/session'
import { redirect } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { History, Shield, Sparkles, TrendingDown, TrendingUp, Trophy } from 'lucide-react'
import { ClubCrest } from '@/components/domain/ClubCrest'
import { computeDynamicManagerEvolution } from '@/lib/game/managerEvolution'

function unwrap<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? val[0] || null : val
}

interface ClubCareerRow {
  clubName: string
  isCurrent: boolean
  seasons: Set<number>
  played: number
  won: number
  drawn: number
  lost: number
  gf: number
  ga: number
  titles: number
}

export default async function HistoryPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params
  const { supabase, user } = await getCachedClientAndUser()
  if (!user) redirect('/saves')

  const { data: save } = await supabase
    .from('saves')
    .select('id, current_season, managers!inner(club_id, name, reputation, age, experience_level, avatar_key, appearance_config, clubs(name))')
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save || !save.managers || save.managers.length === 0) {
    redirect('/saves')
  }

  const manager: any = save.managers[0]
  const userClubId = manager.club_id
  const currentClubName = unwrap(manager.clubs)?.name || 'Clube Atual'
  const currentSeason = save.current_season || 2026

  const [
    { data: history },
    { data: playedMatches },
    { data: transferLedger },
    { data: squadData },
    { data: clubFin },
    { data: careerNews },
  ] = await Promise.all([
    supabase
      .from('manager_career_history')
      .select('*')
      .eq('save_id', saveId)
      .order('season_year', { ascending: false }),
    supabase
      .from('save_matches')
      .select('season_year, stage, home_team_id, away_team_id, home_score, away_score, home_team:clubs!home_team_id(name), away_team:clubs!away_team_id(name)')
      .eq('save_id', saveId)
      .eq('played', true)
      .or(`home_team_id.eq.${userClubId},away_team_id.eq.${userClubId}`),
    supabase
      .from('save_finances_ledger')
      .select('amount, description')
      .eq('save_id', saveId)
      .eq('club_id', userClubId)
      .eq('category', 'TRANSFERS'),
    supabase
      .from('save_players')
      .select('morale, squad_status, players(age)')
      .eq('save_id', saveId)
      .eq('club_id', userClubId),
    supabase
      .from('save_clubs')
      .select('finance_balance')
      .eq('save_id', saveId)
      .eq('club_id', userClubId)
      .maybeSingle(),
    supabase
      .from('save_news_events')
      .select('title')
      .eq('save_id', saveId)
      .in('category', ['CAREER', 'BOARD'])
      .limit(120),
  ])

  // 1. Calcula retrospecto da temporada atual no clube atual + Head-to-Head + Finais + Clean Sheets
  let curW = 0, curD = 0, curL = 0, curGF = 0, curGA = 0
  let cleanSheets = 0, finalsWon = 0, finalsLost = 0
  const h2h = new Map<string, { name: string; w: number; d: number; l: number; gf: number; ga: number }>()

  for (const m of (playedMatches || []) as any[]) {
    const isHome = m.home_team_id === userClubId
    const myGoals = Number(isHome ? m.home_score : m.away_score) || 0
    const oppGoals = Number(isHome ? m.away_score : m.home_score) || 0
    const oppObj = isHome ? unwrap(m.away_team) : unwrap(m.home_team)
    const oppId = isHome ? m.away_team_id : m.home_team_id
    const oppName = oppObj?.name || 'Adversário'
    curGF += myGoals
    curGA += oppGoals
    if (oppGoals === 0) cleanSheets++
    const rec = h2h.get(oppId) || { name: oppName, w: 0, d: 0, l: 0, gf: 0, ga: 0 }
    rec.gf += myGoals
    rec.ga += oppGoals
    if (myGoals > oppGoals) {
      curW++
      rec.w++
      if (m.stage === 'FINAL') finalsWon++
    } else if (myGoals === oppGoals) {
      curD++
      rec.d++
    } else {
      curL++
      rec.l++
      if (m.stage === 'FINAL') finalsLost++
    }
    h2h.set(oppId, rec)
  }

  // 2. Consolida histórico CLUBE POR CLUBE (passagens anteriores + clube atual)
  const byClub = new Map<string, ClubCareerRow>()

  for (const h of (history || []) as any[]) {
    const cName = h.club_name || 'Clube Anterior'
    const row = byClub.get(cName) || {
      clubName: cName,
      isCurrent: cName === currentClubName,
      seasons: new Set<number>(),
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      titles: 0,
    }
    if (h.season_year) row.seasons.add(Number(h.season_year))
    const w = Number(h.won || 0)
    const d = Number(h.drawn || 0)
    const l = Number(h.lost || 0)
    row.won += w
    row.drawn += d
    row.lost += l
    row.played += Number(h.played || w + d + l)
    row.gf += Number(h.goals_for || 0)
    row.ga += Number(h.goals_against || 0)
    if (h.final_position === 1) row.titles += 1
    byClub.set(cName, row)
  }

  // Garante o clube atual com os jogos disputados na temporada corrente
  const currentRow = byClub.get(currentClubName) || {
    clubName: currentClubName,
    isCurrent: true,
    seasons: new Set<number>([currentSeason]),
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    gf: 0,
    ga: 0,
    titles: 0,
  }
  currentRow.isCurrent = true
  currentRow.seasons.add(currentSeason)
  if (!currentRow.played && (curW + curD + curL) > 0) {
    currentRow.won += curW
    currentRow.drawn += curD
    currentRow.lost += curL
    currentRow.played += curW + curD + curL
    currentRow.gf += curGF
    currentRow.ga += curGA
  }
  byClub.set(currentClubName, currentRow)

  const clubRows = Array.from(byClub.values()).sort((a, b) => (b.isCurrent ? 1 : 0) - (a.isCurrent ? 1 : 0))

  // 3. Soma GERAL da carreira (todos os clubes somados!)
  const totalW = clubRows.reduce((s, r) => s + r.won, 0)
  const totalD = clubRows.reduce((s, r) => s + r.drawn, 0)
  const totalL = clubRows.reduce((s, r) => s + r.lost, 0)
  const totalGames = totalW + totalD + totalL
  const totalGF = clubRows.reduce((s, r) => s + r.gf, 0)
  const totalGA = clubRows.reduce((s, r) => s + r.ga, 0)
  const totalTitles = clubRows.reduce((s, r) => s + r.titles, 0)
  const totalWinRate = totalGames > 0 ? Math.round(((totalW * 3 + totalD) / (totalGames * 3)) * 100) : 0

  const h2hList = Array.from(h2h.values()).sort((a, b) => (b.w + b.d + b.l) - (a.w + a.d + a.l)).slice(0, 12)

  // 4. Evolução Dinâmica do DNA do Treinador (T, G, B, N)
  const buys = (transferLedger || []).filter((r: any) => Number(r.amount || 0) < 0).length
  const sales = (transferLedger || []).filter((r: any) => Number(r.amount || 0) > 0).length
  const bosmanFree = (transferLedger || []).filter((r: any) =>
    String(r.description || '').toLowerCase().includes('bosman')
  ).length
  const squadList = (squadData || []) as any[]
  const avgMorale =
    squadList.length > 0
      ? Math.round(squadList.reduce((acc, p) => acc + Number(p.morale ?? 80), 0) / squadList.length)
      : 80
  const youthStarters = squadList.filter((p) => {
    const pl = unwrap(p.players) as any
    return p.squad_status === 'STARTING' && Number(pl?.age || 25) <= 21
  }).length
  const newsTitles = (careerNews || []).map((n: any) => String(n.title || '').toLowerCase())
  const promisesKept = newsTitles.filter((t) => t.includes('promessa cumprida')).length
  const promisesBroken = newsTitles.filter((t) => t.includes('promessa quebrada')).length
  const lockerMeetings = newsTitles.filter((t) => t.includes('vestiário') || t.includes('blinda')).length
  const youthPromotions = newsTitles.filter((t) => t.includes('promovido') || t.includes('destaque no ct')).length

  const evolution = computeDynamicManagerEvolution({
    avatarKey: manager.avatar_key,
    appearanceConfig: manager.appearance_config,
    wins: totalW,
    draws: totalD,
    losses: totalL,
    cleanSheets,
    finalsWon,
    finalsLost,
    titles: totalTitles + finalsWon,
    buys,
    sales,
    bosmanFree,
    clubBalanceEur: Number(clubFin?.finance_balance || 0),
    avgMorale,
    youthStarters,
    youthPromotions,
    promisesKept,
    promisesBroken,
    lockerMeetings,
  })

  const dnaItems = [
    {
      code: 'T',
      label: 'Tática & Leitura de Jogo',
      val: evolution.current.tat,
      base: evolution.base.tat,
      delta: evolution.delta.tat,
      hint: `${totalW}V / ${totalL}D • ${finalsWon} final(is) vencida(s), ${finalsLost} perdida(s)`,
      barClass: 'bg-emerald-500',
    },
    {
      code: 'G',
      label: 'Gestão de Vestiário',
      val: evolution.current.ges,
      base: evolution.base.ges,
      delta: evolution.delta.ges,
      hint: `Moral média ${avgMorale}% • ${promisesKept} promessa(s) cumprida(s)`,
      barClass: 'bg-sky-500',
    },
    {
      code: 'B',
      label: 'Base & Formação de Joias',
      val: evolution.current.bas,
      base: evolution.base.bas,
      delta: evolution.delta.bas,
      hint: `${youthStarters} titular(es) Sub-21 • ${youthPromotions} evolução(ões) na base`,
      barClass: 'bg-violet-500',
    },
    {
      code: 'N',
      label: 'Negociação & Mercado',
      val: evolution.current.neg,
      base: evolution.base.neg,
      delta: evolution.delta.neg,
      hint: `${buys} compra(s) • ${sales} venda(s) • ${bosmanFree} Lei Bosman`,
      barClass: 'bg-amber-400',
    },
  ]

  return (
    <main className="flex-1 overflow-auto flex flex-col p-6 space-y-6">
      <div>
        <h2 className="text-3xl font-extrabold tracking-tight flex items-center gap-2">
          <History className="h-7 w-7 text-primary" />
          Histórico &amp; Evolução do Treinador
        </h2>
        <p className="text-muted-foreground mt-1">
          Trajetória geral, evolução dinâmica do DNA de comando e retrospecto clube por clube de {manager.name}.
        </p>
      </div>

      {/* Evolução Dinâmica do DNA do Treinador (T, G, B, N) */}
      <Card className="bg-gradient-to-br from-card/70 via-card/50 to-primary/10 border-primary/30 shadow-xl">
        <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              Filosofia &amp; DNA de Comando (Evolução Dinâmica)
            </CardTitle>
            <CardDescription className="text-xs mt-0.5">
              Estilo inicial: <strong className="text-foreground">{evolution.archetypeLabel}</strong> • Seus atributos sobem ou caem conforme vitórias, derrotas, finais, títulos, vestiário, base e mercado!
            </CardDescription>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Badge variant="outline" className="border-amber-400/50 text-amber-300 font-bold text-xs px-2.5 py-1">
              {evolution.rankTitle}
            </Badge>
            <Badge className="bg-primary text-primary-foreground font-black text-sm px-3 py-1">
              OVR {evolution.overall}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          {dnaItems.map((item) => (
            <div key={item.code} className="p-3.5 rounded-xl border border-white/10 bg-background/50 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-md bg-white/10 font-mono text-xs font-black flex items-center justify-center text-primary">
                    {item.code}
                  </span>
                  <span className="text-xs sm:text-sm font-bold">{item.label}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-lg font-black tabular-nums">{item.val}</span>
                  {item.delta !== 0 && (
                    <Badge
                      variant="outline"
                      className={`text-[10px] font-black px-1.5 py-0 gap-0.5 ${
                        item.delta > 0
                          ? 'border-emerald-500/40 text-emerald-400 bg-emerald-500/10'
                          : 'border-red-500/40 text-red-400 bg-red-500/10'
                      }`}
                    >
                      {item.delta > 0 ? <TrendingUp className="h-2.5 w-2.5" /> : <TrendingDown className="h-2.5 w-2.5" />}
                      {item.delta > 0 ? `+${item.delta}` : item.delta}
                    </Badge>
                  )}
                </div>
              </div>
              <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                <div className={`h-full transition-all duration-500 ${item.barClass}`} style={{ width: `${item.val}%` }} />
              </div>
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>{item.hint}</span>
                <span>Base: {item.base}</span>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Resumo Geral Consolidado */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="bg-card/45 border-border">
          <CardHeader className="pb-1">
            <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground">Carreira Geral (Jogos)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black">{totalGames}</div>
            <p className="text-xs text-muted-foreground mt-1">
              <span className="text-emerald-400 font-bold">{totalW}V</span> •{' '}
              <span className="text-amber-300 font-bold">{totalD}E</span> •{' '}
              <span className="text-rose-400 font-bold">{totalL}D</span>
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card/45 border-border">
          <CardHeader className="pb-1">
            <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground">Aproveitamento Geral</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-primary">{totalWinRate}%</div>
            <p className="text-xs text-muted-foreground mt-1">
              Gols: {totalGF} pró / {totalGA} contra (SG {totalGF - totalGA >= 0 ? `+${totalGF - totalGA}` : totalGF - totalGA})
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card/45 border-border">
          <CardHeader className="pb-1">
            <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground">Clube Atual &amp; Reputação</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-black truncate">{currentClubName}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Rep. <span className="text-primary font-bold">{manager.reputation}</span> • Temporada {currentSeason}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card/45 border-amber-500/30">
          <CardHeader className="pb-1">
            <CardTitle className="text-xs uppercase tracking-wider text-amber-400">Títulos Conquistados</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-amber-300 flex items-center gap-2">
              <Trophy className="h-6 w-6" />
              {totalTitles}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {clubRows.length} {clubRows.length === 1 ? 'clube comandado' : 'clubes comandados'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Histórico Clube por Clube */}
      <Card className="bg-card/40 border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Desempenho Clube por Clube
          </CardTitle>
          <CardDescription>
            Compare seus números em cada clube que você treinou ao longo da carreira
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {clubRows.map((row) => {
            const pct = row.played > 0 ? Math.round(((row.won * 3 + row.drawn) / (row.played * 3)) * 100) : 0
            const years = Array.from(row.seasons).sort((a, b) => a - b)
            return (
              <div
                key={row.clubName}
                className={`p-4 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                  row.isCurrent ? 'border-primary/40 bg-primary/5' : 'border-border bg-background/40'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <ClubCrest name={row.clubName} size={40} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-base truncate">{row.clubName}</span>
                      <Badge variant={row.isCurrent ? 'default' : 'secondary'} className="text-[10px]">
                        {row.isCurrent ? 'Clube Atual' : 'Passagem Anterior'}
                      </Badge>
                      {row.titles > 0 && (
                        <Badge variant="outline" className="text-[10px] border-amber-400/50 text-amber-300">
                          🏆 {row.titles}x
                        </Badge>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      Temporada(s): {years.join(', ') || currentSeason}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-3 text-center text-xs shrink-0">
                  <div>
                    <div className="text-muted-foreground">Jogos</div>
                    <div className="font-black text-sm">{row.played}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">V / E / D</div>
                    <div className="font-bold text-sm">
                      <span className="text-emerald-400">{row.won}</span>/
                      <span className="text-amber-300">{row.drawn}</span>/
                      <span className="text-rose-400">{row.lost}</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Gols</div>
                    <div className="font-bold text-sm">{row.gf}:{row.ga}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Saldo</div>
                    <div className="font-bold text-sm">{row.gf - row.ga >= 0 ? `+${row.gf - row.ga}` : row.gf - row.ga}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Aprov.</div>
                    <div className="font-black text-sm text-primary">{pct}%</div>
                  </div>
                </div>
              </div>
            )
          })}
        </CardContent>
      </Card>

      {/* Retrospecto Head-to-Head */}
      <Card className="bg-card/40 border-border">
        <CardHeader>
          <CardTitle>Retrospecto Direto contra Adversários (Head-to-Head)</CardTitle>
          <CardDescription>
            Clube atual ({currentClubName}): {curW + curD + curL} jogos • {curW}V {curD}E {curL}D
          </CardDescription>
        </CardHeader>
        <CardContent>
          {h2hList.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              Dispute partidas para preencher seu retrospecto direto contra cada adversário.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {h2hList.map((r) => (
                <div key={r.name} className="p-3 rounded-lg border border-border bg-background/40 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 min-w-0 pr-2">
                    <ClubCrest name={r.name} size={20} />
                    <span className="font-bold truncate">{r.name}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="outline">{r.w}V-{r.d}E-{r.l}D</Badge>
                    <span className="text-muted-foreground">{r.gf}:{r.ga}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  )
}
