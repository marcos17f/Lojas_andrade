CREATE TABLE loja (
    id BIGINT PRIMARY KEY,
    nome VARCHAR(120) NOT NULL,
    whatsapp VARCHAR(20),
    cidade VARCHAR(80),
    endereco VARCHAR(200),
    horario_texto VARCHAR(200),
    instagram VARCHAR(60),
    dias_aviso_garantia INT NOT NULL DEFAULT 15
);

INSERT INTO loja (id, nome, whatsapp, instagram, dias_aviso_garantia)
VALUES (1, 'Lojas Andrade', '5589981379610', 'lojas_andrade', 15);
