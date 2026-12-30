import { redirect } from 'next/navigation'
import { getCachedClientAndUser } from '@/lib/supabase/session'
import { uuidSchema } from '@/lib/validation/schemas'
import { LiveMatchdayClient } from './LiveMatchdayClient'
import type { Player, TeamTactics } from '@/engine/match/simulator'

function unwrapOne<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? val[0] || null : val
}

function splitSquad(rows: any[] | null): { starters: Player[]; bench: Player[] } {
  const mapped = (rows || [])
    .map((row) => {
      const p = unwrapOne(row.players)
      if (!p) return null
      const attr = unwrapOne(p.player_attributes)
      return {
        id: row.player_id as string,
        squad_status: row.squad_status as string,
        first_name: p.first_name as string,
        last_name: p.last_name as string,
        position: p.position as string,
        overall: (row.current_overall ?? p.overall) as number,
        morale: (row.morale ?? 80) as number,
        fitness: (row.fitness ?? 100) as number,
        attributes: attr || null,
      }
    })
    .filter(Boolean) as (Player & { squad_status: string })[]

  const explicitStarters = mapped.filter((p) => p.squad_status === 'STARTING')
  const nonStarters = mapped
    .filter((p) => p.squad_status !== 'STARTING')
    .sort((a, b) => b.overall - a.overall)

  const starters =
    explicitStarters.length >= 11
      ? explicitStarters.slice(0, 11)
      : [...explicitStarters, ...nonStarters].slice(0, 11)

  const starterIds = new Set(starters.map((s) => s.id))
  const bench = mapped
    .filter((p) => !starterIds.has(p.id))
    .sort((a, b) => (a.squad_status === 'BENCH' ? -1 : 1) || b.overall - a.overall)
    .slice(0, 13)

  return { starters, bench }
}

export default async function MatchdayPage({
  params,
}: {
  params: Promise<{ saveId: string; matchId: string }>
}) {
  const { saveId, matchId } = await params
  if (!uuidSchema.safeParse(saveId).success || !uuidSchema.safeParse(matchId).success) {
    redirect('/saves')
  }

  const { supabase, user } = await getCachedClientAndUser()
  if (!user) redirect('/saves')

  const [{ data: save }, { data: match }] = await Promise.all([
    supabase
      .from('saves')
      .select('id, managers!inner(club_id)')
      .eq('id', saveId)
      .eq('user_id', user.id)
      .single(),
    supabase
      .from('save_matches')
      .select(`
        id,
        match_date,
        played,
        home_team_id,
        away_team_id,
        competitions(name),
        home_team:clubs!home_team_id(id, name, short_name, primary_color, secondary_color),
        away_team:clubs!away_team_id(id, name, short_name, primary_color, secondary_color)
      `)
      .eq('id', matchId)
      .eq('save_id', saveId)
      .single(),
  ])

  if (!save || !match || match.played) {
    redirect(`/play/${saveId}`)
  }

  const userClubId = (save.managers as any)?.[0]?.club_id
  if (match.home_team_id !== userClubId && match.away_team_id !== userClubId) {
    redirect(`/play/${saveId}`)
  }

  const [{ data: homePlayers }, { data: awayPlayers }, { data: homeTac }, { data: awayTac }] =
    await Promise.all([
      supabase
        .from('save_players')
        .select('player_id, squad_status, current_overall, morale, fitness, players(first_name, last_name, position, overall, player_attributes(*))')
        .eq('save_id', saveId)
        .eq('club_id', match.home_team_id),
      supabase
        .from('save_players')
        .select('player_id, squad_status, current_overall, morale, fitness, players(first_name, last_name, position, overall, player_attributes(*))')
        .eq('save_id', saveId)
        .eq('club_id', match.away_team_id),
      supabase
        .from('save_tactics')
        .select('formation, mentality, play_style, pressing, defensive_line')
        .eq('save_id', saveId)
        .eq('club_id', match.home_team_id)
        .maybeSingle(),
      supabase
        .from('save_tactics')
        .select('formation, mentality, play_style, pressing, defensive_line')
        .eq('save_id', saveId)
        .eq('club_id', match.away_team_id)
        .maybeSingle(),
    ])

  const homeClub = unwrapOne(match.home_team as any)
  const awayClub = unwrapOne(match.away_team as any)
  const comp = unwrapOne(match.competitions as any)
  const homeSquad = splitSquad(homePlayers)
  const awaySquad = splitSquad(awayPlayers)

  return (
    <main className="flex-1 overflow-auto flex flex-col p-4 md:p-6">
      <LiveMatchdayClient
        saveId={saveId}
        matchId={match.id}
        matchDate={match.match_date}
        competitionName={comp?.name || 'Liga'}
        userSide={match.home_team_id === userClubId ? 'home' : 'away'}
        homeClub={{
          id: homeClub.id,
          name: homeClub.name,
          shortName: homeClub.short_name,
          primaryColor: homeClub.primary_color,
          secondaryColor: homeClub.secondary_color,
          starters: homeSquad.starters,
          bench: homeSquad.bench,
          tactics: (homeTac as TeamTactics) || { mentality: 'BALANCED', pressing: 'MEDIUM', play_style: 'BALANCED' },
        }}
        awayClub={{
          id: awayClub.id,
          name: awayClub.name,
          shortName: awayClub.short_name,
          primaryColor: awayClub.primary_color,
          secondaryColor: awayClub.secondary_color,
          starters: awaySquad.starters,
          bench: awaySquad.bench,
          tactics: (awayTac as TeamTactics) || { mentality: 'BALANCED', pressing: 'MEDIUM', play_style: 'BALANCED' },
        }}
      />
    </main>
  )
}
