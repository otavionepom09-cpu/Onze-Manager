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

  const [{ data: braClubs }, { data: espClubs }, { data: engClubs }, { data: myClubStatus }] = await Promise.all([
    supabase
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
          countries!inner(name, code),
          competitions:default_competition_id(name)
        )
      `)
      .eq('save_id', saveId)
      .eq('clubs.countries.code', 'BRA')
      .limit(30),
    supabase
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
          countries!inner(name, code),
          competitions:default_competition_id(name)
        )
      `)
      .eq('save_id', saveId)
      .eq('clubs.countries.code', 'ESP')
      .limit(30),
    supabase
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
          countries!inner(name, code),
          competitions:default_competition_id(name)
        )
      `)
      .eq('save_id', saveId)
      .eq('clubs.countries.code', 'ENG')
      .limit(30),
    supabase
      .from('save_clubs')
      .select('board_confidence, fan_confidence')
      .eq('save_id', saveId)
      .eq('club_id', manager.club_id)
      .maybeSingle(),
  ])

  const clubRows = [...(braClubs || []), ...(espClubs || []), ...(engClubs || [])]

  const boardConfidence = Number((myClubStatus as any)?.board_confidence ?? 72)
  const fanConfidence = Number((myClubStatus as any)?.fan_confidence ?? 72)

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
    <main className="flex-1 overflow-auto flex flex-col p-6 space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="p-4 rounded-xl border border-border bg-card/40 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted-foreground">
            <span>Confiança da Diretoria</span>
            <span className={boardConfidence < 30 ? 'text-destructive' : 'text-primary'}>
              {boardConfidence}% {boardConfidence < 30 ? '• RISCO DE DEMISSÃO' : ''}
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
            <div
              className={`h-full transition-all ${boardConfidence < 30 ? 'bg-destructive' : 'bg-primary'}`}
              style={{ width: `${boardConfidence}%` }}
            />
          </div>
        </div>
        <div className="p-4 rounded-xl border border-border bg-card/40 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted-foreground">
            <span>Apoio da Torcida</span>
            <span className="text-emerald-400">{fanConfidence}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all"
              style={{ width: `${fanConfidence}%` }}
            />
          </div>
        </div>
      </div>

      <JobsBoard
        saveId={saveId}
        managerRep={managerRep}
        currentClubId={manager.club_id}
        clubs={clubs as any}
      />
    </main>
  )
}
