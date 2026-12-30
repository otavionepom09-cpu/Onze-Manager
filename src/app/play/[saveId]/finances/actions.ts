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

/**
 * Recebe a cota anual oficial de Direitos de Transmissão (TV) da temporada atual (1x por temporada).
 */
export async function claimTvRightsAction(saveId: string, amountEur: number) {
  try {
    if (!uuidSchema.safeParse(saveId).success || !Number.isFinite(amountEur) || amountEur <= 0) {
      return { error: 'Dados inválidos.' }
    }
    const { supabase, user } = await requireAuthenticatedUser()
    const { data: save } = await supabase
      .from('saves')
      .select('id, current_date, current_season, managers!inner(club_id, clubs(name))')
      .eq('id', saveId)
      .eq('user_id', user.id)
      .single()

    if (!save || !save.managers?.[0]?.club_id) return { error: 'Carreira não encontrada.' }
    const clubId = (save.managers[0] as any).club_id
    const season = save.current_season || 2026
    const tvTag = `Direitos de TV — Temporada ${season}`

    const [{ data: already }, { data: clubState }] = await Promise.all([
      supabase
        .from('save_finances_ledger')
        .select('id')
        .eq('save_id', saveId)
        .eq('club_id', clubId)
        .ilike('description', `%${tvTag}%`)
        .limit(1),
      supabase
        .from('save_clubs')
        .select('finance_balance')
        .eq('save_id', saveId)
        .eq('club_id', clubId)
        .single(),
    ])

    if (already && already.length > 0) {
      return { error: `A cota de Direitos de TV da temporada ${season} já foi creditada!` }
    }

    const safeAmount = Math.min(180_000_000, Math.round(amountEur))
    const nextBalance = Number(clubState?.finance_balance || 0) + safeAmount

    await Promise.all([
      supabase
        .from('save_clubs')
        .update({ finance_balance: nextBalance })
        .eq('save_id', saveId)
        .eq('club_id', clubId),
      supabase.from('save_finances_ledger').insert({
        save_id: saveId,
        club_id: clubId,
        entry_date: save.current_date || `${season}-01-01`,
        category: 'SPONSORSHIP',
        amount: safeAmount,
        description: `${tvTag} (Cota Oficial da Liga)`,
      }),
      supabase.from('save_news_events').insert({
        save_id: saveId,
        event_date: save.current_date || `${season}-01-01`,
        category: 'BOARD',
        title: `Direitos de TV creditados (${season})`,
        body: `A liga oficial depositou a cota anual de direitos de transmissão da temporada ${season} diretamente no caixa do clube.`,
      }),
    ])

    revalidatePath(`/play/${saveId}`, 'layout')
    return { success: true, amountEur: safeAmount }
  } catch (err: any) {
    return { error: err?.message || 'Erro ao receber cota de TV.' }
  }
}

/**
 * Amplia a capacidade do estádio em +5.000 lugares (até o máximo de 100.000).
 */
export async function expandStadiumAction(saveId: string) {
  try {
    if (!uuidSchema.safeParse(saveId).success) return { error: 'Save inválido.' }
    const { supabase, user } = await requireAuthenticatedUser()
    const { data: save } = await supabase
      .from('saves')
      .select('id, current_date, managers!inner(club_id, clubs(stadium_name))')
      .eq('id', saveId)
      .eq('user_id', user.id)
      .single()

    if (!save || !save.managers?.[0]?.club_id) return { error: 'Carreira não encontrada.' }
    const clubId = (save.managers[0] as any).club_id
    const clubMeta = Array.isArray((save.managers[0] as any).clubs)
      ? (save.managers[0] as any).clubs[0]
      : (save.managers[0] as any).clubs

    const { data: clubState } = await supabase
      .from('save_clubs')
      .select('finance_balance, stadium_capacity')
      .eq('save_id', saveId)
      .eq('club_id', clubId)
      .single()

    const currentCap = Number(clubState?.stadium_capacity || 15000)
    if (currentCap >= 100000) {
      return { error: 'Seu estádio já atingiu a capacidade máxima de 100.000 torcedores!' }
    }

    const expansionSeats = Math.min(5000, 100000 - currentCap)
    const costEur = Math.max(4_000_000, Math.round((currentCap / 1000) * 280_000 / 100_000) * 100_000)
    const balance = Number(clubState?.finance_balance || 0)

    if (balance < costEur) {
      return { error: 'Saldo insuficiente em caixa para financiar a ampliação do estádio.' }
    }

    const newCapacity = currentCap + expansionSeats

    await Promise.all([
      supabase
        .from('save_clubs')
        .update({ finance_balance: balance - costEur, stadium_capacity: newCapacity })
        .eq('save_id', saveId)
        .eq('club_id', clubId),
      supabase.from('save_finances_ledger').insert({
        save_id: saveId,
        club_id: clubId,
        entry_date: save.current_date || '2026-01-01',
        category: 'INFRASTRUCTURE',
        amount: -costEur,
        description: `Ampliação do Estádio (+${expansionSeats.toLocaleString('pt-BR')} lugares -> ${newCapacity.toLocaleString('pt-BR')})`,
      }),
      supabase.from('save_news_events').insert({
        save_id: saveId,
        event_date: save.current_date || '2026-01-01',
        category: 'BOARD',
        title: `Obras concluídas: ${clubMeta?.stadium_name || 'Estádio'} ampliado!`,
        body: `O clube investiu na ampliação da arena, que agora comporta ${newCapacity.toLocaleString('pt-BR')} torcedores e aumentará a renda de bilheteria.`,
      }),
    ])

    revalidatePath(`/play/${saveId}`, 'layout')
    return { success: true, newCapacity, costEur }
  } catch (err: any) {
    return { error: err?.message || 'Erro ao ampliar estádio.' }
  }
}
