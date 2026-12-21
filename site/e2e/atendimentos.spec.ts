import { expect, test, type Page } from "@playwright/test";

async function entrarNosAtendimentos(page: Page) {
  await page.goto("/painel");
  await page.getByLabel("Usuário").fill("dono");
  await page.getByLabel("Senha").fill("demo");
  await page.getByRole("button", { name: "Entrar" }).click();
  // no celular o menu é uma gaveta
  const menu = page.getByRole("button", { name: "Abrir menu" });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("button", { name: /Atendimentos/ }).click();
  await expect(page.getByRole("heading", { name: "Atendimentos" })).toBeVisible();
}

const coluna = (page: Page, nome: string) => page.getByRole("region", { name: nome });
const conversa = (page: Page) => page.getByRole("dialog");

test("o quadro mostra as colunas do funil com total e cards", async ({ page }) => {
  await entrarNosAtendimentos(page);
  await expect(coluna(page, "Novo lead")).toBeVisible();
  await expect(coluna(page, "Orçamento enviado")).toContainText(/Total: R\$\s180,00/);
  await expect(coluna(page, "Agendado")).toContainText("João Pereira");
});

test("a busca filtra os cards por nome", async ({ page }) => {
  await entrarNosAtendimentos(page);
  await page.getByLabel("Buscar atendimento").fill("ana");
  await expect(page.getByRole("button", { name: /Ana Lima/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /João Pereira/ })).toHaveCount(0);
});

test("aceitar o atendimento pausa a IA e a resposta da equipe entra na conversa", async ({ page }) => {
  await entrarNosAtendimentos(page);
  await page.getByRole("button", { name: /João Pereira/ }).click();
  await expect(conversa(page).getByText("IA ativa")).toBeVisible();
  await conversa(page).getByRole("button", { name: "Aceitar e responder" }).click();
  await expect(conversa(page).getByText("IA pausada", { exact: true })).toBeVisible();
  await expect(conversa(page).getByText(/IA pausada: dono assumiu o atendimento/)).toBeVisible();

  await conversa(page).getByLabel("Resposta").fill("Pode vir amanhã, te esperamos!");
  await conversa(page).getByLabel("Resposta").press("Enter");
  await expect(conversa(page).getByText("Pode vir amanhã, te esperamos!")).toBeVisible();

  await conversa(page).getByRole("button", { name: "Devolver para a IA" }).click();
  await expect(conversa(page).getByText("IA ativa")).toBeVisible();
});

test("mover o card de etapa registra o evento e troca a coluna", async ({ page }) => {
  await entrarNosAtendimentos(page);
  await page.getByRole("button", { name: /Pedro Lima/ }).click();
  await conversa(page).getByLabel("Etapa").selectOption({ label: "Agendado" });
  await expect(conversa(page).getByText(/Movido para a etapa Agendado/)).toBeVisible();
  await conversa(page).getByRole("button", { name: "Fechar conversa" }).click();
  await expect(coluna(page, "Agendado")).toContainText("Pedro Lima");
  await expect(coluna(page, "Novo lead")).not.toContainText("Pedro Lima");
});

test("valor salvo no card entra no total da coluna", async ({ page }) => {
  await entrarNosAtendimentos(page);
  await page.getByRole("button", { name: /João Pereira/ }).click();
  await conversa(page).getByText("Detalhes do card").click();
  await conversa(page).getByLabel("Valor (R$)").fill("350");
  await conversa(page).getByRole("button", { name: "Salvar detalhes" }).click();
  await expect(conversa(page).getByText("Dados salvos.")).toBeVisible();
  await conversa(page).getByRole("button", { name: "Fechar conversa" }).click();
  await expect(coluna(page, "Agendado")).toContainText(/Total: R\$\s350,00/);
});

test("novo card manual entra em Novo lead e telefone curto é recusado", async ({ page }) => {
  await entrarNosAtendimentos(page);
  await page.getByRole("button", { name: "+ Novo card" }).click();
  await page.getByLabel("Nome do cliente").fill("Cliente Balcão");
  await page.getByLabel("WhatsApp com DDD").fill("123");
  await page.getByRole("button", { name: "Criar card" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "telefone com DDD" })).toBeVisible();

  await page.getByLabel("WhatsApp com DDD").fill("(89) 98888-7777");
  await page.getByRole("button", { name: "Criar card" }).click();
  await expect(coluna(page, "Novo lead")).toContainText("Cliente Balcão");
});
