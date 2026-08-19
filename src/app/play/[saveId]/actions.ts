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

  // 2. Find matches scheduled for this date in THIS SAVE
  const { data: matches } = await supabase
    .from('save_matches')
    .select(`
      id,
      home_team_id,
      away_team_id,
      competition_id,
      season_year,
      home_team:clubs!home_team_id(id, name, reputation, stadium_capacity),
      away_team:clubs!away_team_id(id, name)
    `)
    .eq('save_id', saveId)
    .eq('match_date', currentDate)
    .eq('played', false)

  if (matches && matches.length > 0) {
    // 3. Simulate all matches
    for (const match of matches) {
      
      // Load current squad for home team
      const { data: homePlayers } = await supabase
        .from('save_players')
        .select('player_id, squad_status, current_overall, players(first_name, last_name, position, overall, age)')
        .eq('save_id', saveId)
        .eq('club_id', match.home_team_id)

      // Load current squad for away team
      const { data: awayPlayers } = await supabase
        .from('save_players')
        .select('player_id, squad_status, current_overall, players(first_name, last_name, position, overall, age)')
        .eq('save_id', saveId)
        .eq('club_id', match.away_team_id)

      const processSquad = (squad: any[]) => {
        if (!squad) return []
        const mapped = squad.map((p: any) => ({ 
          id: p.player_id, 
          squad_status: p.squad_status, 
          current_overall: p.current_overall, 
          ...p.players,
          overall: p.current_overall || p.players.overall 
        }))
        const starters = mapped.filter((p: any) => p.squad_status === 'STARTING')
        // Fallback to top 11 if tactics are not set
        if (starters.length === 11) return starters
        return mapped.sort((a: any, b: any) => b.overall - a.overall).slice(0, 11)
      }

      const matchAny = match as any;
      const homeTeam = {
        id: matchAny.home_team.id,
        name: matchAny.home_team.name,
        players: processSquad(homePlayers as any),
        isHome: true
      }
      
      const awayTeam = {
        id: matchAny.away_team.id,
        name: matchAny.away_team.name,
        players: processSquad(awayPlayers as any),
        isHome: false
      }

      const result = simulateMatch(homeTeam, awayTeam)

      // 4. Update Match Record & Evolution
      await supabase.from('save_matches').update({
        home_score: result.homeScore,
        away_score: result.awayScore,
        played: true,
        events: result.events // Phase 3: Save events
      }).eq('id', match.id)

      // Phase 3: Player Evolution
      // For every player that played (STARTING), tiny chance to evolve or regress based on age
      const processEvolution = async (teamPlayers: any[]) => {
        for (const player of teamPlayers) {
          if (player.squad_status === 'STARTING') {
            const age = player.age
            const currentOverall = player.current_overall || player.overall
            let newOverall = currentOverall

            if (age <= 23 && Math.random() < 0.05) {
              // 5% chance per match to gain +1 overall if young
              newOverall = Math.min(99, currentOverall + 1)
            } else if (age >= 33 && Math.random() < 0.03) {
              // 3% chance per match to lose -1 overall if old
              newOverall = Math.max(30, currentOverall - 1)
            }

            if (newOverall !== currentOverall) {
              await supabase
                .from('save_players')
                .update({ current_overall: newOverall })
                .eq('save_id', saveId)
                .eq('player_id', player.id)
            }
          }
        }
      }

      await processEvolution(homeTeam.players)
      await processEvolution(awayTeam.players)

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
      const { data: homeStanding } = await supabase.from('save_competition_teams')
        .select('*')
        .eq('save_id', saveId)
        .eq('competition_id', match.competition_id)
        .eq('club_id', homeTeam.id)
        .eq('season_year', match.season_year)
        .single()
        
      if (homeStanding) {
        await supabase.from('save_competition_teams').update({
          played: homeStanding.played + 1,
          points: homeStanding.points + homePoints,
          won: homeStanding.won + homeWon,
          drawn: homeStanding.drawn + homeDrawn,
          lost: homeStanding.lost + homeLost,
          goals_for: homeStanding.goals_for + result.homeScore,
          goals_against: homeStanding.goals_against + result.awayScore
        }).eq('save_id', saveId).eq('competition_id', match.competition_id).eq('club_id', homeTeam.id)
      }

      // Update Away
      const { data: awayStanding } = await supabase.from('save_competition_teams')
        .select('*')
        .eq('save_id', saveId)
        .eq('competition_id', match.competition_id)
        .eq('club_id', awayTeam.id)
        .eq('season_year', match.season_year)
        .single()
        
      if (awayStanding) {
        await supabase.from('save_competition_teams').update({
          played: awayStanding.played + 1,
          points: awayStanding.points + awayPoints,
          won: awayStanding.won + awayWon,
          drawn: awayStanding.drawn + awayDrawn,
          lost: awayStanding.lost + awayLost,
          goals_for: awayStanding.goals_for + result.awayScore,
          goals_against: awayStanding.goals_against + result.homeScore
        }).eq('save_id', saveId).eq('competition_id', match.competition_id).eq('club_id', awayTeam.id)
      }

      // 6. Finances: Ticket Sales for Home Team
      // Assume attendance is based on reputation (e.g., 50 reputation = 50% capacity, minimum 20%)
      const baseReputation = matchAny.home_team.reputation || 50
      const capacity = matchAny.home_team.stadium_capacity || 10000
      const attendance = Math.floor(capacity * (Math.max(20, baseReputation) / 100))
      
      // Assume 20 EUR per ticket
      const ticketRevenue = attendance * 20

      // Update home team balance
      const { data: homeClubState } = await supabase
        .from('save_clubs')
        .select('finance_balance')
        .eq('save_id', saveId)
        .eq('club_id', homeTeam.id)
        .single()

      if (homeClubState) {
        await supabase.from('save_clubs')
          .update({ finance_balance: Number(homeClubState.finance_balance) + ticketRevenue })
          .eq('save_id', saveId)
          .eq('club_id', homeTeam.id)
      }
    }
  }

  // 7. Advance Date by 1 day
  const nextDate = new Date(currentDate)
  nextDate.setDate(nextDate.getDate() + 1)
  const nextDateStr = nextDate.toISOString().split('T')[0]

  await supabase.from('saves').update({ current_date: nextDateStr }).eq('id', saveId)

  revalidatePath(`/play/${saveId}`)
}
