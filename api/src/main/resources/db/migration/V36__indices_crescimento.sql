-- Índices para as tabelas que crescem com o uso diário (o PostgreSQL não indexa chave estrangeira sozinho).
-- Sem eles, recibos, relatórios por período e a ficha do cliente varrem a tabela inteira depois de alguns meses.
CREATE INDEX IF NOT EXISTS idx_item_venda_venda ON item_venda (venda_id);
CREATE INDEX IF NOT EXISTS idx_item_ordem_ordem ON item_ordem (ordem_id);
CREATE INDEX IF NOT EXISTS idx_venda_criada ON venda (criada_em);
CREATE INDEX IF NOT EXISTS idx_venda_cliente ON venda (cliente_id);
CREATE INDEX IF NOT EXISTS idx_garantia_cliente ON garantia (cliente_id);
CREATE INDEX IF NOT EXISTS idx_garantia_origem ON garantia (origem, origem_id);
CREATE INDEX IF NOT EXISTS idx_ordem_cliente ON ordem_servico (cliente_id);
CREATE INDEX IF NOT EXISTS idx_ordem_status ON ordem_servico (status);
CREATE INDEX IF NOT EXISTS idx_aparelho_cliente ON aparelho (cliente_id);
CREATE INDEX IF NOT EXISTS idx_agente_run_criado ON agente_run (criado_em);
CREATE INDEX IF NOT EXISTS idx_lancamento_origem ON lancamento (origem, origem_id);
CREATE INDEX IF NOT EXISTS idx_evento_ordem_criado ON evento_ordem (criado_em);
CREATE INDEX IF NOT EXISTS idx_followup_executado ON followup_job (status, executado_em);
