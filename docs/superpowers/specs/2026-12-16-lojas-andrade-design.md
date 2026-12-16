# Lojas Andrade — site e painel (design)

Data: 16/12/2026

## Objetivo
Site público e painel para a **Lojas Andrade** (assistência técnica de celulares e eletrônicos, venda de películas, acessórios, celulares, caixinhas de som e relógios; Instagram `@lojas_andrade`, WhatsApp 55 89 98137-9610). Mesmo estilo do Sistema-PetShop, trocando "lembrete de vacina" por **lembrete de garantia**.

Sucesso: a loja registra um serviço ou venda com garantia e o sistema avisa o cliente pelo WhatsApp antes de a garantia vencer, sem ninguém anotar.

## Premissas (a confirmar com o dono)
- Películas são o carro-chefe: venda rápida, valor baixo, sem cadastro de cliente.
- Prazos de garantia são exemplos iniciais e **editáveis no painel**.
- Endereço, horário, fotos reais e número oficial do WhatsApp Business ainda não foram fornecidos.

## Escopo da v1
Núcleo: clientes e aparelhos, ordens de serviço, vendas com garantia, lembrete de garantia.
Mais: financeiro, catálogo no site com "Pedir no WhatsApp", consulta pública de garantia.
Fora da v1: campanhas de WhatsApp, estoque com quantidade, nota fiscal.

## Arquitetura
Repositório novo com `site/` (Next.js: site público e painel) e `api/` (Spring Boot, Java 21, PostgreSQL, Flyway). Reaproveita do Sistema-PetShop o que não depende do domínio: login e segurança, loja, WhatsApp, lembretes, financeiro, agendador. O domínio é reescrito (pet → aparelho, vacina → garantia, agendamento → ordem de serviço e venda).

## Dados
- **Cliente**: nome, WhatsApp, consentimento LGPD.
- **Aparelho**: marca, modelo, IMEI opcional, cliente.
- **Categoria**: nome e prazo de garantia padrão em dias (0 = sem garantia), editável.
- **Produto**: nome, categoria, preço, foto, ativo, publicado no site.
- **Ordem de serviço**: aparelho, defeito, status (recebido, orçamento, aprovado, pronto, entregue), itens de serviço e peça, valor.
- **Venda**: itens, forma de pagamento; cliente opcional.
- **Garantia**: gerada na entrega da OS ou na venda; início, fim = início + prazo da categoria (ajustável na hora), código público, status calculado (vigente, vencendo, vencida).
- **Lembrete enviado**: garantia, data, canal; impede repetição.
- **Lançamento financeiro**: entrada ou saída, ligado à OS ou venda.

## Regra central: lembrete de garantia
Agendador diário lista garantias que vencem em N dias (padrão 15, editável). Envio simulado (abrir no WhatsApp por clique) ou oficial (API do WhatsApp), como no PetShop. Cada envio é registrado.

## Painel
Início do dia (garantias vencendo, OS pendentes), clientes e aparelhos, ordens de serviço, venda rápida, produtos, garantias, financeiro, configurações (prazos, dias de aviso, WhatsApp, dados da loja). Modo demonstração sem API, com dados de exemplo.

## Site público
Hero de rolagem em GSAP diferente dos outros sites, catálogo (películas em destaque), serviços, consulta de garantia. A consulta exige código + 4 últimos dígitos do telefone, com limite de tentativas por endereço. Azul da logo, fundo claro, mobile primeiro, `prefers-reduced-motion` respeitado.

## Segurança e LGPD
Autenticação do painel como no PetShop; senha em bcrypt; limite de login e de corpo; consulta pública sem expor dados além do status da garantia; mensagens de WhatsApp guardadas por 90 dias; consentimento registrado.

## Testes
- API: `mvn test` (H2) — cálculo de vencimento, ajuste de prazo, lembretes sem repetição, trava e limite da consulta pública.
- Painel e consulta: Playwright.
- README com testes, decisões de arquitetura e deploy.

## Deploy
Vercel (site), Render (API), Neon (banco).
