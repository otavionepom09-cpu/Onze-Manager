import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Trophy, Calendar as CalendarIcon, Users, Euro, Shield, Activity } from 'lucide-react'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import { SquadManager } from './SquadManager'

export default async function SquadPage({ params }: { params: { saveId: string } }) {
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

  // Load Save Players for this club (Joined with global player info)
  const { data: squad } = await supabase
    .from('save_players')
    .select(`
      player_id,
      squad_status,
      current_overall,
      players (first_name, last_name, position, age, overall, potential)
    `)
    .eq('save_id', params.saveId)
    .eq('club_id', userClubId)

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
            <Button variant="secondary" className="w-full justify-start">
              <Users className="mr-2 h-4 w-4" />
              Táticas & Escalação
            </Button>
          </Link>
          <Link href={`/play/${params.saveId}/market`}>
            <Button variant="ghost" className="w-full justify-start">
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
        <SquadManager initialPlayers={squad as any} saveId={params.saveId} />
      </main>
    </div>
  )
}
