# Feature Specification: Follow-up, ciclo do serviço e pós-venda (fases 2 e 3)

**Feature Branch**: `feat/v1` (continua na branch atual)

**Created**: 2026-12-21

**Status**: Implementado (API); tela dos modelos no painel

**Input**: User description: "Depois do agendamento a agente continua útil: lembra o cliente do horário, volta a chamar quem sumiu, pergunta se aconteceu algo com quem faltou, remarca, cancela e confirma pelo WhatsApp, responde sobre garantia e pergunta como foi depois da retirada. O Kanban acompanha a ordem de serviço sozinho."

## User Scenarios & Testing

### User Story 1 - Lembretes e falta (P1)
- Ao agendar, saem lembretes: véspera às 10h, manhã do dia às 8h (se o horário é depois das 10h), 1 h antes e 10 min antes.
- 15 min depois do horário, se a OS continua rascunho (o cliente não chegou), a agente pergunta "aconteceu algo?", a equipe é avisada na
  conversa para ligar e, um dia depois, ela oferece outro horário.
- Remarcar recria os lembretes no novo horário; cancelar apaga todos.

### User Story 2 - Reengajar quem sumiu (P1)
- Quando a agente faz uma pergunta e o cliente não responde, ela volta em degraus: 5 min ("conseguiu ver?"), 15 min (repete a pergunta),
  1 h (oferece ajuda), 1 dia e 3 dias (só com modelo aprovado). Qualquer resposta do cliente, ou a equipe assumindo, encerra a cadência.

### User Story 3 - Depois do agendamento, pelo WhatsApp (P1)
- Remarcar: oferece até 2 vagas reais (nunca o horário que o cliente já tem). Antecipar sem vaga mais cedo: diz que não há horário livre antes.
- Cancelar: libera a vaga, apaga os lembretes e move o card para "Não fechado".
- Confirmar ("Confirmado"): agradece e marca "Presença confirmada" no card.
- Garantia: informa só o que existe no cadastro (descrição e prazo), move o card para "Garantia" e passa para a equipe.

### User Story 4 - Kanban acompanha a OS (fase 3) e pós-venda (P2)
- Orçamento → "Orçamento enviado"; recebido/aprovado → "Na loja / em análise"; pronto → "Pronto para retirada"; entregue → "Retirado / venda fechada",
  com o valor da OS no card. Só para quem já tem conversa; falha aqui nunca atrapalha a OS.
- 3 dias depois da entrega, pede como foi e a avaliação no Google (modelo aprovado), movendo o card para "Pós-venda".

## Requirements

- **FR-001**: Fora da janela de 24 h só pode sair modelo aprovado pela Meta; sem aprovação a tarefa falha e a equipe é avisada na conversa.
- **FR-002**: Dentro da janela, lembretes e os 3 primeiros degraus saem como texto.
- **FR-003**: Nada de follow-up com a agente desligada ou em modo sombra; no piloto, só fora do horário.
- **FR-004**: A fila é do próprio banco (sem Redis) e executada a cada 30 s.
- **FR-005**: O dono cadastra o nome de cada modelo aprovado (em branco desfaz a aprovação).
- **FR-006**: Tarefa de lembrete só roda se o agendamento continua ativo; reengajamento só se o cliente não respondeu e a conversa não está com a equipe.

## Success Criteria

- **SC-001**: Remarcar nunca deixa lembrete no horário antigo; cancelar não deixa lembrete algum.
- **SC-002**: Nenhuma mensagem de texto livre sai com a janela fechada.
- **SC-003**: Cliente que compareceu (OS fora de rascunho) nunca recebe "aconteceu algo?".

## Assumptions

- Mídia/humor nos degraus de reengajamento exige arte da própria loja: não incluído.
- Link do Google (AGENTE_LINK_AVALIACAO) e nomes dos modelos aprovados dependem do Lucas e da Meta.
- Dashboard: os indicadores da spec 004 cobrem o básico; relatórios, margem, DRE, compras, caixa e cobranças (fase 4) não foram feitos.
