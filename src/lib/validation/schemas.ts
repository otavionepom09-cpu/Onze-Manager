import { z } from 'zod'

export const uuidSchema = z.string().uuid('Identificador inválido.')

export const experienceLevelSchema = z.enum([
  'AMATEUR',
  'SEMI_PRO',
  'PROFESSIONAL',
  'INTERNATIONAL',
])

export const difficultySchema = z.enum(['EASY', 'NORMAL', 'HARD', 'LEGEND'])

export const marketModeSchema = z.enum(['REALISTIC', 'ACCESSIBLE'])

export const createSaveSchema = z.object({
  managerName: z
    .string()
    .trim()
    .min(3, 'O nome do treinador deve ter pelo menos 3 caracteres.')
    .max(60, 'O nome do treinador deve ter no máximo 60 caracteres.'),
  nationalityCountryId: z.string().uuid('Selecione uma nacionalidade válida.'),
  age: z.coerce
    .number()
    .int()
    .min(20, 'A idade mínima é 20 anos.')
    .max(80, 'A idade máxima é 80 anos.'),
  experienceLevel: experienceLevelSchema,
  avatarKey: z.string().trim().min(1).max(32).default('tactical-1'),
  clubId: z.string().uuid('Selecione um clube válido.'),
  difficulty: difficultySchema.default('NORMAL'),
  marketMode: marketModeSchema.default('REALISTIC'),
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
