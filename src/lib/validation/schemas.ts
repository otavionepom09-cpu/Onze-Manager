import { z } from 'zod'

export const uuidSchema = z.string().uuid('Identificador inválido.')

export const createSaveSchema = z.object({
  managerName: z
    .string()
    .trim()
    .min(3, 'O nome do treinador deve ter pelo menos 3 caracteres.')
    .max(60, 'O nome do treinador deve ter no máximo 60 caracteres.'),
  clubId: z.string().uuid('Selecione um clube válido.'),
})

export const buyPlayerSchema = z.object({
  saveId: uuidSchema,
  playerId: uuidSchema,
})

export const squadStatusSchema = z.enum(['STARTING', 'BENCH', 'RESERVE'])

export const updateSquadSchema = z.object({
  saveId: uuidSchema,
  updates: z
    .array(
      z.object({
        player_id: uuidSchema,
        status: squadStatusSchema,
      })
    )
    .min(1, 'Nenhuma alteração enviada.'),
})
