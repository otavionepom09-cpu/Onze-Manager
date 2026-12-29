'use server'

import { createClient } from '@/lib/supabase/server'

export async function adminLoginAction(email: string, password: string) {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (error || !data.user) {
      return { error: 'E-mail ou senha incorretos.' }
    }

    const { data: tickets, error: rpcErr } = await supabase.rpc('admin_list_feedback_tickets')
    if (rpcErr) {
      await supabase.auth.signOut()
      return { error: 'Esta conta não possui permissão de administrador.' }
    }

    return {
      success: true,
      email: data.user.email || email.trim(),
      tickets: (tickets || []) as any[],
    }
  } catch (err: any) {
    return { error: err?.message || 'Erro ao autenticar administrador.' }
  }
}

export async function adminFetchTicketsAction() {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('admin_list_feedback_tickets')
    if (error) return { error: 'Sessão sem permissão de administrador.' }
    return { success: true, tickets: (data || []) as any[] }
  } catch (err: any) {
    return { error: err?.message || 'Erro ao carregar tickets.' }
  }
}

export async function adminUpdateTicketStatusAction(
  ticketId: string,
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'
) {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('admin_update_feedback_ticket', {
      p_ticket_id: ticketId,
      p_status: status,
    })
    if (error) return { error: error.message }
    if (data?.error) return { error: data.error as string }
    return { success: true }
  } catch (err: any) {
    return { error: err?.message || 'Erro ao atualizar ticket.' }
  }
}

export async function adminLogoutAction() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  return { success: true }
}
