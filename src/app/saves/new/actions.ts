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
    throw new Error("Erro ao criar treinador.")
  }

  // 5. Generate Initial Season Schedule
  // For MVP, we use the hardcoded Campeonato Brasileiro ID from seed
  const compId = '44444444-4444-4444-4444-444444444441'
  
  // Get all clubs in Brazil
  const { data: brazillianClubs } = await supabase
    .from('clubs')
    .select('id')
    .eq('country_id', '11111111-1111-1111-1111-111111111111')

  if (brazillianClubs && brazillianClubs.length > 0) {
    // Register them in the competition
    const compTeams = brazillianClubs.map(c => ({
      competition_id: compId,
      club_id: c.id,
      season_year: 2024
    }))
    await supabase.from('competition_teams').insert(compTeams)

    // Generate Round Robin Schedule
    // A simple round-robin generator for the 4 seeded teams
    const matchesToInsert = []
    let currentDate = new Date('2024-01-07') // Start first matches a week after save start

    for (let i = 0; i < brazillianClubs.length; i++) {
      for (let j = i + 1; j < brazillianClubs.length; j++) {
        // Home match for i
        matchesToInsert.push({
          competition_id: compId,
          home_team_id: brazillianClubs[i].id,
          away_team_id: brazillianClubs[j].id,
          match_date: currentDate.toISOString().split('T')[0],
          season_year: 2024
        })
        
        // Advance date by a week
        currentDate.setDate(currentDate.getDate() + 7)
        
        // Away match for i
        matchesToInsert.push({
          competition_id: compId,
          home_team_id: brazillianClubs[j].id,
          away_team_id: brazillianClubs[i].id,
          match_date: currentDate.toISOString().split('T')[0],
          season_year: 2024
        })
        
        // Advance date by a week
        currentDate.setDate(currentDate.getDate() + 7)
      }
    }
    
    // Sort matches by date to spread them somewhat properly 
    // (This is a naive generator just for MVP. Real one would use Berger tables)
    matchesToInsert.sort((a, b) => new Date(a.match_date).getTime() - new Date(b.match_date).getTime())
    
    // Fix dates so there's exactly 1 round per weekend
    currentDate = new Date('2024-01-07')
    for (let m = 0; m < matchesToInsert.length; m += 2) {
      const dateStr = currentDate.toISOString().split('T')[0]
      matchesToInsert[m].match_date = dateStr
      if (matchesToInsert[m+1]) {
        matchesToInsert[m+1].match_date = dateStr
      }
      currentDate.setDate(currentDate.getDate() + 7)
    }

    await supabase.from('matches').insert(matchesToInsert)
  }

  revalidatePath('/saves')
  redirect(`/play/${save.id}`)
}
