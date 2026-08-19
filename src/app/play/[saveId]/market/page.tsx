import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Trophy, Calendar as CalendarIcon, Users, Euro, Shield, Activity } from 'lucide-react'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import { MarketBrowser } from './MarketBrowser'

export default async function MarketPage({ params }: { params: { saveId: string } }) {
  const supabase = await createClient()

  // Verify auth
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    redirect('/login')
  }

  // Load Save & Manager
  const { data: save } = await supabase
    .from('saves')
    .select('*, managers!inner(*)')
    .eq('id', params.saveId)
    .single()

  if (!save || !save.managers || save.managers.length === 0) {
    redirect('/saves')
  }

  const userClubId = save.managers[0].club_id

  // Load Club Finances
  const { data: clubState } = await supabase
    .from('save_clubs')
    .select('finance_balance')
    .eq('save_id', params.saveId)
    .eq('club_id', userClubId)
    .single()

  const financeBalance = clubState?.finance_balance || 0

  // Load all players EXCEPT the ones already in the user's club
  const { data: availablePlayers } = await supabase
    .from('save_players')
    .select(`
      player_id,
      club_id,
      players!inner (first_name, last_name, position, age, overall, potential, value),
      clubs (name)
    `)
    .eq('save_id', params.saveId)
    .neq('club_id', userClubId)
    .order('players(overall)', { ascending: false })
    .limit(100) // Limit to top 100 for MVP performance

  return (
    <div className="flex h-screen bg-background">
      {/* Sidebar */}
      <aside className="w-64 border-r bg-card/50 hidden md:flex flex-col">
        <div className="p-4 border-b flex items-center gap-2">
          <Trophy className="h-6 w-6 text-primary" />
          <span className="font-bold text-lg">Onze Manager</span>
        </div>
        <nav className="flex-1 p-4 space-y-2">
          <Link href={`/play/${params.saveId}`}>
            <Button variant="ghost" className="w-full justify-start">
              <Activity className="mr-2 h-4 w-4" />
              Dashboard
            </Button>
          </Link>
          <Link href={`/play/${params.saveId}/squad`}>
            <Button variant="ghost" className="w-full justify-start">
              <Users className="mr-2 h-4 w-4" />
              Táticas & Escalação
            </Button>
          </Link>
          <Link href={`/play/${params.saveId}/market`}>
            <Button variant="secondary" className="w-full justify-start">
              <Euro className="mr-2 h-4 w-4" />
              Mercado
            </Button>
          </Link>
          <Button variant="ghost" className="w-full justify-start">
            <CalendarIcon className="mr-2 h-4 w-4" />
            Calendário
          </Button>
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto flex flex-col p-6">
        <MarketBrowser 
          availablePlayers={availablePlayers as any} 
          saveId={params.saveId}
          financeBalance={financeBalance}
        />
      </main>
    </div>
  )
}
