-- Aparelhos conectados em Minha conta: navegador e sistema de cada login (sem IP).
ALTER TABLE sessao ADD COLUMN aparelho VARCHAR(80);
