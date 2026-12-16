import { Injectable } from '@nestjs/common';
import { AuthService } from '../auth/auth.service';
import type { UsuarioAutenticado } from '../auth/auth.types';
import { csv } from '../common/csv';
import { Erros } from '../common/errors';
import { AuditoriaService } from '../database/auditoria.service';
import { DatabaseService } from '../database/database.service';
import { OrganizacaoService } from '../database/organizacao.service';
import { PushService } from '../push/push.service';
import type { ChamadaInput, EditarChamadaInput, InscricaoInput, SituacaoInput } from './equipe.schemas';


const FUSO = 'America/Campo_Grande';
const fmtData = (v: unknown) => {
  const d = v instanceof Date ? v : typeof v === 'string' ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, dateStyle: 'short', timeStyle: 'short' }).format(d) : '';
};
/** "+5567999990001" -> "(67) 99999-0001". */
const fmtTelefone = (v: string | null) => {
  let d = (v ?? '').replace(/\D/g, '');
  if (d.length > 11 && d.startsWith('55')) d = d.slice(2);
  return d.replace(/^(\d{2})(\d)/, '($1) $2').replace(/(\d{4,5})(\d{4})$/, '$1-$2');
};

@Injectable()
export class EquipeService {
  constructor(
    private readonly db: DatabaseService,
    private readonly organizacao: OrganizacaoService,
    private readonly auditoria: AuditoriaService,
    private readonly auth: AuthService,
    private readonly push: PushService,
  ) {}

  private async membroAtivoComTelefone(usuarioId: string): Promise<{ id: string; telefone: string | null } | null> {
    const m = await this.db.query<{ id: string; telefone: string | null }>(
      `SELECT id, COALESCE(telefone, whatsapp) AS telefone FROM membros WHERE usuario_id = $1 AND status = 'ativo' AND anonimizado_em IS NULL AND excluido_em IS NULL`,
      [usuarioId],
    );
    return m.rows[0] ?? null;
  }

  private async membroAtivo(usuarioId: string): Promise<string | null> {
    return (await this.membroAtivoComTelefone(usuarioId))?.id ?? null;
  }

  /** Membros veem as chamadas abertas e a própria inscrição; a coordenação vê todas, com o total de inscritos. */
  async listar(user: UsuarioAutenticado) {
    const org = await this.organizacao.id();
    const pode = (await this.auth.permissoes(user.id)).includes('equipe:gerenciar');
    const dono = await this.membroAtivoComTelefone(user.id);
    const membro = dono?.id ?? null;
    const r = await this.db.query(
      `SELECT ch.id, ch.titulo, ch.descricao, ch.condicoes, ch.areas, ch.status, ch.criado_em,
              (SELECT count(*) FROM inscricoes_equipe i WHERE i.chamada_id = ch.id)::int AS total,
              (mi.id IS NOT NULL) AS inscrito, mi.areas AS minhas_areas, mi.observacoes AS minhas_observacoes, mi.status AS minha_situacao,
              mi.telefone AS minha_telefone, mi.setores_ja_serviu AS meus_setores, mi.ultimo_setor AS meu_ultimo_setor,
              mi.ja_coordenou AS meu_ja_coordenou, mi.coordenou_detalhe AS meu_coordenou_detalhe, mi.disponivel_3_dias AS minha_disponibilidade
         FROM chamadas_equipe ch
         LEFT JOIN inscricoes_equipe mi ON mi.chamada_id = ch.id AND mi.membro_id = $3::uuid
        WHERE ch.organizacao_id = $1 AND ch.excluido_em IS NULL AND ($2::boolean OR ch.status = 'aberta')
        ORDER BY (ch.status = 'aberta') DESC, ch.criado_em DESC LIMIT 50`,
      [org, pode, membro],
    );
    return { data: r.rows, pode_gerenciar: pode, membro_ativo: membro !== null, meu_telefone: dono?.telefone ?? null };
  }

  async criar(user: UsuarioAutenticado, d: ChamadaInput, ip?: string) {
    const org = await this.organizacao.id();
    const id = await this.db.transaction(async (c) => {
      const r = await c.query<{ id: string }>(
        `INSERT INTO chamadas_equipe (organizacao_id, titulo, descricao, condicoes, criado_por) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [org, d.titulo, d.descricao || null, d.condicoes || null, user.id],
      );
      await this.auditoria.registrar('equipe.abrir', 'chamadas_equipe', r.rows[0].id, user.id, { titulo: d.titulo }, ip, c);
      return r.rows[0].id;
    });
    void this.push.avisar({ titulo: 'Inscrições abertas para a equipe', texto: d.titulo, url: '/portal/equipe', soCoordenacao: false });
    return { id };
  }

  async editar(user: UsuarioAutenticado, id: string, d: EditarChamadaInput, ip?: string): Promise<void> {
    const org = await this.organizacao.id();
    await this.db.transaction(async (c) => {
      const r = await c.query(
        `UPDATE chamadas_equipe SET titulo = $3, descricao = $4, condicoes = $6, status = $5,
                encerrada_em = CASE WHEN $5 = 'encerrada' THEN COALESCE(encerrada_em, now()) ELSE NULL END, atualizado_em = now()
          WHERE id = $1 AND organizacao_id = $2 AND excluido_em IS NULL`,
        [id, org, d.titulo, d.descricao || null, d.status, d.condicoes || null],
      );
      if (!r.rowCount) throw Erros.naoEncontrado('Chamada não encontrada');
      await this.auditoria.registrar(d.status === 'encerrada' ? 'equipe.encerrar' : 'equipe.editar', 'chamadas_equipe', id, user.id, { titulo: d.titulo }, ip, c);
    });
  }

  async excluir(user: UsuarioAutenticado, id: string, ip?: string): Promise<void> {
    const org = await this.organizacao.id();
    await this.db.transaction(async (c) => {
      const r = await c.query(`UPDATE chamadas_equipe SET excluido_em = now() WHERE id = $1 AND organizacao_id = $2 AND excluido_em IS NULL`, [id, org]);
      if (!r.rowCount) throw Erros.naoEncontrado('Chamada não encontrada');
      await this.auditoria.registrar('equipe.excluir', 'chamadas_equipe', id, user.id, {}, ip, c);
    });
  }

  async inscricoes(chamadaId: string) {
    const org = await this.organizacao.id();
    const ch = await this.db.query(`SELECT id, titulo, areas, status FROM chamadas_equipe WHERE id = $1 AND organizacao_id = $2 AND excluido_em IS NULL`, [chamadaId, org]);
    if (!ch.rows[0]) throw Erros.naoEncontrado('Chamada não encontrada');
    const r = await this.db.query(
      `SELECT i.id, m.nome_completo AS nome,
              COALESCE(NULLIF(trim(m.edicao_tlc), ''), 'Não informado') AS tlc,
              COALESCE(NULLIF(trim(m.comunidade), ''), 'Não informada') AS comunidade,
              COALESCE(NULLIF(trim(m.cidade), ''), 'Não informada') AS cidade,
              i.areas, i.observacoes, i.status, i.criado_em, i.telefone, i.setores_ja_serviu, i.ultimo_setor,
              i.ja_coordenou, i.coordenou_detalhe, i.disponivel_3_dias, i.ciente_em
         FROM inscricoes_equipe i JOIN membros m ON m.id = i.membro_id
        WHERE i.chamada_id = $1 ORDER BY i.criado_em`,
      [chamadaId],
    );
    return { chamada: ch.rows[0], data: r.rows };
  }

  async inscrever(user: UsuarioAutenticado, chamadaId: string, d: InscricaoInput, ip?: string): Promise<void> {
    const org = await this.organizacao.id();
    const membro = await this.membroAtivo(user.id);
    if (!membro) throw Erros.semPermissao();
    const ch = await this.db.query<{ status: string; condicoes: string | null }>(
      `SELECT status, condicoes FROM chamadas_equipe WHERE id = $1 AND organizacao_id = $2 AND excluido_em IS NULL`,
      [chamadaId, org],
    );
    if (!ch.rows[0]) throw Erros.naoEncontrado('Chamada não encontrada');
    if (ch.rows[0].status !== 'aberta') throw Erros.conflito('As inscrições desta chamada estão encerradas.');
    if (ch.rows[0].condicoes && !d.ciente) throw Erros.validacao([{ campo: 'ciente', mensagem: 'Confirme que leu e está ciente das condições.' }]);
    await this.db.transaction(async (c) => {
      const ins = await c.query(
        `INSERT INTO inscricoes_equipe (chamada_id, membro_id, observacoes, telefone, setores_ja_serviu, ultimo_setor, ja_coordenou, coordenou_detalhe, disponivel_3_dias, ciente_em)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CASE WHEN $10::boolean THEN now() END)
         ON CONFLICT (chamada_id, membro_id) DO NOTHING RETURNING id`,
        [chamadaId, membro, d.observacoes || null, d.telefone, d.setores_ja_serviu, d.ultimo_setor || null, d.ja_coordenou, d.ja_coordenou ? d.coordenou_detalhe || null : null, d.disponivel_3_dias, d.ciente],
      );
      // Cada pessoa se inscreve uma única vez por chamada (os dados vão para a planilha e as equipes são montadas a partir dela).
      if (!ins.rowCount) throw Erros.conflito('Você já está inscrito(a) nesta chamada. Cada pessoa só pode se inscrever uma vez.');
      await this.auditoria.registrar('equipe.inscrever', 'chamadas_equipe', chamadaId, user.id, {}, ip, c);
    });
  }

  /** Planilha (CSV para o Excel) de todos os inscritos da chamada, em ordem alfabética, para separar as equipes. */
  async planilha(user: UsuarioAutenticado, chamadaId: string, ip?: string): Promise<{ nome: string; conteudo: string }> {
    const org = await this.organizacao.id();
    const ch = await this.db.query<{ titulo: string }>(`SELECT titulo FROM chamadas_equipe WHERE id = $1 AND organizacao_id = $2 AND excluido_em IS NULL`, [chamadaId, org]);
    if (!ch.rows[0]) throw Erros.naoEncontrado('Chamada não encontrada');
    const r = await this.db.query<{
      nome: string; telefone: string | null; tlc: string; comunidade: string; cidade: string; setores_ja_serviu: string | null; ultimo_setor: string | null;
      ja_coordenou: boolean | null; coordenou_detalhe: string | null; disponivel_3_dias: boolean | null; observacoes: string | null; status: string; criado_em: Date; ciente_em: Date | null;
    }>(
      `SELECT m.nome_completo AS nome, COALESCE(i.telefone, m.telefone, m.whatsapp) AS telefone,
              COALESCE(NULLIF(trim(m.edicao_tlc), ''), 'Não informado') AS tlc,
              COALESCE(NULLIF(trim(m.comunidade), ''), 'Não informada') AS comunidade,
              COALESCE(NULLIF(trim(m.cidade), ''), 'Não informada') AS cidade,
              i.setores_ja_serviu, i.ultimo_setor, i.ja_coordenou, i.coordenou_detalhe, i.disponivel_3_dias, i.observacoes, i.status, i.criado_em, i.ciente_em
         FROM inscricoes_equipe i JOIN membros m ON m.id = i.membro_id
        WHERE i.chamada_id = $1 ORDER BY m.nome_completo`,
      [chamadaId],
    );
    await this.auditoria.registrar('equipe.exportar', 'chamadas_equipe', chamadaId, user.id, { linhas: r.rows.length }, ip);
    const sim = (v: boolean | null) => (v === null ? '' : v ? 'Sim' : 'Não');
    const situacao: Record<string, string> = { pendente: 'Pendente', confirmado: 'Confirmado', recusado: 'Recusado' };
    const conteudo = csv(
      ['Nome completo', 'Telefone', 'TLC', 'Comunidade', 'Cidade', 'Setores em que já serviu', 'Último setor', 'Já foi coordenador(a)', 'Edição/setor em que coordenou', 'Disponível os 3 dias', 'Observações', 'Situação', 'Inscrito em', 'Ciente das condições em'],
      r.rows.map((x) => [x.nome, fmtTelefone(x.telefone), x.tlc, x.comunidade, x.cidade, x.setores_ja_serviu, x.ultimo_setor, sim(x.ja_coordenou), x.coordenou_detalhe, sim(x.disponivel_3_dias), x.observacoes, situacao[x.status] ?? x.status, fmtData(x.criado_em), fmtData(x.ciente_em)]),
    );
    const slug = ch.rows[0].titulo.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'equipe';
    return { nome: `tlc-equipe-${slug}-${new Date().toISOString().slice(0, 10)}.csv`, conteudo };
  }

  async situacao(user: UsuarioAutenticado, inscricaoId: string, d: SituacaoInput, ip?: string): Promise<void> {
    const org = await this.organizacao.id();
    await this.db.transaction(async (c) => {
      const r = await c.query(
        `UPDATE inscricoes_equipe i SET status = $3, atualizado_em = now() FROM chamadas_equipe ch
          WHERE i.id = $1 AND ch.id = i.chamada_id AND ch.organizacao_id = $2 AND ch.excluido_em IS NULL`,
        [inscricaoId, org, d.status],
      );
      if (!r.rowCount) throw Erros.naoEncontrado('Inscrição não encontrada');
      await this.auditoria.registrar('equipe.situacao', 'inscricoes_equipe', inscricaoId, user.id, { status: d.status }, ip, c);
    });
  }
}
