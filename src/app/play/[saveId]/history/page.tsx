import { getCachedClientAndUser } from '@/lib/supabase/session'
import { redirect } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { History, Shield, Trophy } from 'lucide-react'
import { ClubCrest } from '@/components/domain/ClubCrest'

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
    .select('id, current_season, managers!inner(club_id, name, reputation, age, experience_level, clubs(name))')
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

  const [{ data: history }, { data: playedMatches }] = await Promise.all([
    supabase
      .from('manager_career_history')
      .select('*')
      .eq('save_id', saveId)
      .order('season_year', { ascending: false }),
    supabase
      .from('save_matches')
      .select('season_year, home_team_id, away_team_id, home_score, away_score, home_team:clubs!home_team_id(name), away_team:clubs!away_team_id(name)')
      .eq('save_id', saveId)
      .eq('played', true)
      .or(`home_team_id.eq.${userClubId},away_team_id.eq.${userClubId}`),
  ])

  // 1. Calcula retrospecto da temporada atual no clube atual + Head-to-Head
  let curW = 0, curD = 0, curL = 0, curGF = 0, curGA = 0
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
    const rec = h2h.get(oppId) || { name: oppName, w: 0, d: 0, l: 0, gf: 0, ga: 0 }
    rec.gf += myGoals
    rec.ga += oppGoals
    if (myGoals > oppGoals) { curW++; rec.w++ }
    else if (myGoals === oppGoals) { curD++; rec.d++ }
    else { curL++; rec.l++ }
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

  return (
    <main className="flex-1 overflow-auto flex flex-col p-6 space-y-6">
      <div>
        <h2 className="text-3xl font-extrabold tracking-tight flex items-center gap-2">
          <History className="h-7 w-7 text-primary" />
          Histórico da Carreira
        </h2>
        <p className="text-muted-foreground mt-1">
          Trajetória geral e desempenho detalhado clube por clube de {manager.name}.
        </p>
      </div>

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
