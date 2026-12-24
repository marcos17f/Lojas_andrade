-- Dados que cada pessoa edita em "Minha conta" (o dono principal não tem linha em usuario: o login vem da instalação).
CREATE TABLE perfil (
    login    VARCHAR(80) PRIMARY KEY,
    nome     VARCHAR(120) NOT NULL,
    email    VARCHAR(120),
    telefone VARCHAR(20),
    cargo    VARCHAR(60)
);
