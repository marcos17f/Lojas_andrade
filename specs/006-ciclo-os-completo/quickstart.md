# Quickstart: validar o ciclo completo da OS

## Pré-requisitos

- API rodando (`api/.rodar-evolution.local.sh` ou `PAINEL_SENHA={noop}dev mvn spring-boot:run`) e site com `NEXT_PUBLIC_API_URL`.
- Ou só o site em modo demonstração (`npm run dev`, qualquer login).

## Automático

```bash
cd api && mvn test          # regras: opções e totais, transições, link público, entrega (estoque/financeiro/garantia), esquecido, recibo
cd site && npx tsc --noEmit && npx next build
```

## Roteiro manual (painel)

1. **Cadastros → Serviços**: criar "Troca de tela" R$ 80, prazo 1 dia, garantia 90 dias.
2. **Ordens**: abrir OS para um cliente com WhatsApp; anexar 2 fotos de entrada.
3. Montar 2 opções: "Tela original" (peça + serviço) e "Tela compatível" (peça + serviço). Conferir totais.
4. **Enviar para aprovação**: o cliente recebe a mensagem com o link (ver no Chat).
5. Abrir o link no celular: ver as opções, aprovar a "Tela compatível". No painel a OS vai para **Aprovado** com a opção.
6. Abrir o link de novo: aparece o rastreio, sem botões de decisão.
7. Mover para **Em conserto** e depois **Pronto**: o cliente recebe o aviso de pronto.
8. **Entregar** com Pix, anexando foto de saída: conferir estoque da peça −1, lançamento no Financeiro com Pix, garantia criada e o recibo.
9. Abrir o recibo, imprimir (Ctrl+P) e usar "Enviar no WhatsApp".
10. **Dashboard**: conferir OS por situação, taxa de aprovação e faturamento.

## Esquecido

- No teste automático, a OS pronta tem `situacaoDesde` recuada 3 dias e o agendador roda: sai um aviso; entregar cancela os de 7 e 30 dias.

## Pagamento e nota (simulados)

- Sem credencial de provedor: "Gerar link de pagamento" e "Emitir nota" ficam marcados como **simulado**; nada é cobrado nem emitido.
