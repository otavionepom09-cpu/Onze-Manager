import type { SupabaseClient } from '@supabase/supabase-js'
import { addDaysISO } from '@/lib/formatters'
import {
  ensureStateChampionshipDrawn,
  generateFourTeamGroupsSchedule,
  generatePartialRoundRobin,
  getStateFormatConfig,
  STATE_COMP_ID,
} from '@/lib/game/autoDrawState'
import {
  COPA_DO_BRASIL_2026_CLUBS,
  findClubIdByName,
  LIBERTADORES_2026_PAIRS,
  SUPERCOPA_BRASIL_2026,
  UCL_2025_26_R16_PAIRS,
} from '@/lib/constants/realDraws2026'

export const LIBERTADORES_COMP_ID = '99999999-9999-4999-a999-000000000001'
export const CHAMPIONS_COMP_ID = '99999999-9999-4999-a999-000000000002'
export const SUPERCUP_COMP_ID = '99999999-9999-4999-a999-000000000004'
export const INTERCONTINENTAL_COMP_ID = '99999999-9999-4999-a999-000000000005'
export const SUPER_WORLD_CUP_COMP_ID = '99999999-9999-4999-a999-000000000006'

export interface OfficialDrawSchedule {
  stateDrawDate: string
  superCupDrawDate: string
  nationalCupDrawDate: string
  prelimContinentalDrawDate: string
  mainContinentalDrawDate: string
  secondaryContinentalDrawDate: string
  superWorldCupDrawDate: string
  intercontinentalDrawDate: string
}

/**
 * Calendário oficial de sorteios das federações (FPF/FERJ/FMF/FGF, CBF, CONMEBOL, UEFA, FIFA).
 * Organizado por janela real para nenhuma competição atropelar outra:
 *  - 01/01: Estaduais (1ª Fase 6–8 rodadas em Jan–Fev → Mata-Mata em Março)
 *  - 20/01: Supercopa Nacional (jogo único no início de Fevereiro)
 *  - 05/02: Pré-Libertadores / Play-offs da Champions League (fase preliminar)
 *  - 15/02: Copa Nacional (100% Mata-Mata: Copa do Brasil, Copa del Rey, FA Cup, DFB-Pokal...)
 *  - Março: Fase de Grupos da Libertadores & Sul-Americana (6 rodadas) / Fase de Liga da Champions & Europa League (8 rodadas)
 *  - 01/06: Super Mundial de Clubes da FIFA
 *  - Jul–Nov: Mata-Mata Continental (Quartas → Semifinal → Final)
 *  - 01/12: Copa Intercontinental da FIFA
 */
export function getOfficialDrawSchedule(seasonYear: number, countryCode: string): OfficialDrawSchedule {
  const isBra = countryCode === 'BRA'
  return {
    stateDrawDate: `${seasonYear}-01-01`,
    superCupDrawDate: isBra ? `${seasonYear}-01-20` : `${seasonYear}-01-18`,
    prelimContinentalDrawDate: `${seasonYear}-02-05`,
    nationalCupDrawDate: isBra ? `${seasonYear}-02-18` : `${seasonYear}-01-28`,
    mainContinentalDrawDate: `${seasonYear}-03-10`,
    secondaryContinentalDrawDate: `${seasonYear}-03-12`,
    superWorldCupDrawDate: `${seasonYear}-06-01`,
    intercontinentalDrawDate: `${seasonYear}-12-01`,
  }
}

function computeGroupStageRanking(
  matches: Array<{
    home_team_id: string
    away_team_id: string
    home_score?: number | null
    away_score?: number | null
    played?: boolean
  }>
): string[] {
  const table = new Map<string, { pts: number; wins: number; gf: number; ga: number }>()
  const ensure = (id: string) => {
    let row = table.get(id)
    if (!row) {
      row = { pts: 0, wins: 0, gf: 0, ga: 0 }
      table.set(id, row)
    }
    return row
  }
  for (const m of matches) {
    const h = ensure(m.home_team_id)
    const a = ensure(m.away_team_id)
    if (!m.played) continue
    const hs = Number(m.home_score ?? 0)
    const as_ = Number(m.away_score ?? 0)
    h.gf += hs
    h.ga += as_
    a.gf += as_
    a.ga += hs
    if (hs > as_) {
      h.pts += 3
      h.wins += 1
    } else if (as_ > hs) {
      a.pts += 3
      a.wins += 1
    } else {
      h.pts += 1
      a.pts += 1
    }
  }
  return Array.from(table.entries())
    .sort(([, a], [, b]) => {
      if (b.pts !== a.pts) return b.pts - a.pts
      if (b.wins !== a.wins) return b.wins - a.wins
      const gdA = a.gf - a.ga
      const gdB = b.gf - b.ga
      if (gdB !== gdA) return gdB - gdA
      return b.gf - a.gf
    })
    .map(([id]) => id)
}

export async function processAutomaticDrawsAndStages(
  supabase: SupabaseClient,
  saveId: string,
  userClubId: string,
  seasonYear: number,
  currentDate: string
) {
  try {
    const { data: club } = await supabase
      .from('clubs')
      .select('id, country_id, state_code, countries!inner(code)')
      .eq('id', userClubId)
      .single()

    if (!club) return
    const countryObj: any = Array.isArray(club.countries) ? club.countries[0] : club.countries
    const countryCode = countryObj?.code || 'BRA'
    const isBra = countryCode === 'BRA'
    const isLibertadoresRegion = ['BRA', 'ARG', 'MEX', 'USA', 'COL', 'URU', 'CHI'].includes(countryCode)
    const sched = getOfficialDrawSchedule(seasonYear, countryCode)

    const mainContId = isLibertadoresRegion ? LIBERTADORES_COMP_ID : CHAMPIONS_COMP_ID
    const secSlug = isLibertadoresRegion ? 'conmebol-sul-americana' : 'uefa-europa-league'
    const regionCodes = isLibertadoresRegion
      ? ['BRA', 'ARG', 'MEX', 'USA', 'COL', 'URU', 'CHI', 'ECU', 'PAR', 'PER', 'BOL', 'VEN']
      : [
          'ESP', 'ENG', 'ITA', 'GER', 'FRA', 'POR', 'NED', 'KSA', 'JPN',
          'BEL', 'SCO', 'TUR', 'AUT', 'SUI', 'GRE', 'CZE', 'UKR', 'CRO',
          'SRB', 'DEN', 'NOR', 'SWE', 'POL', 'ROU', 'HUN',
        ]

    const [{ data: natCup }, { data: secComp }, { data: seasonStageMatches }] = await Promise.all([
      supabase
        .from('competitions')
        .select('id, name')
        .eq('country_id', club.country_id)
        .eq('type', 'CUP')
        .eq('scope', 'NATIONAL')
        .order('reputation', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('competitions')
        .select('id, name')
        .eq('slug', secSlug)
        .maybeSingle(),
      supabase
        .from('save_matches')
        .select('competition_id, stage, played, is_knockout, home_team_id, away_team_id, home_score, away_score')
        .eq('save_id', saveId)
        .eq('season_year', seasonYear)
        .not('stage', 'is', null),
    ])

    const byComp = new Map<string, any[]>()
    for (const m of seasonStageMatches || []) {
      const list = byComp.get(m.competition_id) || []
      list.push(m)
      byComp.set(m.competition_id, list)
    }

    // 1. ESTADUAL (Brasil — 01/01: 1ª Fase completa 6 a 8 rodadas → Mata-Mata ranqueado)
    if (isBra && !byComp.has(STATE_COMP_ID)) {
      await ensureStateChampionshipDrawn(supabase, saveId, userClubId, seasonYear, currentDate)
    }

    // 2. SUPERCOPA NACIONAL (20/01 — jogo único!)
    if (currentDate >= sched.superCupDrawDate && !byComp.has(SUPERCUP_COMP_ID)) {
      let createdReal2026 = false
      if (seasonYear === 2026 && isBra) {
        const { data: braClubs } = await supabase
          .from('clubs')
          .select('id, name')
          .in('name', SUPERCOPA_BRASIL_2026)
        const used = new Set<string>()
        const flaId = findClubIdByName(braClubs || [], SUPERCOPA_BRASIL_2026[0], used)
        if (flaId) used.add(flaId)
        const corId = findClubIdByName(braClubs || [], SUPERCOPA_BRASIL_2026[1], used)
        if (flaId && corId) {
          await Promise.all([
            supabase.from('save_matches').insert({
              save_id: saveId,
              competition_id: SUPERCUP_COMP_ID,
              home_team_id: flaId,
              away_team_id: corId,
              match_date: '2026-02-01',
              season_year: 2026,
              stage: 'FINAL',
              is_knockout: true,
            }),
            supabase.from('save_news_events').insert({
              save_id: saveId,
              event_date: currentDate,
              category: 'MATCH',
              title: 'Supercopa Rei 2026: Flamengo × Corinthians no Mané Garrincha!',
              body: 'A CBF confirmou a decisão oficial da Supercopa do Brasil 2026 em jogo único entre Flamengo e Corinthians.',
            }),
          ])
          createdReal2026 = true
        }
      }
      if (!createdReal2026) {
        await supabase.rpc('start_super_cup', { p_save_id: saveId })
      }
    }

    // 3. COPA NACIONAL (100% Mata-Mata: Copa do Brasil, Copa del Rey, FA Cup, DFB-Pokal...)
    if (natCup?.id && currentDate >= sched.nationalCupDrawDate && !byComp.has(natCup.id)) {
      let createdRealCup2026 = false
      if (seasonYear === 2026 && isBra) {
        const { data: braClubs } = await supabase
          .from('clubs')
          .select('id, name, reputation')
          .eq('country_id', club.country_id)
          .order('reputation', { ascending: false })
          .limit(60)
        const used = new Set<string>([userClubId])
        const cupIds: string[] = [userClubId]
        for (const name of COPA_DO_BRASIL_2026_CLUBS) {
          if (cupIds.length >= 16) break
          const id = findClubIdByName(braClubs || [], name, used)
          if (id) {
            used.add(id)
            cupIds.push(id)
          }
        }
        for (const c of braClubs || []) {
          if (cupIds.length >= 16) break
          if (!used.has(c.id)) {
            used.add(c.id)
            cupIds.push(c.id)
          }
        }
        if (cupIds.length === 16) {
          const shuffled = [...cupIds].sort(() => Math.random() - 0.5)
          const rows = []
          for (let i = 0; i < 16; i += 2) {
            rows.push({
              save_id: saveId,
              competition_id: natCup.id,
              home_team_id: shuffled[i],
              away_team_id: shuffled[i + 1],
              match_date: '2026-03-04',
              season_year: 2026,
              stage: 'ROUND_OF_16',
              is_knockout: true,
            })
          }
          await Promise.all([
            supabase.from('save_matches').insert(rows),
            supabase.from('save_news_events').insert({
              save_id: saveId,
              event_date: currentDate,
              category: 'MATCH',
              title: 'Copa do Brasil 2026: Mata-Mata sorteado pela CBF!',
              body: 'A Copa do Brasil 2026 começa em formato 100% eliminatório com 16 clubes na disputa pelo troféu.',
            }),
          ])
          createdRealCup2026 = true
        }
      }
      if (!createdRealCup2026) {
        await supabase.rpc('start_national_cup', { p_save_id: saveId })
      }
    }

    // 4. FASE PRELIMINAR CONTINENTAL (SEMPRE COMEÇA PELOS PLAY-OFFS / PRÉ-LIBERTADORES!)
    // 8 clubes disputam 4 vagas na Fase de Grupos/Liga; os 4 eliminados caem para Sul-Americana / Europa League!
    if (currentDate >= sched.prelimContinentalDrawDate && !byComp.has(mainContId)) {
      const { data: regionClubs } = await supabase
        .from('clubs')
        .select('id, name, reputation, countries!inner(code)')
        .in('countries.code', regionCodes)
        .order('reputation', { ascending: false })
        .limit(60)

      // Cabeças de chave (top 12) ficam garantidos na Fase de Grupos/Liga; os próximos disputam os Play-offs!
      const prelimCandidates = (regionClubs || []).slice(12, 44).map((c: any) => c.id as string)
      const prelimSet = new Set<string>()
      const prelimTeams: string[] = []

      // Se o clube do usuário não estiver entre os 12 maiores, ele joga a Pré-Libertadores / Play-off UCL!
      const top12Ids = new Set((regionClubs || []).slice(0, 12).map((c: any) => c.id as string))
      if (!top12Ids.has(userClubId)) {
        prelimSet.add(userClubId)
        prelimTeams.push(userClubId)
      }

      for (const id of [...prelimCandidates].sort(() => Math.random() - 0.5)) {
        if (prelimTeams.length >= 8) break
        if (!prelimSet.has(id)) {
          prelimSet.add(id)
          prelimTeams.push(id)
        }
      }

      if (prelimTeams.length === 8) {
        const shuffled = [...prelimTeams].sort(() => Math.random() - 0.5)
        const matchDate = addDaysISO(currentDate, 7)
        const rows = []
        for (let i = 0; i < 8; i += 2) {
          rows.push({
            save_id: saveId,
            competition_id: mainContId,
            home_team_id: shuffled[i],
            away_team_id: shuffled[i + 1],
            match_date: matchDate,
            season_year: seasonYear,
            stage: 'PRELIMINARY',
            is_knockout: true,
          })
        }
        await Promise.all([
          supabase.from('save_matches').insert(rows),
          supabase.from('save_news_events').insert({
            save_id: saveId,
            event_date: currentDate,
            category: 'MATCH',
            title: isLibertadoresRegion
              ? `Pré-Libertadores ${seasonYear}: Play-offs preliminares sorteados!`
              : `UEFA Champions League ${seasonYear}: Play-offs de classificação sorteados!`,
            body: isLibertadoresRegion
              ? `8 clubes disputam 4 vagas na Fase de Grupos da Copa Libertadores ${seasonYear}. Os 4 eliminados seguem diretamente para a Fase de Grupos da Copa Sul-Americana!`
              : `8 clubes disputam as últimas 4 vagas na Fase de Liga (8 rodadas) da Champions League ${seasonYear}. Os 4 eliminados entram na Fase de Liga da UEFA Europa League!`,
          }),
        ])
      }
    }

    // 5. TRANSIÇÃO AUTOMÁTICA: PRÉ-LIBERTADORES / PLAY-OFFS UCL -> FASE DE GRUPOS (6 rodadas) / FASE DE LIGA (8 rodadas)!
    // E OS ELIMINADOS ENTRAM NA FASE DE GRUPOS/LIGA DA SUL-AMERICANA / EUROPA LEAGUE!
    const contMatches = byComp.get(mainContId) || []
    const prelims = contMatches.filter((m) => m.stage === 'PRELIMINARY')
    const hasGroupOrKo = contMatches.some((m) => m.stage !== 'PRELIMINARY')

    if (prelims.length > 0 && !hasGroupOrKo && prelims.every((m) => m.played)) {
      const winners: string[] = []
      const losers: string[] = []
      for (const m of prelims) {
        if (Number(m.home_score ?? 0) >= Number(m.away_score ?? 0)) {
          winners.push(m.home_team_id)
          losers.push(m.away_team_id)
        } else {
          winners.push(m.away_team_id)
          losers.push(m.home_team_id)
        }
      }

      const used = new Set<string>([...winners, ...losers])
      const { data: allRegionClubs } = await supabase
        .from('clubs')
        .select('id, name, reputation, countries!inner(code)')
        .in('countries.code', regionCodes)
        .order('reputation', { ascending: false })
        .limit(180)

      // 12 cabeças de chave diretos + 4 classificados dos play-offs = 16 clubes na Fase de Grupos / Liga!
      const directQualifiers: string[] = []
      if (!used.has(userClubId)) {
        used.add(userClubId)
        directQualifiers.push(userClubId)
      }

      // Em 2026, prioriza os clubes reais da Libertadores 2026 / Champions 2025-26 como cabeças de chave!
      if (seasonYear === 2026) {
        const realPairs = isLibertadoresRegion ? LIBERTADORES_2026_PAIRS : UCL_2025_26_R16_PAIRS
        for (const [hName, aName] of realPairs) {
          for (const nm of [hName, aName]) {
            if (directQualifiers.length >= 12) break
            const id = findClubIdByName(allRegionClubs || [], nm, used)
            if (id) {
              used.add(id)
              directQualifiers.push(id)
            }
          }
        }
      }

      for (const c of allRegionClubs || []) {
        if (directQualifiers.length >= 12) break
        if (!used.has(c.id)) {
          used.add(c.id)
          directQualifiers.push(c.id)
        }
      }

      const mainParticipants = [...directQualifiers.slice(0, 12), ...winners].slice(0, 16)
      const groupStart = addDaysISO(currentDate, 10)

      // Libertadores = 4 grupos de 4 (6 rodadas turno e returno)
      // Champions League = Fase de Liga UEFA (8 rodadas por equipe!)
      const mainSchedule = isLibertadoresRegion
        ? generateFourTeamGroupsSchedule(mainParticipants, groupStart, 14)
        : generatePartialRoundRobin(mainParticipants, 8, groupStart, 14)

      const mainGroupRows = mainSchedule.map((m) => ({
        save_id: saveId,
        competition_id: mainContId,
        home_team_id: m.home_team_id,
        away_team_id: m.away_team_id,
        match_date: m.match_date,
        season_year: seasonYear,
        round_number: m.round_number,
        stage: 'GROUP_STAGE',
        is_knockout: false,
      }))

      // Competição secundária (Sul-Americana 6 rodadas / Europa League 8 rodadas) com os 4 eliminados + 12 clubes!
      const secRows: any[] = []
      if (secComp?.id && !byComp.has(secComp.id)) {
        const secExtra = (allRegionClubs || [])
          .map((c: any) => c.id as string)
          .filter((id) => !used.has(id))
          .slice(0, 12)
        const secParticipants = [...losers, ...secExtra].slice(0, 16)
        if (secParticipants.length >= 12) {
          const secSchedule = isLibertadoresRegion
            ? generateFourTeamGroupsSchedule(secParticipants, addDaysISO(groupStart, 1), 14)
            : generatePartialRoundRobin(secParticipants, 8, addDaysISO(groupStart, 1), 14)
          for (const m of secSchedule) {
            secRows.push({
              save_id: saveId,
              competition_id: secComp.id,
              home_team_id: m.home_team_id,
              away_team_id: m.away_team_id,
              match_date: m.match_date,
              season_year: seasonYear,
              round_number: m.round_number,
              stage: 'GROUP_STAGE',
              is_knockout: false,
            })
          }
        }
      }

      await Promise.all([
        mainGroupRows.length > 0 ? supabase.from('save_matches').insert(mainGroupRows) : Promise.resolve(),
        secRows.length > 0 ? supabase.from('save_matches').insert(secRows) : Promise.resolve(),
        supabase.from('save_news_events').insert({
          save_id: saveId,
          event_date: currentDate,
          category: 'MATCH',
          title: isLibertadoresRegion
            ? `Sorteio CONMEBOL: Fase de Grupos da Libertadores & Sul-Americana ${seasonYear}!`
            : `Sorteio UEFA: Fase de Liga da Champions & Europa League ${seasonYear}!`,
          body: isLibertadoresRegion
            ? `Concluída a Pré-Libertadores, os 16 clubes iniciam a Fase de Grupos (6 rodadas, turno e returno). Os 8 melhores avançam ao Mata-Mata!`
            : `Concluídos os Play-offs, os 16 clubes iniciam a Fase de Liga da UEFA (8 rodadas completas). Os 8 melhores da tabela geral avançam ao Mata-Mata!`,
        }),
      ])
    }

    // 6. SUPER MUNDIAL DE CLUBES DA FIFA (01/06)
    if (currentDate >= sched.superWorldCupDrawDate && !byComp.has(SUPER_WORLD_CUP_COMP_ID)) {
      await supabase.rpc('start_super_club_world_cup', { p_save_id: saveId })
    }

    // 7. COPA INTERCONTINENTAL DA FIFA (01/12)
    if (currentDate >= sched.intercontinentalDrawDate && !byComp.has(INTERCONTINENTAL_COMP_ID)) {
      await supabase.rpc('start_intercontinental_cup', { p_save_id: saveId })
    }

    // 7B. TRANSIÇÃO AUTOMÁTICA: 1ª FASE / FASE DE GRUPOS / FASE DE LIGA -> MATA-MATA RANQUEADO (1º×8º, 2º×7º, 3º×6º, 4º×5º ou 1º×4º, 2º×3º)
    const groupStageCompIds = [STATE_COMP_ID, mainContId, secComp?.id].filter(Boolean) as string[]
    for (const cid of groupStageCompIds) {
      const allMs = byComp.get(cid) || []
      const groupMs = allMs.filter((m) => m.stage === 'GROUP_STAGE')
      const hasKnockout = allMs.some((m) => m.stage !== 'GROUP_STAGE' && m.stage !== 'PRELIMINARY')
      if (groupMs.length > 0 && !hasKnockout && groupMs.every((m) => m.played)) {
        const ranked = computeGroupStageRanking(groupMs)
        const stateFmt = cid === STATE_COMP_ID ? getStateFormatConfig(club.state_code || 'SP') : null
        const qualifiersCount = stateFmt ? stateFmt.knockoutQualifiers : ranked.length >= 8 ? 8 : 4
        const qualified = ranked.slice(0, qualifiersCount)
        const nextStage = qualifiersCount === 8 ? 'QUARTER_FINAL' : 'SEMI_FINAL'
        const koDate = addDaysISO(currentDate, 6)
        const koRows = []
        for (let i = 0; i < qualified.length / 2; i++) {
          koRows.push({
            save_id: saveId,
            competition_id: cid,
            home_team_id: qualified[i],
            away_team_id: qualified[qualified.length - 1 - i],
            match_date: koDate,
            season_year: seasonYear,
            stage: nextStage,
            is_knockout: true,
          })
        }
        if (koRows.length > 0) {
          const compLabel =
            cid === STATE_COMP_ID
              ? 'Campeonato Estadual'
              : cid === LIBERTADORES_COMP_ID
              ? 'Copa Libertadores'
              : cid === CHAMPIONS_COMP_ID
              ? 'UEFA Champions League'
              : secComp?.name || 'Torneio Continental'
          await Promise.all([
            supabase.from('save_matches').insert(koRows),
            supabase.from('save_news_events').insert({
              save_id: saveId,
              event_date: currentDate,
              category: 'MATCH',
              title: `${compLabel} ${seasonYear}: Mata-Mata definido (${qualifiersCount} classificados)!`,
              body: `Encerrada a fase classificatória, os ${qualifiersCount} melhores avançam para ${
                nextStage === 'QUARTER_FINAL'
                  ? 'as Quartas de Final (1º×8º, 2º×7º, 3º×6º, 4º×5º)'
                  : 'as Semifinais (1º×4º, 2º×3º)'
              }!`,
            }),
          ])
        }
      }
    }

    // 8. AVANÇO AUTOMÁTICO DE FASES MATA-MATA CONCLUÍDAS (Oitavas -> Quartas -> Semifinal -> Final -> Campeão!)
    const knockoutCompIds = [
      STATE_COMP_ID,
      natCup?.id,
      mainContId,
      secComp?.id,
      SUPERCUP_COMP_ID,
      SUPER_WORLD_CUP_COMP_ID,
      INTERCONTINENTAL_COMP_ID,
    ].filter(Boolean) as string[]

    for (const cid of knockoutCompIds) {
      const list = (byComp.get(cid) || []).filter(
        (m) => m.stage !== 'PRELIMINARY' && m.stage !== 'GROUP_STAGE'
      )
      if (list.length === 0) continue
      const hasUnplayed = list.some((m) => !m.played)
      const hasFinalPlayed = list.some((m) => m.stage === 'FINAL' && m.played)
      if (!hasUnplayed && !hasFinalPlayed) {
        await supabase.rpc('advance_cup_stage', {
          p_save_id: saveId,
          p_competition_id: cid,
        })
      }
    }
  } catch (err) {
    console.error('processAutomaticDrawsAndStages error:', err)
  }
}
