'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { simulateMatch } from '@/engine/match/simulator'

export async function advanceCalendar(saveId: string) {
  const supabase = await createClient()

  // 1. Get current save date
  const { data: save } = await supabase.from('saves').select('current_date').eq('id', saveId).single()
  if (!save) throw new Error("Save not found")

  const currentDate = save.current_date

  // 2. Find matches scheduled for this date
  const { data: matches } = await supabase
    .from('matches')
    .select(`
      id,
      home_team_id,
      away_team_id,
      competition_id,
      season_year,
      home_team:clubs!home_team_id(id, name, players(id, first_name, last_name, position, overall)),
      away_team:clubs!away_team_id(id, name, players(id, first_name, last_name, position, overall))
    `)
    .eq('match_date', currentDate)
    .eq('played', false)

  if (matches && matches.length > 0) {
    // 3. Simulate all matches
    for (const match of matches) {
      const homeTeam = {
        id: match.home_team.id,
        name: match.home_team.name,
        players: match.home_team.players,
        isHome: true
      }
      
      const awayTeam = {
        id: match.away_team.id,
        name: match.away_team.name,
        players: match.away_team.players,
        isHome: false
      }

      const result = simulateMatch(homeTeam, awayTeam)

      // 4. Update Match Record
      await supabase.from('matches').update({
        home_score: result.homeScore,
        away_score: result.awayScore,
        played: true
      }).eq('id', match.id)

      // 5. Update Competition Teams (Standings)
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

      // Update Home
      const { data: homeStanding } = await supabase.from('competition_teams')
        .select('*')
        .eq('competition_id', match.competition_id)
        .eq('club_id', homeTeam.id)
        .eq('season_year', match.season_year)
        .single()
        
      if (homeStanding) {
        await supabase.from('competition_teams').update({
          played: homeStanding.played + 1,
          points: homeStanding.points + homePoints,
          won: homeStanding.won + homeWon,
          drawn: homeStanding.drawn + homeDrawn,
          lost: homeStanding.lost + homeLost,
          goals_for: homeStanding.goals_for + result.homeScore,
          goals_against: homeStanding.goals_against + result.awayScore
        }).eq('competition_id', match.competition_id).eq('club_id', homeTeam.id)
      }

      // Update Away
      const { data: awayStanding } = await supabase.from('competition_teams')
        .select('*')
        .eq('competition_id', match.competition_id)
        .eq('club_id', awayTeam.id)
        .eq('season_year', match.season_year)
        .single()
        
      if (awayStanding) {
        await supabase.from('competition_teams').update({
          played: awayStanding.played + 1,
          points: awayStanding.points + awayPoints,
          won: awayStanding.won + awayWon,
          drawn: awayStanding.drawn + awayDrawn,
          lost: awayStanding.lost + awayLost,
          goals_for: awayStanding.goals_for + result.awayScore,
          goals_against: awayStanding.goals_against + result.homeScore
        }).eq('competition_id', match.competition_id).eq('club_id', awayTeam.id)
      }
    }
  }

  // 6. Advance Date by 1 day
  const nextDate = new Date(currentDate)
  nextDate.setDate(nextDate.getDate() + 1)
  const nextDateStr = nextDate.toISOString().split('T')[0]

  await supabase.from('saves').update({ current_date: nextDateStr }).eq('id', saveId)

  revalidatePath(`/play/${saveId}`)
}
