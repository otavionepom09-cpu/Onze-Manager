'use server'

import { createClient } from '@/lib/supabase/server'

export async function adminFetchTicketsAction(secret: string) {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('admin_list_feedback_tickets', {
      p_secret: secret.trim(),
    })
    if (error) {
      return { error: 'Chave de administrador inválida ou migration de tickets não executada.' }
    }
    return { success: true, tickets: (data || []) as any[] }
  } catch (err: any) {
    return { error: err?.message || 'Erro ao carregar tickets.' }
  }
}

export async function adminUpdateTicketStatusAction(
  secret: string,
  ticketId: string,
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'
) {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('admin_update_feedback_ticket', {
      p_secret: secret.trim(),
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
