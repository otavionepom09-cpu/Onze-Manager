'use server'

import { revalidatePath } from 'next/cache'
import { assertSaveOwnership, requireAuthenticatedUser } from '@/lib/supabase/session'
import { uuidSchema } from '@/lib/validation/schemas'

/**
 * Permite ao treinador aceitar uma proposta e assumir outro clube
 * dentro da mesma carreira isolada (inclusive em outro país!).
 */
export async function acceptJobOffer(
  saveId: string,
  newClubId: string
): Promise<{ success: true; clubName: string } | { success: false; error: string }> {
  const parsedSave = uuidSchema.safeParse(saveId)
  const parsedClub = uuidSchema.safeParse(newClubId)
  if (!parsedSave.success || !parsedClub.success) {
    return { success: false, error: 'Dados da proposta inválidos.' }
  }

  const { supabase, user } = await requireAuthenticatedUser()
  const save = await assertSaveOwnership(supabase, parsedSave.data, user.id)

  const [{ data: manager }, { data: targetClub }] = await Promise.all([
    supabase
      .from('managers')
      .select('id, club_id, name, reputation, clubs(name)')
      .eq('save_id', save.id)
      .single(),
    supabase
      .from('clubs')
      .select('id, name, reputation')
      .eq('id', parsedClub.data)
      .single(),
  ])

  if (!manager || !targetClub) {
    return { success: false, error: 'Treinador ou clube não encontrado.' }
  }

  if (manager.club_id === targetClub.id) {
    return { success: false, error: 'Você já comanda este clube.' }
  }

  // Verifica se o treinador tem reputação mínima para o cargo (margem de +18 acima da rep atual)
  if (targetClub.reputation > (manager.reputation || 20) + 18) {
    return {
      success: false,
      error: `A diretoria do ${targetClub.name} exige reputação mínima de ${targetClub.reputation - 18} (sua atual: ${manager.reputation}).`,
    }
  }

  const oldClubObj: any = Array.isArray(manager.clubs) ? manager.clubs[0] : manager.clubs
  const oldClubName = oldClubObj?.name || 'Clube Anterior'

  await Promise.all([
    supabase
      .from('managers')
      .update({ club_id: targetClub.id })
      .eq('id', manager.id)
      .eq('save_id', save.id),
    supabase
      .from('saves')
      .update({
        name: `Carreira: ${targetClub.name}`,
        updated_at: new Date().toISOString(),
      })
      .eq('id', save.id),
    supabase.from('save_tactics').upsert(
      { save_id: save.id, club_id: targetClub.id },
      { onConflict: 'save_id,club_id' }
    ),
    supabase.from('save_training_plans').upsert(
      { save_id: save.id, club_id: targetClub.id },
      { onConflict: 'save_id,club_id' }
    ),
    supabase.from('manager_career_history').insert({
      save_id: save.id,
      club_id: manager.club_id,
      club_name: oldClubName,
      season_year: save.current_season || 2026,
      competition_name: 'Transferência de Clube',
      summary: `Deixou o ${oldClubName} para assumir o comando do ${targetClub.name}.`,
    }),
    supabase.from('save_news_events').insert({
      save_id: save.id,
      event_date: save.current_date,
      category: 'CAREER',
      title: `Novo desafio: ${manager.name} assume o ${targetClub.name}`,
      body: `Após deixar o ${oldClubName}, você assinou contrato para liderar o projeto esportivo do ${targetClub.name}.`,
    }),
  ])

  revalidatePath(`/play/${save.id}`, 'layout')
  revalidatePath('/saves')
  return { success: true, clubName: targetClub.name }
}
