-- Metas por pessoa e quem fez cada venda.
-- responsavel vazio = meta da loja toda (vazio em vez de NULL para a chave única valer).
ALTER TABLE meta ADD COLUMN responsavel VARCHAR(80) NOT NULL DEFAULT '';
ALTER TABLE meta DROP CONSTRAINT uk_meta_mes_indicador;
ALTER TABLE meta ADD CONSTRAINT uk_meta_mes_indicador_resp UNIQUE (mes, indicador, responsavel);
ALTER TABLE venda ADD COLUMN vendedor VARCHAR(80);
