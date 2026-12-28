import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { TrainingManager } from './TrainingManager'

export default async function TrainingPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/saves')

  const { data: save } = await supabase
    .from('saves')
    .select('id, managers!inner(club_id)')
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save || !save.managers || save.managers.length === 0) {
    redirect('/saves')
  }

  const userClubId = save.managers[0].club_id

  const [{ data: plan }, { data: squad }] = await Promise.all([
    supabase
      .from('save_training_plans')
      .select('*')
      .eq('save_id', saveId)
      .eq('club_id', userClubId)
      .maybeSingle(),
    supabase
      .from('save_players')
      .select('fitness, players(age)')
      .eq('save_id', saveId)
      .eq('club_id', userClubId),
  ])

  const list = squad || []
  const avgFitness =
    list.length > 0
      ? Math.round(list.reduce((acc, p: any) => acc + (p.fitness ?? 100), 0) / list.length)
      : 100
  const youngPlayersCount = list.filter((p: any) => (p.players?.age ?? 25) <= 23).length

  return (
    <main className="flex-1 overflow-auto flex flex-col p-6">
      <TrainingManager
        saveId={saveId}
        initialFocus={(plan?.collective_focus || 'BALANCED') as any}
        initialIntensity={(plan?.intensity || 'NORMAL') as any}
        avgFitness={avgFitness}
        youngPlayersCount={youngPlayersCount}
      />
    </main>
  )
}
