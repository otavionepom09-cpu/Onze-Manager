import { redirect } from 'next/navigation'
import { getCachedClientAndUser } from '@/lib/supabase/session'
import { NationalTeamsClient } from './NationalTeamsClient'

function unwrap<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? val[0] || null : val
}

export default async function NationalTeamsPage({
  params,
}: {
  params: Promise<{ saveId: string }>
}) {
  const { saveId } = await params
  const { supabase, user } = await getCachedClientAndUser()
  if (!user) redirect('/saves')

  const { data: save } = await supabase
    .from('saves')
    .select('id, current_date, current_season, managers!inner(name, reputation, club_id, clubs(name, countries(code)))')
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save || !save.managers || save.managers.length === 0) {
    redirect('/saves')
  }

  const mgr: any = save.managers[0]
  const clubMeta: any = unwrap(mgr.clubs)
  const clubCountryCode: string = unwrap(clubMeta?.countries)?.code || 'BRA'

  // Carrega os melhores jogadores reais de cada uma das 16 seleções jogáveis (para convocação real no Masculino!)
  const { data: topPool } = await supabase
    .from('players')
    .select('id, first_name, last_name, position, age, overall, countries!inner(code)')
    .eq('is_active', true)
    .gte('overall', 70)
    .order('overall', { ascending: false })
    .limit(950)

  const menPoolByCountry: Record<
    string,
    { id: string; name: string; pos: string; age: number; ovr: number }[]
  > = {}

  for (const row of (topPool || []) as any[]) {
    const cCode = unwrap(row.countries)?.code
    if (!cCode) continue
    if (!menPoolByCountry[cCode]) menPoolByCountry[cCode] = []
    if (menPoolByCountry[cCode].length >= 32) continue
    menPoolByCountry[cCode].push({
      id: row.id,
      name: `${row.first_name || ''} ${row.last_name || ''}`.trim(),
      pos: row.position || 'CM',
      age: Number(row.age || 25),
      ovr: Number(row.overall || 75),
    })
  }

  return (
    <main className="flex-1 overflow-auto flex flex-col p-4 md:p-6 space-y-6">
      <NationalTeamsClient
        saveId={saveId}
        managerName={mgr.name || 'Treinador'}
        managerRep={Number(mgr.reputation || 25)}
        clubName={clubMeta?.name || 'Seu Clube'}
        clubCountryCode={clubCountryCode}
        currentDate={save.current_date || '2026-01-01'}
        currentSeason={Number(save.current_season || 2026)}
        menPoolByCountry={menPoolByCountry}
      />
    </main>
  )
}
