# Contratos da API: Ciclo completo da OS

Perfis: D = DONO, T = TECNICO, A = ATENDENTE, P = público (sem login).

## Serviços (mão de obra)

| Método | Rota | Perfil | Corpo / resposta |
|---|---|---|---|
| GET | `/api/servicos` | D T A | `[{id, nome, preco, prazoDias, garantiaDias, ativo}]` |
| POST | `/api/servicos` | D | `{nome, preco, prazoDias, garantiaDias, ativo}` → 201 |
| PUT | `/api/servicos/{id}` | D | idem → 200 |

## Ordem de serviço

| Método | Rota | Perfil | Corpo / resposta |
|---|---|---|---|
| GET | `/api/ordens` | D T A | lista com `situacao`, `situacaoDesde`, `total`, `cliente`, `aparelho`, `numero` |
| GET | `/api/ordens/{id}` | D T A | detalhe: dados, opções com itens e totais, fotos (ids/tipo), eventos, `linkPublico`, `recibo` |
| PUT | `/api/ordens/{id}/opcoes` | D T | `[{nome, prazoDias, garantiaDias, itens:[{tipo, produtoId?, servicoId?, quantidade, valorUnitario}]}]` substitui as opções; só em RECEBIDO/ORCAMENTO/RECUSADO; leva a OS a ORCAMENTO |
| POST | `/api/ordens/{id}/enviar-aprovacao` | D T A | 200; OS → AGUARDANDO_APROVACAO, agenda `ORCAMENTO_ENVIADO` (mensagem com o link) |
| POST | `/api/ordens/{id}/decisao` | D T A | `{opcaoId?, aprovar}` decisão no balcão |
| PUT | `/api/ordens/{id}/situacao` | D T A | `{situacao}` conforme a tabela de transições; PRONTO agenda `OS_PRONTA` e os avisos de esquecido |
| POST | `/api/ordens/{id}/entregar` | D T A | `{formaPagamento}` → baixa estoque, financeiro, garantia, recibo; cancela avisos de esquecido |
| POST | `/api/ordens/{id}/fotos?tipo=ENTRADA\|SAIDA` | D T A | multipart `arquivo` (≤ 5 MB) → 201 `{id, tipo}` |
| GET | `/api/ordens/{id}/fotos/{fotoId}` | D T A | imagem |
| DELETE | `/api/ordens/{id}/fotos/{fotoId}` | D T | 204 |
| POST | `/api/ordens/{id}/link-pagamento` | D A | `{url, provedor, situacao}` (simulado sem credencial) |
| POST | `/api/ordens/{id}/nota` | D | `{provedor, situacao, numero?}` (simulada sem credencial) |
| GET | `/api/ordens/esquecidas` | D T A | OS prontas há 3+ dias |

Erros: 409 para transição inválida, edição fora de hora ou decisão repetida; 413 para foto grande; 415 para formato inválido.

## Público (link do cliente e recibo)

| Método | Rota | Perfil | Corpo / resposta |
|---|---|---|---|
| GET | `/api/publico/os/{codigo}` | P | `{numero, loja, aparelho, defeito, situacao, opcoes:[{id, nome, itens:[{descricao, quantidade, valor}], total, prazoDias, garantiaDias}], podeDecidir, linhaDoTempo:[{texto, em}], condicoes, fotosEntrada:[urls]}` — sem telefone nem dados de outros clientes |
| POST | `/api/publico/os/{codigo}/decisao` | P | `{opcaoId, aprovar}` → 200; 409 se já decidida ou fora de AGUARDANDO_APROVACAO |
| GET | `/api/publico/os/{codigo}/fotos/{fotoId}` | P | só fotos de entrada/saída dessa OS |
| GET | `/api/publico/recibo/{codigo}` | P | `{tipo: OS\|VENDA, numero, loja, cliente (primeiro nome), itens, total, formaPagamento, garantia, data}` |

Código inexistente ou adulterado: 404 sem detalhes.

## Indicadores

| Método | Rota | Perfil | Resposta |
|---|---|---|---|
| GET | `/api/painel/assistencia?mes=AAAA-MM` | D | `{porSituacao:{...}, orcamentosEnviados, aprovados, taxaAprovacao, faturamentoOs, faturamentoVendas, ticketMedio, esquecidos, tarefas:[{ordemId, numero, texto, desde}]}` |

## Configuração

| Método | Rota | Perfil | Corpo |
|---|---|---|---|
| PUT | `/api/loja` | D | ganha `condicoesOs` |
