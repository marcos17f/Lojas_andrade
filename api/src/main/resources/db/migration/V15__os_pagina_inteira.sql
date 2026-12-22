-- OS em página inteira (layout do tutorial): técnico, nº de série, observações de recebimento, data de término,
-- explicação da opção e desconto por item do orçamento.

ALTER TABLE ordem_servico ADD COLUMN tecnico VARCHAR(80);
ALTER TABLE ordem_servico ADD COLUMN numero_serie VARCHAR(60);
ALTER TABLE ordem_servico ADD COLUMN observacoes VARCHAR(1000);
ALTER TABLE ordem_servico ADD COLUMN data_termino TIMESTAMP;

ALTER TABLE opcao_orcamento ADD COLUMN explicacao VARCHAR(200);

ALTER TABLE item_opcao ADD COLUMN desconto NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (desconto >= 0);
