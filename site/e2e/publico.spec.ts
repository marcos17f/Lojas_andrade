import { expect, test } from "@playwright/test";

test("home mostra a loja e o botão de WhatsApp com o número certo", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Seu celular de volta");
  const cta = page.getByRole("link", { name: "Pedir orçamento no WhatsApp" });
  await expect(cta).toHaveAttribute("href", /wa\.me\/5589981379610/);
});

test("catálogo lista películas e o pedido leva o nome do produto", async ({ page }) => {
  await page.goto("/");
  const pedir = page.getByRole("link", { name: "Pedir no WhatsApp" }).first();
  await expect(pedir).toBeVisible();
  const href = (await pedir.getAttribute("href")) ?? "";
  expect(href).toContain("wa.me/5589981379610");
  expect(decodeURIComponent(href)).toContain("Película");
});

test("consulta com dados errados mostra garantia não encontrada", async ({ page }) => {
  await page.goto("/consulta");
  await page.getByLabel("Código da garantia").fill("ZZZZ2222");
  await page.getByLabel("4 últimos dígitos do telefone").fill("0000");
  await page.getByRole("button", { name: "Consultar" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Garantia não encontrada" })).toBeVisible();
});

test("consulta com código e dígitos certos mostra o status", async ({ page }) => {
  await page.goto("/consulta");
  await page.getByLabel("Código da garantia").fill("K7M2QX4P");
  await page.getByLabel("4 últimos dígitos do telefone").fill("1111");
  await page.getByRole("button", { name: "Consultar" }).click();
  await expect(page.getByText("Garantia perto de vencer")).toBeVisible();
  await expect(page.getByText("Troca de tela")).toBeVisible();
});

test("não há rolagem horizontal na home nem na consulta", async ({ page }) => {
  for (const rota of ["/", "/consulta"]) {
    await page.goto(rota);
    await page.waitForLoadState("networkidle");
    const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(sobra, `rolagem horizontal em ${rota}`).toBeLessThanOrEqual(0);
  }
});
