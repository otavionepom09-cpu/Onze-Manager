import { redirect } from 'next/navigation'
import { getCachedClientAndUser } from '@/lib/supabase/session'
import { JobsBoard } from './JobsBoard'

function unwrapOne<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? val[0] || null : val
}

export default async function JobsPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params
  const { supabase, user } = await getCachedClientAndUser()
  if (!user) redirect('/saves')

  const { data: save } = await supabase
    .from('saves')
    .select('id, managers!inner(club_id, reputation)')
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save || !save.managers || save.managers.length === 0) {
    redirect('/saves')
  }

  const manager: any = save.managers[0]
  const managerRep = Number(manager.reputation || 20)

  const { data: clubRows } = await supabase
    .from('save_clubs')
    .select(`
      club_id,
      finance_balance,
      stadium_capacity,
      clubs!inner(
        id,
        name,
        short_name,
        reputation,
        countries(name, code),
        competitions:default_competition_id(name)
      )
    `)
    .eq('save_id', saveId)
    .limit(90)

  const clubs = (clubRows || [])
    .map((row: any) => {
      const c = unwrapOne(row.clubs)
      if (!c) return null
      const country = unwrapOne(c.countries)
      const comp = unwrapOne(c.competitions)
      return {
        id: c.id as string,
        name: c.name as string,
        short_name: c.short_name as string | null,
        reputation: Number(c.reputation || 50),
        finance_balance: Number(row.finance_balance || 0),
        stadium_capacity: Number(row.stadium_capacity || 10000),
        countryName: country?.name || '—',
        countryCode: country?.code || 'EUR',
        leagueName: comp?.name || 'Liga',
      }
    })
    .filter(Boolean)
    .sort((a: any, b: any) => Math.abs(a.reputation - managerRep) - Math.abs(b.reputation - managerRep))
    .slice(0, 36)

  return (
    <main className="flex-1 overflow-auto flex flex-col p-6">
      <JobsBoard
        saveId={saveId}
        managerRep={managerRep}
        currentClubId={manager.club_id}
        clubs={clubs as any}
      />
    </main>
  )
}
