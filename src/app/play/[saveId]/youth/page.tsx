import { redirect } from 'next/navigation'
import { getCachedClientAndUser } from '@/lib/supabase/session'
import { YouthAcademyClient } from './YouthAcademyClient'

export default async function YouthPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params
  const { supabase, user } = await getCachedClientAndUser()
  if (!user) redirect('/saves')

  const { data: save } = await supabase
    .from('saves')
    .select('id, current_season, managers!inner(club_id)')
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save || !save.managers || save.managers.length === 0) {
    redirect('/saves')
  }

  const userClubId = (save.managers as any)[0].club_id

  // Trata graciosamente caso a migration v3 ainda não tenha sido executada
  const { data: prospects } = await supabase
    .from('save_youth_prospects')
    .select('*')
    .eq('save_id', saveId)
    .eq('club_id', userClubId)
    .order('potential', { ascending: false })

  return (
    <main className="flex-1 overflow-auto flex flex-col p-6">
      <YouthAcademyClient
        saveId={saveId}
        seasonYear={save.current_season || 2026}
        prospects={(prospects || []) as any}
      />
    </main>
  )
}
