import { z } from "zod";

import { TASK_CATEGORIES, TASK_RANKS, TASK_STATUSES } from "./types.js";

const targetDateSchema = z
  .union([
    z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe uma data no formato AAAA-MM-DD."),
    z.literal(""),
    z.null(),
  ])
  .optional()
  .transform((value) => (value ? value : null));

export const taskSchema = z.object({
  title: z.string().trim().min(1, "Informe um titulo.").max(120, "Titulo muito longo."),
  description: z.string().trim().max(400, "Descricao muito longa.").optional().default(""),
  status: z.enum(TASK_STATUSES).optional().default("todo"),
  category: z.enum(TASK_CATEGORIES).optional().default("study"),
  rank: z.enum(TASK_RANKS).optional().default("D"),
  xp: z
    .number({ coerce: true })
    .int("XP precisa ser um numero inteiro.")
    .min(10, "XP minimo de 10.")
    .max(500, "XP maximo de 500.")
    .optional()
    .default(40),
  isDaily: z.boolean().optional().default(true),
  targetDate: targetDateSchema,
});
