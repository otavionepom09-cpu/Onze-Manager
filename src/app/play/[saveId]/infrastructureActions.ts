'use server'

import { revalidatePath } from 'next/cache'
import { requireAuthenticatedUser } from '@/lib/supabase/session'
import { uuidSchema } from '@/lib/validation/schemas'

export async function expandStadium(saveId: string) {
  const parsed = uuidSchema.safeParse(saveId)
  if (!parsed.success) {
    return { error: 'Identificador de carreira inválido.' }
  }

  const { supabase } = await requireAuthenticatedUser()

  const { data, error } = await supabase.rpc('expand_stadium', {
    p_save_id: parsed.data,
  })

  if (error) {
    console.error('expand_stadium RPC error:', error)
    return { error: 'Não foi possível expandir o estádio agora.' }
  }

  if (data?.error) {
    return { error: data.error as string }
  }

  revalidatePath(`/play/${parsed.data}`)
  return { success: true, newCapacity: data?.new_capacity as number | undefined }
}
