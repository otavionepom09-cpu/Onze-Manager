/**
 * Motor Oficial da Noite da Bola de Ouro (Ciclo Europeu: Ago–Mai -> Premiação em 30/07).
 * Avalia atletas com foco realista nas ligas europeias, calcula Pódio Top 3,
 * grava todos os 5 prêmios em `save_season_awards` e publica cobertura completa em `save_news_events`.
 */

const EUROPEAN_CODES = new Set([
  'ESP', 'ENG', 'ITA', 'GER', 'FRA', 'POR', 'NED',
  'BEL', 'SCO', 'TUR', 'AUT', 'SUI', 'GRE', 'CZE', 'UKR', 'CRO', 'SRB', 'DEN', 'NOR', 'SWE', 'POL', 'ROU', 'HUN',
])

function unwrap<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? val[0] || null : val
}

export async function runBallonDorCeremony(
  supabase: any,
  saveId: string,
  ceremonyYear: number,
  ceremonyDateISO: string
): Promise<{ ran: boolean; winnerName?: string }> {
  // Evita duplicidade para o mesmo ano
  const { data: existing } = await supabase
    .from('save_season_awards')
    .select('id')
    .eq('save_id', saveId)
    .eq('season_year', ceremonyYear)
    .limit(1)
    .maybeSingle()

  if (existing) return { ran: false }

  const euroSeasonLabel = `${ceremonyYear - 1}/${String(ceremonyYear).slice(-2)}`

  // Busca os melhores atletas do save (top 120 por overall) + goleiros + Sub-21 + técnico do usuário
  const [{ data: topPlayers }, { data: topGks }, { data: topU21 }, { data: mgr }] = await Promise.all([
    supabase
      .from('save_players')
      .select(
        'player_id, current_overall, morale, club_id, players!inner(first_name, last_name, position, age, overall), clubs!club_id(name, reputation, countries(code))'
      )
      .eq('save_id', saveId)
      .order('current_overall', { ascending: false })
      .limit(120),
    supabase
      .from('save_players')
      .select(
        'player_id, current_overall, club_id, players!inner(first_name, last_name, position, age, overall), clubs!club_id(name, reputation, countries(code))'
      )
      .eq('save_id', saveId)
      .eq('players.position', 'GK')
      .order('current_overall', { ascending: false })
      .limit(35),
    supabase
      .from('save_players')
      .select(
        'player_id, current_overall, club_id, players!inner(first_name, last_name, position, age, overall), clubs!club_id(name, reputation, countries(code))'
      )
      .eq('save_id', saveId)
      .lte('players.age', 21)
      .order('current_overall', { ascending: false })
      .limit(45),
    supabase
      .from('managers')
      .select('name, reputation, club_id, clubs(name, countries(code))')
      .eq('save_id', saveId)
      .maybeSingle(),
  ])

  const scoreCandidate = (row: any, preferAttack = false) => {
    const p: any = unwrap(row.players)
    const c: any = unwrap(row.clubs)
    const countryCode: string = unwrap(c?.countries)?.code || ''
    const isEurope = EUROPEAN_CODES.has(countryCode)
    const ovr = Number(row.current_overall || p?.overall || 75)
    const clubRep = Number(c?.reputation || 70)
    const isFwd = ['ST', 'CF', 'LW', 'RW', 'AM'].includes(String(p?.position || ''))
    // Na vida real, a Bola de Ouro pondera fortemente o desempenho na temporada europeia (Champions + Top 5 ligas)
    const euroBonus = isEurope ? 8.5 : 0
    const clubBonus = (clubRep - 70) * 0.22
    const atkBonus = preferAttack && isFwd ? 3.5 : isFwd ? 1.2 : 0
    const formNoise = Math.random() * 4.2
    return ovr + euroBonus + clubBonus + atkBonus + formNoise
  }

  const formatRow = (row: any) => {
    const p: any = unwrap(row.players)
    const c: any = unwrap(row.clubs)
    return {
      playerId: row.player_id as string,
      clubId: row.club_id as string,
      name: `${p?.first_name || ''} ${p?.last_name || ''}`.trim() || 'Craque',
      clubName: c?.name || 'Clube Europeu',
      ovr: Number(row.current_overall || p?.overall || 80),
      age: Number(p?.age || 24),
    }
  }

  const rankedMain = ((topPlayers || []) as any[])
    .map((r) => ({ row: r, score: scoreCandidate(r, false) }))
    .sort((a, b) => b.score - a.score)

  if (rankedMain.length < 3) {
    // Fallback para RPC legado se o save for muito antigo
    await supabase.rpc('generate_season_awards', { p_save_id: saveId })
    return { ran: true }
  }

  const ballon1 = formatRow(rankedMain[0].row)
  const ballon2 = formatRow(rankedMain[1].row)
  const ballon3 = formatRow(rankedMain[2].row)

  const rankedScorers = ((topPlayers || []) as any[])
    .map((r) => ({ row: r, score: scoreCandidate(r, true) }))
    .sort((a, b) => b.score - a.score)
  const topScorer = formatRow(rankedScorers[0].row)

  const rankedGks = ((topGks || []) as any[])
    .map((r) => ({ row: r, score: scoreCandidate(r, false) }))
    .sort((a, b) => b.score - a.score)
  const bestGk = rankedGks[0] ? formatRow(rankedGks[0].row) : ballon1

  const rankedU21 = ((topU21 || []) as any[])
    .map((r) => ({ row: r, score: scoreCandidate(r, false) }))
    .sort((a, b) => b.score - a.score)
  const bestU21 = rankedU21[0] ? formatRow(rankedU21[0].row) : ballon2

  // Melhor Técnico do Ano (considera o usuário se estiver em clube europeu com alta reputação, ou elite europeia)
  const mgrClub: any = unwrap(mgr?.clubs)
  const mgrCountry: string = unwrap(mgrClub?.countries)?.code || ''
  const userWinsCoach = Boolean(mgr && EUROPEAN_CODES.has(mgrCountry) && Number(mgr.reputation || 0) >= 75)
  const topEuroCoaches = [
    { name: 'Carlo Ancelotti', club: 'Real Madrid' },
    { name: 'Pep Guardiola', club: 'Manchester City' },
    { name: 'Mikel Arteta', club: 'Arsenal' },
    { name: 'Hansi Flick', club: 'Barcelona' },
    { name: 'Luis Enrique', club: 'Paris Saint-Germain' },
    { name: 'Arne Slot', club: 'Liverpool' },
    { name: 'Vincent Kompany', club: 'Bayern Munich' },
    { name: 'Simone Inzaghi', club: 'Inter Milan' },
  ]
  const pickedCoach = userWinsCoach
    ? { name: mgr.name, club: mgrClub?.name || 'Seu Clube' }
    : topEuroCoaches[Math.floor(Math.random() * topEuroCoaches.length)]

  const awardRows = [
    {
      save_id: saveId,
      season_year: ceremonyYear,
      award_type: 'BALLON_DOR',
      winner_name: ballon1.name,
      club_name: ballon1.clubName,
      metric_label: `Temp. ${euroSeasonLabel} • 1º lugar (OVR ${ballon1.ovr})`,
    },
    {
      save_id: saveId,
      season_year: ceremonyYear,
      award_type: 'TOP_SCORER',
      winner_name: topScorer.name,
      club_name: topScorer.clubName,
      metric_label: `Chuteira de Ouro Europeia ${euroSeasonLabel}`,
    },
    {
      save_id: saveId,
      season_year: ceremonyYear,
      award_type: 'GOLDEN_GLOVE',
      winner_name: bestGk.name,
      club_name: bestGk.clubName,
      metric_label: `Troféu Yashin ${euroSeasonLabel} (OVR ${bestGk.ovr})`,
    },
    {
      save_id: saveId,
      season_year: ceremonyYear,
      award_type: 'YOUNG_PLAYER',
      winner_name: bestU21.name,
      club_name: bestU21.clubName,
      metric_label: `Troféu Kopa Sub-21 ${euroSeasonLabel} (${bestU21.age} anos)`,
    },
    {
      save_id: saveId,
      season_year: ceremonyYear,
      award_type: 'BEST_MANAGER',
      winner_name: pickedCoach.name,
      club_name: pickedCoach.club,
      metric_label: `Melhor Treinador da Temporada ${euroSeasonLabel}`,
    },
  ]

  const newsRows = [
    {
      save_id: saveId,
      event_date: ceremonyDateISO,
      category: 'COMPETITION',
      title: `🏆 NOITE DA BOLA DE OURO (${euroSeasonLabel}): ${ballon1.name} é eleito o Melhor do Mundo!`,
      body: `Dois meses após o encerramento da temporada europeia ${euroSeasonLabel}, Paris parou para a cerimônia oficial da Bola de Ouro! ${ballon1.name} (${ballon1.clubName}) superou a concorrência e conquistou o troféu máximo do futebol mundial.\n\nPódio Oficial:\n🥇 1º ${ballon1.name} (${ballon1.clubName})\n🥈 2º ${ballon2.name} (${ballon2.clubName})\n🥉 3º ${ballon3.name} (${ballon3.clubName})`,
    },
    {
      save_id: saveId,
      event_date: ceremonyDateISO,
      category: 'COMPETITION',
      title: `🌟 Todos os premiados da Noite da Bola de Ouro (${euroSeasonLabel})`,
      body: `Confira os demais vencedores da temporada europeia ${euroSeasonLabel}:\n• ⚽ Chuteira de Ouro: ${topScorer.name} (${topScorer.clubName})\n• 🧤 Troféu Yashin (Melhor Goleiro): ${bestGk.name} (${bestGk.clubName})\n• 🌟 Troféu Kopa (Revelação Sub-21): ${bestU21.name} (${bestU21.clubName}, ${bestU21.age} anos)\n• 👔 Técnico do Ano: ${pickedCoach.name} (${pickedCoach.club})`,
    },
  ]

  // Destaque especial se algum jogador do clube do usuário ganhou prêmio!
  if (mgr?.club_id && [ballon1.clubId, topScorer.clubId, bestGk.clubId, bestU21.clubId].includes(mgr.club_id)) {
    newsRows.push({
      save_id: saveId,
      event_date: ceremonyDateISO,
      category: 'CLUB',
      title: `🎉 ORGULHO NO ${mgrClub?.name || 'CLUBE'}: Atleta do seu elenco brilha na Bola de Ouro!`,
      body: `A torcida está em festa! O trabalho da sua comissão técnica levou um jogador do ${mgrClub?.name || 'seu clube'} ao palco principal da Noite da Bola de Ouro ${euroSeasonLabel}, elevando o prestígio internacional do clube!`,
    })
  }

  await Promise.all([
    supabase.from('save_season_awards').insert(awardRows),
    supabase.from('save_news_events').insert(newsRows),
  ])

  return { ran: true, winnerName: ballon1.name }
}
