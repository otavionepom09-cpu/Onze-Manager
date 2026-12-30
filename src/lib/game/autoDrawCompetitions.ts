import type { SupabaseClient } from '@supabase/supabase-js'
import { addDaysISO } from '@/lib/formatters'
import {
  ensureStateChampionshipDrawn,
  generateFourTeamGroupsSchedule,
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
 * Datas oficiais de sorteio das federações (CBF, CONMEBOL, RFEF, FA, UEFA, FIFA)
 * para uma determinada temporada.
 */
export function getOfficialDrawSchedule(seasonYear: number, countryCode: string): OfficialDrawSchedule {
  const isBra = countryCode === 'BRA'
  return {
    stateDrawDate: `${seasonYear}-01-01`,
    superCupDrawDate: isBra ? `${seasonYear}-01-20` : `${seasonYear}-01-18`,
    prelimContinentalDrawDate: `${seasonYear}-02-05`,
    nationalCupDrawDate: isBra ? `${seasonYear}-02-15` : `${seasonYear}-01-28`,
    mainContinentalDrawDate: `${seasonYear}-03-15`,
    secondaryContinentalDrawDate: `${seasonYear}-03-18`,
    superWorldCupDrawDate: `${seasonYear}-06-01`,
    intercontinentalDrawDate: `${seasonYear}-12-01`,
  }
}

/**
 * Verifica todas as datas oficiais de sorteio atingidas até `currentDate`
 * e executa automaticamente:
 *  - Sorteio do Estadual (01/01 — Brasil)
 *  - Sorteio da Supercopa (20/01)
 *  - Sorteio da Pré-Libertadores / Play-offs UCL (05/02)
 *  - Sorteio da Copa do Brasil / Copa del Rey / FA Cup (15/02 ou 28/01)
 *  - Sorteio da Libertadores / Champions League & Sul-Americana / Europa League (15/03)
 *  - Sorteio do Super Mundial da FIFA (01/06)
 *  - Sorteio da Copa Intercontinental da FIFA (01/12)
 *  - Avanço automático de qualquer fase mata-mata concluída (Pré -> Oitavas -> Quartas -> Semi -> Final -> Campeão!)
 */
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
    // Regra configurada: Brasil, Argentina, México, EUA, Colômbia, Uruguai e Chile disputam a Libertadores!
    // Europa + Arábia Saudita e Japão disputam a UEFA Champions League!
    const isLibertadoresRegion = ['BRA', 'ARG', 'MEX', 'USA', 'COL', 'URU', 'CHI'].includes(countryCode)
    const sched = getOfficialDrawSchedule(seasonYear, countryCode)

    const mainContId = isLibertadoresRegion ? LIBERTADORES_COMP_ID : CHAMPIONS_COMP_ID
    const secSlug = isLibertadoresRegion ? 'conmebol-sul-americana' : 'uefa-europa-league'

    const [{ data: natCup }, { data: secComp }, { data: seasonCupMatches }] = await Promise.all([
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
    for (const m of seasonCupMatches || []) {
      const list = byComp.get(m.competition_id) || []
      list.push(m)
      byComp.set(m.competition_id, list)
    }

    // 1. ESTADUAL (Brasil — 01/01)
    if (isBra && !byComp.has(STATE_COMP_ID)) {
      await ensureStateChampionshipDrawn(supabase, saveId, userClubId, seasonYear, currentDate)
    }

    // 2. SUPERCOPA (20/01)
    // Em 2026 (Brasil): confronto REAL da Supercopa Rei 2026 — Flamengo x Corinthians (01/02/2026)!
    // A partir de 2027: sorteio/confronto 100% dinâmico pelos campeões da carreira!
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
              body: 'A CBF confirmou a decisão oficial da Supercopa do Brasil 2026 entre Flamengo (Campeão Brasileiro 2025) e Corinthians (Campeão da Copa do Brasil 2025). A partir de 2027, os campeões da sua carreira disputarão o troféu!',
            }),
          ])
          createdReal2026 = true
        }
      }
      if (!createdReal2026) {
        await supabase.rpc('start_super_cup', { p_save_id: saveId })
      }
    }

    // 3. COPA NACIONAL (Copa do Brasil 15/02 • Copa del Rey / FA Cup 28/01)
    if (natCup?.id && currentDate >= sched.nationalCupDrawDate && !byComp.has(natCup.id)) {
      let createdRealCup2026 = false
      if (seasonYear === 2026 && isBra) {
        const { data: braClubs } = await supabase
          .from('clubs')
          .select('id, name, reputation')
          .eq('country_id', club.country_id)
          .order('reputation', { ascending: false })
          .limit(60)
        const used = new Set<string>()
        const cupIds: string[] = []
        // Garante o clube do usuário na Copa do Brasil 2026
        used.add(userClubId)
        cupIds.push(userClubId)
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
              title: 'Copa do Brasil 2026: Chaveamento oficial definido pela CBF!',
              body: 'Os 16 clubes da edição 2026 da Copa do Brasil já conhecem seus adversários. A partir de 2027, o torneio seguirá o sorteio dinâmico conforme a classificação da temporada anterior.',
            }),
          ])
          createdRealCup2026 = true
        }
      }
      if (!createdRealCup2026) {
        await supabase.rpc('start_national_cup', { p_save_id: saveId })
      }
    }

    // 4. CONTINENTAL 2026 REAL (LIBERTADORES 2026 & CHAMPIONS LEAGUE 2025/26) vs 2027+ DINÂMICO!
    if (currentDate >= sched.prelimContinentalDrawDate && !byComp.has(mainContId)) {
      if (seasonYear === 2026) {
        const regionCodes = isLibertadoresRegion
          ? ['BRA', 'ARG', 'MEX', 'USA', 'COL', 'URU', 'CHI', 'ECU', 'PAR', 'PER', 'BOL', 'VEN']
          : ['ESP', 'ENG', 'ITA', 'GER', 'FRA', 'POR', 'NED', 'KSA', 'JPN', 'BEL', 'SCO', 'TUR', 'AUT', 'SUI', 'GRE', 'CZE', 'UKR', 'CRO', 'SRB', 'DEN', 'NOR', 'SWE', 'POL', 'ROU', 'HUN']
        const { data: allRegionClubs } = await supabase
          .from('clubs')
          .select('id, name, reputation, countries!inner(code)')
          .in('countries.code', regionCodes)
          .order('reputation', { ascending: false })
          .limit(200)

        const used = new Set<string>()
        const rows: any[] = []

        if (isLibertadoresRegion) {
          // LIBERTADORES 2026: FASE DE GRUPOS REAL (4 grupos de 4 = 6 rodadas por equipe) → Top 8 avançam ao Mata-Mata!
          const groupClubs: string[] = []
          for (const [homeName, awayName] of LIBERTADORES_2026_PAIRS) {
            let hId = findClubIdByName(allRegionClubs || [], homeName, used)
            if (!hId) hId = (allRegionClubs || []).find((c: any) => !used.has(c.id))?.id || null
            if (hId) {
              used.add(hId)
              groupClubs.push(hId)
            }
            let aId = findClubIdByName(allRegionClubs || [], awayName, used)
            if (!aId) aId = (allRegionClubs || []).find((c: any) => !used.has(c.id))?.id || null
            if (aId) {
              used.add(aId)
              groupClubs.push(aId)
            }
          }
          // Garante o clube do usuário na fase de grupos se não estiver
          if (!used.has(userClubId) && groupClubs.length >= 16) {
            groupClubs[groupClubs.length - 1] = userClubId
          }
          const libSchedule = generateFourTeamGroupsSchedule(groupClubs.slice(0, 16), '2026-03-18', 14)
          for (const m of libSchedule) {
            rows.push({
              save_id: saveId,
              competition_id: mainContId,
              home_team_id: m.home_team_id,
              away_team_id: m.away_team_id,
              match_date: m.match_date,
              season_year: 2026,
              round_number: m.round_number,
              stage: 'GROUP_STAGE',
              is_knockout: false,
            })
          }

          // SUL-AMERICANA 2026: também com FASE DE GRUPOS REAL (6 rodadas) + Mata-Mata!
          if (secComp?.id && !byComp.has(secComp.id)) {
            const sulaPool = (allRegionClubs || [])
              .map((c: any) => c.id as string)
              .filter((id) => !used.has(id))
              .slice(0, 16)
            if (sulaPool.length >= 12) {
              const sulaSchedule = generateFourTeamGroupsSchedule(sulaPool, '2026-03-19', 14)
              const sulaRows = sulaSchedule.map((m) => ({
                save_id: saveId,
                competition_id: secComp.id,
                home_team_id: m.home_team_id,
                away_team_id: m.away_team_id,
                match_date: m.match_date,
                season_year: 2026,
                round_number: m.round_number,
                stage: 'GROUP_STAGE',
                is_knockout: false,
              }))
              if (sulaRows.length > 0) {
                await supabase.from('save_matches').insert(sulaRows)
              }
            }
          }
        } else {
          // UEFA CHAMPIONS LEAGUE 2025/26: Oitavas oficiais sorteadas em Nyon (10/03/2026)
          for (const [homeName, awayName] of UCL_2025_26_R16_PAIRS) {
            let hId = findClubIdByName(allRegionClubs || [], homeName, used)
            if (!hId) hId = (allRegionClubs || []).find((c: any) => !used.has(c.id))?.id || null
            if (hId) used.add(hId)

            let aId = findClubIdByName(allRegionClubs || [], awayName, used)
            if (!aId) aId = (allRegionClubs || []).find((c: any) => !used.has(c.id))?.id || null
            if (aId) used.add(aId)

            if (hId && aId) {
              rows.push({
                save_id: saveId,
                competition_id: mainContId,
                home_team_id: hId,
                away_team_id: aId,
                match_date: '2026-03-10',
                season_year: 2026,
                stage: 'ROUND_OF_16',
                is_knockout: true,
              })
            }
          }
        }

        if (rows.length > 0) {
          await Promise.all([
            supabase.from('save_matches').insert(rows),
            supabase.from('save_news_events').insert({
              save_id: saveId,
              event_date: currentDate,
              category: 'MATCH',
              title: isLibertadoresRegion
                ? 'Copa Libertadores 2026: Confrontos oficiais da temporada definidos!'
                : 'UEFA Champions League 2025/26: Oitavas de Final oficiais sorteadas em Nyon!',
              body: isLibertadoresRegion
                ? 'A CONMEBOL definiu a chave oficial da Libertadores 2026 com os clubes reais (Flamengo, Palmeiras, Corinthians, Cruzeiro, Fluminense, Mirassol, Boca Juniors, Peñarol e mais). A partir de 2027, a classificação será 100% dinâmica pela tabela!'
                : 'A UEFA oficializou os 8 grandes confrontos das Oitavas da Champions 2025/26: PSG × Chelsea, Real Madrid × Man City, Newcastle × Barcelona, Atalanta × Bayern, Galatasaray × Liverpool, Atlético × Tottenham, Bodø/Glimt × Sporting e Leverkusen × Arsenal!',
            }),
          ])
        }
      } else {
        // Temporada 2027+: Sorteio dinâmico com Pré-Libertadores / Play-offs UCL
        const regionCodes = isLibertadoresRegion
          ? ['BRA', 'ARG', 'MEX', 'USA', 'COL', 'URU', 'CHI', 'ECU', 'PAR', 'PER', 'BOL', 'VEN']
          : ['ESP', 'ENG', 'ITA', 'GER', 'FRA', 'POR', 'NED', 'KSA', 'JPN', 'BEL', 'SCO', 'TUR', 'AUT', 'SUI', 'GRE', 'CZE', 'UKR', 'CRO', 'SRB', 'DEN', 'NOR', 'SWE', 'POL', 'ROU', 'HUN']
        const { data: regionClubs } = await supabase
          .from('clubs')
          .select('id, reputation, countries!inner(code)')
          .in('countries.code', regionCodes)
          .neq('id', userClubId)
          .order('reputation', { ascending: false })
          .limit(36)

        const pool = (regionClubs || []).slice(6, 30).sort(() => Math.random() - 0.5).slice(0, 7)
        if (pool.length === 7) {
          const participants = [userClubId, ...pool.map((c: any) => c.id)].sort(() => Math.random() - 0.5)
          const matchDate = addDaysISO(currentDate, 7)
          const rows = []
          for (let i = 0; i < 8; i += 2) {
            rows.push({
              save_id: saveId,
              competition_id: mainContId,
              home_team_id: participants[i],
              away_team_id: participants[i + 1],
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
              title: isBra
                ? `Sorteio CONMEBOL: Pré-Libertadores ${seasonYear}`
                : `Sorteio UEFA: Play-offs da Champions League ${seasonYear}`,
              body: `A confederação realizou o sorteio oficial da fase preliminar! Os 4 vencedores avançam às Oitavas e os 4 eliminados caem para a ${isBra ? 'Copa Sul-Americana' : 'UEFA Europa League'}.`,
            }),
          ])
        }
      }
    }

    // 5. TRANSIÇÃO AUTOMÁTICA: PRÉ-LIBERTADORES / PLAY-OFF UCL -> OITAVAS + SUL-AMERICANA / EUROPA LEAGUE
    const contMatches = byComp.get(mainContId) || []
    const prelims = contMatches.filter((m) => m.stage === 'PRELIMINARY')
    const hasMainCont = contMatches.some((m) => m.stage !== 'PRELIMINARY')
    if (prelims.length > 0 && !hasMainCont && prelims.every((m) => m.played)) {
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
      const used = new Set([...winners, ...losers])
      const regionCodes = isLibertadoresRegion
        ? ['BRA', 'ARG', 'MEX', 'USA', 'COL', 'URU', 'CHI', 'ECU', 'PAR', 'PER', 'BOL', 'VEN']
        : ['ESP', 'ENG', 'ITA', 'GER', 'FRA', 'POR', 'NED', 'KSA', 'JPN', 'BEL', 'SCO', 'TUR', 'AUT', 'SUI', 'GRE', 'CZE', 'UKR', 'CRO', 'SRB', 'DEN', 'NOR', 'SWE', 'POL', 'ROU', 'HUN']
      const { data: topClubs } = await supabase
        .from('clubs')
        .select('id, reputation, countries!inner(code)')
        .in('countries.code', regionCodes)
        .order('reputation', { ascending: false })
        .limit(48)

      const direct = (topClubs || []).map((c: any) => c.id as string).filter((id) => !used.has(id)).slice(0, 12)
      const r16Teams = [...winners, ...direct].sort(() => Math.random() - 0.5)
      const r16Rows = []
      for (let i = 0; i + 1 < r16Teams.length; i += 2) {
        r16Rows.push({
          save_id: saveId,
          competition_id: mainContId,
          home_team_id: r16Teams[i],
          away_team_id: r16Teams[i + 1],
          match_date: addDaysISO(currentDate, 10),
          season_year: seasonYear,
          stage: 'ROUND_OF_16',
          is_knockout: true,
        })
      }

      const secRows: any[] = []
      if (secComp?.id && !byComp.has(secComp.id)) {
        const r16Set = new Set(r16Teams)
        const secExtra = (topClubs || [])
          .map((c: any) => c.id as string)
          .filter((id) => !r16Set.has(id) && !losers.includes(id))
          .slice(0, 12)
        const secTeams = [...losers, ...secExtra].sort(() => Math.random() - 0.5)
        for (let i = 0; i + 1 < secTeams.length; i += 2) {
          secRows.push({
            save_id: saveId,
            competition_id: secComp.id,
            home_team_id: secTeams[i],
            away_team_id: secTeams[i + 1],
            match_date: addDaysISO(currentDate, 11),
            season_year: seasonYear,
            stage: 'ROUND_OF_16',
            is_knockout: true,
          })
        }
      }

      await Promise.all([
        r16Rows.length > 0 ? supabase.from('save_matches').insert(r16Rows) : Promise.resolve(),
        secRows.length > 0 ? supabase.from('save_matches').insert(secRows) : Promise.resolve(),
        supabase.from('save_news_events').insert({
          save_id: saveId,
          event_date: currentDate,
          category: 'MATCH',
          title: isBra
            ? `Sorteio CONMEBOL: Oitavas da Libertadores & Sul-Americana ${seasonYear}`
            : `Sorteio UEFA: Oitavas da Champions & Europa League ${seasonYear}`,
          body: `Concluída a fase preliminar, os 4 classificados se juntaram aos cabeças de chave nas Oitavas de Final, e os eliminados foram redirecionados para a ${secComp?.name || (isBra ? 'Copa Sul-Americana' : 'UEFA Europa League')}.`,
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

    // 7B. TRANSIÇÃO AUTOMÁTICA: 1ª FASE (GROUP_STAGE) -> MATA-MATA RANQUEADO (1ºx8º, 2ºx7º, 3ºx6º, 4ºx5º ou 1ºx4º, 2ºx3º)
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
        const koDate = addDaysISO(currentDate, 5)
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
              : 'Copa Sul-Americana'
          await Promise.all([
            supabase.from('save_matches').insert(koRows),
            supabase.from('save_news_events').insert({
              save_id: saveId,
              event_date: currentDate,
              category: 'MATCH',
              title: `${compLabel} ${seasonYear}: Mata-Mata definido (${qualifiersCount} classificados)!`,
              body: `Encerrada a fase classificatória, os ${qualifiersCount} melhores colocados avançaram para ${nextStage === 'QUARTER_FINAL' ? 'as Quartas de Final (1º×8º, 2º×7º, 3º×6º, 4º×5º)' : 'as Semifinais (1º×4º, 2º×3º)'}!`,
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
