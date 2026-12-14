-- Campos que a coordenação já pedia no formulário da equipe de serviço.
ALTER TABLE inscricoes_equipe
  ADD COLUMN telefone          text,
  ADD COLUMN setores_ja_serviu text,
  ADD COLUMN ultimo_setor      text,
  ADD COLUMN ja_coordenou      boolean,
  ADD COLUMN coordenou_detalhe text,
  ADD COLUMN disponivel_3_dias boolean;
