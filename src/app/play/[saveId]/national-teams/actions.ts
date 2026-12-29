'use server'

import { revalidatePath } from 'next/cache'
import { assertSaveOwnership, requireAuthenticatedUser } from '@/lib/supabase/session'
import { uuidSchema } from '@/lib/validation/schemas'

/**
 * Registra o título conquistado por uma Seleção Nacional (Masculina ou Feminina)
 * na Galeria de Troféus (`manager_career_history`), atualiza a reputação do técnico
 * e publica manchete histórica em `save_news_events`.
 */
export async function recordNationalTitleAction(params: {
  saveId: string
  teamName: string
  gender: 'MEN' | 'WOMEN'
  tournamentName: string
  finalScore: string
  opponentName: string
}) {
  try {
    if (!uuidSchema.safeParse(params.saveId).success) {
      return { error: 'Carreira inválida.' }
    }
    const { supabase, user } = await requireAuthenticatedUser()
    const save = await assertSaveOwnership(supabase, params.saveId, user.id)

    const { data: mgr } = await supabase
      .from('managers')
      .select('id, name, reputation')
      .eq('save_id', save.id)
      .single()

    const seasonYear = Number(save.current_season || 2026)
    const labelTeam = `Seleção ${params.teamName} (${params.gender === 'WOMEN' ? 'Feminina' : 'Masculina'})`

    await Promise.all([
      supabase.from('manager_career_history').insert({
        save_id: save.id,
        season_year: seasonYear,
        club_name: labelTeam,
        competition_name: params.tournamentName,
        final_position: 1,
        points: 0,
        played: 4,
        won: 4,
        drawn: 0,
        lost: 0,
        goals_for: 9,
        goals_against: 2,
      }),
      supabase.from('save_news_events').insert({
        save_id: save.id,
        event_date: save.current_date || `${seasonYear}-07-19`,
        category: 'COMPETITION',
        title: `🏆 ${labelTeam} É CAMPEÃ: ${params.tournamentName} (${seasonYear})!`,
        body: `Histórico! Sob o comando de ${mgr?.name || 'seu treinador'}, a ${labelTeam} venceu ${params.opponentName} por ${params.finalScore} na grande final e ergueu a taça de ${params.tournamentName}!`,
      }),
      mgr
        ? supabase
            .from('managers')
            .update({ reputation: Math.min(99, Number(mgr.reputation || 50) + 8) })
            .eq('id', mgr.id)
        : Promise.resolve(),
    ])

    revalidatePath(`/play/${save.id}`, 'layout')
    return { success: true }
  } catch (err: any) {
    return { error: err?.message || 'Erro ao registrar título da seleção.' }
  }
}
