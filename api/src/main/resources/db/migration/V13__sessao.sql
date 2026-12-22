-- Sessões do painel (cookie HttpOnly): apenas o hash SHA-256 do token fica no banco.
CREATE TABLE sessao (
    token_hash VARCHAR(64) PRIMARY KEY,
    login VARCHAR(80) NOT NULL,
    expira_em TIMESTAMP NOT NULL,
    criada_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_sessao_expira ON sessao (expira_em);
