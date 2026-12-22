-- Tarefas da equipe (ligar, mandar WhatsApp, cobrar, conferir peça...), com responsável, prazo e prioridade.
CREATE TABLE tarefa (
    id BIGSERIAL PRIMARY KEY,
    titulo VARCHAR(120) NOT NULL,
    descricao VARCHAR(1000),
    tipo VARCHAR(30) NOT NULL DEFAULT 'Outro',
    prioridade VARCHAR(20) NOT NULL DEFAULT 'Média',
    responsavel VARCHAR(120),
    prazo DATE,
    cliente_id BIGINT,
    concluida BOOLEAN NOT NULL DEFAULT FALSE,
    concluida_em TIMESTAMP,
    criada_por VARCHAR(80),
    criada_em TIMESTAMP NOT NULL
);
CREATE INDEX idx_tarefa_concluida_prazo ON tarefa (concluida, prazo);
