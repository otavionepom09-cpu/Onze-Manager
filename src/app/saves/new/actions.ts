'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { ensureSessionUser } from '@/lib/supabase/session'
import { createSaveSchema } from '@/lib/validation/schemas'

export async function createSave(formData: FormData) {
  const parsed = createSaveSchema.safeParse({
    managerName: formData.get('managerName'),
    nationalityCountryId: formData.get('nationalityCountryId'),
    age: formData.get('age'),
    experienceLevel: formData.get('experienceLevel'),
    avatarKey: formData.get('avatarKey') || 'tactical-1',
    clubId: formData.get('clubId'),
    difficulty: formData.get('difficulty') || 'NORMAL',
    marketMode: formData.get('marketMode') || 'REALISTIC',
  })

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || 'Dados inválidos.')
  }

  const { supabase, user } = await ensureSessionUser()

  const { data: saveId, error: rpcError } = await supabase.rpc('create_new_save', {
    p_user_id: user.id,
    p_manager_name: parsed.data.managerName,
    p_club_id: parsed.data.clubId,
    p_nationality_country_id: parsed.data.nationalityCountryId,
    p_age: parsed.data.age,
    p_experience_level: parsed.data.experienceLevel,
    p_avatar_key: parsed.data.avatarKey,
    p_difficulty: parsed.data.difficulty,
    p_market_mode: parsed.data.marketMode,
  })

  if (rpcError || !saveId) {
    console.error('RPC Save Error:', rpcError)
    throw new Error(
      'Erro ao criar o universo do jogo. Tente novamente em instantes.'
    )
  }

  revalidatePath('/saves')
  redirect(`/play/${saveId}`)
}
