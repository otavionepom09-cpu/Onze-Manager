'use server'

import { createClient } from '@/lib/supabase/server'
import { z } from 'zod'

const feedbackSchema = z.object({
  category: z.enum(['BUG', 'IDEA', 'TIP']),
  title: z.string().trim().min(3, 'Título muito curto (mín. 3 caracteres).').max(140),
  description: z.string().trim().min(5, 'Descreva com um pouco mais de detalhe.').max(2500),
  reporterName: z.string().trim().max(80).optional(),
  pagePath: z.string().max(250).optional(),
})

export async function submitFeedbackTicket(input: z.infer<typeof feedbackSchema>) {
  try {
    const parsed = feedbackSchema.safeParse(input)
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message || 'Dados inválidos.' }
    }

    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    const { error } = await supabase.from('feedback_tickets').insert({
      user_id: user?.id || null,
      category: parsed.data.category,
      title: parsed.data.title,
      description: parsed.data.description,
      reporter_name: parsed.data.reporterName || null,
      page_path: parsed.data.pagePath || null,
    })

    if (error) {
      console.error('submitFeedbackTicket error:', error)
      return { error: 'Não foi possível enviar o ticket agora. Tente novamente em instantes.' }
    }

    return { success: true }
  } catch (err: any) {
    return { error: err?.message || 'Erro inesperado ao enviar ticket.' }
  }
}
