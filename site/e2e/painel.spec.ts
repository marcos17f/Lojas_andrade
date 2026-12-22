import { expect, test, type Page } from "@playwright/test";

async function entrar(page: Page) {
  await page.goto("/painel");
  await page.getByLabel("Usuário").fill("loja");
  await page.getByLabel("Senha").fill("qualquer");
  await page.getByRole("button", { name: "Entrar" }).click();
}

const nomes: Record<string, string> = { "Início": "Dashboard", "Venda rápida": "Caixa", Financeiro: "Relatórios", Lembretes: "Tarefas" };
const aba = (page: Page, nome: string) => ({
  click: async () => {
    const menu = page.getByRole("button", { name: "Abrir menu" });
    if (await menu.isVisible()) await menu.click();
    await page.getByRole("navigation", { name: "Menu do painel" }).locator("li button").filter({ hasText: nomes[nome] ?? nome }).first().click();
  },
});

test("login entra e o início mostra as garantias vencendo", async ({ page }) => {
  await entrar(page);
  await aba(page, "Início").click();
  await expect(page.getByText("Garantias vencendo")).toBeVisible();
  await expect(page.getByText("Avisar hoje")).toBeVisible();
});

test("venda de película sem cliente registra e entra no financeiro", async ({ page }) => {
  await entrar(page);
  await aba(page, "Venda rápida").click();
  await page.getByRole("button", { name: /Película 3D Premium/ }).click();
  await page.getByRole("button", { name: "Finalizar venda" }).click();
  await expect(page.getByText("Venda registrada")).toBeVisible();
  await aba(page, "Financeiro").click();
  await expect(page.getByText(/Venda #\d+/).first()).toBeVisible();
});

test("item com garantia sem cliente é recusado", async ({ page }) => {
  await entrar(page);
  await aba(page, "Venda rápida").click();
  await page.getByRole("button", { name: /Smartwatch/ }).click();
  await page.getByRole("button", { name: "Finalizar venda" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Informe o cliente" })).toBeVisible();
});

test("lembrete abre o WhatsApp com a mensagem de garantia", async ({ page }) => {
  await entrar(page);
  await aba(page, "Lembretes").click();
  const link = page.getByRole("link", { name: "Abrir no WhatsApp" }).first();
  await expect(link).toBeVisible();
  const href = decodeURIComponent((await link.getAttribute("href")) ?? "");
  expect(href).toContain("wa.me/");
  expect(href).toContain("A garantia do seu");
});

test("dono edita o prazo de garantia da categoria", async ({ page }) => {
  await entrar(page);
  await aba(page, "Configurações").click();
  const campo = page.getByLabel("Dias de garantia de Reparo");
  await campo.fill("120");
  await page.getByRole("button", { name: "Salvar" }).first().click();
  await expect(page.getByText("Prazo atualizado")).toBeVisible();
});

test("painel não tem rolagem horizontal", async ({ page }) => {
  await entrar(page);
  await page.waitForLoadState("networkidle");
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(sobra).toBeLessThanOrEqual(0);
});
