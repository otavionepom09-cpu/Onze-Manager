'use server'

import { revalidatePath } from 'next/cache'
import { requireAuthenticatedUser } from '@/lib/supabase/session'
import { uuidSchema } from '@/lib/validation/schemas'

export async function triggerYouthIntake(saveId: string) {
  const parsed = uuidSchema.safeParse(saveId)
  if (!parsed.success) return { error: 'Carreira inválida.' }

  const { supabase } = await requireAuthenticatedUser()
  const { data, error } = await supabase.rpc('generate_youth_intake', {
    p_save_id: parsed.data,
  })

  if (error) {
    console.error('generate_youth_intake error:', error)
    return {
      error: 'Execute a migration SQL da versão 3.0 no Supabase para ativar a Categoria de Base.',
    }
  }

  if (data?.error) return { error: data.error as string }

  revalidatePath(`/play/${parsed.data}/youth`)
  return { success: true }
}

export async function promoteYouthPlayer(saveId: string, prospectId: string) {
  const parsedSave = uuidSchema.safeParse(saveId)
  const parsedProspect = uuidSchema.safeParse(prospectId)
  if (!parsedSave.success || !parsedProspect.success) {
    return { error: 'Dados inválidos.' }
  }

  const { supabase } = await requireAuthenticatedUser()
  const { data, error } = await supabase.rpc('promote_youth_prospect', {
    p_save_id: parsedSave.data,
    p_prospect_id: parsedProspect.data,
  })

  if (error) {
    console.error('promote_youth_prospect error:', error)
    return { error: 'Erro ao promover jogador da base.' }
  }

  if (data?.error) return { error: data.error as string }

  revalidatePath(`/play/${parsedSave.data}`, 'layout')
  return { success: true }
}
