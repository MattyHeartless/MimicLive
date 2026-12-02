import { test, expect } from "@playwright/test";

test("reproduce audio guardado por partes, con conexión y sin conexión", async ({
  page,
  context,
}) => {
  await page.goto("/play/");
  await expect(page.getByText("Listo sin conexión")).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  const partial = await page.evaluate(async () => {
    const response = await fetch("/audio/sounds/robot.wav", {
      headers: { Range: "bytes=0-1" },
    });
    return {
      status: response.status,
      range: response.headers.get("Content-Range"),
      encoding: response.headers.get("Content-Encoding"),
      length: (await response.arrayBuffer()).byteLength,
    };
  });
  expect(partial.status).toBe(206);
  expect(partial.range).toMatch(/^bytes 0-1\//);
  expect(partial.encoding).toBeNull();
  expect(partial.length).toBe(2);
  await page.getByRole("button", { name: "Preparar show", exact: true }).tap();
  await page.getByRole("button", { name: "Continuar", exact: true }).tap();
  await page.getByRole("spinbutton", { name: "Rondas", exact: true }).fill("1");
  await page.getByRole("button", { name: "Continuar", exact: true }).tap();
  await page.getByRole("button", { name: "¡Empezar el show!" }).tap();
  await page.getByRole("button", { name: "Omitir presentación" }).tap();
  await page.getByRole("button", { name: "Escuchar el reto" }).tap();
  await page
    .getByRole("button", { name: "Reproducir Robot con hipo", exact: true })
    .tap();
  await expect(
    page.getByRole("button", { name: "Pausar Robot con hipo", exact: true }),
  ).toBeVisible();
  await expect
    .poll(async () =>
      Number(
        await page
          .getByRole("slider", { name: "Progreso del audio" })
          .inputValue(),
      ),
    )
    .toBeGreaterThan(0.1);
  await page.getByRole("button", { name: "Detener", exact: true }).tap();
  await context.setOffline(true);
  await page.reload();
  await page
    .getByRole("button", { name: "Reproducir Robot con hipo", exact: true })
    .tap();
  await expect(
    page.getByRole("button", { name: "Pausar Robot con hipo", exact: true }),
  ).toBeVisible();
  await expect
    .poll(async () =>
      Number(
        await page
          .getByRole("slider", { name: "Progreso del audio" })
          .inputValue(),
      ),
    )
    .toBeGreaterThan(0.1);
});
