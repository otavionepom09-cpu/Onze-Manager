'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function expandStadium(saveId: string) {
  const supabase = await createClient()

  // Verify auth
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("Unauthorized")

  // Load Manager Club
  const { data: manager } = await supabase
    .from('managers')
    .select('club_id')
    .eq('save_id', saveId)
    .single()
    
  if (!manager) throw new Error("Manager not found")

  // Check finances and capacity
  const { data: clubState } = await supabase
    .from('save_clubs')
    .select('finance_balance, stadium_capacity')
    .eq('save_id', saveId)
    .eq('club_id', manager.club_id)
    .single()

  if (!clubState) throw new Error("Club state not found")

  const COST = 1000000 // 1 million
  const CAPACITY_INCREASE = 2000 // 2k seats

  if (clubState.finance_balance < COST) {
    return { error: "Saldo insuficiente. Você precisa de € 1.000.000 para expandir o estádio." }
  }

  // Deduct money and expand
  const newBalance = Number(clubState.finance_balance) - COST
  const newCapacity = (clubState.stadium_capacity || 10000) + CAPACITY_INCREASE
  
  await supabase
    .from('save_clubs')
    .update({ finance_balance: newBalance, stadium_capacity: newCapacity })
    .eq('save_id', saveId)
    .eq('club_id', manager.club_id)

  revalidatePath(`/play/${saveId}`)
  
  return { success: true }
}
