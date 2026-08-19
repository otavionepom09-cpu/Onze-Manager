'use server'

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'

export async function createSave(formData: FormData) {
  const supabase = await createClient()

  // 1. Verify User
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    redirect('/login')
  }

  const managerName = formData.get('managerName') as string
  const clubId = formData.get('club') as string
  
  if (!managerName || !clubId) {
    throw new Error("Dados inválidos.")
  }

  // 2. Get Club Name for the Save title
  const { data: club } = await supabase
    .from('clubs')
    .select('name')
    .eq('id', clubId)
    .single()

  const saveName = `Carreira: ${club?.name || 'Novo Time'}`

  // 3. Create Save
  const { data: save, error: saveError } = await supabase
    .from('saves')
    .insert({
      user_id: user.id,
      name: saveName,
      current_date: '2024-01-01'
    })
    .select()
    .single()

  if (saveError || !save) {
    console.error("Save Error:", saveError)
    throw new Error("Erro ao criar save.")
  }

  // 4. Create Manager
  const { error: managerError } = await supabase
    .from('managers')
    .insert({
      save_id: save.id,
      club_id: clubId,
      name: managerName,
      reputation: 20
    })

  if (managerError) {
    console.error("Manager Error:", managerError)
    // Rollback save if we fail here in a real production app (or use RPC)
    throw new Error("Erro ao criar treinador.")
  }

  revalidatePath('/saves')
  redirect(`/play/${save.id}`)
}
