-- Chat interno da equipe (um canal geral).
CREATE TABLE mensagem_equipe (
    id BIGSERIAL PRIMARY KEY,
    autor_login VARCHAR(80) NOT NULL,
    autor_nome VARCHAR(120) NOT NULL,
    texto VARCHAR(2000) NOT NULL,
    criada_em TIMESTAMP NOT NULL
);

-- Propostas (orçamento de venda): itens do catálogo; aceita vira pedido de venda.
CREATE TABLE proposta (
    id BIGSERIAL PRIMARY KEY,
    cliente_id BIGINT NOT NULL,
    titulo VARCHAR(120) NOT NULL,
    situacao VARCHAR(12) NOT NULL DEFAULT 'ABERTA',
    validade DATE,
    observacoes VARCHAR(1000),
    venda_id BIGINT,
    criada_por VARCHAR(80),
    criada_em TIMESTAMP NOT NULL,
    decidida_em TIMESTAMP
);
CREATE TABLE proposta_item (
    id BIGSERIAL PRIMARY KEY,
    proposta_id BIGINT NOT NULL REFERENCES proposta (id) ON DELETE CASCADE,
    produto_id BIGINT NOT NULL,
    qtd INT NOT NULL,
    preco_unit NUMERIC(12, 2) NOT NULL
);
CREATE INDEX idx_proposta_item_proposta ON proposta_item (proposta_id);

-- Contratos (manutenção, garantia estendida, locação...) com vigência e valor mensal.
CREATE TABLE contrato (
    id BIGSERIAL PRIMARY KEY,
    cliente_id BIGINT NOT NULL,
    titulo VARCHAR(120) NOT NULL,
    tipo VARCHAR(30) NOT NULL,
    valor_mensal NUMERIC(12, 2),
    inicio DATE NOT NULL,
    fim DATE,
    cancelado BOOLEAN NOT NULL DEFAULT FALSE,
    texto VARCHAR(4000),
    criada_em TIMESTAMP NOT NULL
);
