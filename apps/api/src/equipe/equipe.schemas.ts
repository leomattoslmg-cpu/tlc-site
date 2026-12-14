import { z } from 'zod';

const area = z.string().trim().min(1).max(60);

export const chamadaSchema = z.object({
  titulo: z.string().trim().min(3, 'Informe o título').max(120, 'Título muito longo'),
  descricao: z.string().trim().max(2000, 'Texto muito longo').optional(),
  areas: z.array(area).max(20, 'No máximo 20 áreas').default([]),
});
export type ChamadaInput = z.infer<typeof chamadaSchema>;

export const editarChamadaSchema = chamadaSchema.extend({ status: z.enum(['aberta', 'encerrada']).default('aberta') });
export type EditarChamadaInput = z.infer<typeof editarChamadaSchema>;

export const inscricaoSchema = z.object({
  areas: z.array(area).max(20).default([]),
  observacoes: z.string().trim().max(500, 'Observação muito longa (máximo 500 letras)').optional(),
});
export type InscricaoInput = z.infer<typeof inscricaoSchema>;

export const situacaoSchema = z.object({ status: z.enum(['pendente', 'confirmado', 'recusado']) });
export type SituacaoInput = z.infer<typeof situacaoSchema>;
