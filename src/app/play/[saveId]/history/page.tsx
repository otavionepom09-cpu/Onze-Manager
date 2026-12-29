import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { History, Trophy } from 'lucide-react'

export default async function HistoryPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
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

  const [{ data: history }, { data: playedMatches }] = await Promise.all([
    supabase
      .from('manager_career_history')
      .select('*')
      .eq('save_id', saveId)
      .order('season_year', { ascending: false }),
    supabase
      .from('save_matches')
      .select('home_team_id, away_team_id, home_score, away_score, home_team:clubs!home_team_id(name), away_team:clubs!away_team_id(name)')
      .eq('save_id', saveId)
      .eq('played', true)
      .or(`home_team_id.eq.${userClubId},away_team_id.eq.${userClubId}`),
  ])

  let totalW = 0, totalD = 0, totalL = 0, gf = 0, ga = 0
  const h2h = new Map<string, { name: string; w: number; d: number; l: number; gf: number; ga: number }>()

  for (const m of (playedMatches || []) as any[]) {
    const isHome = m.home_team_id === userClubId
    const myGoals = Number(isHome ? m.home_score : m.away_score) || 0
    const oppGoals = Number(isHome ? m.away_score : m.home_score) || 0
    const oppObj = isHome ? (Array.isArray(m.away_team) ? m.away_team[0] : m.away_team) : (Array.isArray(m.home_team) ? m.home_team[0] : m.home_team)
    const oppId = isHome ? m.away_team_id : m.home_team_id
    const oppName = oppObj?.name || 'Adversário'
    gf += myGoals
    ga += oppGoals
    const rec = h2h.get(oppId) || { name: oppName, w: 0, d: 0, l: 0, gf: 0, ga: 0 }
    rec.gf += myGoals
    rec.ga += oppGoals
    if (myGoals > oppGoals) { totalW++; rec.w++ }
    else if (myGoals === oppGoals) { totalD++; rec.d++ }
    else { totalL++; rec.l++ }
    h2h.set(oppId, rec)
  }
  const totalGames = totalW + totalD + totalL
  const winRate = totalGames > 0 ? Math.round(((totalW * 3 + totalD) / (totalGames * 3)) * 100) : 0
  const h2hList = Array.from(h2h.values()).sort((a, b) => (b.w + b.d + b.l) - (a.w + a.d + a.l)).slice(0, 12)

  return (
    <main className="flex-1 overflow-auto flex flex-col p-6 space-y-6">
      <div>
        <h2 className="text-3xl font-extrabold tracking-tight flex items-center gap-2">
          <History className="h-7 w-7 text-primary" />
          Histórico da Carreira
        </h2>
        <p className="text-muted-foreground mt-1">
          Trajetória profissional, reputação e conquistas de {manager.name}.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {/* Central de Estatísticas & Retrospecto Head-to-Head */}
      <Card className="bg-card/40 border-border">
        <CardHeader>
          <CardTitle>Central de Estatísticas & Retrospecto (Head-to-Head)</CardTitle>
          <CardDescription>
            {totalGames} jogos disputados • {totalW}V {totalD}E {totalL}D • Aproveitamento: {winRate}% • Gols: {gf} pró / {ga} contra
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
                  <span className="font-bold truncate pr-2">{r.name}</span>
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

      <Card className="bg-card/40 border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Clube Atual</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black">{manager.clubs?.name || '—'}</div>
            <p className="text-xs text-muted-foreground mt-1">Temporada {save.current_season || 2026}</p>
          </CardContent>
        </Card>
        {/* Central de Estatísticas & Retrospecto Head-to-Head */}
      <Card className="bg-card/40 border-border">
        <CardHeader>
          <CardTitle>Central de Estatísticas & Retrospecto (Head-to-Head)</CardTitle>
          <CardDescription>
            {totalGames} jogos disputados • {totalW}V {totalD}E {totalL}D • Aproveitamento: {winRate}% • Gols: {gf} pró / {ga} contra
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
                  <span className="font-bold truncate pr-2">{r.name}</span>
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

      <Card className="bg-card/40 border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Reputação</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black text-primary">{manager.reputation}</div>
            <p className="text-xs text-muted-foreground mt-1">Nível: {manager.experience_level}</p>
          </CardContent>
        </Card>
        {/* Central de Estatísticas & Retrospecto Head-to-Head */}
      <Card className="bg-card/40 border-border">
        <CardHeader>
          <CardTitle>Central de Estatísticas & Retrospecto (Head-to-Head)</CardTitle>
          <CardDescription>
            {totalGames} jogos disputados • {totalW}V {totalD}E {totalL}D • Aproveitamento: {winRate}% • Gols: {gf} pró / {ga} contra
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
                  <span className="font-bold truncate pr-2">{r.name}</span>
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

      <Card className="bg-card/40 border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Temporadas Registradas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black">{(history || []).length}</div>
            <p className="text-xs text-muted-foreground mt-1">Histórico acumulado</p>
          </CardContent>
        </Card>
      </div>

      {/* Central de Estatísticas & Retrospecto Head-to-Head */}
      <Card className="bg-card/40 border-border">
        <CardHeader>
          <CardTitle>Central de Estatísticas & Retrospecto (Head-to-Head)</CardTitle>
          <CardDescription>
            {totalGames} jogos disputados • {totalW}V {totalD}E {totalL}D • Aproveitamento: {winRate}% • Gols: {gf} pró / {ga} contra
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
                  <span className="font-bold truncate pr-2">{r.name}</span>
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

      <Card className="bg-card/40 border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-primary" />
            Registro por Temporada
          </CardTitle>
          <CardDescription>Desempenho em cada época concluída</CardDescription>
        </CardHeader>
        <CardContent>
          {!history || history.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              Nenhuma temporada concluída ainda. Ao finalizar a temporada {save.current_season || 2026}, seu histórico aparecerá aqui.
            </p>
          ) : (
            <div className="space-y-3">
              {history.map((item: any) => (
                <div key={item.id} className="flex items-center justify-between p-4 rounded-lg border border-border bg-background/40">
                  <div>
                    <div className="font-bold">
                      {item.season_year} — {item.club_name}
                    </div>
                    <div className="text-xs text-muted-foreground">{item.competition_name}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    {item.final_position && <Badge variant="outline">{item.final_position}º lugar</Badge>}
                    <Badge>{item.points} pts</Badge>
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
