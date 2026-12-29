'use server'

import { revalidatePath } from 'next/cache'
import { assertSaveOwnership, requireAuthenticatedUser } from '@/lib/supabase/session'
import { updateSquadSchema } from '@/lib/validation/schemas'

export async function updateSquadStatus(
  saveId: string,
  updates: { player_id: string; status: string }[]
) {
  try {
    const parsed = updateSquadSchema.safeParse({ saveId, updates })
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message || 'Escalação inválida.' }
    }

    const starters = parsed.data.updates.filter((u) => u.status === 'STARTING').map((u) => u.player_id)
    const bench = parsed.data.updates.filter((u) => u.status === 'BENCH').map((u) => u.player_id)
    const reserves = parsed.data.updates.filter((u) => u.status === 'RESERVE').map((u) => u.player_id)

    if (starters.length !== 11) {
      return { error: `Você precisa selecionar exatamente 11 titulares (atual: ${starters.length}).` }
    }

    const { supabase, user } = await requireAuthenticatedUser()
    await assertSaveOwnership(supabase, parsed.data.saveId, user.id)

    const { data: manager } = await supabase
      .from('managers')
      .select('club_id')
      .eq('save_id', parsed.data.saveId)
      .single()

    if (!manager?.club_id) {
      return { error: 'Clube do treinador não encontrado.' }
    }

    const results = await Promise.all([
      supabase
        .from('save_players')
        .update({ squad_status: 'STARTING' })
        .eq('save_id', parsed.data.saveId)
        .eq('club_id', manager.club_id)
        .in('player_id', starters),
      bench.length > 0
        ? supabase
            .from('save_players')
            .update({ squad_status: 'BENCH' })
            .eq('save_id', parsed.data.saveId)
            .eq('club_id', manager.club_id)
            .in('player_id', bench)
        : Promise.resolve({ error: null }),
      reserves.length > 0
        ? supabase
            .from('save_players')
            .update({ squad_status: 'RESERVE' })
            .eq('save_id', parsed.data.saveId)
            .eq('club_id', manager.club_id)
            .in('player_id', reserves)
        : Promise.resolve({ error: null }),
    ])

    const dbError = results.find((r) => r.error)?.error
    if (dbError) {
      return { error: `Erro ao salvar escalação: ${dbError.message}` }
    }

    revalidatePath(`/play/${parsed.data.saveId}/squad`)
    revalidatePath(`/play/${parsed.data.saveId}`)
    return { success: true }
  } catch (err: any) {
    return { error: err?.message || 'Erro inesperado ao salvar escalação.' }
  }
}

export async function renewPlayerContract(saveId: string, playerId: string) {
  const { supabase, user } = await requireAuthenticatedUser()
  const save = await assertSaveOwnership(supabase, saveId, user.id)

  const { data: manager } = await supabase
    .from('managers')
    .select('club_id')
    .eq('save_id', save.id)
    .single()

  if (!manager?.club_id) return { error: 'Clube não encontrado.' }

  const nextContractDate = `${(save.current_season || 2026) + 2}-12-31`

  const { error } = await supabase
    .from('save_players')
    .update({
      morale: 100,
    })
    .eq('save_id', save.id)
    .eq('club_id', manager.club_id)
    .eq('player_id', playerId)

  if (error) return { error: 'Erro ao renovar contrato.' }

  await supabase.from('save_news_events').insert({
    save_id: save.id,
    event_date: save.current_date,
    category: 'CAREER',
    title: 'Renovação de contrato acertada',
    body: `Contrato renovado até ${nextContractDate}! O atleta ficou extremamente satisfeito (+Moral).`,
  })

  revalidatePath(`/play/${save.id}/squad`)
  return { success: true, until: nextContractDate }
}
