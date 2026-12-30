import type { SupabaseClient } from '@supabase/supabase-js'
import { addDaysISO } from '@/lib/formatters'
import { getStateChampionshipRule } from '@/lib/constants/stateChampionships'

export const STATE_COMP_ID = '99999999-9999-4999-a999-000000000003'

/**
 * Gera rodadas reais (Circle Method / Berger) garantindo que cada clube jogue exatamente
 * `numRounds` partidas na 1ª Fase (alternando mandos em casa e fora, sem repetir adversário).
 */
export function generatePartialRoundRobin(
  teamIds: string[],
  numRounds: number,
  startDateISO: string,
  daysBetweenRounds: number
): Array<{ home_team_id: string; away_team_id: string; match_date: string; round_number: number }> {
  const teams = [...teamIds]
  if (teams.length % 2 !== 0) teams.pop()
  const n = teams.length
  if (n < 2) return []

  const maxRounds = Math.min(numRounds, n - 1)
  const fixed = teams[0]
  const rotating = teams.slice(1)
  const matches: Array<{
    home_team_id: string
    away_team_id: string
    match_date: string
    round_number: number
  }> = []

  for (let r = 0; r < maxRounds; r++) {
    const matchDate = addDaysISO(startDateISO, r * daysBetweenRounds)
    const roundOrder = [fixed, ...rotating]
    for (let i = 0; i < n / 2; i++) {
      const a = roundOrder[i]
      const b = roundOrder[n - 1 - i]
      const flip = (r + i) % 2 === 1
      matches.push({
        home_team_id: flip ? b : a,
        away_team_id: flip ? a : b,
        match_date: matchDate,
        round_number: r + 1,
      })
    }
    // Rotação horária mantendo teams[0] fixo
    rotating.unshift(rotating.pop()!)
  }

  return matches
}

/**
 * Gera fase de grupos real com grupos de 4 times (turno e returno = 6 rodadas por equipe).
 */
export function generateFourTeamGroupsSchedule(
  teamIds: string[],
  startDateISO: string,
  daysBetweenRounds: number
): Array<{ home_team_id: string; away_team_id: string; match_date: string; round_number: number }> {
  const matches: Array<{
    home_team_id: string
    away_team_id: string
    match_date: string
    round_number: number
  }> = []

  const groupCount = Math.floor(teamIds.length / 4)
  for (let g = 0; g < groupCount; g++) {
    const grp = teamIds.slice(g * 4, g * 4 + 4)
    const [a, b, c, d] = grp
    // 6 rodadas oficiais (turno e returno)
    const rounds: [string, string][][] = [
      [[a, b], [c, d]],
      [[d, a], [b, c]],
      [[a, c], [b, d]],
      [[b, a], [d, c]],
      [[a, d], [c, b]],
      [[c, a], [d, b]],
    ]
    rounds.forEach((pairs, rIdx) => {
      const matchDate = addDaysISO(startDateISO, rIdx * daysBetweenRounds)
      for (const [home, away] of pairs) {
        matches.push({
          home_team_id: home,
          away_team_id: away,
          match_date: matchDate,
          round_number: rIdx + 1,
        })
      }
    })
  }
  return matches
}

/**
 * Retorna a configuração oficial 2026 de cada Campeonato Estadual do Brasil:
 *  - SP (Paulistão FPF 2026): 16 clubes, 8 rodadas na 1ª Fase → Top 8 às Quartas → Semi → Final
 *  - RJ (Carioca FERJ 2026): 12 clubes, 6 rodadas na 1ª Fase → Top 8 às Quartas → Semi → Final
 *  - RS (Gauchão FGF 2026): 12 clubes, 6 rodadas na 1ª Fase → Top 8 às Quartas → Semi → Final
 *  - MG (Mineiro FMF 2026): 12 clubes, 8 rodadas na 1ª Fase → Top 4 às Semifinais → Final
 *  - Demais estados: 12 clubes, 6 rodadas na 1ª Fase → Top 4 às Semifinais → Final
 */
export function getStateFormatConfig(stateCode: string): {
  targetTeams: number
  groupRounds: number
  knockoutQualifiers: 4 | 8
  formatSummary: string
} {
  const sc = (stateCode || 'SP').toUpperCase()
  if (sc === 'SP') {
    return {
      targetTeams: 16,
      groupRounds: 8,
      knockoutQualifiers: 8,
      formatSummary: 'Fase de Liga (8 rodadas) → Top 8 avançam às Quartas, Semifinal e Final',
    }
  }
  if (sc === 'RJ' || sc === 'RS') {
    return {
      targetTeams: 12,
      groupRounds: 6,
      knockoutQualifiers: 8,
      formatSummary: '1ª Fase (6 rodadas) → Top 8 avançam às Quartas, Semifinal e Final',
    }
  }
  if (sc === 'MG') {
    return {
      targetTeams: 12,
      groupRounds: 8,
      knockoutQualifiers: 4,
      formatSummary: '1ª Fase (8 rodadas) → Top 4 avançam às Semifinais e Final',
    }
  }
  return {
    targetTeams: 12,
    groupRounds: 6,
    knockoutQualifiers: 4,
    formatSummary: '1ª Fase (6 rodadas) → Top 4 avançam às Semifinais e Final',
  }
}

/**
 * Garante que o Campeonato Estadual da temporada esteja automaticamente sorteado
 * logo no início do ano (01/01) com a 1ª Fase COMPLETA (6 a 8 rodadas de pontos corridos)
 * antes do Mata-Mata — seguindo os regulamentos oficiais 2026 das federações!
 */
export async function ensureStateChampionshipDrawn(
  supabase: SupabaseClient,
  saveId: string,
  clubId: string,
  seasonYear: number,
  currentDate: string
): Promise<boolean> {
  try {
    const { data: club } = await supabase
      .from('clubs')
      .select('id, name, state_code, countries!inner(code)')
      .eq('id', clubId)
      .single()

    const countryObj: any = Array.isArray(club?.countries) ? club?.countries[0] : club?.countries
    if (!club || countryObj?.code !== 'BRA') return false

    const { data: existing } = await supabase
      .from('save_matches')
      .select('id')
      .eq('save_id', saveId)
      .eq('competition_id', STATE_COMP_ID)
      .eq('season_year', seasonYear)
      .limit(1)

    if (existing && existing.length > 0) return false

    const stateCode = (club.state_code || 'SP').toUpperCase()
    const rule = getStateChampionshipRule(stateCode)
    const fmt = getStateFormatConfig(stateCode)

    const { data: sameStateClubs } = await supabase
      .from('clubs')
      .select('id, reputation')
      .eq('state_code', stateCode)
      .neq('id', clubId)
      .order('reputation', { ascending: false })
      .limit(fmt.targetTeams - 1)

    let participants = [clubId, ...(sameStateClubs || []).map((c: any) => c.id as string)]

    if (participants.length < fmt.targetTeams) {
      const { data: extraBr } = await supabase
        .from('clubs')
        .select('id, countries!inner(code)')
        .eq('countries.code', 'BRA')
        .not('id', 'in', `(${participants.map((id) => `"${id}"`).join(',')})`)
        .order('reputation', { ascending: false })
        .limit(fmt.targetTeams - participants.length)

      participants = [...participants, ...(extraBr || []).map((c: any) => c.id as string)]
    }

    participants = participants.slice(0, fmt.targetTeams)
    if (participants.length < 8) return false

    // Novo sorteio de tabela a cada temporada!
    const shuffled = [...participants].sort(() => Math.random() - 0.5)
    const startDate = `${seasonYear}-01-11`
    const firstDate = currentDate > startDate ? currentDate : startDate
    const schedule = generatePartialRoundRobin(shuffled, fmt.groupRounds, firstDate, 5)

    const rows = schedule.map((m) => ({
      save_id: saveId,
      competition_id: STATE_COMP_ID,
      home_team_id: m.home_team_id,
      away_team_id: m.away_team_id,
      match_date: m.match_date,
      season_year: seasonYear,
      stage: 'GROUP_STAGE',
      is_knockout: false,
    }))

    const { error: insertErr } = await supabase.from('save_matches').insert(rows)
    if (insertErr) {
      console.error('ensureStateChampionshipDrawn insert error:', insertErr)
      return false
    }

    await supabase.from('save_news_events').insert({
      save_id: saveId,
      event_date: currentDate,
      category: 'MATCH',
      title: `Sorteio Oficial: ${rule.name} ${seasonYear} (${fmt.groupRounds} rodadas + Mata-Mata)`,
      body: `A ${rule.federation} oficializou a tabela do ${rule.name} ${seasonYear}: ${fmt.formatSummary}. A bola rola a partir de 11/01/${seasonYear}!`,
    })

    return true
  } catch (err) {
    console.error('ensureStateChampionshipDrawn error:', err)
    return false
  }
}
