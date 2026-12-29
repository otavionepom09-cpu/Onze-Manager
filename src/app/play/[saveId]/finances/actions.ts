'use server'

import { revalidatePath } from 'next/cache'
import { requireAuthenticatedUser } from '@/lib/supabase/session'
import { uuidSchema } from '@/lib/validation/schemas'

export async function upgradeFacilityAction(
  saveId: string,
  facility: 'TRAINING' | 'YOUTH' | 'MEDICAL'
) {
  try {
    if (!uuidSchema.safeParse(saveId).success) return { error: 'Save inválido.' }
    const { supabase } = await requireAuthenticatedUser()
    const { data, error } = await supabase.rpc('upgrade_club_facility', {
      p_save_id: saveId,
      p_facility: facility,
    })
    if (error) return { error: error.message }
    if (data?.error) return { error: data.error }
    revalidatePath(`/play/${saveId}`, 'layout')
    return { success: true, newLevel: data?.new_level }
  } catch (err: any) {
    return { error: err?.message || 'Erro ao evoluir infraestrutura.' }
  }
}

export async function signSponsorAction(
  saveId: string,
  sponsorName: string,
  amountEur: number
) {
  try {
    if (!uuidSchema.safeParse(saveId).success) return { error: 'Save inválido.' }
    const { supabase } = await requireAuthenticatedUser()
    const { data, error } = await supabase.rpc('sign_master_sponsor', {
      p_save_id: saveId,
      p_sponsor_name: sponsorName,
      p_amount_eur: amountEur,
    })
    if (error) return { error: error.message }
    if (data?.error) return { error: data.error }
    revalidatePath(`/play/${saveId}`, 'layout')
    return { success: true }
  } catch (err: any) {
    return { error: err?.message || 'Erro ao assinar patrocínio.' }
  }
}
