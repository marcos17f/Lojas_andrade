# MarcosLab CRM — Lojas Andrade

CRM para assistência técnica e varejo de celulares, com atendimento por IA no WhatsApp. O primeiro cliente é a **Lojas Andrade**, que tem assistência técnica, películas, acessórios, caixinhas de som e relógios.

O sistema junta quatro coisas que a loja hoje faz em ferramentas separadas:

- **Atendimento:** agente de IA no WhatsApp 24 h, funil Kanban de conversas, agendamento do diagnóstico e follow-ups automáticos.
- **Assistência técnica:** ciclo completo da ordem de serviço. Inclui orçamento com opções, aprovação pelo celular do cliente, rastreio, entrega, recibo e garantia.
- **Comercial:** clientes, produtos, estoque, venda no balcão, propostas, contratos e disparos em massa com LGPD.
- **Gestão:** financeiro (contas, fluxo de caixa e lucro bruto), relatórios, metas, equipe com papéis, tarefas e notas fiscais.

```
lojas-andrade/
├── api/     Spring Boot 3.5 · Java 21 · PostgreSQL 16 · Flyway · Spring Security
├── site/    Next.js 15 · React 19 · Tailwind 4 · site público + painel (/painel)
├── docs/    documentação técnica (abaixo)
└── specs/   especificações de cada entrega (Spec Kit: spec → plan → tasks)
```

## Documentação

| Documento | Conteúdo |
|---|---|
| [docs/ARQUITETURA.md](docs/ARQUITETURA.md) | Visão geral, módulos, modelo de dados, fluxos principais, segurança, LGPD e decisões de arquitetura |
| [docs/FUNCIONALIDADES.md](docs/FUNCIONALIDADES.md) | Cada tela do painel e as regras de negócio que ela aplica |
| [docs/API.md](docs/API.md) | Todas as rotas REST, agrupadas por módulo, com o papel exigido |
| [docs/AGENTE.md](docs/AGENTE.md) | Agente de IA no WhatsApp: roteiro, ferramentas, modos, follow-ups e custos |
| [docs/OPERACAO.md](docs/OPERACAO.md) | Como rodar, variáveis de ambiente, testes, deploy, backup, importação de dados e solução de problemas |

## Início rápido

**Só o site, em modo demonstração.** Não precisa de API nem de banco; os dados ficam em memória. É o jeito de mostrar o sistema.

```bash
cd site && npm install && npm run dev      # http://localhost:3480/painel  (qualquer usuário e senha)
```

**Com a API de verdade:**

```bash
docker run -d --name la-db -e POSTGRES_DB=lojasandrade -e POSTGRES_USER=lojasandrade \
  -e POSTGRES_PASSWORD=lojasandrade -p 5433:5432 postgres:16

cd api  && DB_URL=jdbc:postgresql://localhost:5433/lojasandrade PAINEL_SENHA={noop}dev PORT=8081 \
           CORS_ORIGENS=http://localhost:3480 mvn spring-boot:run
cd site && NEXT_PUBLIC_API_URL=http://localhost:8081 npm run dev   # login: loja / dev
```

As variáveis de ambiente, o WhatsApp (Evolution ou Meta) e a IA estão em [docs/OPERACAO.md](docs/OPERACAO.md).

## Testes

```bash
cd api  && mvn test               # 221 testes (JUnit 5 + MockMvc, H2 em memória)
cd site && npm run lint           # TypeScript sem erros
cd site && npx playwright test    # ponta a ponta em 1440 px e 390 px (modo demonstração)
```

## Situação atual

- **Em uso local** com os dados reais da loja importados do sistema de caixa (Hiper): 1.977 clientes, 271 produtos e 16 serviços.
- **Ainda não foi para a internet.** O deploy recomendado está em [docs/OPERACAO.md](docs/OPERACAO.md#5-deploy).
- **WhatsApp:** pela Evolution API (QR code). Hoje está desconectado.
- **Pagamento online e NFS-e:** prontos por trás de um provedor, mas em **modo simulado**. Nada é cobrado nem emitido até a loja contratar o provedor.

O que depende da loja está em [docs/OPERACAO.md](docs/OPERACAO.md#9-pendências-que-dependem-da-loja).
