'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { ensureSessionUser } from '@/lib/supabase/session'
import { createSaveSchema } from '@/lib/validation/schemas'

export async function createSave(formData: FormData) {
  const parsed = createSaveSchema.safeParse({
    managerName: formData.get('managerName'),
    clubId: formData.get('club'),
  })

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || 'Dados inválidos.')
  }

  const { supabase, user } = await ensureSessionUser()

  const { data: saveId, error: rpcError } = await supabase.rpc('create_new_save', {
    p_user_id: user.id,
    p_manager_name: parsed.data.managerName,
    p_club_id: parsed.data.clubId,
  })

  if (rpcError || !saveId) {
    console.error('RPC Save Error:', rpcError)
    throw new Error(
      'Erro ao criar o universo do jogo. Confirme que as migrations da Fase 2 foram aplicadas no Supabase.'
    )
  }

  revalidatePath('/saves')
  redirect(`/play/${saveId}`)
}
