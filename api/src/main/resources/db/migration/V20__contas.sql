-- Contas a pagar e a receber: o lançamento pode ficar em aberto até ser pago; categoria, forma de pagamento e observação.
ALTER TABLE lancamento ADD COLUMN pago BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE lancamento ADD COLUMN pago_em DATE;
ALTER TABLE lancamento ADD COLUMN categoria VARCHAR(60);
ALTER TABLE lancamento ADD COLUMN forma_pagamento VARCHAR(30);
ALTER TABLE lancamento ADD COLUMN observacao VARCHAR(500);
UPDATE lancamento SET pago_em = data WHERE pago_em IS NULL;
