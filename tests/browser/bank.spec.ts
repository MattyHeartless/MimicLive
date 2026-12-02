import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("el banco se comparte entre dispositivos y sus copias quedan listas para concursos offline", async ({
  page,
  browser,
  baseURL,
}) => {
  const suffix = Date.now();
  const name = `Banco prueba ${suffix}`;
  await page.goto("/banco/");
  await expect(
    page.getByRole("heading", { name: "El banco de todos." }),
  ).toBeVisible();
  await page
    .locator("input[type=file]")
    .setInputFiles("public/audio/sounds/robot.wav");
  await expect(
    page.getByText("Un sonido quedó disponible en el banco compartido."),
  ).toBeVisible();
  const latest = page.locator(".sound-row").last();
  await latest
    .getByRole("button", { name: "Editar robot", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Nombre del sonido", exact: true })
    .fill(name);
  await page
    .getByRole("textbox", { name: "Categoría (opcional)" })
    .fill("Compartidos de prueba");
  await page
    .getByRole("button", { name: "Guardar sonido compartido", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: `Editar ${name}`, exact: true }),
  ).toBeVisible();

  const second = await browser.newContext({ baseURL });
  const user = await second.newPage();
  try {
    await user.goto("/play/");
    await user.getByRole("button", { name: "Sonidos", exact: true }).click();
    await user
      .getByRole("button", { name: "Banco compartido", exact: true })
      .click();
    const shared = user.locator(".sound-row").filter({ hasText: name });
    await shared
      .getByRole("button", { name: "Agregar para jugar", exact: true })
      .click();
    await expect(
      shared.getByRole("button", { name: "Agregado", exact: true }),
    ).toBeDisabled();
    await user
      .getByRole("button", { name: "Mi biblioteca", exact: true })
      .click();
    await expect(
      user.locator(".sound-row").filter({ hasText: name }),
    ).toBeVisible();
    await user
      .getByRole("button", { name: "Abrir ajustes y respaldos" })
      .click();
    const downloadPromise = user.waitForEvent("download");
    await user.getByRole("button", { name: "Exportar respaldo" }).click();
    const path = await (await downloadPromise).path();
    const backup = JSON.parse(await readFile(path!, "utf8"));
    const sound = backup.sounds.find((s: { name: string }) => s.name === name);
    expect(sound.sourceType).toBe("shared");
    expect(sound.audioData).toMatch(/^data:audio\/wav;base64,/);
    await user.getByRole("button", { name: "Cerrar ventana" }).click();

    await user.getByRole("button", { name: "Concursos", exact: true }).click();
    await user
      .getByRole("button", { name: "Preparar show", exact: true })
      .click();
    await user.getByRole("button", { name: "Continuar", exact: true }).click();
    await user
      .getByRole("spinbutton", { name: "Rondas", exact: true })
      .fill("1");
    await user
      .getByRole("combobox", { name: "Sonido de la ronda 1", exact: true })
      .selectOption(sound.id);
    await user.getByRole("button", { name: "Continuar", exact: true }).click();
    await user.getByRole("button", { name: "¡Empezar el show!" }).click();
    await user.getByRole("button", { name: "Omitir presentación" }).click();
    await user.getByRole("button", { name: "Escuchar el reto" }).click();
    await second.setOffline(true);
    await user.reload();
    await user
      .getByRole("button", { name: `Reproducir ${name}`, exact: true })
      .click();
    await expect(
      user.getByRole("button", { name: `Pausar ${name}`, exact: true }),
    ).toBeVisible();
    await user.getByRole("button", { name: "Detener", exact: true }).click();

    await page
      .getByRole("button", { name: `Retirar ${name}`, exact: true })
      .click();
    await page
      .getByRole("button", { name: "Retirar del banco", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: `Retirar ${name}`, exact: true }),
    ).toHaveCount(0);
    await user
      .getByRole("button", { name: `Reproducir ${name}`, exact: true })
      .click();
    await expect(
      user.getByRole("button", { name: `Pausar ${name}`, exact: true }),
    ).toBeVisible();
  } finally {
    await second.close();
  }
});

test("subir un audio propio no lo publica en el banco compartido", async ({
  page,
  request,
}) => {
  const before = (await (await request.get("/api/bank")).json()).sounds.length;
  await page.goto("/play/");
  await page.getByRole("button", { name: "Sonidos", exact: true }).click();
  await page.getByRole("button", { name: "Cargar sonidos" }).click();
  await page
    .locator("input[type=file]")
    .setInputFiles("public/audio/sounds/bird.wav");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  expect((await (await request.get("/api/bank")).json()).sounds.length).toBe(
    before,
  );
  await page.screenshot({
    path: "test-results/local-sounds-with-bank.png",
    fullPage: true,
  });
});

test("la administración del banco funciona en móvil", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/banco/");
  await expect(
    page.getByRole("heading", { name: "El banco de todos." }),
  ).toBeVisible();
  await expect(page.locator("input[type=file]")).toBeEnabled();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "test-results/bank-manager-mobile.png",
    fullPage: true,
  });
});
