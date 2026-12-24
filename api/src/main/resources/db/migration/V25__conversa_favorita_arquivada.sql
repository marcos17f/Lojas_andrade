-- Caixa do WhatsApp: a equipe marca conversas como favoritas ou arquiva (uma mensagem nova do cliente desarquiva).
ALTER TABLE conversa ADD COLUMN favorita BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE conversa ADD COLUMN arquivada BOOLEAN NOT NULL DEFAULT FALSE;
