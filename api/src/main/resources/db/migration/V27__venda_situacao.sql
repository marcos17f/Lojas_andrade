-- Situação do pedido de venda: concluída ou cancelada (com motivo); a loja da venda para devolver o estoque no cancelamento.
ALTER TABLE venda ADD COLUMN situacao VARCHAR(12) NOT NULL DEFAULT 'CONCLUIDA';
ALTER TABLE venda ADD COLUMN cancelada_em TIMESTAMP;
ALTER TABLE venda ADD COLUMN motivo_cancelamento VARCHAR(200);
ALTER TABLE venda ADD COLUMN unidade_id BIGINT REFERENCES unidade (id);
