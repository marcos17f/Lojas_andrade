-- Data prevista gravada na aprovação (aprovação + prazo da opção em dias úteis): atrasadas, vencendo e entregues no prazo.
ALTER TABLE ordem_servico ADD COLUMN data_prevista DATE;
