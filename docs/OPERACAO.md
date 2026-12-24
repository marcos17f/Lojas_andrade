# Operação

## 1. Pré-requisitos

| Ferramenta | Versão |
|---|---|
| Java (JDK) | 21 |
| Maven | 3.9+ |
| Node.js | 20+ |
| Docker | Para o PostgreSQL local |

## 2. Rodar localmente

### 2.1 Banco

```bash
docker run -d --name la-db -e POSTGRES_DB=lojasandrade -e POSTGRES_USER=lojasandrade \
  -e POSTGRES_PASSWORD=lojasandrade -p 5433:5432 postgres:16
```

A porta 5433 evita conflito com outro Postgres na máquina. Na primeira subida da API, o Flyway cria todas as tabelas.

### 2.2 API

```bash
cd api
DB_URL=jdbc:postgresql://localhost:5433/lojasandrade \
PAINEL_SENHA={noop}dev PORT=8081 CORS_ORIGENS=http://localhost:3480 \
mvn spring-boot:run
```

**Segredos locais.** Para não digitar segredos (chave da Evolution, da IA etc.), crie um script `api/*.local.sh` que exporta as variáveis e roda o `mvn`. O padrão `*.local.sh` já está no `.gitignore`, então esse arquivo **nunca vai para o Git**.

> **Antivírus que inspeciona HTTPS** (ex.: Avast). Se as chamadas para a Evolution ou para a IA falharem com erro de certificado, faça o Java confiar nos certificados do Windows:
> `mvn spring-boot:run -Dspring-boot.run.jvmArguments="-Djavax.net.ssl.trustStoreType=Windows-ROOT"`

### 2.3 Site

```bash
cd site
npm install
NEXT_PUBLIC_API_URL=http://localhost:8081 npm run dev   # http://localhost:3480
```

Sem `NEXT_PUBLIC_API_URL`, o site roda em **modo demonstração**, com dados em memória e qualquer login.

O login é `PAINEL_USUARIO` (padrão `loja`) com a senha de `PAINEL_SENHA` (`dev` no exemplo acima). Os funcionários são criados na tela Equipe.

## 3. Variáveis de ambiente

### API — essenciais

| Variável | Padrão | Uso |
|---|---|---|
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | `jdbc:postgresql://localhost:5432/lojasandrade`, `lojasandrade`, `lojasandrade` | Banco |
| `PAINEL_USUARIO` | `loja` | Login do dono |
| `PAINEL_SENHA` | **obrigatória** | Senha do dono. Em produção use `{bcrypt}<hash>`; localmente, `{noop}dev`. **A API não sobe sem ela** |
| `CORS_ORIGENS` | `http://localhost:3000` | Endereço(s) do site, separados por vírgula |
| `SITE_URL` | `http://localhost:3000` | Endereço público que vai nos links do cliente (OS, proposta, recibo) |
| `PORT` | `8080` | Porta da API |
| `FORWARD_HEADERS_STRATEGY` | `native` | Atrás de proxy (Render), para pegar o IP real nos limites por IP |

### API — WhatsApp

| Variável | Uso | Sem ela |
|---|---|---|
| `EVOLUTION_URL`, `EVOLUTION_API_KEY`, `EVOLUTION_INSTANCIA` | Envio pela Evolution API (QR code). Se `EVOLUTION_URL` estiver definida, a Evolution é usada no lugar da Meta | Usa a Meta ou o envio simulado |
| `EVOLUTION_WEBHOOK_TOKEN` | Token que a Evolution manda na URL do webhook | Webhook da Evolution recusado |
| `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | Envio pela Meta Cloud API | Envio simulado (só fica registrado) |
| `WHATSAPP_APP_SECRET` | Conferir a assinatura do webhook da Meta | Webhook da Meta recusa tudo |
| `WHATSAPP_VERIFY_TOKEN` | Verificação do webhook na Meta | Verificação falha |
| `WHATSAPP_API_BASE` | Versão da Graph API | `https://graph.facebook.com/v21.0` |

**Webhook da Evolution.** Na instância, cadastre o evento `MESSAGES_UPSERT` apontando para:
`{URL pública da API}/api/whatsapp/evolution?token={EVOLUTION_WEBHOOK_TOKEN}`

### API — agente de IA e follow-ups

| Variável | Padrão | Uso |
|---|---|---|
| `AGENTE_PROVEDOR` | `claude` | `claude` ou `gemini` |
| `ANTHROPIC_API_KEY` / `GEMINI_API_KEY` | — | Sem chave, a agente usa o modelo simulado (palavras-chave e textos padrão) |
| `AGENTE_MODELO` / `AGENTE_GEMINI_MODELO` | `claude-haiku-5-5` / `gemini-3.5-flash-lite` | Modelo usado |
| `AGENTE_DEBOUNCE_MS`, `AGENTE_ATRASO_BALAO_MS` | `5000`, `900` | Espera antes de responder e pausa entre balões |
| `AGENTE_TRANSCRICAO_API_KEY`, `AGENTE_TRANSCRICAO_URL`, `AGENTE_TRANSCRICAO_MODELO` | —, `https://api.openai.com`, `whisper-1` | Transcrição de áudio. Sem chave, o áudio vai para a equipe |
| `AGENTE_LINK_AVALIACAO` | — | Link do Google para o pós-venda pedir avaliação |
| `FOLLOWUP_CRON` | `0/30 * * * * *` | Frequência do executor de mensagens programadas |
| `FOLLOWUP_POS_VENDA_DIAS` | `3` | Dias até o pós-venda |

### Site

| Variável | Uso |
|---|---|
| `NEXT_PUBLIC_API_URL` | Endereço da API. Vazio = modo demonstração |
| `API_URL` | Destino do proxy `app/api/[...path]` no servidor (se diferente do público) |

## 4. Testes

```bash
cd api  && mvn test               # 221 testes; H2 em memória, não precisa de banco nem de rede
cd site && npm run lint           # TypeScript
cd site && npx playwright test    # E2E em modo demonstração (1440 px e 390 px)
```

- **API:** testes de integração com MockMvc por módulo (`*ApiTest`) e testes de unidade das regras: `RoteiroTest` (38 cenários de conversa), `EstoqueBuscaTest`, `GarantiaServiceTest`, `FollowupIntegracaoTest`, `OrdemCicloTest`, `DisparoTest` e outros.
- **Testes que chamam a IA de verdade** (`ClaudeRealTest`, `ConversaIaRealTest`): ficam **desligados** sem a chave em `.chave-anthropic.local` (fora do Git). Custam dinheiro.
- **Antes de cada commit:** `mvn test` verde e `npm run lint` sem erros.

## 5. Deploy

Arranjo recomendado para começar (plano grátis ou barato):

| Peça | Serviço | Observação |
|---|---|---|
| Banco | [Neon](https://neon.tech) (PostgreSQL) | Copie a URL JDBC (`jdbc:postgresql://…?sslmode=require`) |
| API | [Render](https://render.com) com o `render.yaml` (usa `api/Dockerfile`) | Health check em `/api/saude`. O plano grátis "dorme": a primeira chamada demora e **os follow-ups param enquanto dorme**. Para a agente 24 h, use o plano pago |
| Site | [Vercel](https://vercel.com), pasta `site/` | `NEXT_PUBLIC_API_URL` apontando para a API |

**Na API, defina pelo menos:**
- `DB_URL`, `DB_USER`, `DB_PASSWORD`
- `PAINEL_USUARIO` e `PAINEL_SENHA` (`{bcrypt}`)
- `CORS_ORIGENS` e `SITE_URL` (o domínio do site)
- As variáveis do WhatsApp e da IA

O `render.yaml` lista só as essenciais; as do WhatsApp e da IA se adicionam no painel do Render.

**Gerar o hash bcrypt da senha:**
```bash
htpasswd -bnBC 10 "" 'SENHA_FORTE' | tr -d ':\n' | sed 's/^\$2y/\$2a/'   # use como {bcrypt}<resultado>
```

**Checklist da primeira subida:**
1. A API sobe e o Flyway aplica as migrações. Confira: `GET /api/saude` responde 200.
2. O login no painel funciona e o cookie é gravado no domínio do site.
3. O webhook da Evolution aponta para a URL pública e o QR code é lido em Integrações.
4. Mande uma mensagem de teste e veja a conversa aparecer no CRM.
5. Abra um link público (`/os/...`) no celular, fora da rede da loja.

## 6. Backup e restauração

```bash
# backup (rodar todo dia; guardar fora da máquina)
docker exec la-db pg_dump -U lojasandrade -Fc lojasandrade > backup_$(date +%F).dump

# restaurar num banco vazio
docker exec -i la-db pg_restore -U lojasandrade -d lojasandrade --clean --if-exists < backup_AAAA-MM-DD.dump
```

No Neon, use também o histórico de restauração do próprio serviço. **O backup tem dados pessoais:** guarde-o com acesso restrito e nunca no Git.

## 7. Importação de dados do sistema antigo (Hiper)

Em 22/12/2026, os dados da Lojas Andrade vieram de planilhas exportadas do Hiper. A importação foi feita direto no banco, numa transação única com trava contra repetição, depois de um `pg_dump` de segurança.

| Origem | Destino | Regra |
|---|---|---|
| Clientes (1.977) | `cliente` (tipo CLIENTE) | Nome, WhatsApp (só dígitos), cidade, data de cadastro do Hiper. **Consentimento = não.** CPF, e-mail e inscrição estadual descartados. A observação guarda o código do Hiper e os avisos ("sem telefone", "telefone repetido") |
| Fornecedores (4) | `cliente` (tipo FORNECEDOR) | Com CNPJ |
| Produtos (268 + chips + xerox) | `produto` | Preço do Hiper. Custo da planilha de mais vendidos (77 produtos). Novas categorias: Cabo, Capinha, Carregador, Fone de ouvido |
| Estoque | `estoque_unidade` | Só 4 produtos com quantidade confiável. Os negativos (vendidos sem entrada) e os de cerca de 500 unidades (lançamento de teste) ficaram **sem linha**, ou seja, "a confirmar" |
| Serviços (16) | `servico` | Preço base único do Hiper (varia por modelo: confirmar com a loja). "Venda de celular" ficou de fora |
| Equipe | — | Não importada. Precisa de login e senha, cadastrar na tela Equipe |
| Vendas de 90 dias | — | Não importadas. A planilha só traz totais, e criar vendas falsas distorceria o caixa |

Os 104 produtos de exemplo anteriores ficaram **inativos**, não foram apagados. Para outra loja vinda do Hiper, siga o mesmo roteiro:
1. Faça backup.
2. Gere o SQL a partir das planilhas e rode numa única transação.
3. Confira as contagens.
4. Apague o SQL gerado, porque ele tem dados pessoais.

## 8. Solução de problemas

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| `Port 8081 was already in use` | Uma API anterior ainda está rodando | No PowerShell: `Stop-Process -Id (Get-NetTCPConnection -LocalPort 8081 -State Listen).OwningProcess` |
| A API não sobe: `PAINEL_SENHA` | Variável obrigatória ausente | Defina `PAINEL_SENHA` |
| A API e o site caem sozinhos | Pouca memória na máquina | Feche contêineres e programas que não estiver usando. A API usa cerca de 500 MB e o `next dev` cerca de 1 GB |
| Erro de certificado nas chamadas HTTPS | Antivírus inspecionando HTTPS | `-Djavax.net.ssl.trustStoreType=Windows-ROOT` (seção 2.2) |
| A agente não responde | Modo "desligada", WhatsApp desconectado ou webhook errado | Automações (modo), Integrações (QR) e URL e token do webhook |
| A agente responde "não tenho confirmado" | O produto tem estoque **0** cadastrado | Lance a entrada em Estoque, ou remova a linha para ficar "a confirmar" |
| Link do cliente aponta para `localhost` | `SITE_URL` não definida | Defina `SITE_URL` com o domínio público |
| Login bloqueado (429) | 10 senhas erradas do mesmo IP | Aguarde 15 min |

## 9. Pendências que dependem da loja

- Cadastrar a equipe (Lucas, técnico, atendentes) com papéis.
- Acertar o estoque real em Estoque. Hoje quase tudo está "a confirmar".
- Preencher a **tabela de preços por modelo** antes de ligar o orçamento direto da agente.
- Confirmar os prazos de garantia por categoria.
- Reconectar o WhatsApp (QR code) e trocar a chave da Evolution.
- Link do Google para avaliação (`AGENTE_LINK_AVALIACAO`).
- Domínio e deploy público (necessário para os links do cliente funcionarem fora da loja).
- Provedor de pagamento online e de NFS-e (e certificado digital), para sair do modo simulado.
- Cadastrar a segunda loja (Andrade Cell), se ela for usar o sistema.
