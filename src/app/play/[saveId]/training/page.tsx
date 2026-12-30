import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { getClubCurrency } from '@/lib/formatters'
import { loadPositionTrainingData } from '@/lib/game/positionTraining'
import { TrainingManager } from './TrainingManager'
import { StaffPanel } from './StaffPanel'
import { PositionTrainingPanel } from './PositionTrainingPanel'

function unwrapOne<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? val[0] || null : val
}

export default async function TrainingPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/saves')

  const { data: save } = await supabase
    .from('saves')
    .select('id, managers!inner(club_id, clubs(countries(code)))')
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save || !save.managers || save.managers.length === 0) {
    redirect('/saves')
  }

  const manager: any = save.managers[0]
  const userClubId = manager.club_id
  const userCurrency = getClubCurrency(unwrapOne(unwrapOne(manager.clubs)?.countries)?.code)

  const [{ data: plan }, { data: squad }, { data: clubState }, focusData] = await Promise.all([
    supabase
      .from('save_training_plans')
      .select('*')
      .eq('save_id', saveId)
      .eq('club_id', userClubId)
      .maybeSingle(),
    supabase
      .from('save_players')
      .select('player_id, current_overall, fitness, players(first_name, last_name, position, secondary_positions, overall, age)')
      .eq('save_id', saveId)
      .eq('club_id', userClubId),
    supabase
      .from('save_clubs')
      .select('*')
      .eq('save_id', saveId)
      .eq('club_id', userClubId)
      .maybeSingle(),
    loadPositionTrainingData(supabase, saveId, userClubId),
  ])

  const list = squad || []
  const avgFitness =
    list.length > 0
      ? Math.round(list.reduce((acc, p: any) => acc + (p.fitness ?? 100), 0) / list.length)
      : 100
  const youngPlayersCount = list.filter((p: any) => (p.players?.age ?? 25) <= 23).length
  const assistantLevel = Number((clubState as any)?.staff_assistant_level || 1)

  return (
    <main className="flex-1 overflow-auto flex flex-col p-6 space-y-6">
      <StaffPanel
        saveId={saveId}
        currency={userCurrency}
        assistantLevel={assistantLevel}
        fitnessLevel={Number((clubState as any)?.staff_fitness_level || 1)}
        gkLevel={Number((clubState as any)?.staff_gk_level || 1)}
        youthDevLevel={Number((clubState as any)?.staff_youth_dev_level || (clubState as any)?.staff_youth_level || 1)}
      />
      <PositionTrainingPanel
        saveId={saveId}
        players={list as any}
        initialTraining={focusData.positionTraining || {}}
        initialLearned={focusData.learnedPositions || {}}
        assistantLevel={assistantLevel}
      />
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
