-- Kanban: cor e unidade da coluna, ordem manual e responsavel do card, mensagem nao lida.
ALTER TABLE coluna ADD COLUMN cor VARCHAR(9);
ALTER TABLE coluna ADD COLUMN unidade_id BIGINT REFERENCES unidade (id);
ALTER TABLE card ADD COLUMN posicao DOUBLE PRECISION;
ALTER TABLE card ADD COLUMN responsavel VARCHAR(80);
ALTER TABLE conversa ADD COLUMN nao_lida BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE coluna SET cor = '#4b5563' WHERE nome IN ('Novo lead', 'Em atendimento (IA)');
UPDATE coluna SET cor = '#f97316' WHERE nome IN ('Suporte', 'Orçamento enviado');
UPDATE coluna SET cor = '#2563eb' WHERE nome IN ('Agendado', 'Na loja / em análise');
UPDATE coluna SET cor = '#16a34a' WHERE nome IN ('Pronto para retirada', 'Retirado / venda fechada', 'Pós-venda');
UPDATE coluna SET cor = '#a3a635' WHERE nome = 'Não qualificado';
UPDATE coluna SET cor = '#dc2626' WHERE nome = 'Não fechado';
UPDATE coluna SET cor = '#7c3aed' WHERE nome = 'Garantia';

INSERT INTO tag (nome, cor) VALUES ('Suporte', '#d97706'), ('Agendado', '#6366f1');
