import { Body, Controller, Delete, Get, Header, HttpCode, Param, Patch, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { AuthGuard, RequisicaoAutenticada } from '../auth/auth.guard';
import { Permissao, PermissaoGuard } from '../auth/permissao.guard';
import { Erros } from '../common/errors';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { idSchema } from '../eventos/eventos.schemas';
import { ChamadaInput, chamadaSchema, EditarChamadaInput, editarChamadaSchema, InscricaoInput, inscricaoSchema, SituacaoInput, situacaoSchema } from './equipe.schemas';
import { EquipeService } from './equipe.service';

function usuario(req: RequisicaoAutenticada) {
  if (!req.user) throw Erros.naoAutenticado();
  return req.user;
}
const id = () => new ZodValidationPipe(idSchema);

/** Inscrição da equipe de serviço: a coordenação abre a chamada; o membro se inscreve enquanto ela estiver aberta. */
@Controller('equipe')
@UseGuards(AuthGuard, PermissaoGuard)
export class EquipeController {
  constructor(private readonly equipe: EquipeService) {}

  @Get()
  listar(@Req() req: RequisicaoAutenticada) {
    return this.equipe.listar(usuario(req));
  }

  @Post('chamadas')
  @Permissao('equipe:gerenciar')
  criar(@Body(new ZodValidationPipe(chamadaSchema)) corpo: ChamadaInput, @Req() req: RequisicaoAutenticada) {
    return this.equipe.criar(usuario(req), corpo, req.ip);
  }

  @Patch('chamadas/:id')
  @HttpCode(204)
  @Permissao('equipe:gerenciar')
  async editar(@Param('id', id()) cid: string, @Body(new ZodValidationPipe(editarChamadaSchema)) corpo: EditarChamadaInput, @Req() req: RequisicaoAutenticada): Promise<void> {
    await this.equipe.editar(usuario(req), cid, corpo, req.ip);
  }

  @Delete('chamadas/:id')
  @HttpCode(204)
  @Permissao('equipe:gerenciar')
  async excluir(@Param('id', id()) cid: string, @Req() req: RequisicaoAutenticada): Promise<void> {
    await this.equipe.excluir(usuario(req), cid, req.ip);
  }

  @Get('chamadas/:id/inscricoes')
  @Permissao('equipe:gerenciar')
  inscricoes(@Param('id', id()) cid: string) {
    return this.equipe.inscricoes(cid);
  }

  /** Planilha dos inscritos (abre direto no Excel). */
  @Get('chamadas/:id/planilha')
  @Permissao('equipe:gerenciar')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  async planilha(@Param('id', id()) cid: string, @Req() req: RequisicaoAutenticada, @Res({ passthrough: true }) res: Response) {
    const p = await this.equipe.planilha(usuario(req), cid, req.ip);
    res.setHeader('Content-Disposition', `attachment; filename="${p.nome}"`);
    return p.conteudo;
  }

  @Post('chamadas/:id/inscrever')
  @HttpCode(204)
  async inscrever(@Param('id', id()) cid: string, @Body(new ZodValidationPipe(inscricaoSchema)) corpo: InscricaoInput, @Req() req: RequisicaoAutenticada): Promise<void> {
    await this.equipe.inscrever(usuario(req), cid, corpo, req.ip);
  }

  @Patch('inscricoes/:id')
  @HttpCode(204)
  @Permissao('equipe:gerenciar')
  async situacao(@Param('id', id()) iid: string, @Body(new ZodValidationPipe(situacaoSchema)) corpo: SituacaoInput, @Req() req: RequisicaoAutenticada): Promise<void> {
    await this.equipe.situacao(usuario(req), iid, corpo, req.ip);
  }
}
