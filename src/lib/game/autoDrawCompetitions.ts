import type { SupabaseClient } from '@supabase/supabase-js'
import { addDaysISO } from '@/lib/formatters'
import { ensureStateChampionshipDrawn, STATE_COMP_ID } from '@/lib/game/autoDrawState'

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
        .select('competition_id, stage, played, home_team_id, away_team_id, home_score, away_score')
        .eq('save_id', saveId)
        .eq('season_year', seasonYear)
        .eq('is_knockout', true),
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
    if (currentDate >= sched.superCupDrawDate && !byComp.has(SUPERCUP_COMP_ID)) {
      await supabase.rpc('start_super_cup', { p_save_id: saveId })
    }

    // 3. COPA NACIONAL (Copa do Brasil 15/02 • Copa del Rey / FA Cup 28/01)
    if (natCup?.id && currentDate >= sched.nationalCupDrawDate && !byComp.has(natCup.id)) {
      await supabase.rpc('start_national_cup', { p_save_id: saveId })
    }

    // 4. PRÉ-LIBERTADORES / PLAY-OFFS DA CHAMPIONS (05/02)
    if (currentDate >= sched.prelimContinentalDrawDate && !byComp.has(mainContId)) {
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
      const list = (byComp.get(cid) || []).filter((m) => m.stage !== 'PRELIMINARY')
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
