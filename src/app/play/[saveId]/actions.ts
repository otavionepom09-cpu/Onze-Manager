'use server'

import { revalidatePath } from 'next/cache'
import { simulateMatch } from '@/engine/match/simulator'
import { assertSaveOwnership, requireAuthenticatedUser } from '@/lib/supabase/session'
import { uuidSchema } from '@/lib/validation/schemas'
import { addDaysISO } from '@/lib/formatters'
import { ensureStateChampionshipDrawn } from '@/lib/game/autoDrawState'
import { processAutomaticDrawsAndStages } from '@/lib/game/autoDrawCompetitions'
import { runBallonDorCeremony } from '@/lib/game/ballonDorCeremony'
import {
  processTrainingInjuryRisk,
  runPerformanceProgressionCycle,
} from '@/lib/game/playerProgressionEngine'
import { advancePositionTraining } from '@/lib/game/positionTraining'
import { processHomeMatchGateRevenue } from '@/lib/game/matchdayRevenueEngine'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { PlayerAttributesFM } from '@/lib/constants/football'

async function runInChunks<T>(
  items: T[],
  chunkSize: number,
  worker: (item: T) => PromiseLike<unknown>
) {
  for (let i = 0; i < items.length; i += chunkSize) {
    await Promise.all(items.slice(i, i + chunkSize).map(worker))
  }
}

interface RawMatchRow {
  id: string
  home_team_id: string
  away_team_id: string
  competition_id: string
  season_year: number
  match_date: string
  home_team: { id: string; name: string; reputation: number | null } | { id: string; name: string; reputation: number | null }[]
  away_team: { id: string; name: string } | { id: string; name: string }[]
}

function unwrapOne<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? val[0] || null : val
}

async function simulateDateWindow(
  supabase: SupabaseClient,
  saveId: string,
  currentDate: string,
  endDateInclusive: string,
  currentSeason: number,
  userClubId: string | null
) {
  // 1. Carrega todas as partidas pendentes no intervalo em UMA única consulta
  const { data: rawMatches } = await supabase
    .from('save_matches')
    .select(`
      id,
      home_team_id,
      away_team_id,
      competition_id,
      season_year,
      match_date,
      home_team:clubs!home_team_id(id, name, reputation),
      away_team:clubs!away_team_id(id, name)
    `)
    .eq('save_id', saveId)
    .gte('match_date', currentDate)
    .lte('match_date', endDateInclusive)
    .eq('played', false)
    .order('match_date', { ascending: true })

  const matches = (rawMatches || []) as unknown as RawMatchRow[]
  let matchesPlayed = 0

  if (matches.length > 0) {
    const clubIdSet = new Set<string>()
    const homeClubIdSet = new Set<string>()
    const seasonSet = new Set<number>()
    const compIdSet = new Set<string>()

    for (const m of matches) {
      clubIdSet.add(m.home_team_id)
      clubIdSet.add(m.away_team_id)
      homeClubIdSet.add(m.home_team_id)
      seasonSet.add(m.season_year)
      if (m.competition_id) compIdSet.add(m.competition_id)
    }

    const clubIds = Array.from(clubIdSet)
    const homeClubIds = Array.from(homeClubIdSet)
    const seasons = Array.from(seasonSet)
    const compIds = Array.from(compIdSet)

    // 2. Carrega elenco (sem atributos pesados para IA), atributos só do clube do usuário, táticas, tabela e finanças EM PARALELO
    const [
      { data: allPlayers },
      { data: userAttrsRows },
      { data: allTactics },
      { data: allStandings },
      { data: allHomeClubs },
    ] = await Promise.all([
      supabase
        .from('save_players')
        .select('player_id, club_id, squad_status, current_overall, morale, fitness, players(first_name, last_name, position, overall, age, potential)')
        .eq('save_id', saveId)
        .in('club_id', clubIds),
      userClubId
        ? supabase
            .from('save_players')
            .select('player_id, players(player_attributes(*))')
            .eq('save_id', saveId)
            .eq('club_id', userClubId)
        : Promise.resolve({ data: [] as any[] }),
      supabase
        .from('save_tactics')
        .select('club_id, formation, mentality, play_style, pressing, defensive_line')
        .eq('save_id', saveId)
        .in('club_id', clubIds),
      supabase
        .from('save_competition_teams')
        .select('competition_id, club_id, season_year, points, played, won, drawn, lost, goals_for, goals_against')
        .eq('save_id', saveId)
        .in('competition_id', compIds)
        .in('season_year', seasons)
        .in('club_id', clubIds),
      supabase
        .from('save_clubs')
        .select('club_id, finance_balance, stadium_capacity')
        .eq('save_id', saveId)
        .in('club_id', homeClubIds),
    ])

    // Indexa atributos do clube do usuário em memória
    const userAttrsMap = new Map<string, PlayerAttributesFM>()
    for (const row of (userAttrsRows || []) as any[]) {
      const pObj = unwrapOne(row.players)
      const attr = unwrapOne(pObj?.player_attributes)
      if (attr) userAttrsMap.set(row.player_id, attr)
    }

    // Indexa jogadores por clube
    const playersByClub = new Map<string, any[]>()
    for (const row of (allPlayers || []) as any[]) {
      const p = unwrapOne(row.players)
      if (!p) continue
      const mapped = {
        id: row.player_id,
        club_id: row.club_id,
        squad_status: row.squad_status,
        current_overall: row.current_overall ?? p.overall,
        morale: row.morale ?? 80,
        fitness: row.fitness ?? 100,
        first_name: p.first_name,
        last_name: p.last_name,
        position: p.position,
        age: p.age,
        potential: p.potential ?? p.overall,
        overall: row.current_overall ?? p.overall,
        attributes: row.club_id === userClubId ? userAttrsMap.get(row.player_id) || null : null,
      }
      const list = playersByClub.get(row.club_id)
      if (list) list.push(mapped)
      else playersByClub.set(row.club_id, [mapped])
    }

    // Seleciona 11 titulares por clube
    const pickStarters = (clubId: string) => {
      const squad = playersByClub.get(clubId) || []
      const starters = squad.filter((p) => p.squad_status === 'STARTING')
      if (starters.length >= 11) return starters.slice(0, 11)
      const rest = squad
        .filter((p) => p.squad_status !== 'STARTING')
        .sort((a, b) => b.overall - a.overall)
      return [...starters, ...rest].slice(0, 11)
    }

    // Indexa táticas, tabela e clubes mandantes
    const tacticsByClub = new Map<string, any>()
    for (const t of allTactics || []) tacticsByClub.set(t.club_id, t)

    const standingsKey = (compId: string, clubId: string, year: number) =>
      `${compId}|${clubId}|${year}`
    const standingsMap = new Map<string, any>()
    const dirtyStandings = new Set<string>()
    for (const s of allStandings || []) {
      standingsMap.set(standingsKey(s.competition_id, s.club_id, s.season_year), { ...s })
    }

    const homeClubsMap = new Map<string, { finance_balance: number; stadium_capacity: number }>()
    const dirtyClubs = new Set<string>()
    for (const c of allHomeClubs || []) {
      homeClubsMap.set(c.club_id, {
        finance_balance: Number(c.finance_balance || 0),
        stadium_capacity: c.stadium_capacity || 10000,
      })
    }

    const matchUpdates: Array<{
      id: string
      home_score: number
      away_score: number
      events: any[]
      match_report: any
    }> = []

    const playerUpdatesMap = new Map<
      string,
      { player_id: string; current_overall: number; fitness: number; morale: number }
    >()
    const ledgerInserts: Array<{
      save_id: string
      club_id: string
      entry_date: string
      category: string
      amount: number
      description: string
    }> = []

    // 3. Simula TODAS as partidas em memória (< 10ms)
    for (const match of matches) {
      const homeInfo = unwrapOne(match.home_team)
      const awayInfo = unwrapOne(match.away_team)
      if (!homeInfo || !awayInfo) continue

      const homePlayers = pickStarters(match.home_team_id)
      const awayPlayers = pickStarters(match.away_team_id)
      const isUserMatch = match.home_team_id === userClubId || match.away_team_id === userClubId

      const result = simulateMatch(
        {
          id: homeInfo.id,
          name: homeInfo.name,
          players: homePlayers,
          isHome: true,
          tactics: tacticsByClub.get(homeInfo.id) || null,
        },
        {
          id: awayInfo.id,
          name: awayInfo.name,
          players: awayPlayers,
          isHome: false,
          tactics: tacticsByClub.get(awayInfo.id) || null,
        }
      )

      matchesPlayed++
      matchUpdates.push({
        id: match.id,
        home_score: result.homeScore,
        away_score: result.awayScore,
        // Guarda eventos completos e relatório detalhado no jogo do usuário; gols essenciais nos demais para velocidade
        events: isUserMatch ? result.events : result.events.filter((e) => e.type === 'GOAL'),
        match_report: isUserMatch ? result.report : {},
      })

      // Atualiza tabela em memória
      const hk = standingsKey(match.competition_id, homeInfo.id, match.season_year)
      const ak = standingsKey(match.competition_id, awayInfo.id, match.season_year)
      const hs = standingsMap.get(hk)
      const as = standingsMap.get(ak)

      const homeWin = result.homeScore > result.awayScore
      const awayWin = result.awayScore > result.homeScore
      const draw = result.homeScore === result.awayScore

      if (hs) {
        hs.played += 1
        hs.points += homeWin ? 3 : draw ? 1 : 0
        hs.won += homeWin ? 1 : 0
        hs.drawn += draw ? 1 : 0
        hs.lost += awayWin ? 1 : 0
        hs.goals_for += result.homeScore
        hs.goals_against += result.awayScore
        dirtyStandings.add(hk)
      }
      if (as) {
        as.played += 1
        as.points += awayWin ? 3 : draw ? 1 : 0
        as.won += awayWin ? 1 : 0
        as.drawn += draw ? 1 : 0
        as.lost += homeWin ? 1 : 0
        as.goals_for += result.awayScore
        as.goals_against += result.homeScore
        dirtyStandings.add(ak)
      }

      // Atualiza bilheteria em memória
      const hc = homeClubsMap.get(homeInfo.id)
      if (hc) {
        const rep = homeInfo.reputation || 50
        const attendance = Math.floor(hc.stadium_capacity * (Math.max(20, rep) / 100))
        const ticketRevenue = attendance * 20
        hc.finance_balance += ticketRevenue
        dirtyClubs.add(homeInfo.id)

        if (homeInfo.id === userClubId) {
          ledgerInserts.push({
            save_id: saveId,
            club_id: homeInfo.id,
            entry_date: match.match_date,
            category: 'TICKETS',
            amount: ticketRevenue,
            description: `Bilheteria: ${homeInfo.name} x ${awayInfo.name} (${attendance.toLocaleString('pt-BR')} torcedores)`,
          })
        }
      }

      // Atualiza evolução/fadiga/moral: sempre no clube do usuário, e só quando evolui/regride na IA
      const applyPostMatch = (teamPlayers: any[], moraleDelta: number, isUserTeam: boolean) => {
        for (const p of teamPlayers) {
          let newOvr = p.current_overall
          if (p.age <= 23 && newOvr < p.potential && Math.random() < 0.05) {
            newOvr = Math.min(p.potential, newOvr + 1)
          } else if (p.age >= 33 && Math.random() < 0.03) {
            newOvr = Math.max(30, newOvr - 1)
          }

          if (isUserTeam) {
            p.current_overall = newOvr
            p.fitness = Math.max(55, (p.fitness ?? 100) - (6 + Math.floor(Math.random() * 6)))
            p.morale = Math.max(10, Math.min(100, (p.morale ?? 80) + moraleDelta))
            playerUpdatesMap.set(p.id, {
              player_id: p.id,
              current_overall: p.current_overall,
              fitness: p.fitness,
              morale: p.morale,
            })
          } else if (newOvr !== p.current_overall) {
            p.current_overall = newOvr
            playerUpdatesMap.set(p.id, {
              player_id: p.id,
              current_overall: newOvr,
              fitness: p.fitness ?? 100,
              morale: p.morale ?? 80,
            })
          }
        }
      }

      applyPostMatch(homePlayers, homeWin ? 4 : draw ? 1 : -3, homeInfo.id === userClubId)
      applyPostMatch(awayPlayers, awayWin ? 4 : draw ? 1 : -3, awayInfo.id === userClubId)
    }

    // 4. Persiste tudo em paralelo com concorrência controlada
    await Promise.all([
      runInChunks(matchUpdates, 25, (u) =>
        supabase
          .from('save_matches')
          .update({
            home_score: u.home_score,
            away_score: u.away_score,
            played: true,
            events: u.events,
            match_report: u.match_report,
          })
          .eq('id', u.id)
          .eq('save_id', saveId)
      ),
      runInChunks(Array.from(dirtyStandings), 25, (key) => {
        const s = standingsMap.get(key)
        return supabase
          .from('save_competition_teams')
          .update({
            played: s.played,
            points: s.points,
            won: s.won,
            drawn: s.drawn,
            lost: s.lost,
            goals_for: s.goals_for,
            goals_against: s.goals_against,
          })
          .eq('save_id', saveId)
          .eq('competition_id', s.competition_id)
          .eq('club_id', s.club_id)
          .eq('season_year', s.season_year)
      }),
      runInChunks(Array.from(dirtyClubs), 25, (clubId) => {
        const c = homeClubsMap.get(clubId)!
        return supabase
          .from('save_clubs')
          .update({ finance_balance: c.finance_balance })
          .eq('save_id', saveId)
          .eq('club_id', clubId)
      }),
      runInChunks(Array.from(playerUpdatesMap.values()), 25, (pu) =>
        supabase
          .from('save_players')
          .update({
            current_overall: pu.current_overall,
            fitness: pu.fitness,
            morale: pu.morale,
          })
          .eq('save_id', saveId)
          .eq('player_id', pu.player_id)
      ),
      ledgerInserts.length > 0
        ? supabase.from('save_finances_ledger').insert(ledgerInserts)
        : Promise.resolve(),
    ])
  }

  // 5. IA ativa no mercado (1 checagem leve por avanço)
  if (userClubId && Math.random() < (matchesPlayed > 0 ? 0.18 : 0.08)) {
    const [{ data: userPlayers }, { data: richClubs }] = await Promise.all([
      supabase
        .from('save_players')
        .select('player_id, players(first_name, last_name, value)')
        .eq('save_id', saveId)
        .eq('club_id', userClubId)
        .limit(19),
      supabase
        .from('save_clubs')
        .select('club_id, finance_balance, clubs(name)')
        .eq('save_id', saveId)
        .neq('club_id', userClubId)
        .gt('finance_balance', 5000000)
        .limit(10),
    ])

    if (userPlayers && userPlayers.length > 0 && richClubs && richClubs.length > 0) {
      const targetPlayer: any = userPlayers[Math.floor(Math.random() * userPlayers.length)]
      const buyerClub: any = richClubs[Math.floor(Math.random() * richClubs.length)]
      const baseVal = Number(targetPlayer.players?.value || 1000000)
      const offerAmount = Math.round(baseVal * (0.9 + Math.random() * 0.35))

      if (Number(buyerClub.finance_balance) >= offerAmount) {
        await Promise.all([
          supabase.from('save_transfer_offers').insert({
            save_id: saveId,
            player_id: targetPlayer.player_id,
            buyer_club_id: buyerClub.club_id,
            seller_club_id: userClubId,
            offer_amount: offerAmount,
            offer_date: endDateInclusive,
          }),
          supabase.from('save_news_events').insert({
            save_id: saveId,
            event_date: endDateInclusive,
            category: 'TRANSFER',
            title: `Proposta por ${targetPlayer.players?.first_name} ${targetPlayer.players?.last_name}`,
            body: `${buyerClub.clubs?.name || 'Um clube'} enviou uma proposta oficial pelo atleta. Confira na aba Mercado.`,
          }),
        ])
      }
    }
  }

  // 6. Atualiza data do save + autosave pós-rodada + avaliação de empréstimos/Transfer Ban
  const nextDateStr = addDaysISO(endDateInclusive, 1)
  const nowIso = new Date().toISOString()

  await Promise.all([
    supabase
      .from('saves')
      .update({ current_date: nextDateStr, updated_at: nowIso, last_event_at: nowIso })
      .eq('id', saveId),
    matchesPlayed > 0
      ? supabase.from('save_snapshots').insert({
          save_id: saveId,
          label: `Autosave pós-rodada (${endDateInclusive})`,
          game_date: nextDateStr,
          season_year: currentSeason,
          snapshot_meta: { trigger: 'post_match', matches_played: matchesPlayed },
        })
      : Promise.resolve(),
  ])

  // 5b. Universo Global Vivo: movimentações entre clubes da IA (transferências reais e trocas de técnico)
  if (matchesPlayed > 0 && Math.random() < 0.22) {
    try {
      const [{ data: aiPlayers }, { data: aiClubs }] = await Promise.all([
        supabase
          .from('save_players')
          .select('player_id, club_id, current_overall, players(first_name, last_name, value), clubs!club_id(name)')
          .eq('save_id', saveId)
          .neq('club_id', userClubId || '00000000-0000-0000-0000-000000000000')
          .gte('current_overall', 74)
          .limit(24),
        supabase
          .from('save_clubs')
          .select('club_id, finance_balance, clubs(name, countries(name))')
          .eq('save_id', saveId)
          .neq('club_id', userClubId || '00000000-0000-0000-0000-000000000000')
          .gt('finance_balance', 15000000)
          .limit(16),
      ])

      if (aiPlayers && aiPlayers.length > 0 && aiClubs && aiClubs.length > 0) {
        const pickedP: any = aiPlayers[Math.floor(Math.random() * aiPlayers.length)]
        const pickedBuyer: any = aiClubs.find((c: any) => c.club_id !== pickedP.club_id)
        if (pickedBuyer) {
          const pMeta: any = unwrapOne(pickedP.players)
          const oldClub: any = unwrapOne(pickedP.clubs)
          const buyerClub: any = unwrapOne(pickedBuyer.clubs)
          const fee = Math.max(2000000, Number(pMeta?.value || 5000000))
          if (Number(pickedBuyer.finance_balance) >= fee) {
            await Promise.all([
              supabase
                .from('save_players')
                .update({ club_id: pickedBuyer.club_id })
                .eq('save_id', saveId)
                .eq('player_id', pickedP.player_id),
              supabase
                .from('save_clubs')
                .update({ finance_balance: Number(pickedBuyer.finance_balance) - fee })
                .eq('save_id', saveId)
                .eq('club_id', pickedBuyer.club_id),
              supabase.from('save_news_events').insert({
                save_id: saveId,
                event_date: endDateInclusive,
                category: 'TRANSFER',
                title: `Mercado Global: ${buyerClub?.name || 'Clube'} contrata ${pMeta?.first_name || ''} ${pMeta?.last_name || ''}`,
                body: `O ${buyerClub?.name || 'clube'} acertou a contratação de ${pMeta?.first_name || ''} ${pMeta?.last_name || ''} (OVR ${pickedP.current_overall}) junto ao ${oldClub?.name || 'clube anterior'} em movimentação de destaque no mercado internacional.`,
              }),
            ])
          }
        }
      }
    } catch {
      // Não bloqueia avanço do calendário
    }
  }

  // Executa rotinas pós-dia em PARALELO para máxima velocidade no +1 Dia / Próximo Jogo!
  const endYear = Number(endDateInclusive.slice(0, 4))
  const endMM = Number(endDateInclusive.slice(5, 7))
  const endDD = Number(endDateInclusive.slice(8, 10))
  const isMonthBoundary = endDD <= 3 || endDD >= 28
  const isBallonDorWindow = (endMM === 7 && endDD >= 30) || (endMM === 8 && endDD <= 7)
  const isSeasonClose = endMM === 12 && endDD >= 20
  const isBimonthlyClose = [2, 4, 6, 8, 10].includes(endMM) && endDD >= 27

  const postDayTasks: Promise<unknown>[] = []

  if (userClubId) {
    postDayTasks.push(
      processAutomaticDrawsAndStages(supabase, saveId, userClubId, currentSeason, endDateInclusive).catch(() => {})
    )
  }

  if (isMonthBoundary) {
    postDayTasks.push(
      Promise.resolve(supabase.rpc('evaluate_bank_loans_for_save', { p_save_id: saveId })).catch(() => {}),
      Promise.resolve(supabase.rpc('process_monthly_wages_for_save', { p_save_id: saveId })).catch(() => {})
    )
  }

  if (isBallonDorWindow) {
    postDayTasks.push(
      runBallonDorCeremony(supabase, saveId, endYear, `${endYear}-07-30`).catch(() => {})
    )
  }

  if (userClubId) {
    const startMs = new Date(`${currentDate}T12:00:00Z`).getTime()
    const endMs = new Date(`${endDateInclusive}T12:00:00Z`).getTime()
    const daysElapsed = Math.max(1, Math.round((endMs - startMs) / 86_400_000) + 1)
    postDayTasks.push(
      advancePositionTraining(supabase, saveId, userClubId, daysElapsed, endDateInclusive).catch(() => {})
    )
    if (isSeasonClose) {
      postDayTasks.push(
        runPerformanceProgressionCycle(supabase, saveId, userClubId, 'SEASON_END', endDateInclusive).catch(() => {})
      )
    } else if (isBimonthlyClose) {
      postDayTasks.push(
        runPerformanceProgressionCycle(supabase, saveId, userClubId, 'BIMONTHLY', endDateInclusive).catch(() => {})
      )
    }
    if (endDD % 4 === 0) {
      postDayTasks.push(
        processTrainingInjuryRisk(supabase, saveId, userClubId, endDateInclusive).catch(() => {})
      )
    }
  }

  if (postDayTasks.length > 0) {
    await Promise.all(postDayTasks)
  }

  // Revalida o layout do save inteiro uma única vez
  revalidatePath(`/play/${saveId}`, 'layout')
}

export async function advanceCalendar(saveId: string) {
  const parsedSaveId = uuidSchema.safeParse(saveId)
  if (!parsedSaveId.success) {
    throw new Error('Identificador de carreira inválido.')
  }

  const { supabase, user } = await requireAuthenticatedUser()
  const [save, { data: manager }] = await Promise.all([
    assertSaveOwnership(supabase, parsedSaveId.data, user.id),
    supabase.from('managers').select('club_id').eq('save_id', parsedSaveId.data).maybeSingle(),
  ])

  const userClubId = manager?.club_id || null

  // Benefício exclusivo de Gestão Diária no CT (+1 Dia):
  // Quem acompanha dia a dia ganha recuperação física extra (+3%), moral (+1%) e eventos diários no CT!
  // (Quem pula direto para o próximo jogo economiza tempo, mas perde esses bônus diários de vestiário/CT.)
  if (userClubId) {
    try {
      const { data: squad } = await supabase
        .from('save_players')
        .select('player_id, fitness, morale, squad_status, players(first_name, last_name, age)')
        .eq('save_id', save.id)
        .eq('club_id', userClubId)
        .in('squad_status', ['STARTING', 'BENCH'])

      if (squad && squad.length > 0) {
        const dailyUpdates: PromiseLike<unknown>[] = []
        for (const sp of squad as any[]) {
          const nextFit = Math.min(100, Number(sp.fitness ?? 90) + 3)
          const nextMor = Math.min(100, Number(sp.morale ?? 80) + 1)
          if (nextFit !== sp.fitness || nextMor !== sp.morale) {
            dailyUpdates.push(
              supabase
                .from('save_players')
                .update({ fitness: nextFit, morale: nextMor })
                .eq('save_id', save.id)
                .eq('player_id', sp.player_id)
            )
          }
        }

        // Evento diário exclusivo de CT (~45% de chance ao acompanhar dia a dia)
        const eventRoll = Math.random()
        if (eventRoll < 0.45) {
          if (eventRoll < 0.14) {
            // Destaque no treino
            const pick = squad[Math.floor(Math.random() * squad.length)] as any
            const pl = Array.isArray(pick.players) ? pick.players[0] : pick.players
            const pName = `${pl?.first_name || ''} ${pl?.last_name || ''}`.trim() || 'Atleta'
            dailyUpdates.push(
              supabase
                .from('save_players')
                .update({
                  morale: Math.min(100, Number(pick.morale ?? 80) + 4),
                  fitness: Math.min(100, Number(pick.fitness ?? 90) + 5),
                })
                .eq('save_id', save.id)
                .eq('player_id', pick.player_id),
              supabase.from('save_news_events').insert({
                save_id: save.id,
                event_date: save.current_date,
                category: 'CAREER',
                title: `🔥 Destaque no CT: ${pName} brilha no treino diário!`,
                body: `Sua presença ativa no dia a dia rendeu frutos: ${pName} se destacou no treino tático (+4 moral, +5% físico).`,
              })
            )
          } else if (eventRoll < 0.26) {
            // Fisioterapia extra para o jogador mais desgastado
            const tired = [...(squad as any[])].sort(
              (a, b) => Number(a.fitness ?? 100) - Number(b.fitness ?? 100)
            )[0]
            if (tired && Number(tired.fitness ?? 100) < 94) {
              const pl = Array.isArray(tired.players) ? tired.players[0] : tired.players
              const pName = `${pl?.first_name || ''} ${pl?.last_name || ''}`.trim() || 'Atleta'
              dailyUpdates.push(
                supabase
                  .from('save_players')
                  .update({ fitness: Math.min(100, Number(tired.fitness ?? 80) + 10) })
                  .eq('save_id', save.id)
                  .eq('player_id', tired.player_id),
                supabase.from('save_news_events').insert({
                  save_id: save.id,
                  event_date: save.current_date,
                  category: 'CAREER',
                  title: `🩺 Fisioterapia Extra: ${pName} acelera recuperação (+10% físico)`,
                  body: `Acompanhamento diário no Departamento Médico acelerou a recuperação muscular de ${pName}.`,
                })
              )
            }
          } else if (eventRoll < 0.36) {
            // Ação comercial / loja oficial
            const bonusEur = 60_000 + Math.floor(Math.random() * 12) * 10_000
            const { data: sc } = await supabase
              .from('save_clubs')
              .select('finance_balance')
              .eq('save_id', save.id)
              .eq('club_id', userClubId)
              .maybeSingle()
            if (sc) {
              dailyUpdates.push(
                supabase
                  .from('save_clubs')
                  .update({ finance_balance: Number(sc.finance_balance || 0) + bonusEur })
                  .eq('save_id', save.id)
                  .eq('club_id', userClubId),
                supabase.from('save_finances_ledger').insert({
                  save_id: save.id,
                  club_id: userClubId,
                  entry_date: save.current_date,
                  category: 'SPONSORSHIP',
                  amount: bonusEur,
                  description: 'Ação diária de marketing e loja oficial do clube',
                }),
                supabase.from('save_news_events').insert({
                  save_id: save.id,
                  event_date: save.current_date,
                  category: 'BOARD',
                  title: `💰 Loja Oficial em alta (+€ ${Math.round(bonusEur / 1000)} mil no caixa)`,
                  body: `A ação diária de engajamento com a torcida impulsionou a venda de camisas oficiais hoje!`,
                })
              )
            }
          } else {
            // Treino de bola parada elevando confiança coletiva
            dailyUpdates.push(
              supabase.from('save_news_events').insert({
                save_id: save.id,
                event_date: save.current_date,
                category: 'CAREER',
                title: '🎯 Treino de Bolas Paradas afiado no CT',
                body: 'A comissão comandou uma sessão extra de escanteios e faltas hoje — elenco ganha confiança e fôlego para a próxima partida!',
              })
            )
          }
        }

        if (dailyUpdates.length > 0) {
          await Promise.all(dailyUpdates)
        }
      }
    } catch {
      // bônus diário nunca bloqueia o avanço do calendário
    }
  }

  await simulateDateWindow(
    supabase,
    save.id,
    save.current_date,
    save.current_date,
    save.current_season || 2026,
    userClubId
  )
}

export async function startNextSeason(saveId: string) {
  const parsedSaveId = uuidSchema.safeParse(saveId)
  if (!parsedSaveId.success) {
    throw new Error('Identificador de carreira inválido.')
  }

  const { supabase, user } = await requireAuthenticatedUser()
  const save = await assertSaveOwnership(supabase, parsedSaveId.data, user.id)
  const currentSeason = save.current_season || 2026

  // Registra histórico e evolui reputação do treinador antes da virada
  const { data: manager } = await supabase
    .from('managers')
    .select('id, club_id, reputation, clubs(name, default_competition_id)')
    .eq('save_id', save.id)
    .maybeSingle()

  if (manager?.club_id) {
    const clubMeta = unwrapOne(manager.clubs as any)
    const { data: compRow } = await supabase
      .from('save_competition_teams')
      .select('competition_id, competitions(name)')
      .eq('save_id', save.id)
      .eq('club_id', manager.club_id)
      .eq('season_year', currentSeason)
      .limit(1)
      .maybeSingle()

    const compId = compRow?.competition_id || clubMeta?.default_competition_id
    const compName = unwrapOne(compRow?.competitions as any)?.name || 'Liga Nacional'

    if (compId) {
      const { data: table } = await supabase
        .from('save_competition_teams')
        .select('club_id, points, won, goals_for, goals_against')
        .eq('save_id', save.id)
        .eq('competition_id', compId)
        .eq('season_year', currentSeason)
        .order('points', { ascending: false })
        .order('won', { ascending: false })
        .order('goals_for', { ascending: false })

      const idx = (table || []).findIndex((r) => r.club_id === manager.club_id)
      const finalPos = idx >= 0 ? idx + 1 : null
      const pts = idx >= 0 ? (table![idx].points ?? 0) : 0
      const totalTeams = table?.length || 20

      let repDelta = 1
      if (finalPos === 1) repDelta = 8
      else if (finalPos && finalPos <= 4) repDelta = 4
      else if (finalPos && finalPos > totalTeams - 4) repDelta = -3

      const nextRep = Math.max(5, Math.min(99, Number(manager.reputation || 20) + repDelta))

      await Promise.all([
        supabase.from('manager_career_history').insert({
          save_id: save.id,
          club_id: manager.club_id,
          club_name: clubMeta?.name || 'Clube',
          season_year: currentSeason,
          competition_name: compName,
          final_position: finalPos,
          points: pts,
          summary:
            finalPos === 1
              ? `Campeão da ${compName} (${currentSeason}) com ${pts} pontos!`
              : `Encerrou a ${compName} (${currentSeason}) em ${finalPos ?? '—'}º lugar com ${pts} pontos.`,
        }),
        supabase
          .from('managers')
          .update({ reputation: nextRep })
          .eq('id', manager.id)
          .eq('save_id', save.id),
        supabase.from('save_news_events').insert({
          save_id: save.id,
          event_date: save.current_date,
          category: 'SEASON',
          title:
            finalPos === 1
              ? `🏆 CAMPEÃO! ${clubMeta?.name} conquista a ${compName} ${currentSeason}`
              : `Fim da Temporada ${currentSeason} — ${finalPos ?? '—'}º lugar`,
          body: `Sua reputação foi atualizada para ${nextRep} (${repDelta >= 0 ? `+${repDelta}` : repDelta}).`,
        }),
      ])
    }
  }

  const { error } = await supabase.rpc('advance_season', {
    p_save_id: parsedSaveId.data,
  })

  if (error) {
    console.error('advance_season RPC error:', error)
    throw new Error('Não foi possível iniciar a próxima temporada.')
  }

  // Sorteia automaticamente o Campeonato Estadual da nova temporada (ex: 2027, 2028...)!
  if (manager?.club_id) {
    const nextSeason = currentSeason + 1
    await ensureStateChampionshipDrawn(
      supabase,
      parsedSaveId.data,
      manager.club_id,
      nextSeason,
      `${nextSeason}-01-01`
    )
  }

  revalidatePath(`/play/${parsedSaveId.data}`, 'layout')
}

/**
 * Avança o calendário diretamente até a próxima partida do clube do usuário
 * em UMA única passagem em lote (dezenas de vezes mais rápido!).
 */
export async function advanceToNextMatch(saveId: string) {
  const parsedSaveId = uuidSchema.safeParse(saveId)
  if (!parsedSaveId.success) {
    throw new Error('Identificador de carreira inválido.')
  }

  const { supabase, user } = await requireAuthenticatedUser()
  const [save, { data: manager }] = await Promise.all([
    assertSaveOwnership(supabase, parsedSaveId.data, user.id),
    supabase.from('managers').select('club_id').eq('save_id', parsedSaveId.data).maybeSingle(),
  ])

  const userClubId = manager?.club_id || null
  if (!userClubId) {
    await simulateDateWindow(
      supabase,
      save.id,
      save.current_date,
      save.current_date,
      save.current_season || 2026,
      null
    )
    return
  }

  const { data: nextMatch } = await supabase
    .from('save_matches')
    .select('match_date')
    .eq('save_id', save.id)
    .or(`home_team_id.eq.${userClubId},away_team_id.eq.${userClubId}`)
    .eq('played', false)
    .order('match_date', { ascending: true })
    .limit(1)
    .maybeSingle()

  const endDate = nextMatch?.match_date || save.current_date
  await simulateDateWindow(
    supabase,
    save.id,
    save.current_date,
    endDate,
    save.current_season || 2026,
    userClubId
  )
}

/**
 * Persiste o resultado de uma partida jogada no Dia de Jogo Vivo (Matchday),
 * atualiza classificação, bilheteria, moral/fadiga e simula o restante da rodada.
 */
export async function finalizeLiveMatch(input: {
  saveId: string
  matchId: string
  homeScore: number
  awayScore: number
  events: any[]
  report: any
}): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const parsedSave = uuidSchema.safeParse(input.saveId)
    const parsedMatch = uuidSchema.safeParse(input.matchId)
    if (!parsedSave.success || !parsedMatch.success) {
      return { success: false, error: 'Identificadores inválidos.' }
    }

    const homeScore = Math.max(0, Math.min(20, Math.round(Number(input.homeScore) || 0)))
    const awayScore = Math.max(0, Math.min(20, Math.round(Number(input.awayScore) || 0)))

    const { supabase, user } = await requireAuthenticatedUser()
    const [save, { data: manager }, { data: match }] = await Promise.all([
      assertSaveOwnership(supabase, parsedSave.data, user.id),
      supabase.from('managers').select('club_id').eq('save_id', parsedSave.data).maybeSingle(),
      supabase
        .from('save_matches')
        .select('id, home_team_id, away_team_id, competition_id, season_year, match_date, played, home_team:clubs!home_team_id(id, name, reputation), away_team:clubs!away_team_id(id, name)')
        .eq('id', parsedMatch.data)
        .eq('save_id', parsedSave.data)
        .single(),
    ])

    if (!match) {
      return { success: false, error: 'Partida não encontrada.' }
    }

    const userClubId = manager?.club_id || null
    if (match.home_team_id !== userClubId && match.away_team_id !== userClubId) {
      return { success: false, error: 'Você não pode finalizar uma partida de outro clube.' }
    }

    if (match.played) {
      return { success: true }
    }

    // 1. Grava resultado e relatório da partida ao vivo
    const { error: updateErr } = await supabase
      .from('save_matches')
      .update({
        home_score: homeScore,
        away_score: awayScore,
        played: true,
        events: Array.isArray(input.events) ? input.events : [],
        match_report: input.report || {},
      })
      .eq('id', match.id)
      .eq('save_id', save.id)
      .eq('played', false)

    if (updateErr) {
      return { success: false, error: 'Erro ao salvar resultado da partida.' }
    }

    // 1b. Bilheteria real do jogo em casa + abatimento automático de dívida bancária (60% se endividado!)
    if (match.home_team_id === userClubId) {
      try {
        const hMeta: any = Array.isArray(match.home_team) ? match.home_team[0] : match.home_team
        const aMeta: any = Array.isArray(match.away_team) ? match.away_team[0] : match.away_team
        await processHomeMatchGateRevenue({
          supabase,
          saveId: save.id,
          userClubId,
          homeClubName: hMeta?.name || 'Seu Clube',
          awayClubName: aMeta?.name || 'Adversário',
          matchDate: match.match_date || save.current_date || '2026-01-01',
        })
      } catch {
        // Fallback silencioso
      }
    }

    // 2. Atualiza tabela, bilheteria e moral do clube do usuário em paralelo
    const homeWin = homeScore > awayScore
    const awayWin = awayScore > homeScore
    const draw = homeScore === awayScore

    const [{ data: homeStanding }, { data: awayStanding }, { data: homeClubState }] =
      await Promise.all([
        supabase
          .from('save_competition_teams')
          .select('*')
          .eq('save_id', save.id)
          .eq('competition_id', match.competition_id)
          .eq('club_id', match.home_team_id)
          .eq('season_year', match.season_year)
          .maybeSingle(),
        supabase
          .from('save_competition_teams')
          .select('*')
          .eq('save_id', save.id)
          .eq('competition_id', match.competition_id)
          .eq('club_id', match.away_team_id)
          .eq('season_year', match.season_year)
          .maybeSingle(),
        supabase
          .from('save_clubs')
          .select('finance_balance, stadium_capacity')
          .eq('save_id', save.id)
          .eq('club_id', match.home_team_id)
          .maybeSingle(),
      ])

    const homeMeta = unwrapOne(match.home_team as any)
    const awayMeta = unwrapOne(match.away_team as any)

    const sideUpdates: PromiseLike<unknown>[] = []

    if (homeStanding) {
      sideUpdates.push(
        supabase
          .from('save_competition_teams')
          .update({
            played: homeStanding.played + 1,
            points: homeStanding.points + (homeWin ? 3 : draw ? 1 : 0),
            won: homeStanding.won + (homeWin ? 1 : 0),
            drawn: homeStanding.drawn + (draw ? 1 : 0),
            lost: homeStanding.lost + (awayWin ? 1 : 0),
            goals_for: homeStanding.goals_for + homeScore,
            goals_against: homeStanding.goals_against + awayScore,
          })
          .eq('save_id', save.id)
          .eq('competition_id', match.competition_id)
          .eq('club_id', match.home_team_id)
          .eq('season_year', match.season_year)
      )
    }

    if (awayStanding) {
      sideUpdates.push(
        supabase
          .from('save_competition_teams')
          .update({
            played: awayStanding.played + 1,
            points: awayStanding.points + (awayWin ? 3 : draw ? 1 : 0),
            won: awayStanding.won + (awayWin ? 1 : 0),
            drawn: awayStanding.drawn + (draw ? 1 : 0),
            lost: awayStanding.lost + (homeWin ? 1 : 0),
            goals_for: awayStanding.goals_for + awayScore,
            goals_against: awayStanding.goals_against + homeScore,
          })
          .eq('save_id', save.id)
          .eq('competition_id', match.competition_id)
          .eq('club_id', match.away_team_id)
          .eq('season_year', match.season_year)
      )
    }

    if (homeClubState) {
      const rep = homeMeta?.reputation || 50
      const capacity = homeClubState.stadium_capacity || 10000
      const attendance = Math.floor(capacity * (Math.max(20, rep) / 100))
      const ticketRevenue = attendance * 20

      sideUpdates.push(
        supabase
          .from('save_clubs')
          .update({ finance_balance: Number(homeClubState.finance_balance) + ticketRevenue })
          .eq('save_id', save.id)
          .eq('club_id', match.home_team_id)
      )

      if (match.home_team_id === userClubId) {
        sideUpdates.push(
          supabase.from('save_finances_ledger').insert({
            save_id: save.id,
            club_id: match.home_team_id,
            entry_date: match.match_date,
            category: 'TICKETS',
            amount: ticketRevenue,
            description: `Bilheteria: ${homeMeta?.name || 'Mandante'} x ${awayMeta?.name || 'Visitante'} (${attendance.toLocaleString('pt-BR')} torcedores)`,
          })
        )
      }
    }

    await Promise.all(sideUpdates)

    // 3. Simula o restante das partidas do universo até a data deste jogo e avança o calendário
    await simulateDateWindow(
      supabase,
      save.id,
      save.current_date,
      match.match_date,
      save.current_season || 2026,
      userClubId
    )

    return { success: true }
  } catch (err) {
    console.error('finalizeLiveMatch error:', err)
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Erro ao finalizar partida.',
    }
  }
}

export async function holdPressConference(
  saveId: string,
  tone: 'PRAISE' | 'DEMAND' | 'CALM'
): Promise<{ success: true; message: string } | { success: false; error: string }> {
  const parsed = uuidSchema.safeParse(saveId)
  if (!parsed.success) return { success: false, error: 'Carreira inválida.' }

  const { supabase, user } = await requireAuthenticatedUser()
  const save = await assertSaveOwnership(supabase, parsed.data, user.id)

  const { data: manager } = await supabase
    .from('managers')
    .select('club_id, name')
    .eq('save_id', save.id)
    .maybeSingle()

  if (!manager?.club_id) return { success: false, error: 'Clube não encontrado.' }

  const headline =
    tone === 'PRAISE'
      ? `${manager.name} elogia entrega do grupo em coletiva`
      : tone === 'DEMAND'
      ? `${manager.name} cobra padrão de campeão e foco total`
      : `${manager.name} blinda o vestiário contra pressão externa`

  const body =
    tone === 'PRAISE'
      ? 'O elenco reagiu positivamente às palavras do treinador. Moral do grupo elevada!'
      : tone === 'DEMAND'
      ? 'A diretoria aprovou a postura firme e ambiciosa diante da imprensa.'
      : 'Ambiente tranquilo no centro de treinamento para a sequência de jogos.'

  await Promise.all([
    supabase
      .from('save_players')
      .update({ morale: tone === 'PRAISE' ? 95 : tone === 'CALM' ? 88 : 84 })
      .eq('save_id', save.id)
      .eq('club_id', manager.club_id),
    supabase.from('save_news_events').insert({
      save_id: save.id,
      event_date: save.current_date,
      category: 'BOARD',
      title: headline,
      body,
    }),
  ])

  revalidatePath(`/play/${save.id}`, 'layout')
  return { success: true, message: body }
}

export async function startNationalCupAction(saveId: string) {
  const parsed = uuidSchema.safeParse(saveId)
  if (!parsed.success) return
  const { supabase } = await requireAuthenticatedUser()
  await supabase.rpc('start_national_cup', { p_save_id: parsed.data })
  revalidatePath(`/play/${parsed.data}`, 'layout')
}

export async function startContinentalCupAction(saveId: string) {
  const parsed = uuidSchema.safeParse(saveId)
  if (!parsed.success) return
  const { supabase } = await requireAuthenticatedUser()
  await supabase.rpc('start_continental_cup', { p_save_id: parsed.data })
  revalidatePath(`/play/${parsed.data}`, 'layout')
}

/**
 * Fase Preliminar (Pré-Libertadores na América do Sul / Play-off da UEFA Champions League na Europa).
 * Os 4 vencedores avançam para a Fase Principal (Oitavas); os 4 eliminados caem para Sul-Americana / Europa League.
 */
export async function startPreliminaryContinentalAction(saveId: string) {
  const parsed = uuidSchema.safeParse(saveId)
  if (!parsed.success) return
  const { supabase, user } = await requireAuthenticatedUser()
  const save = await assertSaveOwnership(supabase, parsed.data, user.id)

  const { data: manager } = await supabase
    .from('managers')
    .select('club_id, clubs(country_id, countries(code))')
    .eq('save_id', save.id)
    .single()

  if (!manager?.club_id) return
  const clubObj: any = unwrapOne(manager.clubs as any)
  const countryCode = unwrapOne(clubObj?.countries)?.code || 'BRA'
  const isSouthAmerica = countryCode === 'BRA'

  const continentalCompId = isSouthAmerica
    ? '99999999-9999-4999-a999-000000000001'
    : '99999999-9999-4999-a999-000000000002'
  const prelimLabel = isSouthAmerica ? 'Pré-Libertadores' : 'Play-off da UEFA Champions League'
  const season = save.current_season || 2026

  const { data: existing } = await supabase
    .from('save_matches')
    .select('id')
    .eq('save_id', save.id)
    .eq('competition_id', continentalCompId)
    .eq('season_year', season)
    .limit(1)

  if (existing && existing.length > 0) return

  const regionCodes = isSouthAmerica
    ? ['BRA', 'ARG', 'MEX', 'USA', 'COL', 'URU', 'CHI', 'ECU', 'PAR', 'PER', 'BOL', 'VEN']
    : ['ESP', 'ENG', 'ITA', 'GER', 'FRA', 'POR', 'NED', 'KSA', 'JPN', 'BEL', 'SCO', 'TUR', 'AUT', 'SUI', 'GRE', 'CZE', 'UKR', 'CRO', 'SRB', 'DEN', 'NOR', 'SWE', 'POL', 'ROU', 'HUN']

  const { data: regionClubs } = await supabase
    .from('clubs')
    .select('id, reputation, countries!inner(code)')
    .in('countries.code', regionCodes)
    .neq('id', manager.club_id)
    .order('reputation', { ascending: false })
    .limit(36)

  // Seleciona 7 clubes competitivos da faixa intermediária-alta (equivalente a 5º/6º + sul-americanos/europeus de pré)
  const pool = (regionClubs || []).slice(6, 30).sort(() => Math.random() - 0.5).slice(0, 7)
  if (pool.length < 7) return

  const participants = [manager.club_id, ...pool.map((c: any) => c.id)].sort(() => Math.random() - 0.5)
  const matchDate = addDaysISO(save.current_date, 5)

  const rows = []
  for (let i = 0; i < 8; i += 2) {
    rows.push({
      save_id: save.id,
      competition_id: continentalCompId,
      home_team_id: participants[i],
      away_team_id: participants[i + 1],
      match_date: matchDate,
      season_year: season,
      stage: 'PRELIMINARY',
      is_knockout: true,
    })
  }

  await Promise.all([
    supabase.from('save_matches').insert(rows),
    supabase.from('save_news_events').insert({
      save_id: save.id,
      event_date: save.current_date,
      category: 'MATCH',
      title: `Sorteio da ${prelimLabel} (${season})`,
      body: `8 clubes disputam 4 vagas na Fase Principal! Os vencedores avançam à ${isSouthAmerica ? 'Copa Libertadores' : 'UEFA Champions League'} e os eliminados caem para a ${isSouthAmerica ? 'Copa Sul-Americana' : 'UEFA Europa League'}.`,
    }),
  ])

  revalidatePath(`/play/${save.id}`, 'layout')
}

/**
 * Conclui a Pré-Libertadores / Play-off UCL:
 * - Os 4 vencedores entram nas Oitavas da competição principal (com 12 classificados diretos)
 * - Os 4 eliminados caem automaticamente para a Copa Sul-Americana / UEFA Europa League!
 */
export async function advancePreliminaryToMainAction(saveId: string) {
  const parsed = uuidSchema.safeParse(saveId)
  if (!parsed.success) return
  const { supabase, user } = await requireAuthenticatedUser()
  const save = await assertSaveOwnership(supabase, parsed.data, user.id)

  const { data: manager } = await supabase
    .from('managers')
    .select('club_id, clubs(country_id, countries(code))')
    .eq('save_id', save.id)
    .single()

  if (!manager?.club_id) return
  const clubObj: any = unwrapOne(manager.clubs as any)
  const countryCode = unwrapOne(clubObj?.countries)?.code || 'BRA'
  const isSouthAmerica = countryCode === 'BRA'
  const season = save.current_season || 2026

  const mainCompId = isSouthAmerica
    ? '99999999-9999-4999-a999-000000000001'
    : '99999999-9999-4999-a999-000000000002'

  const { data: prelimMatches } = await supabase
    .from('save_matches')
    .select('id, home_team_id, away_team_id, home_score, away_score, played')
    .eq('save_id', save.id)
    .eq('competition_id', mainCompId)
    .eq('season_year', season)
    .eq('stage', 'PRELIMINARY')

  if (!prelimMatches || prelimMatches.length === 0 || !prelimMatches.every((m) => m.played)) {
    return
  }

  // Evita duplicar se Oitavas já existirem
  const { data: existingR16 } = await supabase
    .from('save_matches')
    .select('id')
    .eq('save_id', save.id)
    .eq('competition_id', mainCompId)
    .eq('season_year', season)
    .eq('stage', 'ROUND_OF_16')
    .limit(1)

  if (existingR16 && existingR16.length > 0) return

  const winners: string[] = []
  const losers: string[] = []
  for (const m of prelimMatches) {
    const hs = Number(m.home_score ?? 0)
    const as = Number(m.away_score ?? 0)
    if (hs >= as) {
      winners.push(m.home_team_id)
      losers.push(m.away_team_id)
    } else {
      winners.push(m.away_team_id)
      losers.push(m.home_team_id)
    }
  }

  const used = new Set([...winners, ...losers])
  const regionCodes = isSouthAmerica
    ? ['BRA', 'ARG', 'MEX', 'USA', 'COL', 'URU', 'CHI', 'ECU', 'PAR', 'PER', 'BOL', 'VEN']
    : ['ESP', 'ENG', 'ITA', 'GER', 'FRA', 'POR', 'NED', 'KSA', 'JPN', 'BEL', 'SCO', 'TUR', 'AUT', 'SUI', 'GRE', 'CZE', 'UKR', 'CRO', 'SRB', 'DEN', 'NOR', 'SWE', 'POL', 'ROU', 'HUN']

  const { data: topClubs } = await supabase
    .from('clubs')
    .select('id, reputation, countries!inner(code)')
    .in('countries.code', regionCodes)
    .order('reputation', { ascending: false })
    .limit(48)

  const directQualifiers = (topClubs || [])
    .map((c: any) => c.id as string)
    .filter((id) => !used.has(id))
    .slice(0, 12)

  const mainParticipants = [...winners, ...directQualifiers].sort(() => Math.random() - 0.5)
  const r16Date = addDaysISO(save.current_date, 8)
  const mainRows = []
  for (let i = 0; i + 1 < mainParticipants.length; i += 2) {
    mainRows.push({
      save_id: save.id,
      competition_id: mainCompId,
      home_team_id: mainParticipants[i],
      away_team_id: mainParticipants[i + 1],
      match_date: r16Date,
      season_year: season,
      stage: 'ROUND_OF_16',
      is_knockout: true,
    })
  }

  // Redireciona os 4 eliminados para Sul-Americana / UEFA Europa League!
  const secondarySlug = isSouthAmerica ? 'conmebol-sul-americana' : 'uefa-europa-league'
  const { data: secComp } = await supabase
    .from('competitions')
    .select('id, name')
    .eq('slug', secondarySlug)
    .maybeSingle()

  const secRows: any[] = []
  if (secComp?.id) {
    const { data: existingSec } = await supabase
      .from('save_matches')
      .select('id')
      .eq('save_id', save.id)
      .eq('competition_id', secComp.id)
      .eq('season_year', season)
      .limit(1)

    if (!existingSec || existingSec.length === 0) {
      const mainSet = new Set(mainParticipants)
      const secExtra = (topClubs || [])
        .map((c: any) => c.id as string)
        .filter((id) => !mainSet.has(id) && !losers.includes(id))
        .slice(0, 12)
      const secParticipants = [...losers, ...secExtra].sort(() => Math.random() - 0.5)
      for (let i = 0; i + 1 < secParticipants.length; i += 2) {
        secRows.push({
          save_id: save.id,
          competition_id: secComp.id,
          home_team_id: secParticipants[i],
          away_team_id: secParticipants[i + 1],
          match_date: addDaysISO(save.current_date, 9),
          season_year: season,
          stage: 'ROUND_OF_16',
          is_knockout: true,
        })
      }
    }
  }

  await Promise.all([
    mainRows.length > 0 ? supabase.from('save_matches').insert(mainRows) : Promise.resolve(),
    secRows.length > 0 ? supabase.from('save_matches').insert(secRows) : Promise.resolve(),
    supabase.from('save_news_events').insert({
      save_id: save.id,
      event_date: save.current_date,
      category: 'MATCH',
      title: isSouthAmerica
        ? `Pré-Libertadores concluída: Oitavas da Libertadores & Sul-Americana definidas!`
        : `Play-offs concluídos: Oitavas da Champions & Europa League definidas!`,
      body: `Os 4 vencedores da fase preliminar avançaram para as Oitavas de Final ao lado dos classificados diretos, enquanto os 4 eliminados foram redirecionados para a ${secComp?.name || (isSouthAmerica ? 'Copa Sul-Americana' : 'UEFA Europa League')}.`,
    }),
  ])

  revalidatePath(`/play/${save.id}`, 'layout')
}

/**
 * Sorteia diretamente a Copa Sul-Americana (Brasil) ou UEFA Europa League (Europa).
 */
export async function startSecondaryContinentalAction(saveId: string) {
  const parsed = uuidSchema.safeParse(saveId)
  if (!parsed.success) return
  const { supabase, user } = await requireAuthenticatedUser()
  const save = await assertSaveOwnership(supabase, parsed.data, user.id)

  const { data: manager } = await supabase
    .from('managers')
    .select('club_id, clubs(country_id, countries(code))')
    .eq('save_id', save.id)
    .single()

  if (!manager?.club_id) return
  const clubObj: any = unwrapOne(manager.clubs as any)
  const countryCode = unwrapOne(clubObj?.countries)?.code || 'BRA'
  const isSouthAmerica = countryCode === 'BRA'
  const season = save.current_season || 2026

  const secondarySlug = isSouthAmerica ? 'conmebol-sul-americana' : 'uefa-europa-league'
  const { data: secComp } = await supabase
    .from('competitions')
    .select('id, name')
    .eq('slug', secondarySlug)
    .maybeSingle()

  if (!secComp?.id) return

  const { data: existing } = await supabase
    .from('save_matches')
    .select('id')
    .eq('save_id', save.id)
    .eq('competition_id', secComp.id)
    .eq('season_year', season)
    .limit(1)

  if (existing && existing.length > 0) return

  const regionCodes = isSouthAmerica
    ? ['BRA', 'ARG', 'MEX', 'USA', 'COL', 'URU', 'CHI', 'ECU', 'PAR', 'PER', 'BOL', 'VEN']
    : ['ESP', 'ENG', 'ITA', 'GER', 'FRA', 'POR', 'NED', 'KSA', 'JPN', 'BEL', 'SCO', 'TUR', 'AUT', 'SUI', 'GRE', 'CZE', 'UKR', 'CRO', 'SRB', 'DEN', 'NOR', 'SWE', 'POL', 'ROU', 'HUN']

  const { data: pool } = await supabase
    .from('clubs')
    .select('id, reputation, countries!inner(code)')
    .in('countries.code', regionCodes)
    .neq('id', manager.club_id)
    .order('reputation', { ascending: false })
    .limit(40)

  const others = (pool || []).slice(8, 36).sort(() => Math.random() - 0.5).slice(0, 15).map((c: any) => c.id)
  if (others.length < 15) return

  const participants = [manager.club_id, ...others].sort(() => Math.random() - 0.5)
  const matchDate = addDaysISO(save.current_date, 9)
  const rows = []
  for (let i = 0; i < 16; i += 2) {
    rows.push({
      save_id: save.id,
      competition_id: secComp.id,
      home_team_id: participants[i],
      away_team_id: participants[i + 1],
      match_date: matchDate,
      season_year: season,
      stage: 'ROUND_OF_16',
      is_knockout: true,
    })
  }

  await Promise.all([
    supabase.from('save_matches').insert(rows),
    supabase.from('save_news_events').insert({
      save_id: save.id,
      event_date: save.current_date,
      category: 'MATCH',
      title: `Sorteio: ${secComp.name} (${season})`,
      body: `As Oitavas de Final da ${secComp.name} foram definidas com 16 clubes reais do continente!`,
    }),
  ])

  revalidatePath(`/play/${save.id}`, 'layout')
}

export async function advanceCupStageAction(saveId: string, competitionId: string) {
  if (!uuidSchema.safeParse(saveId).success || !uuidSchema.safeParse(competitionId).success) return
  const { supabase } = await requireAuthenticatedUser()
  await supabase.rpc('advance_cup_stage', {
    p_save_id: saveId,
    p_competition_id: competitionId,
  })
  revalidatePath(`/play/${saveId}`, 'layout')
}

export async function startStateChampionshipAction(saveId: string) {
  if (!uuidSchema.safeParse(saveId).success) return
  const { supabase } = await requireAuthenticatedUser()
  await supabase.rpc('start_state_championship', { p_save_id: saveId })
  revalidatePath(`/play/${saveId}`, 'layout')
}

export async function generateSeasonAwardsAction(saveId: string) {
  if (!uuidSchema.safeParse(saveId).success) return
  const { supabase, user } = await requireAuthenticatedUser()
  const save = await assertSaveOwnership(supabase, saveId, user.id)

  const currentDate = save.current_date || '2026-01-01'
  const currentYear = Number(currentDate.slice(0, 4)) || 2026

  // Só permite realizar a cerimônia a partir de 30 de Julho (2 meses após o fim da temporada europeia em Maio)
  if (currentDate < `${currentYear}-07-30`) {
    return
  }

  await runBallonDorCeremony(supabase, saveId, currentYear, currentDate)
  revalidatePath(`/play/${saveId}`, 'layout')
}

export async function startSuperCupAction(saveId: string) {
  if (!uuidSchema.safeParse(saveId).success) return
  const { supabase } = await requireAuthenticatedUser()
  await supabase.rpc('start_super_cup', { p_save_id: saveId })
  revalidatePath(`/play/${saveId}`, 'layout')
}

export async function startIntercontinentalCupAction(saveId: string) {
  if (!uuidSchema.safeParse(saveId).success) return
  const { supabase } = await requireAuthenticatedUser()
  await supabase.rpc('start_intercontinental_cup', { p_save_id: saveId })
  revalidatePath(`/play/${saveId}`, 'layout')
}

export async function startSuperClubWorldCupAction(saveId: string) {
  if (!uuidSchema.safeParse(saveId).success) return
  const { supabase } = await requireAuthenticatedUser()
  await supabase.rpc('start_super_club_world_cup', { p_save_id: saveId })
  revalidatePath(`/play/${saveId}`, 'layout')
}
