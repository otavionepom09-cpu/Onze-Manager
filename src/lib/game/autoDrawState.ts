import type { SupabaseClient } from '@supabase/supabase-js'
import { getStateChampionshipRule } from '@/lib/constants/stateChampionships'

export const STATE_COMP_ID = '99999999-9999-4999-a999-000000000003'

/**
 * Garante que o Campeonato Estadual da temporada esteja automaticamente sorteado
 * logo no início do ano (01/01) para carreiras no Brasil, priorizando os clubes
 * reais do mesmo estado (state_code) e variando o chaveamento a cada temporada.
 */
export async function ensureStateChampionshipDrawn(
  supabase: SupabaseClient,
  saveId: string,
  clubId: string,
  seasonYear: number,
  currentDate: string
): Promise<boolean> {
  try {
    // Verifica se o clube é brasileiro e qual seu estado
    const { data: club } = await supabase
      .from('clubs')
      .select('id, name, state_code, countries!inner(code)')
      .eq('id', clubId)
      .single()

    const countryObj: any = Array.isArray(club?.countries) ? club?.countries[0] : club?.countries
    if (!club || countryObj?.code !== 'BRA') return false

    // Já foi sorteado nesta temporada?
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

    // 1. Busca clubes reais do mesmo estado (ex: SP -> Corinthians, Palmeiras, São Paulo, Santos, Bragantino, Guarani, Ponte Preta, Mirassol, Novorizontino...)
    const { data: sameStateClubs } = await supabase
      .from('clubs')
      .select('id, reputation')
      .eq('state_code', stateCode)
      .neq('id', clubId)
      .order('reputation', { ascending: false })
      .limit(15)

    let participants = [clubId, ...(sameStateClubs || []).map((c: any) => c.id as string)]

    // 2. Se o estado tiver menos de 8 clubes cadastrados no banco, completa com clubes brasileiros vizinhos
    const targetSize = participants.length >= 16 ? 16 : 8
    if (participants.length < targetSize) {
      const { data: extraBr } = await supabase
        .from('clubs')
        .select('id, countries!inner(code)')
        .eq('countries.code', 'BRA')
        .not('id', 'in', `(${participants.map((id) => `"${id}"`).join(',')})`)
        .order('reputation', { ascending: false })
        .limit(targetSize - participants.length)

      participants = [...participants, ...(extraBr || []).map((c: any) => c.id as string)]
    }

    participants = participants.slice(0, targetSize)
    if (participants.length < 8) return false

    // Embaralhamento novo a cada temporada!
    const shuffled = [...participants].sort(() => Math.random() - 0.5)
    const stage = targetSize === 16 ? 'ROUND_OF_16' : 'QUARTER_FINAL'
    const firstMatchDate = `${seasonYear}-01-11`
    const matchDate = currentDate > firstMatchDate ? currentDate : firstMatchDate

    const rows = []
    for (let i = 0; i + 1 < shuffled.length; i += 2) {
      rows.push({
        save_id: saveId,
        competition_id: STATE_COMP_ID,
        home_team_id: shuffled[i],
        away_team_id: shuffled[i + 1],
        match_date: matchDate,
        season_year: seasonYear,
        stage,
        is_knockout: true,
      })
    }

    await Promise.all([
      supabase.from('save_matches').insert(rows),
      supabase.from('save_news_events').insert({
        save_id: saveId,
        event_date: currentDate,
        category: 'MATCH',
        title: `Sorteio Oficial: ${rule.name} ${seasonYear}`,
        body: `A ${rule.federation} realizou o sorteio do ${rule.name} ${seasonYear} (${rule.format}). A bola rola a partir de 11/01/${seasonYear}!`,
      }),
    ])

    return true
  } catch (err) {
    console.error('ensureStateChampionshipDrawn error:', err)
    return false
  }
}
