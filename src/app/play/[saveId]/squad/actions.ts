'use server'

import { revalidatePath } from 'next/cache'
import { assertSaveOwnership, requireAuthenticatedUser } from '@/lib/supabase/session'
import { updateSquadSchema } from '@/lib/validation/schemas'

export async function updateSquadStatus(
  saveId: string,
  updates: { player_id: string; status: string }[]
) {
  const parsed = updateSquadSchema.safeParse({ saveId, updates })
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || 'Escalação inválida.')
  }

  const startersCount = parsed.data.updates.filter((u) => u.status === 'STARTING').length
  if (startersCount !== 11) {
    throw new Error(`Você precisa selecionar exatamente 11 titulares (atual: ${startersCount}).`)
  }

  const { supabase, user } = await requireAuthenticatedUser()
  await assertSaveOwnership(supabase, parsed.data.saveId, user.id)

  const { data: manager } = await supabase
    .from('managers')
    .select('club_id')
    .eq('save_id', parsed.data.saveId)
    .single()

  if (!manager?.club_id) {
    throw new Error('Clube do treinador não encontrado.')
  }

  await Promise.all(
    parsed.data.updates.map((update) =>
      supabase
        .from('save_players')
        .update({ squad_status: update.status })
        .eq('save_id', parsed.data.saveId)
        .eq('club_id', manager.club_id)
        .eq('player_id', update.player_id)
    )
  )

  revalidatePath(`/play/${parsed.data.saveId}/squad`)
  revalidatePath(`/play/${parsed.data.saveId}`)
}
