-- Condições da chamada (a pessoa precisa dizer que leu antes de se inscrever) e o registro da ciência.
ALTER TABLE chamadas_equipe  ADD COLUMN condicoes text;
ALTER TABLE inscricoes_equipe ADD COLUMN ciente_em timestamptz;
