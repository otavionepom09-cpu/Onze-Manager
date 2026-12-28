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
      const [{ data: homePlayers }, { data: awayPlayers }, { data: homeTac }, { data: awayTac }] =
        await Promise.all([
          supabase
            .from('save_players')
            .select(
              'player_id, squad_status, current_overall, morale, fitness, players(first_name, last_name, position, overall, age, potential, player_attributes(*))'
            )
            .eq('save_id', save.id)
            .eq('club_id', match.home_team_id),
          supabase
            .from('save_players')
            .select(
              'player_id, squad_status, current_overall, morale, fitness, players(first_name, last_name, position, overall, age, potential, player_attributes(*))'
            )
            .eq('save_id', save.id)
            .eq('club_id', match.away_team_id),
          supabase
            .from('save_tactics')
            .select('formation, mentality, play_style, pressing, defensive_line')
            .eq('save_id', save.id)
            .eq('club_id', match.home_team_id)
            .maybeSingle(),
          supabase
            .from('save_tactics')
            .select('formation, mentality, play_style, pressing, defensive_line')
            .eq('save_id', save.id)
            .eq('club_id', match.away_team_id)
            .maybeSingle(),
        ])

      const processSquad = (squad: any[] | null) => {
        if (!squad) return []
        const mapped = squad.map((p: any) => {
          const rawAttrs = p.players?.player_attributes
          const attributes = Array.isArray(rawAttrs) ? rawAttrs[0] || null : rawAttrs || null
          return {
            id: p.player_id,
            squad_status: p.squad_status,
            current_overall: p.current_overall ?? p.players.overall,
            morale: p.morale ?? 80,
            fitness: p.fitness ?? 100,
            ...p.players,
            overall: p.current_overall ?? p.players.overall,
            attributes,
          }
        })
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
        tactics: homeTac || null,
      }
      const awayTeam = {
        id: matchAny.away_team.id,
        name: matchAny.away_team.name,
        players: processSquad(awayPlayers),
        isHome: false,
        tactics: awayTac || null,
      }

      const result = simulateMatch(homeTeam, awayTeam)

      // 2. Persiste resultado, eventos e relatório estatístico
      await supabase
        .from('save_matches')
        .update({
          home_score: result.homeScore,
          away_score: result.awayScore,
          played: true,
          events: result.events,
          match_report: result.report,
        })
        .eq('id', match.id)
        .eq('save_id', save.id)

      // 3. Atualiza evolução, fadiga e moral pós-jogo
      const homeOutcome =
        result.homeScore > result.awayScore ? 4 : result.homeScore === result.awayScore ? 1 : -3
      const awayOutcome =
        result.awayScore > result.homeScore ? 4 : result.awayScore === result.homeScore ? 1 : -3

      const updatePostMatchPlayers = async (teamPlayers: any[], moraleDelta: number) => {
        for (const player of teamPlayers) {
          const age = player.age
          const currentOverall = player.current_overall
          const potential = player.potential ?? currentOverall
          let newOverall = currentOverall

          if (age <= 23 && currentOverall < potential && Math.random() < 0.05) {
            newOverall = Math.min(potential, currentOverall + 1)
          } else if (age >= 33 && Math.random() < 0.03) {
            newOverall = Math.max(30, currentOverall - 1)
          }

          const newFitness = Math.max(55, (player.fitness ?? 100) - (6 + Math.floor(Math.random() * 6)))
          const newMorale = Math.max(10, Math.min(100, (player.morale ?? 80) + moraleDelta))

          await supabase
            .from('save_players')
            .update({
              current_overall: newOverall,
              fitness: newFitness,
              morale: newMorale,
            })
            .eq('save_id', save.id)
            .eq('player_id', player.id)
        }
      }

      await Promise.all([
        updatePostMatchPlayers(homeTeam.players, homeOutcome),
        updatePostMatchPlayers(awayTeam.players, awayOutcome),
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

      // 5. Bilheteria usando stadium_capacity DINÂMICO de save_clubs + lançamento no extrato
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

        await Promise.all([
          supabase
            .from('save_clubs')
            .update({ finance_balance: Number(homeClubState.finance_balance) + ticketRevenue })
            .eq('save_id', save.id)
            .eq('club_id', homeTeam.id),
          supabase.from('save_finances_ledger').insert({
            save_id: save.id,
            club_id: homeTeam.id,
            entry_date: currentDate,
            category: 'TICKETS',
            amount: ticketRevenue,
            description: `Bilheteria: ${homeTeam.name} x ${awayTeam.name} (${attendance.toLocaleString('pt-BR')} torcedores)`,
          }),
        ])
      }
    }
  }

  // 6. IA ativa no mercado: pequena chance diária de clube da IA fazer proposta por um atleta seu
  if (Math.random() < 0.08) {
    const { data: manager } = await supabase
      .from('managers')
      .select('club_id')
      .eq('save_id', save.id)
      .single()

    if (manager?.club_id) {
      const [{ data: userPlayers }, { data: richClubs }] = await Promise.all([
        supabase
          .from('save_players')
          .select('player_id, players(first_name, last_name, value)')
          .eq('save_id', save.id)
          .eq('club_id', manager.club_id)
          .limit(20),
        supabase
          .from('save_clubs')
          .select('club_id, finance_balance, clubs(name)')
          .eq('save_id', save.id)
          .neq('club_id', manager.club_id)
          .gt('finance_balance', 5000000)
          .limit(15),
      ])

      if (userPlayers && userPlayers.length > 0 && richClubs && richClubs.length > 0) {
        const targetPlayer: any = userPlayers[Math.floor(Math.random() * userPlayers.length)]
        const buyerClub: any = richClubs[Math.floor(Math.random() * richClubs.length)]
        const baseVal = Number(targetPlayer.players?.value || 1000000)
        const offerAmount = Math.round(baseVal * (0.9 + Math.random() * 0.35))

        if (Number(buyerClub.finance_balance) >= offerAmount) {
          await Promise.all([
            supabase.from('save_transfer_offers').insert({
              save_id: save.id,
              player_id: targetPlayer.player_id,
              buyer_club_id: buyerClub.club_id,
              seller_club_id: manager.club_id,
              offer_amount: offerAmount,
              offer_date: currentDate,
            }),
            supabase.from('save_news_events').insert({
              save_id: save.id,
              event_date: currentDate,
              category: 'TRANSFER',
              title: `Proposta por ${targetPlayer.players?.first_name} ${targetPlayer.players?.last_name}`,
              body: `${buyerClub.clubs?.name || 'Um clube'} enviou uma proposta oficial pelo atleta. Confira na aba Mercado.`,
            }),
          ])
        }
      }
    }
  }

  // 7. Avança data sem deslocamento de timezone + autosave automático pós-partida
  const nextDateStr = addDaysISO(currentDate, 1)
  const nowIso = new Date().toISOString()
  await supabase
    .from('saves')
    .update({ current_date: nextDateStr, updated_at: nowIso, last_event_at: nowIso })
    .eq('id', save.id)

  if (matches && matches.length > 0) {
    await supabase.from('save_snapshots').insert({
      save_id: save.id,
      label: `Autosave pós-rodada (${currentDate})`,
      game_date: nextDateStr,
      season_year: save.current_season || 2026,
      snapshot_meta: { trigger: 'post_match', matches_played: matches.length },
    })
  }

  revalidatePath(`/play/${save.id}`)
  revalidatePath(`/play/${save.id}/finances`)
  revalidatePath(`/play/${save.id}/squad`)
  revalidatePath(`/play/${save.id}/calendar`)
  revalidatePath(`/play/${save.id}/competitions`)
}

export async function startNextSeason(saveId: string) {
  const parsedSaveId = uuidSchema.safeParse(saveId)
  if (!parsedSaveId.success) {
    throw new Error('Identificador de carreira inválido.')
  }

  const { supabase } = await requireAuthenticatedUser()
  const { error } = await supabase.rpc('advance_season', {
    p_save_id: parsedSaveId.data,
  })

  if (error) {
    console.error('advance_season RPC error:', error)
    throw new Error('Não foi possível iniciar a próxima temporada.')
  }

  revalidatePath(`/play/${parsedSaveId.data}`)
  revalidatePath(`/play/${parsedSaveId.data}/calendar`)
  revalidatePath(`/play/${parsedSaveId.data}/competitions`)
}

/**
 * Avança o calendário diretamente até a próxima partida do clube do usuário
 * (simulando no máximo 14 dias de jogos intermediários por chamada).
 */
export async function advanceToNextMatch(saveId: string) {
  const parsedSaveId = uuidSchema.safeParse(saveId)
  if (!parsedSaveId.success) {
    throw new Error('Identificador de carreira inválido.')
  }

  const { supabase, user } = await requireAuthenticatedUser()
  const save = await assertSaveOwnership(supabase, parsedSaveId.data, user.id)

  const { data: manager } = await supabase
    .from('managers')
    .select('club_id')
    .eq('save_id', save.id)
    .single()

  if (!manager?.club_id) {
    await advanceCalendar(save.id)
    return
  }

  const { data: nextMatch } = await supabase
    .from('save_matches')
    .select('match_date')
    .eq('save_id', save.id)
    .or(`home_team_id.eq.${manager.club_id},away_team_id.eq.${manager.club_id}`)
    .eq('played', false)
    .order('match_date', { ascending: true })
    .limit(1)
    .maybeSingle()

  if (!nextMatch?.match_date) {
    await advanceCalendar(save.id)
    return
  }

  const [y1, m1, d1] = save.current_date.split('-').map(Number)
  const [y2, m2, d2] = nextMatch.match_date.split('-').map(Number)
  const diffDays = Math.round(
    (Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / (1000 * 60 * 60 * 24)
  )
  const steps = Math.max(1, Math.min(14, diffDays + 1))

  for (let i = 0; i < steps; i++) {
    await advanceCalendar(save.id)
  }
}
