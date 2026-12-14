-- Inscrição da equipe de serviço: a coordenação abre uma chamada quando há um TLC/retiro;
-- os membros se inscrevem pelo portal enquanto ela estiver aberta.
CREATE TABLE chamadas_equipe (
  id             uuid PRIMARY KEY DEFAULT uuid_v7(),
  organizacao_id uuid        NOT NULL REFERENCES organizacoes(id),
  titulo         text        NOT NULL,
  descricao      text,
  areas          text[]      NOT NULL DEFAULT '{}',
  status         text        NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta','encerrada')),
  criado_por     uuid        NOT NULL REFERENCES usuarios(id),
  criado_em      timestamptz NOT NULL DEFAULT now(),
  atualizado_em  timestamptz NOT NULL DEFAULT now(),
  encerrada_em   timestamptz,
  excluido_em    timestamptz
);

CREATE TABLE inscricoes_equipe (
  id            uuid PRIMARY KEY DEFAULT uuid_v7(),
  chamada_id    uuid        NOT NULL REFERENCES chamadas_equipe(id),
  membro_id     uuid        NOT NULL REFERENCES membros(id),
  areas         text[]      NOT NULL DEFAULT '{}',
  observacoes   text,
  status        text        NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','confirmado','recusado')),
  criado_em     timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (chamada_id, membro_id)
);
CREATE INDEX inscricoes_equipe_membro_idx ON inscricoes_equipe (membro_id);

INSERT INTO permissoes (recurso, acao) VALUES ('equipe', 'gerenciar') ON CONFLICT DO NOTHING;

INSERT INTO perfil_permissoes (perfil_id, permissao_id)
SELECT p.id, pm.id FROM perfis p, permissoes pm
WHERE p.codigo IN ('super_admin', 'admin', 'coordenador', 'coordenador_geral', 'coordenador_diocesano', 'secretaria')
  AND pm.recurso = 'equipe' AND pm.acao = 'gerenciar'
ON CONFLICT DO NOTHING;
