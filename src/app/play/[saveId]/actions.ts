'use server'

import { revalidatePath } from 'next/cache'
import { simulateMatch } from '@/engine/match/simulator'
import { assertSaveOwnership, requireAuthenticatedUser } from '@/lib/supabase/session'
import { uuidSchema } from '@/lib/validation/schemas'
import { addDaysISO } from '@/lib/formatters'

export async function advanceCalendar(saveId: string) {
  const parsedSaveId = uuidSchema.safeParse(saveId)
  if (!parsedSaveId.success) {
    throw new Error('Identificador de carreira inválido.')
  }

  const { supabase, user } = await requireAuthenticatedUser()
  const save = await assertSaveOwnership(supabase, parsedSaveId.data, user.id)
  const currentDate = save.current_date

  // 1. Busca partidas agendadas para a data atual neste save
  const { data: matches } = await supabase
    .from('save_matches')
    .select(`
      id,
      home_team_id,
      away_team_id,
      competition_id,
      season_year,
      home_team:clubs!home_team_id(id, name, reputation),
      away_team:clubs!away_team_id(id, name)
    `)
    .eq('save_id', save.id)
    .eq('match_date', currentDate)
    .eq('played', false)

  if (matches && matches.length > 0) {
    for (const match of matches) {
      const [{ data: homePlayers }, { data: awayPlayers }] = await Promise.all([
        supabase
          .from('save_players')
          .select('player_id, squad_status, current_overall, players(first_name, last_name, position, overall, age, potential)')
          .eq('save_id', save.id)
          .eq('club_id', match.home_team_id),
        supabase
          .from('save_players')
          .select('player_id, squad_status, current_overall, players(first_name, last_name, position, overall, age, potential)')
          .eq('save_id', save.id)
          .eq('club_id', match.away_team_id),
      ])

      const processSquad = (squad: any[] | null) => {
        if (!squad) return []
        const mapped = squad.map((p: any) => ({
          id: p.player_id,
          squad_status: p.squad_status,
          current_overall: p.current_overall ?? p.players.overall,
          ...p.players,
          overall: p.current_overall ?? p.players.overall,
        }))
        const starters = mapped.filter((p: any) => p.squad_status === 'STARTING')
        if (starters.length >= 11) return starters.slice(0, 11)
        const remaining = mapped
          .filter((p: any) => p.squad_status !== 'STARTING')
          .sort((a: any, b: any) => b.overall - a.overall)
        return [...starters, ...remaining].slice(0, 11)
      }

      const matchAny = match as any
      const homeTeam = {
        id: matchAny.home_team.id,
        name: matchAny.home_team.name,
        players: processSquad(homePlayers),
        isHome: true,
      }
      const awayTeam = {
        id: matchAny.away_team.id,
        name: matchAny.away_team.name,
        players: processSquad(awayPlayers),
        isHome: false,
      }

      const result = simulateMatch(homeTeam, awayTeam)

      // 2. Persiste resultado e eventos
      await supabase
        .from('save_matches')
        .update({
          home_score: result.homeScore,
          away_score: result.awayScore,
          played: true,
          events: result.events,
        })
        .eq('id', match.id)
        .eq('save_id', save.id)

      // 3. Evolução/regressão básica respeitando o potencial
      const processEvolution = async (teamPlayers: any[]) => {
        for (const player of teamPlayers) {
          if (player.squad_status !== 'STARTING') continue
          const age = player.age
          const currentOverall = player.current_overall
          const potential = player.potential ?? currentOverall
          let newOverall = currentOverall

          if (age <= 23 && currentOverall < potential && Math.random() < 0.05) {
            newOverall = Math.min(potential, currentOverall + 1)
          } else if (age >= 33 && Math.random() < 0.03) {
            newOverall = Math.max(30, currentOverall - 1)
          }

          if (newOverall !== currentOverall) {
            await supabase
              .from('save_players')
              .update({ current_overall: newOverall })
              .eq('save_id', save.id)
              .eq('player_id', player.id)
          }
        }
      }

      await Promise.all([
        processEvolution(homeTeam.players),
        processEvolution(awayTeam.players),
      ])

      // 4. Atualiza classificação (com filtro explícito de season_year)
      let homePoints = 0
      let awayPoints = 0
      let homeWon = 0, homeDrawn = 0, homeLost = 0
      let awayWon = 0, awayDrawn = 0, awayLost = 0

      if (result.homeScore > result.awayScore) {
        homePoints = 3; homeWon = 1; awayLost = 1
      } else if (result.awayScore > result.homeScore) {
        awayPoints = 3; awayWon = 1; homeLost = 1
      } else {
        homePoints = 1; awayPoints = 1; homeDrawn = 1; awayDrawn = 1
      }

      const [{ data: homeStanding }, { data: awayStanding }] = await Promise.all([
        supabase
          .from('save_competition_teams')
          .select('*')
          .eq('save_id', save.id)
          .eq('competition_id', match.competition_id)
          .eq('club_id', homeTeam.id)
          .eq('season_year', match.season_year)
          .single(),
        supabase
          .from('save_competition_teams')
          .select('*')
          .eq('save_id', save.id)
          .eq('competition_id', match.competition_id)
          .eq('club_id', awayTeam.id)
          .eq('season_year', match.season_year)
          .single(),
      ])

      if (homeStanding) {
        await supabase
          .from('save_competition_teams')
          .update({
            played: homeStanding.played + 1,
            points: homeStanding.points + homePoints,
            won: homeStanding.won + homeWon,
            drawn: homeStanding.drawn + homeDrawn,
            lost: homeStanding.lost + homeLost,
            goals_for: homeStanding.goals_for + result.homeScore,
            goals_against: homeStanding.goals_against + result.awayScore,
          })
          .eq('save_id', save.id)
          .eq('competition_id', match.competition_id)
          .eq('club_id', homeTeam.id)
          .eq('season_year', match.season_year)
      }

      if (awayStanding) {
        await supabase
          .from('save_competition_teams')
          .update({
            played: awayStanding.played + 1,
            points: awayStanding.points + awayPoints,
            won: awayStanding.won + awayWon,
            drawn: awayStanding.drawn + awayDrawn,
            lost: awayStanding.lost + awayLost,
            goals_for: awayStanding.goals_for + result.awayScore,
            goals_against: awayStanding.goals_against + result.homeScore,
          })
          .eq('save_id', save.id)
          .eq('competition_id', match.competition_id)
          .eq('club_id', awayTeam.id)
          .eq('season_year', match.season_year)
      }

      // 5. Bilheteria usando stadium_capacity DINÂMICO de save_clubs
      const { data: homeClubState } = await supabase
        .from('save_clubs')
        .select('finance_balance, stadium_capacity')
        .eq('save_id', save.id)
        .eq('club_id', homeTeam.id)
        .single()

      if (homeClubState) {
        const baseReputation = matchAny.home_team.reputation || 50
        const capacity = homeClubState.stadium_capacity || 10000
        const attendance = Math.floor(capacity * (Math.max(20, baseReputation) / 100))
        const ticketRevenue = attendance * 20

        await supabase
          .from('save_clubs')
          .update({ finance_balance: Number(homeClubState.finance_balance) + ticketRevenue })
          .eq('save_id', save.id)
          .eq('club_id', homeTeam.id)
      }
    }
  }

  // 6. Avança data sem deslocamento de timezone
  const nextDateStr = addDaysISO(currentDate, 1)
  await supabase
    .from('saves')
    .update({ current_date: nextDateStr, updated_at: new Date().toISOString() })
    .eq('id', save.id)

  revalidatePath(`/play/${save.id}`)
}
