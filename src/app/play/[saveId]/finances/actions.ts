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

export async function takeBankLoanAction(saveId: string, amountEur: number) {
  try {
    if (!uuidSchema.safeParse(saveId).success) return { error: 'Save inválido.' }
    const { supabase } = await requireAuthenticatedUser()
    const { data, error } = await supabase.rpc('take_bank_loan', {
      p_save_id: saveId,
      p_amount_eur: amountEur,
    })
    if (error) return { error: error.message }
    if (data?.error) return { error: data.error as string }
    revalidatePath(`/play/${saveId}`, 'layout')
    return { success: true, dueDate: data?.due_date as string }
  } catch (err: any) {
    return { error: err?.message || 'Erro ao contratar empréstimo.' }
  }
}

export async function payBankLoanAction(saveId: string, loanId: string, amountEur: number) {
  try {
    if (!uuidSchema.safeParse(saveId).success || !uuidSchema.safeParse(loanId).success) {
      return { error: 'Identificador inválido.' }
    }
    const { supabase } = await requireAuthenticatedUser()
    const { data, error } = await supabase.rpc('pay_bank_loan', {
      p_save_id: saveId,
      p_loan_id: loanId,
      p_amount_eur: amountEur,
    })
    if (error) return { error: error.message }
    if (data?.error) return { error: data.error as string }
    revalidatePath(`/play/${saveId}`, 'layout')
    return { success: true, remaining: Number(data?.remaining ?? 0) }
  } catch (err: any) {
    return { error: err?.message || 'Erro ao pagar empréstimo.' }
  }
}

export async function payOverdueWagesAction(saveId: string) {
  if (!uuidSchema.safeParse(saveId).success) return
  const { supabase } = await requireAuthenticatedUser()
  await supabase.rpc('pay_overdue_wages', { p_save_id: saveId })
  revalidatePath(`/play/${saveId}`, 'layout')
}

export async function updateTicketPolicyAction(
  saveId: string,
  tier: 'POPULAR' | 'STANDARD' | 'PREMIUM'
) {
  try {
    if (!uuidSchema.safeParse(saveId).success) return { error: 'Save inválido.' }
    const { supabase } = await requireAuthenticatedUser()
    const { data, error } = await supabase.rpc('update_ticket_policy', {
      p_save_id: saveId,
      p_ticket_tier: tier,
    })
    if (error) return { error: error.message }
    if (data?.error) return { error: data.error as string }
    revalidatePath(`/play/${saveId}`, 'layout')
    return { success: true }
  } catch (err: any) {
    return { error: err?.message || 'Erro ao atualizar política de ingressos.' }
  }
}

export async function launchSocioCampaignAction(saveId: string) {
  try {
    if (!uuidSchema.safeParse(saveId).success) return { error: 'Save inválido.' }
    const { supabase } = await requireAuthenticatedUser()
    const { data, error } = await supabase.rpc('launch_socio_campaign', { p_save_id: saveId })
    if (error) return { error: error.message }
    if (data?.error) return { error: data.error as string }
    revalidatePath(`/play/${saveId}`, 'layout')
    return {
      success: true,
      newMembers: Number(data?.new_members || 0),
      netRevenue: Number(data?.net_revenue || 0),
    }
  } catch (err: any) {
    return { error: err?.message || 'Erro ao lançar campanha de Sócio-Torcedor.' }
  }
}
