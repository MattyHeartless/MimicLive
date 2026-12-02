import { test, expect } from "@playwright/test";

test("recargar recupera la pantalla actual aunque haya una copia anterior guardada", async ({ page, context }) => {
  await page.goto("/play/");
  await expect(page.getByText("Listo sin conexión")).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    const name = (await caches.keys()).find(name => name.startsWith("mimic-"))!;
    const cache = await caches.open(name);
    await cache.put("/play/", new Response("<html><body>Versión anterior guardada</body></html>", { headers: { "Content-Type": "text/html" } }));
  });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Tus concursos." })).toBeVisible();
  await page.getByRole("button", { name: "Participantes", exact: true }).click();
  await page.locator(".participant-card").first().getByRole("button", { name: "Editar", exact: true }).click();
  await expect(page.getByRole("button", { name: "Grabar con micrófono", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Cerrar ventana" }).click();
  await expect(page.getByText("Listo sin conexión")).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Tus concursos." })).toBeVisible();
});
