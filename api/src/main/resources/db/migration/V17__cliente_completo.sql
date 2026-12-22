-- Cadastro completo de clientes e fornecedores (modelo de referência): tipo, documento, contato, endereço, comercial e observações.
ALTER TABLE cliente ADD COLUMN tipo VARCHAR(12) NOT NULL DEFAULT 'CLIENTE';
ALTER TABLE cliente ADD COLUMN documento VARCHAR(20);
ALTER TABLE cliente ADD COLUMN email VARCHAR(120);
ALTER TABLE cliente ADD COLUMN nascimento DATE;
ALTER TABLE cliente ADD COLUMN cep VARCHAR(9);
ALTER TABLE cliente ADD COLUMN endereco VARCHAR(200);
ALTER TABLE cliente ADD COLUMN numero VARCHAR(20);
ALTER TABLE cliente ADD COLUMN bairro VARCHAR(80);
ALTER TABLE cliente ADD COLUMN cidade VARCHAR(80);
ALTER TABLE cliente ADD COLUMN uf VARCHAR(2);
ALTER TABLE cliente ADD COLUMN origem VARCHAR(40);
ALTER TABLE cliente ADD COLUMN proximo_contato DATE;
ALTER TABLE cliente ADD COLUMN liberado BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE cliente ADD COLUMN observacoes VARCHAR(1000);
