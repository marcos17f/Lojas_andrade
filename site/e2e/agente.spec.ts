import { expect, test, type Page } from "@playwright/test";

async function entrar(page: Page) {
  await page.goto("/painel");
  await page.getByLabel("Usuário").fill("dono");
  await page.getByLabel("Senha").fill("demo");
  await page.getByRole("button", { name: "Entrar" }).click();
}

async function irPara(page: Page, aba: RegExp | string) {
  // no celular o menu é uma gaveta
  const menu = page.getByRole("button", { name: "Abrir menu" });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("navigation", { name: "Menu do painel" }).getByRole("button", { name: aba }).click();
}

test("rascunho da agente fica marcado e só sai quando o atendente aprova", async ({ page }) => {
  await entrar(page);
  await irPara(page, /Kanban/);
  await page.getByLabel("Card de Maria Souza").getByRole("button", { name: "Conversa" }).click();
  const conversa = page.getByRole("dialog");
  await expect(conversa.getByText("rascunho, aguardando aprovação")).toBeVisible();
  await expect(conversa.getByText(/A agente preparou 1 resposta/)).toBeVisible();
  await conversa.getByRole("button", { name: "Aprovar e enviar" }).click();
  await expect(conversa.getByText("Respostas enviadas ao cliente.")).toBeVisible();
  await expect(conversa.getByText("rascunho, aguardando aprovação")).toHaveCount(0);
});

test("o dono liga a agente, escolhe o modo e vê os indicadores e o replay", async ({ page }) => {
  await entrar(page);
  await irPara(page, /Agente de IA/);
  await expect(page.getByText("A agente está desligada")).toBeVisible();
  await page.getByLabel("Agente ligada").check();
  await page.getByLabel(/^Piloto/).check();
  await page.getByLabel("Nome da agente").fill("Lia");
  await page.getByRole("button", { name: "Salvar configuração" }).click();
  await expect(page.getByText("Configuração salva.")).toBeVisible();
  await expect(page.getByText(/Agente ligada em modo piloto/)).toBeVisible();

  await expect(page.getByText("Viram agendamento")).toBeVisible();
  await expect(page.getByText("Custo por conversa")).toBeVisible();

  await page.getByRole("button", { name: /Maria Souza/ }).click();
  await page.getByText(/ABORDAGEM → UNIDADE/).click();
  await expect(page.getByText(/Cliente disse:/)).toBeVisible();
  await expect(page.getByText(/tokens de entrada/)).toBeVisible();
});

test("o dono registra o nome do modelo aprovado na Meta para os follow-ups", async ({ page }) => {
  await entrar(page);
  await irPara(page, /Agente de IA/);
  await expect(page.getByText("Modelos de mensagem (follow-up)")).toBeVisible();
  const bloco = page.getByRole("listitem").filter({ hasText: "Lembrete na véspera do diagnóstico" });
  await expect(bloco.getByText("falta aprovar na Meta")).toBeVisible();
  await bloco.getByLabel("Nome do modelo aprovado na Meta").fill("lembrete_dia_anterior_v1");
  await bloco.getByRole("button", { name: "Salvar" }).click();
  await expect(bloco.getByText("Modelo marcado como aprovado.")).toBeVisible();
  await expect(bloco.getByText("aprovado", { exact: true })).toBeVisible();
});

test("o dono cadastra horário, preço, mídia e estoque", async ({ page }) => {
  await entrar(page);
  await irPara(page, /Cadastros do atendimento/);
  const secoes = page.getByRole("navigation", { name: "Seções dos cadastros" });

  await expect(page.getByText("Loja 1 (exemplo)").first()).toBeVisible();
  await page.getByRole("button", { name: "+ Cadastrar loja" }).click();
  await page.getByLabel("Nome da loja").last().fill("Loja Nova");
  await page.getByLabel("Endereço completo").last().fill("Rua Nova, 1");
  await page.getByRole("button", { name: "Salvar loja" }).last().click();
  await expect(page.getByText("Loja Nova").first()).toBeVisible();

  await secoes.getByRole("button", { name: "Preços" }).click();
  await page.getByLabel("Serviço").fill("Troca de bateria");
  await page.getByLabel("Modelo").fill("iPhone 11");
  await page.getByLabel("Valor mínimo (R$)").fill("100");
  await page.getByLabel("Valor máximo (R$)").fill("80");
  await page.getByRole("button", { name: "Adicionar preço" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "máximo não pode ser menor" })).toBeVisible();
  await page.getByLabel("Valor máximo (R$)").fill("120");
  await page.getByRole("button", { name: "Adicionar preço" }).click();
  await expect(page.getByText(/Troca de bateria/).first()).toBeVisible();

  await secoes.getByRole("button", { name: "Mídias" }).click();
  await page.getByLabel("Endereço (link) da imagem").fill("https://exemplo.test/fachada.jpg");
  await page.getByRole("button", { name: "Adicionar mídia" }).click();
  await expect(page.getByRole("link", { name: "https://exemplo.test/fachada.jpg" })).toBeVisible();

  await secoes.getByRole("button", { name: "Estoque" }).click();
  const campo = page.getByLabel("Estoque de Película 3D Premium em Loja 1 (exemplo)");
  await campo.fill("7");
  await campo.blur();
  await expect(page.getByText("Estoque salvo.")).toBeVisible();
});

test("o balcão não vê as abas do agente nem dos cadastros", async ({ page }) => {
  await entrar(page);
  const menu = page.getByRole("button", { name: "Abrir menu" });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("button", { name: /Balcão/ }).click();
  const nav = page.getByRole("navigation", { name: "Menu do painel" });
  await expect(nav.getByRole("button", { name: /Atendimentos/ })).toBeVisible();
  await expect(nav.getByRole("button", { name: /Agente de IA/ })).toHaveCount(0);
  await expect(nav.getByRole("button", { name: /Cadastros do atendimento/ })).toHaveCount(0);
});
