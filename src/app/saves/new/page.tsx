import { createClient } from '@/lib/supabase/server'
import { NewSaveForm } from './NewSaveForm'

export default async function NewSavePage({
  searchParams,
}: {
  searchParams: Promise<{ challenge?: string }>
}) {
  const { challenge } = await searchParams
  const supabase = await createClient()

  const [
    { data: countries },
    { data: competitions },
    { data: rules },
    { data: clubs },
    { data: playersSummary },
  ] = await Promise.all([
    supabase
      .from('countries')
      .select('id, name, code, continent, reputation, is_playable, flag_code, calendar_type')
      .order('is_playable', { ascending: false })
      .order('name'),
    supabase
      .from('competitions')
      .select('id, country_id, name, slug, type, scope, tier, reputation, is_playable')
      .eq('is_playable', true)
      .order('tier', { ascending: true, nullsFirst: false })
      .order('name'),
    supabase
      .from('competition_rule_versions')
      .select('competition_id, format_type, num_teams, promotion_spots, relegation_spots, playoff_spots, is_official_rule, rule_source_note')
      .eq('season_year', 2024),
    supabase
      .from('clubs')
      .select('id, country_id, default_competition_id, name, short_name, city, state_code, stadium_name, stadium_capacity, reputation, finance_balance')
      .order('reputation', { ascending: false })
      .order('name'),
    supabase
      .from('players')
      .select('club_id, overall')
      .eq('is_active', true)
      .not('club_id', 'is', null),
  ])

  // Agrega média de overall do elenco por clube no servidor
  const clubStats = new Map<string, { sum: number; count: number }>()
  for (const p of playersSummary || []) {
    if (!p.club_id) continue
    const prev = clubStats.get(p.club_id) || { sum: 0, count: 0 }
    prev.sum += p.overall
    prev.count += 1
    clubStats.set(p.club_id, prev)
  }

  const ruleMap = new Map((rules || []).map((r) => [r.competition_id, r]))

  const enrichedClubs = (clubs || []).map((c) => {
    const stat = clubStats.get(c.id)
    const squadAvg = stat && stat.count > 0 ? Math.round(stat.sum / stat.count) : 60
    const squadCount = stat?.count || 0
    return {
      ...c,
      squadAvg,
      squadCount,
    }
  })

  const divisions = (competitions || [])
    .filter((comp) => comp.type === 'LEAGUE' && comp.scope === 'NATIONAL')
    .map((comp) => {
      const rule = ruleMap.get(comp.id)
      const clubCount = enrichedClubs.filter((c) => c.default_competition_id === comp.id).length
      return {
        ...comp,
        rule: rule || null,
        clubCount,
      }
    })

  const cupsByCountry = (competitions || []).filter(
    (comp) => comp.type === 'CUP' && comp.scope === 'NATIONAL'
  )

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-background to-secondary/20 px-4 py-8 md:py-12">
      <div className="container mx-auto max-w-5xl">
        <NewSaveForm
          countries={countries || []}
          divisions={divisions}
          cups={cupsByCountry}
          clubs={enrichedClubs}
          initialChallenge={challenge || null}
        />
      </div>
    </div>
  )
}
