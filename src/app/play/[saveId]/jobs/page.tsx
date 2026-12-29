import { redirect } from 'next/navigation'
import { getCachedClientAndUser } from '@/lib/supabase/session'
import { JobsBoard } from './JobsBoard'

function unwrapOne<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? val[0] || null : val
}

function estimateMonthlySalaryEur(clubRep: number): number {
  return Math.max(8_000, Math.round(Math.pow(clubRep / 10, 2.15) * 1_100))
}

export default async function JobsPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params
  const { supabase, user } = await getCachedClientAndUser()
  if (!user) redirect('/saves')

  const { data: save } = await supabase
    .from('saves')
    .select('id, current_date, current_season, managers!inner(club_id, name, reputation, clubs(id, name, short_name, reputation, countries(name, code), competitions:default_competition_id(name)))')
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save || !save.managers || save.managers.length === 0) {
    redirect('/saves')
  }

  const manager: any = save.managers[0]
  const managerRep = Number(manager.reputation || 20)
  const currentClubObj = unwrapOne(manager.clubs) as any
  const currentCountry = unwrapOne(currentClubObj?.countries) as any
  const currentLeague = unwrapOne(currentClubObj?.competitions) as any
  const currentClubRep = Number(currentClubObj?.reputation || 70)
  const currentSalaryEur = estimateMonthlySalaryEur(currentClubRep)

  const [{ data: braClubs }, { data: espClubs }, { data: engClubs }, { data: myClubStatus }, { count: playedMatchesCount }] = await Promise.all([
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
      .limit(150),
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
      .limit(150),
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
      .limit(150),
    supabase
      .from('save_clubs')
      .select('board_confidence, fan_confidence, finance_balance')
      .eq('save_id', saveId)
      .eq('club_id', manager.club_id)
      .maybeSingle(),
    supabase
      .from('save_matches')
      .select('id', { count: 'exact', head: true })
      .eq('save_id', saveId)
      .eq('played', true)
      .or(`home_team_id.eq.${manager.club_id},away_team_id.eq.${manager.club_id}`),
  ])

  const clubRows = [...(braClubs || []), ...(espClubs || []), ...(engClubs || [])]
  const boardConfidence = Number((myClubStatus as any)?.board_confidence ?? 72)
  const fanConfidence = Number((myClubStatus as any)?.fan_confidence ?? 72)

  const allClubs = (clubRows || [])
    .map((row: any) => {
      const c = unwrapOne(row.clubs)
      if (!c) return null
      const country = unwrapOne(c.countries)
      const comp = unwrapOne(c.competitions)
      const rep = Number(c.reputation || 50)
      const leagueName = comp?.name || 'Liga'
      const isLowerTier =
        leagueName.includes('Série B') ||
        leagueName.includes('Série C') ||
        leagueName.includes('Série D') ||
        leagueName.includes('Segunda') ||
        leagueName.includes('Championship') ||
        leagueName.includes('League One') ||
        leagueName.includes('League Two')

      const monthlySalaryEur = estimateMonthlySalaryEur(rep)
      const titleBonusEur = isLowerTier
        ? Math.max(250_000, Math.round(monthlySalaryEur * 16))
        : Math.max(400_000, Math.round(monthlySalaryEur * 10))

      return {
        id: c.id as string,
        name: c.name as string,
        short_name: c.short_name as string | null,
        reputation: rep,
        finance_balance: Number(row.finance_balance || 0),
        stadium_capacity: Number(row.stadium_capacity || 10000),
        countryName: country?.name || '—',
        countryCode: country?.code || 'EUR',
        leagueName,
        monthlySalaryEur,
        titleBonusEur,
        isLowerTier,
      }
    })
    .filter((c: any) => c && c.id !== manager.club_id) as any[]

  // Regra Realista de Propostas:
  // O treinador só começa a receber propostas reais após pelo menos 6 meses de trabalho
  // (a partir de Julho/2026) OU 15+ partidas comandadas — e APENAS de clubes compatíveis com sua reputação REAL!
  const currentDate = save.current_date || '2026-01-01'
  const startMs = Date.parse('2026-01-01T00:00:00Z')
  const currMs = Date.parse(`${currentDate}T00:00:00Z`)
  const monthsInCharge = Number.isNaN(currMs)
    ? 0
    : Math.max(0, Math.floor((currMs - startMs) / (1000 * 60 * 60 * 24 * 30)))
  const matchesPlayed = Number(playedMatchesCount || 0)
  const isEligibleForOffers = monthsInCharge >= 6 || matchesPlayed >= 15

  const incomingOffers: any[] = []
  if (isEligibleForOffers) {
    // Teto estrito pela reputação REAL do treinador (ex: rep 15 -> clubes até rep 52 de divisões menores;
    // rep 50 -> clubes até rep 65; rep 80 -> gigantes até rep 92!)
    const maxRealisticRep = Math.min(98, Math.max(55, managerRep + 15))
    const realisticPool = [...allClubs]
      .filter((c) => c.reputation <= maxRealisticRep)
      .sort((a, b) => Math.abs(a.reputation - managerRep) - Math.abs(b.reputation - managerRep))

    const usedIds = new Set<string>()
    const pickOne = (predicate: (c: any) => boolean) => {
      const found = realisticPool.find((c) => !usedIds.has(c.id) && predicate(c))
      if (found) {
        usedIds.add(found.id)
        incomingOffers.push(found)
      }
    }

    pickOne((c) => c.countryCode === (currentCountry?.code || 'BRA') && c.isLowerTier)
    pickOne((c) => c.countryCode === (currentCountry?.code || 'BRA'))
    pickOne((c) => c.countryCode !== (currentCountry?.code || 'BRA'))
    pickOne(() => true)
  }

  // Carrega TODOS os clubes jogáveis (Brasil, Espanha, Inglaterra) para permitir candidatura a qualquer clube!
  const marketClubs = [...allClubs].sort((a, b) => b.reputation - a.reputation)

  return (
    <main className="flex-1 overflow-auto flex flex-col p-4 md:p-6 space-y-6">
      <JobsBoard
        saveId={saveId}
        managerName={manager.name}
        managerRep={managerRep}
        boardConfidence={boardConfidence}
        fanConfidence={fanConfidence}
        monthsInCharge={monthsInCharge}
        matchesPlayed={matchesPlayed}
        isEligibleForOffers={isEligibleForOffers}
        currentClub={{
          id: manager.club_id,
          name: currentClubObj?.name || 'Seu Clube',
          short_name: currentClubObj?.short_name || null,
          reputation: currentClubRep,
          countryCode: currentCountry?.code || 'BRA',
          leagueName: currentLeague?.name || 'Liga Nacional',
          monthlySalaryEur: currentSalaryEur,
        }}
        incomingOffers={incomingOffers}
        clubs={marketClubs}
      />
    </main>
  )
}
