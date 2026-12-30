'use server'

import { revalidatePath } from 'next/cache'
import crypto from 'crypto'
import { ensureSessionUser } from '@/lib/supabase/session'
import { createSaveSchema } from '@/lib/validation/schemas'
import { ensureStateChampionshipDrawn } from '@/lib/game/autoDrawState'

export type CreateSaveResult =
  | { success: true; saveId: string }
  | { success: false; error: string }

export async function createSave(formData: FormData): Promise<CreateSaveResult> {
  try {
    const parsed = createSaveSchema.safeParse({
      managerName: formData.get('managerName'),
      nationalityCountryId: formData.get('nationalityCountryId'),
      age: formData.get('age'),
      experienceLevel: formData.get('experienceLevel'),
      avatarKey: formData.get('avatarKey') || 'tactical-1',
      clubId: formData.get('clubId'),
      difficulty: formData.get('difficulty') || 'NORMAL',
      marketMode: formData.get('marketMode') || 'REALISTIC',
    })

    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || 'Dados inválidos.',
      }
    }

    const { supabase, user } = await ensureSessionUser()

    const { data: saveId, error: rpcError } = await supabase.rpc('create_new_save', {
      p_user_id: user.id,
      p_manager_name: parsed.data.managerName,
      p_club_id: parsed.data.clubId,
      p_nationality_country_id: parsed.data.nationalityCountryId,
      p_age: parsed.data.age,
      p_experience_level: parsed.data.experienceLevel,
      p_avatar_key: parsed.data.avatarKey,
      p_difficulty: parsed.data.difficulty,
      p_market_mode: parsed.data.marketMode,
    })

    if (rpcError || !saveId) {
      console.error('RPC Save Error:', rpcError)
      return {
        success: false,
        error: rpcError?.message || 'Erro ao criar o universo do jogo. Tente novamente.',
      }
    }

    // Persiste a configuração 3D estruturada (JSONB) se enviada — tolerante caso a migração opcional ainda não tenha sido executada
    const rawAppearance = formData.get('appearanceConfig')
    if (typeof rawAppearance === 'string' && rawAppearance.trim().startsWith('{')) {
      try {
        const appearanceObj = JSON.parse(rawAppearance)
        await supabase
          .from('managers')
          .update({ appearance_config: appearanceObj })
          .eq('save_id', String(saveId))
      } catch {
        // fallback silencioso — avatar_key compacto já garante a identidade completa
      }
    }

    // Aplica condições REAIS de Modo Desafio se o usuário iniciou um dos 4 desafios oficiais
    const challengeSlug = String(formData.get('challengeSlug') || '').trim()
    if (challengeSlug) {
      const saveIdStr = String(saveId)
      const clubIdStr = parsed.data.clubId
      if (challengeSlug === 'financial-crisis') {
        await Promise.all([
          supabase
            .from('save_clubs')
            .update({
              finance_balance: -1_800_000,
              transfer_ban_level: 1,
            })
            .eq('save_id', saveIdStr)
            .eq('club_id', clubIdStr),
          supabase.from('save_bank_loans').insert({
            save_id: saveIdStr,
            club_id: clubIdStr,
            principal_eur: 3_500_000,
            total_due_eur: 4_200_000,
            remaining_due_eur: 4_200_000,
            taken_date: '2026-01-01',
            due_date: '2026-09-30',
            status: 'ACTIVE',
          }),
          supabase.from('save_news_events').insert({
            save_id: saveIdStr,
            event_date: '2026-01-01',
            category: 'BOARD',
            title: '🚨 DESAFIO SOBREVIVÊNCIA: Crise Financeira & Transfer Ban Ativo!',
            body: 'Você assumiu o clube em situação dramática: caixa negativo, Transfer Ban Nível 1 ativo e uma dívida de € 4,2 milhões no Onze Capital Bank! Equilibre a folha salarial, venda atletas ou faça campanhas lucrativas para quitar a dívida antes de sofrer perda de pontos.',
          }),
        ])
      } else if (challengeSlug === 'serie-d') {
        await Promise.all([
          supabase
            .from('save_clubs')
            .update({ finance_balance: 250_000 })
            .eq('save_id', saveIdStr)
            .eq('club_id', clubIdStr),
          supabase.from('save_news_events').insert({
            save_id: saveIdStr,
            event_date: '2026-01-01',
            category: 'CAREER',
            title: '🏆 DESAFIO LENDÁRIO: Milagre da Série D!',
            body: 'Com reputação amadora e orçamento enxuto na 4ª divisão brasileira, sua missão é histórica: conquistar os acessos consecutivos e levar este clube até a Copa Libertadores!',
          }),
        ])
      } else if (challengeSlug === 'youth-project') {
        await Promise.all([
          supabase
            .from('save_clubs')
            .update({ youth_level: 3 })
            .eq('save_id', saveIdStr)
            .eq('club_id', clubIdStr),
          supabase.from('save_news_events').insert({
            save_id: saveIdStr,
            event_date: '2026-01-01',
            category: 'BOARD',
            title: '🌟 DESAFIO VISÃO DE FUTURO: Projeto Base Sub-21!',
            body: 'A diretoria entregou uma Academia de Base Nível 3 e definiu a filosofia do clube: revelar e evoluir jogadores Sub-21 com uma Comissão Técnica 5★, vendê-los por valores milionários e transformar o clube em potência sustentável!',
          }),
        ])
      } else if (challengeSlug === 'world-dominance') {
        await supabase.from('save_news_events').insert({
          save_id: saveIdStr,
          event_date: '2026-01-01',
          category: 'CAREER',
          title: '👑 DESAFIO GLÓRIA SUPREMA: Rumo ao Super Mundial da FIFA!',
          body: 'A diretoria exige protagonismo absoluto: derrube os gigantes do planeta, conquiste a Liga Nacional, o título Continental e erga o Super Mundial de Clubes da FIFA valendo € 40 milhões!',
        })
      }
    }

    // Cria o jogador personalizado do usuário (isolado exclusivamente nesta carreira!)
    const rawCustomPlayer = formData.get('customPlayerJson')
    if (typeof rawCustomPlayer === 'string' && rawCustomPlayer.trim().startsWith('{')) {
      try {
        const cp = JSON.parse(rawCustomPlayer)
        const fullName = String(cp.fullName || '').trim()
        if (fullName.length >= 2) {
          const parts = fullName.split(/\s+/)
          const firstName = parts[0] || fullName
          const lastName = parts.slice(1).join(' ') || parts[0]
          const customPlayerId = crypto.randomUUID()
          const ovr = 65
          const pot = 99
          const age = Math.max(16, Math.min(20, Number(cp.age) || 17))
          const pos = ['GK', 'CB', 'RB', 'LB', 'DM', 'CM', 'AM', 'RW', 'LW', 'ST'].includes(cp.position)
            ? cp.position
            : 'ST'
          const valueEur = Math.max(800_000, Math.round((ovr - 50) * 220_000))
          const wageEur = Math.max(8_000, Math.round(valueEur * 0.008))

          // Insere em players com is_active = false e club_id = NULL para NUNCA vazar para outros saves/usuários
          const { error: pErr } = await supabase.from('players').insert({
            id: customPlayerId,
            club_id: null,
            country_id: cp.countryId || parsed.data.nationalityCountryId,
            first_name: firstName,
            last_name: lastName,
            full_name: fullName,
            age,
            position: pos,
            overall: ovr,
            potential: pot,
            value: valueEur,
            wage: wageEur,
            contract_until: '2030-12-31',
            preferred_foot: ['RIGHT', 'LEFT', 'BOTH'].includes(cp.preferredFoot) ? cp.preferredFoot : 'RIGHT',
            height_cm: Math.max(158, Math.min(208, Number(cp.heightCm) || 178)),
            is_active: false,
            is_fictional: false,
            source_name: 'CustomUserPlayer',
          })

          if (!pErr) {
            const targetClubId =
              typeof cp.clubId === 'string' && cp.clubId.length >= 30
                ? cp.clubId
                : parsed.data.clubId
            const isOwnClub = targetClubId === parsed.data.clubId

            await Promise.all([
              supabase.from('save_players').insert({
                save_id: String(saveId),
                player_id: customPlayerId,
                club_id: targetClubId,
                squad_status: 'BENCH',
                current_overall: ovr,
                morale: 96,
                fitness: 100,
              }),
              supabase.from('save_news_events').insert({
                save_id: String(saveId),
                event_date: '2026-01-01',
                category: 'CAREER',
                title: isOwnClub
                  ? `⭐ Joia personalizada no elenco: ${fullName} assina contrato!`
                  : `⭐ Nova joia surge no futebol mundial: ${fullName} (${age} anos)!`,
                body: isOwnClub
                  ? `${fullName} (${age} anos, OVR ${ovr}, Potencial ${pot}) foi integrado ao seu elenco profissional. Enquanto vestir a sua camisa, você comanda cada passo da evolução dele rumo à Bola de Ouro!`
                  : `${fullName} (${age} anos, OVR ${ovr}, Potencial ${pot}) iniciou a carreira em outro clube sob desenvolvimento da IA. Acompanhe a evolução dele no mercado — e tente contratá-lo quando quiser!`,
              }),
            ])
          }
        }
      } catch (cpErr) {
        console.error('Custom player creation skipped:', cpErr)
      }
    }

    // MODO FUNDAR MEU PRÓPRIO CLUBE (isolado nesta carreira — substitui um slot da divisão mais baixa!)
    let activeClubIdForState = parsed.data.clubId
    const rawCustomClub = formData.get('customClubJson')
    if (typeof rawCustomClub === 'string' && rawCustomClub.trim().startsWith('{')) {
      try {
        const cc = JSON.parse(rawCustomClub)
        const clubName = String(cc.name || '').trim()
        if (clubName.length >= 3) {
          const customClubId = crypto.randomUUID()
          const oldClubId = parsed.data.clubId
          const saveIdStr = String(saveId)
          const budgetEur = Math.max(150_000, Math.min(800_000, Number(cc.budgetEur) || 400_000))
          const stadiumCap = Math.max(3000, Math.min(15000, Number(cc.stadiumCapacity) || 8000))

          // Insere o novo clube com default_competition_id = NULL para NUNCA aparecer nas listas de outros usuários!
          const { error: clubErr } = await supabase.from('clubs').insert({
            id: customClubId,
            country_id: cc.countryId || parsed.data.nationalityCountryId,
            default_competition_id: null,
            name: clubName,
            short_name: String(cc.shortName || clubName.slice(0, 3)).toUpperCase().slice(0, 3),
            state_code: cc.stateCode || null,
            stadium_name: String(cc.stadiumName || `Arena ${clubName}`),
            stadium_capacity: stadiumCap,
            reputation: 55,
            finance_balance: budgetEur,
          })

          if (!clubErr) {
            activeClubIdForState = customClubId
            // Troca o clube substituído pelo clube recém-fundado exclusivamente dentro deste save_id
            await Promise.all([
              supabase.from('managers').update({ club_id: customClubId }).eq('save_id', saveIdStr),
              supabase
                .from('save_clubs')
                .update({ club_id: customClubId, finance_balance: budgetEur, stadium_capacity: stadiumCap })
                .eq('save_id', saveIdStr)
                .eq('club_id', oldClubId),
              supabase
                .from('save_competition_teams')
                .update({ club_id: customClubId })
                .eq('save_id', saveIdStr)
                .eq('club_id', oldClubId),
              supabase
                .from('save_matches')
                .update({ home_team_id: customClubId })
                .eq('save_id', saveIdStr)
                .eq('home_team_id', oldClubId),
              supabase
                .from('save_matches')
                .update({ away_team_id: customClubId })
                .eq('save_id', saveIdStr)
                .eq('away_team_id', oldClubId),
              supabase
                .from('save_tactics')
                .update({ club_id: customClubId })
                .eq('save_id', saveIdStr)
                .eq('club_id', oldClubId),
              supabase
                .from('save_players')
                .delete()
                .eq('save_id', saveIdStr)
                .eq('club_id', oldClubId),
            ])

            // Cadastra até 27 jogadores personalizados (60 OVR fixo · Potencial oculto pelas faixas de idade!)
            const draftPlayers: any[] = Array.isArray(cc.players) ? cc.players.slice(0, 27) : []
            const playerInserts: any[] = []
            const savePlayerInserts: any[] = []

            draftPlayers.forEach((dp, idx) => {
              const pName = String(dp?.name || `Atleta ${idx + 1}`).trim()
              const parts = pName.split(/\s+/)
              const firstName = parts[0] || pName
              const lastName = parts.slice(1).join(' ') || parts[0]
              const age = Math.max(16, Math.min(38, Number(dp?.age) || 20))
              const pos = ['GK', 'CB', 'RB', 'LB', 'DM', 'CM', 'AM', 'RW', 'LW', 'ST'].includes(dp?.pos)
                ? dp.pos
                : 'CM'
              // Potencial OCULTO exato por faixa etária (invisível na criação!)
              const hiddenPot =
                age <= 22
                  ? 82 + Math.floor(Math.random() * 13) // até 94
                  : age <= 25
                  ? 78 + Math.floor(Math.random() * 13) // até 90
                  : age <= 28
                  ? 74 + Math.floor(Math.random() * 15) // até 88
                  : 66 + Math.floor(Math.random() * 20) // até 85

              const pid = crypto.randomUUID()
              playerInserts.push({
                id: pid,
                club_id: null,
                country_id: cc.countryId || parsed.data.nationalityCountryId,
                first_name: firstName,
                last_name: lastName,
                full_name: pName,
                age,
                position: pos,
                overall: 60,
                potential: Math.min(94, hiddenPot),
                value: 350_000,
                wage: 5_000,
                contract_until: '2029-12-31',
                preferred_foot: 'RIGHT',
                height_cm: pos === 'GK' ? 188 : 178,
                is_active: false,
                is_fictional: false,
                source_name: 'CustomClubPlayer',
              })
              savePlayerInserts.push({
                save_id: saveIdStr,
                player_id: pid,
                club_id: customClubId,
                squad_status: idx < 11 ? 'STARTING' : 'BENCH',
                current_overall: 60,
                morale: 92,
                fitness: 100,
              })
            })

            if (playerInserts.length > 0) {
              const { error: plErr } = await supabase.from('players').insert(playerInserts)
              if (!plErr) {
                await supabase.from('save_players').insert(savePlayerInserts)
              }
            }

            await supabase.from('save_news_events').insert({
              save_id: saveIdStr,
              event_date: '2026-01-01',
              category: 'CAREER',
              title: `🏟️ Nasce um novo clube: ${clubName} estreia no futebol profissional!`,
              body: `Fundado oficialmente com sede em ${cc.stadiumName || clubName} (${stadiumCap.toLocaleString('pt-BR')} lugares), o ${clubName} inicia sua jornada na divisão de acesso com elenco próprio de 60 OVR e potencial oculto pronto para surpreender o país!`,
            })
          }
        }
      } catch (ccErr) {
        console.error('Custom club creation error:', ccErr)
      }
    }

    // Sorteia automaticamente o Campeonato Estadual logo no início da temporada (01/01/2026) para clubes brasileiros!
    await ensureStateChampionshipDrawn(
      supabase,
      String(saveId),
      activeClubIdForState,
      2026,
      '2026-01-01'
    )

    revalidatePath('/saves')
    return { success: true, saveId: String(saveId) }
  } catch (err) {
    console.error('createSave unexpected error:', err)
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Erro inesperado ao criar carreira.',
    }
  }
}
