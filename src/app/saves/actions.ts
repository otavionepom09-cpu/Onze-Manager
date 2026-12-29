'use server'

import { revalidatePath } from 'next/cache'
import { requireAuthenticatedUser } from '@/lib/supabase/session'
import { uuidSchema } from '@/lib/validation/schemas'

export async function deleteSaveAction(saveId: string) {
  try {
    const parsed = uuidSchema.safeParse(saveId)
    if (!parsed.success) return { error: 'Carreira inválida.' }

    const { supabase, user } = await requireAuthenticatedUser()
    const { error } = await supabase
      .from('saves')
      .delete()
      .eq('id', parsed.data)
      .eq('user_id', user.id)

    if (error) return { error: 'Não foi possível excluir a carreira.' }
    revalidatePath('/saves')
    return { success: true }
  } catch (err: any) {
    return { error: err?.message || 'Erro ao excluir carreira.' }
  }
}
