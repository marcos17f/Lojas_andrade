import { expect, test, type Page } from "@playwright/test";

async function entrar(page: Page) {
  await page.goto("/painel");
  await page.getByLabel("Usuário").fill("dono");
  await page.getByLabel("Senha").fill("demo");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("button", { name: "Nova coluna" })).toBeVisible();
}

/** No celular o menu é uma gaveta. */
async function abrirMenu(page: Page) {
  const menu = page.getByRole("button", { name: "Abrir menu" });
  if (await menu.isVisible()) await menu.click();
}

const nav = (page: Page) => page.getByRole("navigation", { name: "Menu do painel" });
const coluna = (page: Page, nome: string) => page.getByRole("region", { name: nome, exact: true });
const card = (page: Page, nome: string) => page.getByLabel(`Card de ${nome}`);

// ---------- barra lateral ----------

test("a barra tem as seções e itens na ordem da referência e marca o que ainda não existe", async ({ page }) => {
  await entrar(page);
  await abrirMenu(page);
  const itens = (await nav(page).getByRole("button").allInnerTexts()).map((t) => t.replace(/em breve/i, "").trim().toLowerCase());
  const ordem = ["atendimentos", "kanban", "contatos", "agendamentos", "respostas rápidas", "tarefas", "metas", "tags", "chat interno"];
  ordem.forEach((n, i) => expect(itens[i]).toBe(n));
  for (const secao of ["loja", "indicadores", "marketing"]) expect(itens).toContain(secao);
  await expect(nav(page).getByRole("button", { name: /Compras/ })).toBeDisabled();
  await expect(nav(page).getByRole("button", { name: /Kanban/ })).toHaveAttribute("aria-current", "page");
});

test("seção recolhe e expande e o estado fica salvo depois de recarregar", async ({ page }) => {
  await entrar(page);
  await abrirMenu(page);
  const loja = nav(page).getByRole("button", { name: "Loja", exact: true });
  await expect(nav(page).getByRole("button", { name: /Ordens de Serviço/ })).toBeVisible();
  await loja.click();
  await expect(nav(page).getByRole("button", { name: /Ordens de Serviço/ })).toBeHidden();
  await loja.click();
  await expect(nav(page).getByRole("button", { name: /Ordens de Serviço/ })).toBeVisible();

  await loja.click(); // deixa recolhida
  await page.reload();
  await page.getByLabel("Usuário").fill("dono");
  await page.getByLabel("Senha").fill("demo");
  await page.getByRole("button", { name: "Entrar" }).click();
  await abrirMenu(page);
  await expect(nav(page).getByRole("button", { name: /Ordens de Serviço/ })).toBeHidden();
});

test("botão < recolhe a barra para só ícones e volta", async ({ page, isMobile }) => {
  test.skip(!!isMobile, "no celular a barra é uma gaveta");
  await entrar(page);
  await page.getByRole("button", { name: "Recolher menu" }).click();
  await expect(page.getByRole("button", { name: "Expandir menu" })).toBeVisible();
  await expect(nav(page).getByRole("button", { name: /Kanban/ })).toHaveAttribute("title", "Kanban");
  await page.getByRole("button", { name: "Expandir menu" }).click();
  await expect(nav(page).getByText("Kanban")).toBeVisible();
});

test("o técnico só vê a bancada", async ({ page }) => {
  await entrar(page);
  await abrirMenu(page);
  await page.getByRole("button", { name: "Técnico", exact: true }).click();
  await expect(nav(page).getByRole("button", { name: /Ordens de Serviço/ })).toBeVisible();
  await expect(nav(page).getByRole("button", { name: /Kanban/ })).toHaveCount(0);
  await expect(nav(page).getByRole("button", { name: /Compras/ })).toHaveCount(0);
});

// ---------- Kanban ----------

test("o cabeçalho tem a saudação, as ações e a ordenação padrão", async ({ page }) => {
  await entrar(page);
  await expect(page.getByText(/Bem[- ]vindo [aà]/i)).toContainText("Lojas Andrade");
  for (const nome of ["Funis", "Nova coluna", "Novo card", "Usar um modelo", "Selecionar"]) await expect(page.getByRole("button", { name: nome })).toBeVisible();
  await expect(page.getByLabel("Ordenar")).toHaveValue("ultima");
});

test("a coluna mostra total e quantidade de negócios", async ({ page }) => {
  await entrar(page);
  const col = coluna(page, "Orçamento enviado");
  await expect(col).toContainText(/Total: R\$\s[\d.,]+/);
  await expect(col).toContainText(/\d+ negócios/);
});

test("o card mostra ticket, valor editável, atualizado há, etiquetas, resumo e os três botões", async ({ page }) => {
  await entrar(page);
  const c = card(page, "João Pereira");
  await expect(c).toContainText("Ticket nº");
  await expect(c).toContainText(/Atualizado há/);
  await expect(c).toContainText("Resumo da conversa:");
  await expect(c.getByText("Lead Quente")).toBeVisible();
  await expect(c.getByRole("button", { name: "Conversa" })).toBeVisible();
  await expect(c.getByRole("button", { name: "Detalhes" })).toBeVisible();
  await expect(c.getByRole("link", { name: /Ligar para/ })).toBeVisible();

  const p = card(page, "Pedro Lima");
  await p.getByRole("button", { name: "+ Valor" }).click();
  await p.getByLabel("Valor do negócio").fill("350");
  await p.getByLabel("Valor do negócio").press("Enter");
  await expect(p.getByText(/R\$\s350,00/)).toBeVisible();
  await expect(coluna(page, "Novo lead")).toContainText(/Total: R\$\s350,00/);
});

test("novo card: telefone curto é recusado e o card entra com valor", async ({ page }) => {
  await entrar(page);
  await page.getByRole("button", { name: "Novo card" }).click();
  const m = page.getByRole("dialog", { name: "Novo card" });
  await m.getByLabel("Nome do contato").fill("Cliente Teste");
  await m.getByLabel("WhatsApp com DDD").fill("123");
  await m.getByRole("button", { name: "Criar card" }).click();
  await expect(m.getByRole("alert").filter({ hasText: "telefone com DDD" })).toBeVisible();
  await m.getByLabel("WhatsApp com DDD").fill("(89) 98888-7777");
  await m.getByLabel("Valor (R$)").fill("99");
  await m.getByRole("button", { name: "Criar card" }).click();
  await expect(card(page, "Cliente Teste")).toBeVisible();
});

test("arrastar o card para outra coluna move, atualiza a contagem e registra o evento", async ({ page, isMobile }) => {
  test.skip(!!isMobile, "no celular o arrastar é um toque longo; mover pelo modo Selecionar é testado à parte");
  await entrar(page);
  const c = card(page, "Pedro Lima");
  const alvo = coluna(page, "Agendado");
  const antes = await alvo.getByText(/\d+ negócios/).innerText();
  await c.scrollIntoViewIfNeeded();
  const a = (await c.boundingBox())!;
  const b = (await alvo.boundingBox())!;
  await page.mouse.move(a.x + 60, a.y + 20);
  await page.mouse.down();
  await page.mouse.move(a.x + 80, a.y + 40, { steps: 4 });
  await page.mouse.move(b.x + b.width / 2, b.y + 200, { steps: 15 });
  await page.mouse.up();
  await expect(coluna(page, "Agendado").getByLabel("Card de Pedro Lima")).toBeVisible();
  expect(await coluna(page, "Agendado").getByText(/\d+ negócios/).innerText()).not.toBe(antes);

  await card(page, "Pedro Lima").getByRole("button", { name: "Conversa" }).click();
  await expect(page.getByRole("dialog").getByText(/Movido para a etapa Agendado/)).toBeVisible();
});

test("abrir a conversa apaga o ponto verde de mensagem nova", async ({ page }) => {
  await entrar(page);
  const c = card(page, "Pedro Lima");
  await expect(c.getByLabel("Mensagem nova")).toBeVisible();
  await c.getByRole("button", { name: "Conversa" }).click();
  await page.getByRole("button", { name: "Fechar conversa" }).click();
  await expect(card(page, "Pedro Lima").getByLabel("Mensagem nova")).toHaveCount(0);
});

test("a busca e o filtro de temperatura escondem os cards que não combinam", async ({ page }) => {
  await entrar(page);
  await page.getByLabel("Buscar lead, nome ou telefone").fill("luana");
  await expect(card(page, "Luana Prado")).toBeVisible();
  await expect(card(page, "Pedro Lima")).toHaveCount(0);
  await page.getByLabel("Buscar lead, nome ou telefone").fill("");

  await page.getByRole("button", { name: "Filtros" }).click();
  await page.getByLabel("Temperatura").selectOption("Lead Frio");
  await expect(card(page, "Pedro Lima")).toHaveCount(0);
  await expect(card(page, "Maria Souza")).toBeVisible();
});

test("ordenar por valor coloca o maior primeiro dentro da coluna", async ({ page }) => {
  await entrar(page);
  await page.getByLabel("Ordenar").selectOption("valor");
  await expect(coluna(page, "Retirado / venda fechada").getByLabel(/^Card de /).first()).toContainText(/R\$\s699,00/);
});

test("modo Selecionar atribui, move e exclui vários cards", async ({ page }) => {
  await entrar(page);
  await page.getByRole("button", { name: "Selecionar" }).click();
  await page.getByLabel("Selecionar Pedro Lima").check();
  await page.getByLabel("Selecionar Maria Souza").check();
  await expect(page.getByText("2 selecionado(s)")).toBeVisible();

  await page.getByLabel("Atribuir a").selectOption({ label: "Ana (balcão)" });
  await expect(card(page, "Pedro Lima")).toContainText("Ana (balcão)");

  await page.getByLabel("Selecionar Pedro Lima").check();
  await page.getByLabel("Selecionar Maria Souza").check();
  await page.getByLabel("Mover selecionados para").selectOption({ label: "Suporte" });
  await expect(coluna(page, "Suporte").getByLabel("Card de Pedro Lima")).toBeVisible();
  await expect(coluna(page, "Suporte").getByLabel("Card de Maria Souza")).toBeVisible();

  await page.getByLabel("Selecionar Pedro Lima").check();
  await page.getByRole("button", { name: "Excluir" }).click();
  await expect(card(page, "Pedro Lima")).toHaveCount(0);
});

test("nova coluna com cor e descrição, edição e exclusão de coluna vazia", async ({ page }) => {
  await entrar(page);
  await page.getByRole("button", { name: "Nova coluna" }).click();
  const m = page.getByRole("dialog", { name: "Nova coluna" });
  await m.getByLabel("Nome da coluna").fill("Aguardando peça");
  await m.getByLabel(/Descrição/).fill("Esperando o fornecedor");
  await m.getByRole("button", { name: "Cor #7c3aed" }).click();
  await m.getByRole("button", { name: "Criar coluna" }).click();
  await expect(coluna(page, "Aguardando peça")).toBeVisible();
  await expect(coluna(page, "Aguardando peça").getByLabel(/Sobre a coluna/)).toBeVisible();
  await expect(coluna(page, "Aguardando peça")).toContainText("Sem negócios");

  await page.getByRole("button", { name: "Opções da coluna Aguardando peça" }).click();
  await page.getByRole("menuitem", { name: /Editar/ }).click();
  const e = page.getByRole("dialog", { name: "Editar coluna" });
  await e.getByLabel("Nome da coluna").fill("Peça chegou");
  await e.getByRole("button", { name: "Salvar coluna" }).click();
  await expect(coluna(page, "Peça chegou")).toBeVisible();

  await page.getByRole("button", { name: "Opções da coluna Peça chegou" }).click();
  await page.getByRole("menuitem", { name: /Excluir coluna/ }).click();
  await page.getByRole("menuitem", { name: "Confirmar exclusão" }).click();
  await expect(page.getByRole("region", { name: "Peça chegou" })).toHaveCount(0);
});

test("coluna com cards não pode ser excluída", async ({ page }) => {
  await entrar(page);
  await page.getByRole("button", { name: "Opções da coluna Agendado" }).click();
  await page.getByRole("menuitem", { name: /Excluir coluna/ }).click();
  await page.getByRole("menuitem", { name: "Confirmar exclusão" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "tem cards" })).toBeVisible();
});

test("usar um modelo cria o funil de assistência com colunas por loja", async ({ page }) => {
  await entrar(page);
  await page.getByRole("button", { name: "Usar um modelo" }).click();
  await page.getByRole("button", { name: "Criar funil de assistência técnica" }).click();
  await expect(coluna(page, "Retirado em loja – Loja 1 (exemplo)")).toBeVisible();
  await expect(coluna(page, "Retirado em loja – Loja 2 (exemplo)")).toBeVisible();
  await expect(coluna(page, "Em aberto")).toBeVisible();
  await page.getByRole("button", { name: "Funis" }).click();
  await expect(page.getByRole("menuitem", { name: "Atendimento" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Assistência técnica" })).toBeVisible();
});

// ---------- conversa (painel lateral) ----------

test("aceitar o atendimento pausa a IA e a resposta da equipe entra na conversa", async ({ page }) => {
  await entrar(page);
  await card(page, "João Pereira").getByRole("button", { name: "Conversa" }).click();
  const d = page.getByRole("dialog");
  await expect(d.getByText("IA ativa")).toBeVisible();
  await d.getByRole("button", { name: "Aceitar e responder" }).click();
  await expect(d.getByText("IA pausada", { exact: true })).toBeVisible();
  await expect(d.getByText(/IA pausada: dono assumiu o atendimento/)).toBeVisible();
  await d.getByLabel("Resposta").fill("Pode vir amanhã, te esperamos!");
  await d.getByLabel("Resposta").press("Enter");
  await expect(d.getByText("Pode vir amanhã, te esperamos!")).toBeVisible();
  await d.getByRole("button", { name: "Devolver para a IA" }).click();
  await expect(d.getByText("IA ativa")).toBeVisible();
});

test("o botão Detalhes abre o painel já com os campos do card", async ({ page }) => {
  await entrar(page);
  await card(page, "João Pereira").getByRole("button", { name: "Detalhes" }).click();
  const d = page.getByRole("dialog");
  await expect(d.getByLabel("Valor (R$)")).toBeVisible();
  await d.getByLabel("Valor (R$)").fill("350");
  await d.getByRole("button", { name: "Salvar detalhes" }).click();
  await expect(d.getByText("Dados salvos.")).toBeVisible();
  await d.getByRole("button", { name: "Fechar conversa" }).click();
  await expect(coluna(page, "Agendado")).toContainText(/R\$\s350,00/);
});
