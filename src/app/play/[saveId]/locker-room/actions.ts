'use server'

import { revalidatePath } from 'next/cache'
import { assertSaveOwnership, requireAuthenticatedUser } from '@/lib/supabase/session'
import { uuidSchema } from '@/lib/validation/schemas'

export type TeamMeetingTone = 'MOTIVATE' | 'DEMAND' | 'CELEBRATE' | 'PROTECT'
export type PrivateTalkTopic = 'PRAISE' | 'WARN' | 'CALM_BENCH' | 'MOTIVATE_DERBY' | 'APPOINT_CAPTAIN'

export async function holdTeamMeetingAction(saveId: string, tone: TeamMeetingTone) {
  try {
    if (!uuidSchema.safeParse(saveId).success) {
      return { error: 'Carreira inválida.' }
    }
    const { supabase, user } = await requireAuthenticatedUser()
    const save = await assertSaveOwnership(supabase, saveId, user.id)

    const { data: mgr } = await supabase
      .from('managers')
      .select('club_id, clubs(name)')
      .eq('save_id', save.id)
      .maybeSingle()

    if (!mgr?.club_id) return { error: 'Clube do treinador não encontrado.' }

    const { data: squad } = await supabase
      .from('save_players')
      .select('player_id, morale')
      .eq('save_id', save.id)
      .eq('club_id', mgr.club_id)

    if (!squad || squad.length === 0) return { error: 'Elenco vazio.' }

    const clubObj: any = Array.isArray((mgr as any).clubs) ? (mgr as any).clubs[0] : (mgr as any).clubs
    const clubName = clubObj?.name || 'clube'

    const toneConfig: Record<
      TeamMeetingTone,
      { delta: number; title: string; reaction: string }
    > = {
      MOTIVATE: {
        delta: 7,
        title: `Vestiário inflamado no ${clubName}`,
        reaction:
          'O elenco saiu pilhado da reunião! Os líderes do grupo aplaudiram o discurso e prometeram entrega máxima nas próximas rodadas.',
      },
      DEMAND: {
        delta: 4,
        title: `Cobrança firme no vestiário do ${clubName}`,
        reaction:
          'A conversa foi dura, mas respeitosa. Os jogadores reconheceram que precisam subir o nível de concentração e intensidade em campo.',
      },
      CELEBRATE: {
        delta: 8,
        title: `Clima leve e união no ${clubName}`,
        reaction:
          'O grupo comemorou o reconhecimento da comissão técnica. O ambiente no vestiário está excelente e a confiança em alta!',
      },
      PROTECT: {
        delta: 6,
        title: `Treinador blinda o elenco do ${clubName}`,
        reaction:
          'Os jogadores agradeceram o respaldo diante da pressão da imprensa e da torcida. O vestiário fechou ainda mais com você.',
      },
    }

    const cfg = toneConfig[tone]
    await Promise.all([
      ...squad.map((sp: any) =>
        supabase
          .from('save_players')
          .update({ morale: Math.max(25, Math.min(100, Number(sp.morale ?? 80) + cfg.delta)) })
          .eq('save_id', save.id)
          .eq('player_id', sp.player_id)
      ),
      supabase.from('save_news_events').insert({
        save_id: save.id,
        event_date: save.current_date,
        category: 'CAREER',
        title: cfg.title,
        body: cfg.reaction,
      }),
    ])

    revalidatePath(`/play/${save.id}`, 'layout')
    return { success: true, delta: cfg.delta, reaction: cfg.reaction }
  } catch (err: any) {
    return { error: err?.message || 'Erro ao realizar reunião de vestiário.' }
  }
}

export async function privatePlayerTalkAction(
  saveId: string,
  playerId: string,
  topic: PrivateTalkTopic
) {
  try {
    if (!uuidSchema.safeParse(saveId).success || !uuidSchema.safeParse(playerId).success) {
      return { error: 'Dados inválidos.' }
    }
    const { supabase, user } = await requireAuthenticatedUser()
    const save = await assertSaveOwnership(supabase, saveId, user.id)

    const { data: sp } = await supabase
      .from('save_players')
      .select('player_id, morale, squad_status, players(first_name, last_name, position)')
      .eq('save_id', save.id)
      .eq('player_id', playerId)
      .maybeSingle()

    if (!sp) return { error: 'Jogador não encontrado no elenco.' }

    const p: any = Array.isArray(sp.players) ? sp.players[0] : sp.players
    const playerName = `${p?.first_name || ''} ${p?.last_name || ''}`.trim() || 'Atleta'
    const curMorale = Number(sp.morale ?? 80)

    let delta = 5
    let reply = ''

    if (topic === 'PRAISE') {
      delta = 8
      reply = `"Valeu demais, professor! Fico muito feliz com o reconhecimento. Vou continuar trabalhando duro para ajudar o time!"`
    } else if (topic === 'WARN') {
      delta = curMorale >= 70 ? 3 : -3
      reply =
        curMorale >= 70
          ? `"Você tem razão, chefe. Sei que posso render muito mais — vou dar a resposta dentro de campo já no próximo jogo."`
          : `"Não acho justo cobrar só de mim, professor, mas vou me esforçar nos treinos para mudar isso."`
    } else if (topic === 'CALM_BENCH') {
      delta = 7
      reply = `"Entendo a rotação do elenco, professor. Vou respeitar sua decisão e estar 100% pronto quando você precisar de mim."`
    } else if (topic === 'MOTIVATE_DERBY') {
      delta = 9
      reply = `"Pode contar comigo! Jogo grande é o que a gente mais gosta de jogar. Vou deixar tudo em campo por essa camisa!"`
    } else if (topic === 'APPOINT_CAPTAIN') {
      delta = 12
      reply = `"É uma honra enorme usar a braçadeira de capitão! Vou liderar o vestiário e representar sua filosofia dentro e fora de campo."`
    }

    const nextMorale = Math.max(20, Math.min(100, curMorale + delta))
    const ops: PromiseLike<unknown>[] = [
      supabase
        .from('save_players')
        .update({ morale: nextMorale })
        .eq('save_id', save.id)
        .eq('player_id', playerId),
    ]

    if (topic === 'APPOINT_CAPTAIN') {
      ops.push(
        supabase.from('save_news_events').insert({
          save_id: save.id,
          event_date: save.current_date,
          category: 'CAREER',
          title: `© Novo Capitão definido: ${playerName}`,
          body: `${playerName} recebeu a braçadeira de capitão e assumiu a liderança oficial do vestiário.`,
        })
      )
    }

    await Promise.all(ops)
    revalidatePath(`/play/${save.id}`, 'layout')
    return { success: true, playerName, nextMorale, delta, reply }
  } catch (err: any) {
    return { error: err?.message || 'Erro ao conversar com o jogador.' }
  }
}

export async function updatePromiseMoraleAction(
  saveId: string,
  playerId: string,
  promiseTitle: string,
  action: 'CREATE' | 'FULFILL' | 'BREAK'
) {
  try {
    if (!uuidSchema.safeParse(saveId).success || !uuidSchema.safeParse(playerId).success) {
      return { error: 'Dados inválidos.' }
    }
    const { supabase, user } = await requireAuthenticatedUser()
    const save = await assertSaveOwnership(supabase, saveId, user.id)

    const { data: sp } = await supabase
      .from('save_players')
      .select('player_id, morale, players(first_name, last_name)')
      .eq('save_id', save.id)
      .eq('player_id', playerId)
      .maybeSingle()

    if (!sp) return { error: 'Jogador não encontrado.' }
    const p: any = Array.isArray(sp.players) ? sp.players[0] : sp.players
    const playerName = `${p?.first_name || ''} ${p?.last_name || ''}`.trim() || 'Atleta'
    const curMorale = Number(sp.morale ?? 80)

    const delta = action === 'CREATE' ? 6 : action === 'FULFILL' ? 12 : -16
    const nextMorale = Math.max(15, Math.min(100, curMorale + delta))

    const newsTitle =
      action === 'CREATE'
        ? `🤝 Promessa no vestiário: ${playerName}`
        : action === 'FULFILL'
        ? `✅ Promessa cumprida com ${playerName}!`
        : `⚠️ Promessa quebrada gera atrito com ${playerName}`

    const newsBody =
      action === 'CREATE'
        ? `O treinador firmou o compromisso "${promiseTitle}" com ${playerName}, que se mostrou motivado com o projeto.`
        : action === 'FULFILL'
        ? `${playerName} celebrou o cumprimento da promessa "${promiseTitle}" e reforçou total confiança na comissão técnica.`
        : `${playerName} ficou insatisfeito após a quebra da promessa "${promiseTitle}" e sua moral no vestiário caiu.`

    await Promise.all([
      supabase
        .from('save_players')
        .update({ morale: nextMorale })
        .eq('save_id', save.id)
        .eq('player_id', playerId),
      supabase.from('save_news_events').insert({
        save_id: save.id,
        event_date: save.current_date,
        category: 'CAREER',
        title: newsTitle,
        body: newsBody,
      }),
    ])

    revalidatePath(`/play/${save.id}`, 'layout')
    return { success: true, nextMorale, delta, playerName }
  } catch (err: any) {
    return { error: err?.message || 'Erro ao atualizar promessa.' }
  }
}
