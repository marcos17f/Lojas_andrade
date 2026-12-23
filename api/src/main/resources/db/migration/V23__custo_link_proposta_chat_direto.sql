-- Custo do produto (não aparece no site) e o custo de cada item no momento da venda, para o lucro bruto.
ALTER TABLE produto ADD COLUMN custo NUMERIC(12, 2);
ALTER TABLE item_venda ADD COLUMN custo_unit NUMERIC(12, 2);

-- Link público da proposta: o cliente abre, vê e aceita ou recusa pelo celular.
ALTER TABLE proposta ADD COLUMN codigo_publico VARCHAR(32) UNIQUE;
ALTER TABLE proposta ADD COLUMN visualizada_em TIMESTAMP;
ALTER TABLE proposta ADD COLUMN aceita_cliente_em TIMESTAMP;

-- Chat da equipe: conversa direta entre duas pessoas (nulo = canal geral).
ALTER TABLE mensagem_equipe ADD COLUMN destinatario_login VARCHAR(80);
CREATE INDEX idx_mensagem_equipe_dest ON mensagem_equipe (destinatario_login, autor_login);
