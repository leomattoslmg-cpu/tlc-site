import { z } from 'zod';

export const chamadaSchema = z.object({
  titulo: z.string().trim().min(3, 'Informe o título').max(120, 'Título muito longo'),
  descricao: z.string().trim().max(2000, 'Texto muito longo').optional(),
  condicoes: z.string().trim().max(5000, 'Texto das condições muito longo (máximo 5000 letras)').optional(),
});
export type ChamadaInput = z.infer<typeof chamadaSchema>;

export const editarChamadaSchema = chamadaSchema.extend({ status: z.enum(['aberta', 'encerrada']).default('aberta') });
export type EditarChamadaInput = z.infer<typeof editarChamadaSchema>;

const texto = (max: number, msg: string) => z.string().trim().max(max, msg).optional();

export const inscricaoSchema = z.object({
  telefone: z.string().trim().transform((v) => v.replace(/\D/g, '')).refine((v) => v.length >= 10 && v.length <= 13, 'Informe o telefone com DDD, por exemplo (67) 99999-9999'),
  setores_ja_serviu: z.string().trim().min(1, 'Informe o setor em que já serviu (se nunca serviu, escreva "nunca servi")').max(300, 'Texto muito longo em "setores em que já serviu" (máximo 300 letras)'),
  ultimo_setor: texto(100, 'Texto muito longo em "último setor" (máximo 100 letras)'),
  ja_coordenou: z.boolean({ required_error: 'Informe se já foi coordenador(a) em alguma edição', invalid_type_error: 'Informe se já foi coordenador(a) em alguma edição' }),
  coordenou_detalhe: texto(200, 'Texto muito longo (máximo 200 letras)'),
  disponivel_3_dias: z.boolean({ required_error: 'Informe se tem disponibilidade nos 3 dias', invalid_type_error: 'Informe se tem disponibilidade nos 3 dias' }),
  observacoes: z.string().trim().max(500, 'Observação muito longa (máximo 500 letras)').optional(),
  ciente: z.boolean().default(false),
});
export type InscricaoInput = z.infer<typeof inscricaoSchema>;

export const situacaoSchema = z.object({ status: z.enum(['pendente', 'confirmado', 'recusado']) });
export type SituacaoInput = z.infer<typeof situacaoSchema>;
