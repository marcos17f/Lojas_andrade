# Lojas Andrade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Site público e painel da Lojas Andrade, com lembrete de garantia por WhatsApp no lugar do lembrete de vacina do Sistema-PetShop.

**Architecture:** Repositório novo com `api/` (Spring Boot 3.5, Java 21, PostgreSQL, Flyway) e `site/` (Next.js 15, Tailwind 4, GSAP). Infraestrutura sem relação com o domínio (segurança, loja, WhatsApp, agendador, financeiro, limite por endereço) é copiada de `..\Sistema-PetShop` e adaptada; o domínio é novo.

**Tech Stack:** Java 21, Spring Boot 3.5 (web, data-jpa, validation, security, actuator), Flyway, PostgreSQL, H2 nos testes, Next.js 15.5, React 19, Tailwind 4, GSAP + `@gsap/react`, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-16-lojas-andrade-design.md`

## Global Constraints

- Pacote Java: `br.com.marcoslab.lojasandrade`; artefato `lojasandrade-api`.
- Interface, mensagens, README e specs em português do Brasil. Nunca mencionar Claude/Anthropic em commits ou arquivos.
- WhatsApp da loja: `5589981379610`. Cor da marca: azul da logo; fundo claro.
- Prazo de garantia vem da **categoria**, em dias; `0` = sem garantia. Padrão de aviso: **15 dias** antes do vencimento, editável.
- Consulta pública exige **código + 4 últimos dígitos do telefone** e tem limite de tentativas por endereço; só devolve o status da garantia.
- Cliente é **opcional** na venda.
- Mobile primeiro; `prefers-reduced-motion` respeitado; animações só em `transform`/`opacity`.
- Hero em GSAP diferente dos heros dos outros sites (não repetir formato).
- Commit por tarefa, sem `--no-verify`.

## Review Focus

- Venda de película sem cliente e sem garantia: deve registrar e entrar no financeiro sem erro (Task 6).
- Garantia com prazo 0 na categoria: não pode gerar garantia nem lembrete (Task 5/7).
- Ajuste manual do prazo numa venda não pode alterar o prazo padrão da categoria (Task 7).
- Código de garantia errado ou 4 dígitos errados: mesma resposta genérica, sem revelar se o código existe (Task 9).
- Cliente sem WhatsApp cadastrado: lembrete aparece no painel como "sem telefone", sem quebrar o agendador (Task 8).

---

## File Structure

```
lojas-andrade/
├── api/src/main/java/br/com/marcoslab/lojasandrade/
│   ├── config/      (copiado do PetShop: SegurancaConfig, Tokens, LimiteDeLogin, LimiteDeCorpo)
│   ├── erro/        (copiado: Erros)
│   ├── auditoria/   (copiado)
│   ├── loja/        (copiado: Loja, ConfigLoja, LojaService/Controller)
│   ├── garantia/    Categoria, Garantia, GarantiaService, GarantiaController, ConsultaPublicaController
│   ├── cliente/     Cliente, Aparelho, ClienteService, ClienteController
│   ├── produto/     Produto, ProdutoService, CatalogoController
│   ├── ordem/       OrdemServico, ItemOrdem, OrdemService, OrdemController
│   ├── venda/       Venda, ItemVenda, VendaService, VendaController
│   ├── lembrete/    LembreteGarantiaService, LembreteAgendador, LembreteController
│   ├── financeiro/  (copiado e adaptado)
│   └── whatsapp/    (copiado)
├── api/src/main/resources/db/migration/   V1__schema.sql …
├── api/src/test/java/br/com/marcoslab/lojasandrade/
└── site/src/{app,components,lib}/   página pública, /consulta, /painel/*, demo.ts
```

---

### Task 1: Esqueleto da API e segurança

**Files:**
- Create: `api/pom.xml`, `api/src/main/resources/application.yml`, `api/src/main/java/br/com/marcoslab/lojasandrade/LojasAndradeApiApplication.java`
- Copy+adapt (renomear pacote): `config/*`, `erro/Erros.java`, `auditoria/*`, `loja/*` de `Sistema-PetShop/api`
- Create: `db/migration/V1__base.sql` (usuários, loja, auditoria, configuração)
- Test: `LojasAndradeApiTest`, `SenhaBcryptTest`, `config/LimiteDeLoginTest` (portados)

**Interfaces:**
- Produces: contexto Spring que sobe com H2; rotas `/api/**` protegidas por login; `/api/publico/**` livre.

- [ ] **Step 1:** Portar `PetshopApiTest` como `LojasAndradeApiTest`: `contextLoads` e `GET /api/saude` retorna 200 sem login; `GET /api/clientes` sem login retorna 401.
- [ ] **Step 2:** Rodar `cd api && mvn test -Dtest=LojasAndradeApiTest`. Esperado: FAIL (projeto não existe).
- [ ] **Step 3:** Criar o `pom.xml` com as dependências do PetShop e copiar/renomear os pacotes listados; remover referências a pet, tutor e vacina.
- [ ] **Step 4:** Rodar `mvn test`. Esperado: PASS nos três testes portados.
- [ ] **Step 5:** `git add -A && git commit -m "feat(api): esqueleto, segurança e loja"`

### Task 2: Categorias e prazos de garantia

**Files:**
- Create: `V2__categorias.sql`, `garantia/Categoria.java`, `CategoriaRepository`, `CategoriaController`
- Test: `CategoriaApiTest`

**Interfaces:**
- Produces: `record CategoriaDto(Long id, String nome, int garantiaDias)`; `GET/POST/PUT /api/categorias`. Seed: Reparo 90, Celular 365, Caixinha de som 180, Relógio 180, Película 0, Acessório 0.

- [ ] **Step 1:** Testes: `listaCategoriasPadrao` (6 itens, Película com `garantiaDias == 0`); `editaPrazo` (PUT altera Reparo para 120 e o GET reflete); `rejeitaPrazoNegativo` (400).
- [ ] **Step 2:** Rodar os testes. Esperado: FAIL.
- [ ] **Step 3:** Entidade, migration com seed e controller com `@Min(0)` no prazo.
- [ ] **Step 4:** Rodar. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(api): categorias com prazo de garantia editável`.

### Task 3: Clientes e aparelhos

**Files:**
- Create: `V3__clientes.sql`, `cliente/Cliente.java`, `Aparelho.java`, repositórios, `ClienteService`, `ClienteController`
- Test: `ClienteApiTest`

**Interfaces:**
- Produces: `POST /api/clientes {nome, whatsapp?, consentimento}`, `POST /api/clientes/{id}/aparelhos {marca, modelo, imei?}`; `GET /api/clientes?q=` busca por nome ou telefone. Telefone normalizado só com dígitos.

- [ ] **Step 1:** Testes: `criaClienteComAparelho`; `buscaPorTelefoneIgnoraMascara` ("(89) 98137-9610" acha "89981379610"); `clienteSemWhatsappEPermitido`.
- [ ] **Step 2:** Rodar. Esperado: FAIL.
- [ ] **Step 3:** Implementar; `normalizarTelefone(String): String` em `ClienteService`.
- [ ] **Step 4:** Rodar. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(api): clientes e aparelhos`.

### Task 4: Produtos e catálogo público

**Files:**
- Create: `V4__produtos.sql`, `produto/Produto.java`, `ProdutoService`, `ProdutoController` (painel), `CatalogoController` (`GET /api/publico/catalogo`)
- Test: `CatalogoApiTest`

**Interfaces:**
- Produces: `record ProdutoDto(Long id, String nome, Long categoriaId, BigDecimal preco, String fotoUrl, boolean ativo, boolean publicado)`; o catálogo público devolve só `ativo && publicado`, sem login.

- [ ] **Step 1:** Testes: `catalogoSoMostraPublicados`; `catalogoSemLoginRetorna200`; `produtoInativoSome`.
- [ ] **Step 2:** Rodar. Esperado: FAIL. **Step 3:** Implementar. **Step 4:** Rodar. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(api): produtos e catálogo público`.

### Task 5: Garantia (cálculo, ajuste e status)

**Files:**
- Create: `V5__garantias.sql`, `garantia/Garantia.java`, `GarantiaRepository`, `GarantiaService`
- Test: `GarantiaServiceTest` (unitário, sem Spring)

**Interfaces:**
- Produces: `Garantia gerar(OrigemGarantia origem, Long origemId, Categoria categoria, LocalDate inicio, Integer diasAjustados)` retorna `null` quando o prazo efetivo é 0; `StatusGarantia status(Garantia g, LocalDate hoje, int diasAviso)` retorna `VIGENTE`, `VENCENDO` (faltam ≤ `diasAviso`) ou `VENCIDA`; código público de 8 caracteres, sem caracteres ambíguos.

- [ ] **Step 1:** Testes: `prazoVemDaCategoria` (início 2026-12-16, 90 dias → fim 2027-03-16); `ajusteNaoAlteraCategoria`; `prazoZeroNaoGeraGarantia`; `statusVencendoNosUltimos15Dias`; `venceNoUltimoDiaAindaVigente` (hoje == fim → `VENCENDO`, hoje == fim+1 → `VENCIDA`); `codigosSaoUnicos` (1000 gerados, sem repetição).
- [ ] **Step 2:** Rodar `mvn test -Dtest=GarantiaServiceTest`. Esperado: FAIL.
- [ ] **Step 3:** Implementar; o fim é `inicio.plusDays(dias)`.
- [ ] **Step 4:** Rodar. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(api): cálculo de garantia`.

### Task 6: Venda rápida

**Files:**
- Create: `V6__vendas.sql`, `venda/Venda.java`, `ItemVenda.java`, `VendaService`, `VendaController`
- Test: `VendaApiTest`

**Interfaces:**
- Consumes: `GarantiaService.gerar`, `ProdutoRepository`.
- Produces: `POST /api/vendas {clienteId?, formaPagamento, itens:[{produtoId, qtd, diasGarantia?}]}` → `{id, total, garantias:[{codigo, fim}]}`.

- [ ] **Step 1:** Testes: `peliculaSemClienteRegistraSemGarantia` (201, `garantias` vazio); `celularGeraGarantiaDe365Dias`; `ajusteDeDiasValeSoNaquelaVenda`; `quantidadeZeroRetorna400`; `garantiaComClienteInexistente404`.
- [ ] **Step 2:** Rodar. Esperado: FAIL. **Step 3:** Implementar. **Step 4:** Rodar. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(api): venda rápida com garantia`.

### Task 7: Ordem de serviço

**Files:**
- Create: `V7__ordens.sql`, `ordem/OrdemServico.java`, `ItemOrdem.java`, `OrdemService`, `OrdemController`
- Test: `OrdemApiTest`

**Interfaces:**
- Produces: `POST /api/ordens {clienteId, aparelhoId, defeito}`; `PUT /api/ordens/{id}/status {status}` com `RECEBIDO → ORCAMENTO → APROVADO → PRONTO → ENTREGUE`; `POST /api/ordens/{id}/itens {descricao, categoriaId, valor, diasGarantia?}`. Ao ir para `ENTREGUE`, gera uma garantia por item cuja categoria tenha prazo > 0, com início na data de entrega.

- [ ] **Step 1:** Testes: `entregaGeraGarantiaDoItem`; `statusForaDeOrdemRetorna409`; `itemSemGarantiaNaoGeraNada`; `ordemEntregueNaoPodeMudarItens`.
- [ ] **Step 2:** Rodar. Esperado: FAIL. **Step 3:** Implementar. **Step 4:** Rodar. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(api): ordens de serviço`.

### Task 8: Lembrete de garantia

**Files:**
- Create: `V8__lembretes_garantia.sql`, `lembrete/LembreteGarantiaService`, `LembreteAgendador`, `LembreteController`; copiar `whatsapp/*` do PetShop
- Test: `LembreteGarantiaTest`

**Interfaces:**
- Produces: `List<LembreteDto> listar(LocalDate hoje)` retorna garantias com `fim - hoje ≤ diasAviso` e sem registro em `lembrete_enviado`; `marcarEnviado(Long garantiaId, Canal canal)`; `GET /api/lembretes`, `POST /api/lembretes/enviados`. O agendador roda às 18h e só envia em modo oficial; texto: "Olá, {nome}! A garantia do seu {item} vence em {dd/MM}. Qualquer problema, é só chamar a Lojas Andrade."

- [ ] **Step 1:** Testes: `listaGarantiaVencendoEm15Dias`; `naoRepeteDepoisDeEnviado`; `garantiaVencidaNaoEntra`; `clienteSemWhatsappApareceComoSemTelefone`; `diasDeAvisoEditavelMudaALista`.
- [ ] **Step 2:** Rodar. Esperado: FAIL. **Step 3:** Implementar. **Step 4:** Rodar. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(api): lembrete de garantia`.

### Task 9: Consulta pública de garantia

**Files:**
- Create: `garantia/ConsultaPublicaController`; copiar `online/LimitePorEndereco` do PetShop
- Test: `ConsultaPublicaApiTest`, `LimitePorEnderecoTest` (portado)

**Interfaces:**
- Produces: `POST /api/publico/garantia {codigo, ultimos4}` → `{item, fim, status}` ou 404 genérico `{erro: "Garantia não encontrada"}`; resposta 429 após exceder o limite por endereço.

- [ ] **Step 1:** Testes: `codigoEDigitosCertosRetornamStatus`; `digitosErradosRetornam404Generico`; `codigoInexistenteRetornaMesma404` (mesmo corpo do caso anterior); `excedeLimiteRetorna429`; `respostaNaoTrazNomeNemTelefone`.
- [ ] **Step 2:** Rodar. Esperado: FAIL. **Step 3:** Implementar. **Step 4:** Rodar. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(api): consulta pública de garantia`.

### Task 10: Financeiro

**Files:**
- Copy+adapt: `financeiro/*`, `V9__financeiro.sql`
- Modify: `VendaService`, `OrdemService` (criar lançamento de entrada)
- Test: `FinanceiroApiTest` (portado)

**Interfaces:**
- Produces: lançamento de entrada criado na venda e na entrega da OS; `GET /api/financeiro/resumo?mes=2026-12` com entradas, saídas e saldo.

- [ ] **Step 1:** Testes: `vendaCriaEntrada`; `entregaDeOrdemCriaEntrada`; `resumoDoMesSomaCerto`; `peliculaSemClienteEntraNoFinanceiro`.
- [ ] **Step 2:** Rodar. Esperado: FAIL. **Step 3:** Implementar. **Step 4:** Rodar `mvn test`. Esperado: todos PASS.
- [ ] **Step 5:** Commit `feat(api): financeiro`.

### Task 11: Site público

**Files:**
- Create: `site/` (Next.js 15, Tailwind 4, `gsap`, `@gsap/react`), `src/app/{layout,page,globals.css}`, `src/app/consulta/page.tsx`, `src/components/{Hero,Catalogo,Servicos,ConsultaGarantia,Nav}.tsx`, `src/lib/{api,loja}.ts`
- Test: `site/e2e/publico.spec.ts` (Playwright)

**Interfaces:**
- Consumes: `GET /api/publico/catalogo`, `POST /api/publico/garantia`.
- Produces: rotas `/` e `/consulta`.

- [ ] **Step 1:** Testes Playwright: home mostra "Lojas Andrade" e o botão de WhatsApp com `wa.me/5589981379610`; catálogo lista produtos e o botão "Pedir no WhatsApp" abre o link com o nome do produto; `/consulta` com dados errados mostra "Garantia não encontrada"; viewport 390px sem rolagem horizontal.
- [ ] **Step 2:** Rodar `npx playwright test e2e/publico.spec.ts`. Esperado: FAIL.
- [ ] **Step 3:** Construir o site: Nav (usar as skills de DockNav/GSAP), hero de rolagem em GSAP (formato escolhido na implementação e diferente dos heros dos outros sites, registrado em memória), catálogo com películas em destaque, serviços, consulta. Aplicar as skills `gsap-*`, `emil-design-eng`, `mobile-native`, `fix-layout-shift`.
- [ ] **Step 4:** Rodar os testes. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(site): site público e consulta de garantia`.

### Task 12: Painel

**Files:**
- Create: `site/src/app/painel/{page,clientes,ordens,vendas,produtos,garantias,lembretes,financeiro,configuracoes}/`, `src/app/login/page.tsx`, `src/lib/{api,tipos,demo}.ts`
- Test: `site/e2e/painel.spec.ts`

**Interfaces:**
- Consumes: todas as rotas `/api/**` das Tasks 2–10. `demo.ts` devolve os mesmos tipos com dados em memória quando `NEXT_PUBLIC_API_URL` está vazia.

- [ ] **Step 1:** Testes Playwright (modo demonstração): login entra; início do dia mostra "Garantias vencendo"; criar venda de película sem cliente aparece no financeiro; abrir "Lembretes" e clicar em "Abrir no WhatsApp" gera link `wa.me` com a mensagem de garantia; configurações permitem editar o prazo da categoria Reparo.
- [ ] **Step 2:** Rodar. Esperado: FAIL. **Step 3:** Implementar as telas reaproveitando `Ui.tsx`, `api.ts` e `datas.ts` do PetShop. **Step 4:** Rodar. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(site): painel da loja`.

### Task 13: Entrega (README, deploy e conferência)

**Files:**
- Create: `README.md`, `render.yaml`, `api/Dockerfile`, `.env.example`, `.gitignore` (inclui `.claude/`, `.specify/`)

- [ ] **Step 1:** README com visão geral, como rodar (modo demonstração e com API), **Testes**, **Decisões de arquitetura**, **Deploy** (Vercel, Render, Neon) e **Pendências** (prazos reais, endereço, horário, fotos, WhatsApp oficial).
- [ ] **Step 2:** Rodar `cd api && mvn test`, `cd site && npm run build && npx playwright test`. Esperado: tudo PASS.
- [ ] **Step 3:** Conferir no Chrome (390px e 1440px) o site e o painel; rodar `fix-layout-shift` e `break-ui` no painel.
- [ ] **Step 4:** Commit `docs: README, deploy e pendências`. Criar repositório no GitHub e dar push **somente após o Marcos confirmar**.
