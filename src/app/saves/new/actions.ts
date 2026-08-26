'use server'

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { v4 as uuidv4 } from 'uuid'

export async function createSave(formData: FormData) {
  const supabase = await createClient()

  // 1. Get or Create Guest ID
  const cookieStore = await cookies()
  let guestId = cookieStore.get('guest_id')?.value
  
  if (!guestId) {
    guestId = uuidv4()
    cookieStore.set('guest_id', guestId, { 
      path: '/', 
      maxAge: 60 * 60 * 24 * 365, // 1 year 
      httpOnly: true 
    })
  }

  const managerName = formData.get('managerName') as string
  const clubId = formData.get('club') as string
  
  if (!managerName || !clubId) {
    throw new Error("Dados inválidos.")
  }

  // 2. Call the RPC to initialize the entire isolated universe for this save
  const { data: saveId, error: rpcError } = await supabase.rpc('create_new_save', {
    p_user_id: guestId,
    p_manager_name: managerName,
    p_club_id: clubId
  })

  if (rpcError || !saveId) {
    console.error("RPC Save Error:", rpcError)
    throw new Error("Erro ao criar o universo do jogo (Save). Você rodou as migrations SQL no Supabase?")
  }

  revalidatePath('/saves')
  redirect(`/play/${saveId}`)
}
