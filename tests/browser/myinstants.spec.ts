import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test.beforeEach(async ({ page }) => {
  // WebKit does not route requests from a service-worker-controlled page.
  // Delay installing offline support until the simulated external import ends.
  await page.addInitScript(() => {
    const register = navigator.serviceWorker.register.bind(
      navigator.serviceWorker,
    );
    navigator.serviceWorker.register = (...args) =>
      new Promise((resolve, reject) => {
        Object.assign(window, {
          enableTestOffline: () => register(...args).then(resolve, reject),
        });
      });
  });
});

test("Myinstants móvil: búsqueda, páginas y archivos locales compatibles", async ({
  page,
  context,
  browserName,
}) => {
  const limitedCodec = browserName === "webkit" && process.platform === "win32";
  const mp3 = await readFile("tests/fixtures/robot.mp3");
  const queries: URL[] = [];
  let audioRequests = 0;
  const origin = "https://www.myinstants.com/en/instant/robot-123/";
  await context.route("https://myinstants-api.page.gd/**", async (route) => {
    const url = new URL(route.request().url());
    queries.push(url);
    await route.fulfill({
      json: {
        status: 200,
        page: Number(url.searchParams.get("page")),
        has_next: url.searchParams.get("page") === "1",
        data: [
          {
            id: "robot-123",
            title: "Robot autorizado",
            url: origin,
            mp3: "https://www.myinstants.com/media/sounds/test-robot.mp3",
          },
        ],
      },
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  });
  await context.route(
    "https://www.myinstants.com/media/sounds/test-robot.mp3",
    async (route) => {
      audioRequests++;
      await route.fulfill({
        body: mp3,
        contentType: "audio/mpeg",
        headers: { "Access-Control-Allow-Origin": "*" },
      });
    },
  );
  await page.goto("/play/");
  await page.getByRole("button", { name: "Sonidos", exact: true }).click();
  await page
    .getByRole("button", { name: "Explorar Myinstants", exact: true })
    .click();
  await expect(
    page.getByText("Robot autorizado", { exact: true }),
  ).toBeVisible();
  expect(queries[0].searchParams.get("q")).toBe("mx");
  await page.screenshot({
    path: "test-results/myinstants-mobile-explore.png",
    fullPage: true,
  });
  const search = page.getByRole("textbox", {
    name: "Buscar en Myinstants",
    exact: true,
  });
  await search.fill("r");
  await search.fill("ro");
  await search.fill("robot");
  await expect
    .poll(() => queries.filter((q) => q.pathname === "/search").length)
    .toBe(1);
  await expect(
    page.getByText("Robot autorizado", { exact: true }),
  ).toBeVisible();
  expect(queries.at(-1)?.searchParams.get("q")).toBe("robot");
  await page.getByRole("button", { name: "Siguiente", exact: true }).click();
  await expect(page.getByText("Página 2", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Siguiente", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Reproducir Robot autorizado", exact: true })
    .tap();
  if (limitedCodec) {
    test
      .info()
      .annotations.push({
        type: "coverage",
        description:
          "WebKit Windows no decodifica este MP3. Se comprueba el error y que no persiste una copia inválida; reproducción MP3 pendiente en Safari real/macOS.",
      });
    await expect(
      page.getByText(/Este navegador no pudo reproducir el audio/).first(),
    ).toBeVisible();
  } else {
    await expect(
      page.getByRole("button", {
        name: "Pausar Robot autorizado",
        exact: true,
      }),
    ).toBeVisible();
    // Let audio progress and allow the provider's request interval to elapse.
    await expect
      .poll(async () =>
        (await page.locator(".player .time").textContent())?.includes("0:01"),
      )
      .toBe(true);
  }
  await page
    .getByRole("button", { name: "Agregar a mi biblioteca", exact: true })
    .click();
  const modal = page.getByRole("dialog");
  await modal
    .getByRole("textbox", { name: "Permiso o licencia de este audio" })
    .fill("Audio propio de prueba");
  await modal.getByRole("checkbox").check();
  await modal
    .getByRole("button", { name: "Descargar y guardar", exact: true })
    .click();
  if (limitedCodec) {
    await expect(modal.getByRole("alert")).toContainText(/No se puede leer/);
    await modal.getByRole("button", { name: "Cerrar ventana" }).click();
    await page
      .getByRole("button", { name: "Mi biblioteca", exact: true })
      .click();
    await expect(page.locator(".sound-row")).toHaveCount(5);
    return;
  }
  await expect(modal).not.toBeVisible();
  await expect(
    page.getByRole("button", { name: "Agregado", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Mi biblioteca", exact: true })
    .click();
  await expect(
    page.locator(".sound-row").filter({ hasText: "Robot autorizado" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Abrir ajustes y respaldos" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar respaldo" }).click();
  const path = await (await download).path();
  const backup = JSON.parse(await readFile(path!, "utf8"));
  const saved = backup.sounds.find(
    (s: { name: string }) => s.name === "Robot autorizado",
  );
  expect(saved.external.sourceUrl).toBe(origin);
  expect(saved.external.id).toBe("robot-123");
  expect(saved.audioData).toMatch(/^data:audio\/mpeg;base64,/);
  expect(saved.sourcePath).toBeUndefined();
  await page.evaluate(() =>
    (
      window as unknown as { enableTestOffline: () => void }
    ).enableTestOffline(),
  );
  await page.getByRole("button", { name: "Cerrar ventana" }).click();
  await page.getByRole("button", { name: "Concursos", exact: true }).click();
  await page
    .getByRole("button", { name: "Preparar show", exact: true })
    .click();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByRole("spinbutton", { name: "Rondas", exact: true }).fill("1");
  await page
    .getByRole("combobox", { name: "Sonido de la ronda 1", exact: true })
    .selectOption(saved.id);
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page
    .getByRole("button", { name: "¡Empezar el show!", exact: true })
    .click();
  await page.getByRole("button", { name: "Omitir presentación" }).click();
  await page.getByRole("button", { name: "Escuchar el reto" }).click();
  const count = audioRequests;
  await expect
    .poll(() =>
      page.evaluate(() => navigator.serviceWorker.controller !== null),
    )
    .toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page
    .getByRole("button", { name: "Reproducir Robot autorizado", exact: true })
    .tap();
  await expect(
    page.getByRole("button", { name: "Pausar Robot autorizado", exact: true }),
  ).toBeVisible();
  expect(audioRequests).toBe(count);
  await page.screenshot({
    path: "test-results/myinstants-mobile-local.png",
    fullPage: true,
  });
});

test("un desafío del proveedor no rompe la biblioteca local", async ({
  page,
  context,
}) => {
  await context.route("https://myinstants-api.page.gd/**", (route) =>
    route.fulfill({
      body: "<script>throw new Error('never execute')</script>",
      contentType: "text/html",
      headers: { "Access-Control-Allow-Origin": "*" },
    }),
  );
  await page.goto("/play/");
  await page.getByRole("button", { name: "Sonidos", exact: true }).click();
  await page
    .getByRole("button", { name: "Explorar Myinstants", exact: true })
    .click();
  await expect(page.getByText(/Myinstants no está disponible/)).toBeVisible();
  await page.screenshot({
    path: "test-results/myinstants-mobile-unavailable.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Mi biblioteca", exact: true })
    .click();
  await expect(page.locator(".sound-row")).toHaveCount(5);
});
