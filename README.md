# Lojas Andrade — site, painel e API

Site público e painel da **Lojas Andrade** (assistência técnica de celulares e eletrônicos, películas, acessórios, caixinhas de som e relógios). Mesmo estilo do Sistema-PetShop, com a regra de negócio trocada: no lugar do lembrete de vacina, o sistema **lembra o cliente da garantia**.

```
lojas-andrade/
├── site/   → Next.js 15 (site público, consulta de garantia e painel em /painel), Tailwind 4, GSAP
└── api/    → Spring Boot 3.5 / Java 21, PostgreSQL, Flyway, Spring Security
```

## O que o sistema faz

- **Venda rápida:** película e acessório saem sem cliente e sem burocracia. O que tem garantia exige cliente.
- **Ordens de serviço (ciclo completo, spec 006):** painel por situação (recebido, orçamento, aguardando aprovação, aprovado, recusado, em conserto, pronto, entregue), fotos de entrada e saída, orçamento em opções (ex.: tela original × compatível) com peças do estoque e serviços de mão de obra, prazo e garantia por opção.
- **Link do cliente (`/os/{código}`):** sem senha, o cliente vê as opções, aprova ou recusa pelo celular e acompanha o conserto como um rastreio. A agente manda o link pelo WhatsApp.
- **Entrega e recibo:** forma de pagamento (dinheiro, Pix, cartão, link), peças da opção aprovada saem do estoque, entrada no financeiro, garantia e recibo imprimível (`/recibo/{código}`), também para a venda do balcão.
- **Aparelho esquecido:** aviso automático aos 3, 7 e 30 dias depois de pronto; entregar cancela os avisos.
- **Link de pagamento e nota de serviço:** prontos por trás de um provedor; sem provedor contratado funcionam em modo **simulado** (nada é cobrado nem emitido).
- **Dashboard:** OS por situação, taxa de aprovação de orçamentos, faturamento, ticket médio, esquecidos e tarefas.
- **Garantia:** o prazo vem da **categoria** (editável em Configurações) e pode ser ajustado numa venda ou serviço específico, sem mudar o padrão.
- **Lembrete de garantia:** lista as garantias que vencem em N dias (padrão 15, editável), com a mensagem pronta para abrir no WhatsApp. Marcar como enviado evita repetir.
- **Consulta pública:** o cliente digita o código e os 4 últimos dígitos do telefone e vê se a garantia está valendo.
- **Financeiro:** venda e entrega de ordem lançam a entrada sozinhas; despesas entram à mão.
- **Site:** hero de rolagem (o celular se desmonta em camadas e volta com o selo de garantia), serviços, catálogo com "Pedir no WhatsApp".

## 1. Rodar só o site (modo demonstração)

Sem API, o painel usa dados de exemplo em memória. É assim que se mostra para o dono.

```bash
cd site
npm install
npm run dev        # http://localhost:3480  (painel em /painel; qualquer usuário e senha entram)
```

## 2. Rodar com a API de verdade

```bash
# banco
docker run -d --name la-db -e POSTGRES_DB=lojasandrade -e POSTGRES_USER=lojasandrade -e POSTGRES_PASSWORD=lojasandrade -p 5432:5432 postgres:16

# API (http://localhost:8080)
cd api && PAINEL_SENHA={noop}dev mvn spring-boot:run

# site apontando para a API
cd site && NEXT_PUBLIC_API_URL=http://localhost:8080 npm run dev
```

### Variáveis de ambiente

| API | Padrão | Para que serve |
|---|---|---|
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | PostgreSQL local | Banco |
| `PAINEL_USUARIO` / `PAINEL_SENHA` | `loja` / **obrigatória** | Login do painel. A API não sobe sem a senha. Local: `PAINEL_SENHA={noop}dev`; produção: `{bcrypt}<hash>` |
| `CORS_ORIGENS` | `http://localhost:3000` | Endereço(s) do site (em dev: `http://localhost:3480`) |
| `PORT` | `8080` | Porta |

| Site | Para que serve |
|---|---|
| `NEXT_PUBLIC_API_URL` | Endereço da API. Vazio = modo demonstração |

## Testes

```bash
cd api  && mvn test                 # 53 testes (JUnit + Spring Boot, banco H2 em memória)
cd site && npm run lint             # checagem de tipos
cd site && npx playwright test      # 22 testes em desktop (1440px) e celular (390px), modo demonstração
```

A API cobre: cálculo e status de garantia (último dia ainda vale, prazo 0 não gera garantia, ajuste não altera a categoria), venda de película sem cliente, ordens (status só avança um passo), lembretes sem repetição, consulta pública (resposta igual para código inexistente e dígitos errados, limite por endereço) e financeiro.

## Decisões de arquitetura

- **Loja única.** O PetShop era multi-loja (`/lojas/{slug}`, papéis DONO/FUNCIONARIO). Aqui há uma loja e um usuário do painel (definido por variável de ambiente), então as rotas são `/api/...` e a segurança é mais simples. Se um dia houver funcionários com papéis, é adicionar usuários e `hasRole` nas rotas de dinheiro.
- **Garantia pertence à categoria.** Mudar o prazo de "Reparo" vale só para o que for vendido depois; garantias já geradas não mudam. Um ajuste na hora vale só para aquele item.
- **Cliente opcional na venda, obrigatório quando há garantia.** Sem cliente não há como lembrar nem consultar. Película e acessório (prazo 0) continuam sem cadastro.
- **Consulta pública sem vazar dados.** Só devolve item, vencimento e status; erro de código e erro de dígitos têm a mesma resposta; 20 tentativas por endereço a cada 15 minutos (em memória; com mais de uma instância, mover para o banco).
- **Lembrete simulado primeiro.** O painel monta o link `wa.me` com a mensagem e a loja envia por clique. A API oficial do WhatsApp (Meta) exige modelo aprovado e token, então ficou como evolução.
- **Painel em uma página com abas e camada de dados trocável.** `site/src/lib/dados.ts` escolhe entre a API real e a demonstração em memória, com a mesma interface.
- **Hero sem fotos.** O celular desmontado é CSS 3D + GSAP (`transform`, rolagem com `scrub`); com `prefers-reduced-motion` nada é animado.

## Deploy

Plano grátis para começar:

1. **Banco:** [Neon](https://neon.tech) (PostgreSQL). Copie a URL JDBC.
2. **API:** [Render](https://render.com) com o `render.yaml` deste repositório (usa `api/Dockerfile`). Defina `DB_URL`, `DB_USER`, `DB_PASSWORD`, `PAINEL_USUARIO`, `PAINEL_SENHA` (`{bcrypt}...`) e `CORS_ORIGENS` (endereço do site).
3. **Site:** [Vercel](https://vercel.com), pasta `site/`, com `NEXT_PUBLIC_API_URL` apontando para a API.

O Flyway cria as tabelas na primeira subida. O plano grátis do Render "dorme" depois de um tempo sem uso: a primeira chamada demora.

## Pendências (precisam do dono da loja)

- **Prazos reais de garantia** (os valores atuais são exemplos: reparo 90 dias, celular 12 meses, caixinha e relógio 6 meses, película sem garantia).
- Endereço, cidade e horário de atendimento (o site ainda não mostra).
- Fotos reais dos produtos (hoje há ícones por categoria) e do atendimento.
- WhatsApp Business oficial e modelo de mensagem aprovado, se quiserem o envio automático.
- Senha do painel (trocar a de exemplo por `{bcrypt}`) e domínio.
- Endereço público do site (`SITE_URL`): é o que vai nos links que o cliente recebe (orçamento, rastreio, recibo).
- Provedor de pagamento online e de nota de serviço (e certificado da empresa), para sair do modo simulado.
