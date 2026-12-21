-- Barra lateral do painel: itens ligados/desligados e estado da interface por usuario.
CREATE TABLE menu_config (
    chave VARCHAR(40) PRIMARY KEY,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    ordem INT
);

CREATE TABLE ui_estado (
    usuario VARCHAR(80) PRIMARY KEY,
    json VARCHAR(2000) NOT NULL
);
