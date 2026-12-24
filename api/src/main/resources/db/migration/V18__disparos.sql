-- Disparos em massa: a campanha pode ser agendada e cada destinatário vira um envio na fila (followup_job).
ALTER TABLE campanha ADD COLUMN agendada_para TIMESTAMP;
ALTER TABLE followup_job ADD COLUMN campanha_id BIGINT;
ALTER TABLE followup_job ADD COLUMN cliente_id BIGINT;
CREATE INDEX idx_followup_job_campanha ON followup_job (campanha_id);
