'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ArrowRight, CalendarClock, Play, Trophy } from 'lucide-react'
import { ClubCrest } from '@/components/domain/ClubCrest'
import { TrophyIllustration } from '@/components/domain/TrophyIllustration'
import { formatDateBR } from '@/lib/formatters'
import { getZoneForPosition, type LeagueRuleSet } from '@/lib/constants/leagueRules'

export interface StandingRow {
  club_id: string
  club_name: string
  short_name?: string | null
  points: number
  played: number
  won: number
  drawn: number
  lost: number
  goals_for: number
  goals_against: number
}

export interface KnockoutMatchRow {
  id: string
  match_date: string
  played: boolean
  stage: string
  home_team_id: string
  away_team_id: string
  home_name: string
  home_short?: string | null
  away_name: string
  away_short?: string | null
  home_score?: number | null
  away_score?: number | null
}

export interface ClubCompTab {
  id: string
  kind: 'LEAGUE' | 'KNOCKOUT'
  name: string
  slug: string
  status: string
  subtitle?: string
  drawDate?: string
  federation?: string
  matches?: KnockoutMatchRow[]
}

const STAGE_LABELS: Record<string, string> = {
  GROUP_STAGE: '1ª Fase',
  PRELIMINARY: 'Fase Preliminar',
  ROUND_OF_16: 'Oitavas',
  QUARTER_FINAL: 'Quartas',
  SEMI_FINAL: 'Semifinal',
  FINAL: 'FINAL',
}

function buildGroupStandings(matches: KnockoutMatchRow[]): StandingRow[] {
  const map = new Map<string, StandingRow>()
  const ensure = (id: string, name: string, short?: string | null) => {
    let row = map.get(id)
    if (!row) {
      row = {
        club_id: id,
        club_name: name,
        short_name: short,
        points: 0,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goals_for: 0,
        goals_against: 0,
      }
      map.set(id, row)
    }
    return row
  }
  for (const m of matches) {
    const h = ensure(m.home_team_id, m.home_name, m.home_short)
    const a = ensure(m.away_team_id, m.away_name, m.away_short)
    if (!m.played) continue
    const hs = Number(m.home_score ?? 0)
    const as_ = Number(m.away_score ?? 0)
    h.played += 1
    a.played += 1
    h.goals_for += hs
    h.goals_against += as_
    a.goals_for += as_
    a.goals_against += hs
    if (hs > as_) {
      h.points += 3
      h.won += 1
      a.lost += 1
    } else if (as_ > hs) {
      a.points += 3
      a.won += 1
      h.lost += 1
    } else {
      h.points += 1
      a.points += 1
      h.drawn += 1
      a.drawn += 1
    }
  }
  return Array.from(map.values()).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points
    if (b.won !== a.won) return b.won - a.won
    const sgA = a.goals_for - a.goals_against
    const sgB = b.goals_for - b.goals_against
    if (sgB !== sgA) return sgB - sgA
    return b.goals_for - a.goals_for
  })
}

export function ClubCompetitionsViewer({
  saveId,
  clubName,
  userClubId,
  currentSeason,
  tabs,
  standings,
  leagueRules,
}: {
  saveId: string
  clubName: string
  userClubId: string
  currentSeason: number
  tabs: ClubCompTab[]
  standings: StandingRow[]
  leagueRules: LeagueRuleSet
}) {
  const [activeId, setActiveId] = useState<string>(tabs[0]?.id || 'league')
  const activeTab = tabs.find((t) => t.id === activeId) || tabs[0]
  const totalTeams = standings.length || 20

  return (
    <div className="space-y-4">
      {/* Cards clicáveis das competições do clube — alternam a visualização AQUI MESMO na Visão Geral */}
      <Card className="bg-card/40 backdrop-blur-md border-white/5 shadow-xl">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <Trophy className="h-4 w-4 text-primary" />
              Competições do {clubName} ({currentSeason})
            </CardTitle>
            <CardDescription className="text-xs">
              Clique em qualquer campeonato abaixo para ver classificação ou chaveamento direto aqui
            </CardDescription>
          </div>
          <Link href={`/play/${saveId}/competitions`}>
            <Button variant="ghost" size="sm" className="gap-1 text-xs text-primary font-bold">
              Outras ligas do mundo <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {tabs.map((c) => {
              const isSelected = c.id === activeTab?.id
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveId(c.id)}
                  className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${
                    isSelected
                      ? 'border-primary bg-primary/15 ring-1 ring-primary shadow-md'
                      : 'border-border/70 bg-background/50 hover:border-primary/50 hover:bg-primary/5'
                  }`}
                >
                  <TrophyIllustration slug={c.slug} name={c.name} className="w-11 h-11 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-xs sm:text-sm truncate">{c.name}</div>
                    <Badge
                      variant={isSelected ? 'default' : 'outline'}
                      className={`mt-1 text-[10px] py-0 px-1.5 ${
                        isSelected ? '' : 'text-primary border-primary/40'
                      }`}
                    >
                      {c.status}
                    </Badge>
                  </div>
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Conteúdo dinâmico da competição selecionada (Liga ou Chaveamento Mata-mata) */}
      {activeTab?.kind === 'LEAGUE' ? (
        <Card className="bg-card/40 border-border">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <div className="flex items-center gap-3">
              <TrophyIllustration slug={activeTab.slug} name={activeTab.name} className="w-10 h-10 shrink-0" />
              <div>
                <CardTitle className="text-lg">Classificação — {activeTab.name}</CardTitle>
                <CardDescription className="text-xs">
                  Temporada {currentSeason} • Zonas oficiais de classificação e rebaixamento
                </CardDescription>
              </div>
            </div>
            <Link href={`/play/${saveId}/competitions`}>
              <Button variant="outline" size="sm" className="text-xs h-8">
                Artilharia &amp; Mundo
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
                  {standings.map((team, idx) => {
                    const pos = idx + 1
                    const zone = getZoneForPosition(pos, totalTeams, leagueRules)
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
                            <ClubCrest name={team.club_name} shortName={team.short_name} size={22} />
                            <span className="truncate">{team.club_name}</span>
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

            <div className="p-3 rounded-xl border border-border/70 bg-background/50 flex flex-wrap gap-3 text-[11px]">
              {leagueRules.zones.map((z) => {
                const rangeLabel =
                  z.from < 0
                    ? `${Math.max(1, totalTeams + z.from + 1)}º–${totalTeams}º`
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
      ) : activeTab ? (
        <Card className="bg-card/40 border-border">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3">
            <div className="flex items-center gap-3">
              <TrophyIllustration slug={activeTab.slug} name={activeTab.name} className="w-11 h-11 shrink-0" />
              <div>
                <CardTitle className="text-lg">
                  {activeTab.name} — {currentSeason}
                </CardTitle>
                <CardDescription className="text-xs">
                  {activeTab.subtitle || 'Chaveamento oficial da temporada'}
                </CardDescription>
              </div>
            </div>
            {(!activeTab.matches || activeTab.matches.length === 0) && activeTab.drawDate && (
              <Badge variant="outline" className="gap-1.5 border-amber-500/40 bg-amber-500/10 text-amber-300 px-3 py-1.5 text-xs font-semibold w-fit">
                <CalendarClock className="h-3.5 w-3.5" />
                Sorteio {activeTab.federation || 'Oficial'}: {formatDateBR(activeTab.drawDate)}
              </Badge>
            )}
          </CardHeader>
          <CardContent className="space-y-2.5">
            {!activeTab.matches || activeTab.matches.length === 0 ? (
              <div className="py-8 text-center space-y-2 text-muted-foreground text-sm">
                <p>
                  O chaveamento de <strong className="text-foreground">{activeTab.name}</strong> será sorteado automaticamente{' '}
                  {activeTab.federation ? `pela ${activeTab.federation}` : 'pelo sistema'}{' '}
                  {activeTab.drawDate ? (
                    <>
                      em <strong className="text-primary">{formatDateBR(activeTab.drawDate)}</strong>
                    </>
                  ) : (
                    'na data oficial do calendário'
                  )}
                  .
                </p>
                <p className="text-xs">
                  Assim que o sorteio ocorrer, todos os confrontos aparecerão automaticamente aqui e na sua Agenda!
                </p>
              </div>
            ) : (() => {
              const groupMatches = activeTab.matches.filter((m) => m.stage === 'GROUP_STAGE')
              const knockoutMatches = activeTab.matches.filter((m) => m.stage !== 'GROUP_STAGE')
              const groupTable = groupMatches.length > 0 ? buildGroupStandings(groupMatches) : []
              const qualifySpots = groupTable.length >= 12 ? 8 : 4
              const userGroupMatches = groupMatches.filter(
                (m) => m.home_team_id === userClubId || m.away_team_id === userClubId
              )

              return (
                <div className="space-y-5">
                  {/* Tabela Classificatória da 1ª Fase (Estaduais, Libertadores, Sul-Americana) */}
                  {groupTable.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
                          Classificação — 1ª Fase (Top {qualifySpots} avançam ao Mata-Mata)
                        </span>
                        <Badge variant="outline" className="text-[10px]">
                          {groupMatches.filter((m) => m.played).length}/{groupMatches.length} jogos disputados
                        </Badge>
                      </div>
                      <div className="relative w-full overflow-auto rounded-xl border border-border/70">
                        <table className="w-full caption-bottom text-xs">
                          <thead className="bg-muted/30">
                            <tr className="border-b border-border text-muted-foreground">
                              <th className="h-9 px-2.5 text-left w-12">#</th>
                              <th className="h-9 px-2.5 text-left">Clube</th>
                              <th className="h-9 px-2 text-center">Pts</th>
                              <th className="h-9 px-2 text-center">J</th>
                              <th className="h-9 px-2 text-center">V</th>
                              <th className="h-9 px-2 text-center">E</th>
                              <th className="h-9 px-2 text-center">D</th>
                              <th className="h-9 px-2 text-center">SG</th>
                            </tr>
                          </thead>
                          <tbody>
                            {groupTable.map((t, idx) => {
                              const pos = idx + 1
                              const isQual = pos <= qualifySpots
                              const isUser = t.club_id === userClubId
                              return (
                                <tr
                                  key={t.club_id}
                                  className={`border-b border-border/40 ${
                                    isUser ? 'bg-primary/15 font-bold' : isQual ? 'bg-emerald-500/[0.04]' : ''
                                  }`}
                                >
                                  <td className="p-0">
                                    <div className="flex items-center gap-1.5 py-2 pr-1">
                                      <span
                                        className={`w-1.5 h-5 rounded-r-full ${
                                          isQual ? 'bg-emerald-500' : 'bg-transparent'
                                        }`}
                                      />
                                      <span className="font-bold tabular-nums">{pos}º</span>
                                    </div>
                                  </td>
                                  <td className="p-2">
                                    <div className="flex items-center gap-2">
                                      <ClubCrest name={t.club_name} shortName={t.short_name} size={18} />
                                      <span className="truncate">{t.club_name}</span>
                                    </div>
                                  </td>
                                  <td className="p-2 text-center font-black text-primary">{t.points}</td>
                                  <td className="p-2 text-center">{t.played}</td>
                                  <td className="p-2 text-center">{t.won}</td>
                                  <td className="p-2 text-center">{t.drawn}</td>
                                  <td className="p-2 text-center">{t.lost}</td>
                                  <td className="p-2 text-center">{t.goals_for - t.goals_against}</td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Jogos do Clube na 1ª Fase + Chaveamento Mata-Mata */}
                  <div className="space-y-2">
                    {groupTable.length > 0 && (
                      <div className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
                        {knockoutMatches.length > 0
                          ? 'Mata-Mata & Jogos do Clube'
                          : `Seus Jogos na 1ª Fase (${userGroupMatches.length} rodadas)`}
                      </div>
                    )}
                    {[...knockoutMatches, ...(groupTable.length > 0 ? userGroupMatches : activeTab.matches)].map((m) => {
                      const isUser = m.home_team_id === userClubId || m.away_team_id === userClubId
                      return (
                        <div
                          key={m.id}
                          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border text-sm ${
                            isUser ? 'border-primary/60 bg-primary/10' : 'border-border bg-background/40'
                          }`}
                        >
                          <div className="flex items-center gap-2 flex-wrap font-semibold">
                            <Badge variant="outline" className="text-[10px]">
                              {STAGE_LABELS[m.stage] || m.stage}
                            </Badge>
                            <ClubCrest name={m.home_name} shortName={m.home_short} size={22} />
                            <span className={m.home_team_id === userClubId ? 'text-primary font-bold' : ''}>
                              {m.home_name}
                            </span>
                            {m.played ? (
                              <Badge variant="secondary" className="font-black">
                                {m.home_score} × {m.away_score}
                              </Badge>
                            ) : (
                              <span className="text-xs text-muted-foreground">vs</span>
                            )}
                            <ClubCrest name={m.away_name} shortName={m.away_short} size={22} />
                            <span className={m.away_team_id === userClubId ? 'text-primary font-bold' : ''}>
                              {m.away_name}
                            </span>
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
                </div>
              )
            })()}
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
