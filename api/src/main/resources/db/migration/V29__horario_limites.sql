-- Horário e limites das mensagens automáticas comerciais (reengajamento, pós-venda, aparelho esquecido e disparos).
ALTER TABLE config_agente ADD COLUMN envio_inicio TIME NOT NULL DEFAULT '08:00';
ALTER TABLE config_agente ADD COLUMN envio_fim TIME NOT NULL DEFAULT '18:00';
ALTER TABLE config_agente ADD COLUMN envio_domingo BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE config_agente ADD COLUMN max_auto_cliente_dia INT NOT NULL DEFAULT 2 CHECK (max_auto_cliente_dia BETWEEN 1 AND 10);
ALTER TABLE config_agente ADD COLUMN disparos_por_dia INT NOT NULL DEFAULT 200 CHECK (disparos_por_dia BETWEEN 1 AND 1000);
