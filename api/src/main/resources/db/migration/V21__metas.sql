-- Metas do mês por indicador (faturamento, vendas, ordens...). Uma meta por indicador em cada mês.
CREATE TABLE meta (
    id BIGSERIAL PRIMARY KEY,
    mes VARCHAR(7) NOT NULL,
    indicador VARCHAR(30) NOT NULL,
    alvo NUMERIC(14, 2) NOT NULL,
    criada_em TIMESTAMP NOT NULL,
    CONSTRAINT uk_meta_mes_indicador UNIQUE (mes, indicador)
);
