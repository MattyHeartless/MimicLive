import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
async function play(page: Page) {
  await page.goto("/play/");
  await expect(
    page.getByRole("heading", { name: "Tus concursos." }),
  ).toBeVisible();
}
async function setupDemo(page: Page, rounds = 2) {
  await page.getByRole("button", { name: "Preparar show" }).click();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page
    .getByRole("spinbutton", { name: "Rondas", exact: true })
    .fill(String(rounds));
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByRole("button", { name: "¡Empezar el show!" }).click();
  await expect(page.getByText("PRESENTANDO A 1 DE 4")).toBeVisible();
}
async function beginVoting(page: Page) {
  await page.getByRole("button", { name: "Escuchar el reto" }).click();
  await page.getByRole("button", { name: "Comenzar imitaciones" }).click();
  await page
    .getByRole("button", { name: "Finalizar imitaciones y votar" })
    .click();
  await expect(
    page.getByRole("heading", { name: "¿Quién se llevó al público?" }),
  ).toBeVisible();
}
async function choose(page: Page, name: string) {
  await page
    .getByRole("button", { name: new RegExp(name) })
    .filter({ has: page.locator(".avatar") })
    .click();
}
async function award(page: Page, name: string) {
  await choose(page, name);
  await page
    .getByRole("button", { name: "Registrar ganador", exact: true })
    .click();
  await page.getByRole("button", { name: "Sí, registrar victoria" }).click();
}
test("portada responsive, movimiento reducido y acceso a la aplicación", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const [width, height] of [
    [1440, 900],
    [1024, 768],
    [820, 1180],
    [768, 1024],
    [390, 844],
    [320, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(
      page.getByRole("heading", { name: "MIMIC LIVE!", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "¡VAMOS A JUGAR!" }),
    ).toBeInViewport();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    await page.screenshot({
      path: `test-results/landing-${width}.png`,
      fullPage: true,
    });
  }
  await page.getByRole("button", { name: "¡VAMOS A JUGAR!" }).click();
  await expect(
    page.getByRole("heading", { name: "Tus concursos." }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
test("concurso completo con corrección de turno, recarga y ambos tipos de desempate", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await play(page);
  await page.screenshot({
    path: "test-results/contests-desktop.png",
    fullPage: true,
  });
  await setupDemo(page);
  for (let i = 0; i < 3; i++)
    await page.getByRole("button", { name: "Siguiente estrella" }).click();
  await page.getByRole("button", { name: "¡A la primera ronda!" }).click();
  await page.getByRole("button", { name: "Escuchar el reto" }).click();
  await page.getByRole("button", { name: "Reproducir Robot con hipo" }).click();
  await expect(
    page.getByRole("button", { name: "Pausar Robot con hipo" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Detener", exact: true }).click();
  await page.getByRole("button", { name: "Comenzar imitaciones" }).click();
  await page.getByRole("button", { name: "Siguiente participante" }).click();
  await expect(page.getByText("TURNO 2 DE 4")).toBeVisible();
  await page.reload();
  await expect(page.getByText("TURNO 2 DE 4")).toBeVisible();
  await page.getByRole("button", { name: "Anterior", exact: true }).click();
  await expect(page.getByText("TURNO 1 DE 4")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("TURNO 2 DE 4")).toBeVisible();
  await page
    .getByRole("button", { name: "Finalizar imitaciones y votar" })
    .click();
  await page
    .getByRole("checkbox", { name: "Hay empate entre varias personas" })
    .check();
  await choose(page, "La Chispa");
  await choose(page, "Don Croac");
  await page.getByRole("button", { name: "Preparar desempate" }).click();
  await page.getByRole("button", { name: "Iniciar desempate" }).click();
  await expect(
    page.getByRole("heading", { name: "¡Tenemos empate!" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Proponer otro juego" }).click();
  await award(page, "Don Croac");
  await expect(page.getByText("+1 punto. +100 de ego.")).toBeVisible();
  await page.getByRole("button", { name: "Siguiente ronda" }).click();
  await beginVoting(page);
  await award(page, "La Chispa");
  await page.getByRole("button", { name: "Descubrir al campeón" }).click();
  await expect(page.getByText("UNA CORONA. UN DESEMPATE.")).toBeVisible();
  await award(page, "La Chispa");
  await expect(page.getByText("¡Campeón del ruido!")).toBeVisible();
  await expect(page.locator(".results-panel h1")).toHaveCSS("opacity", "1");
  await expect(page.locator(".podium-person.place-0")).toContainText(
    "La Chispa",
  );
  await expect(page.locator(".podium-person.place-0")).toContainText(
    "1 ronda ganada",
  );
  await expect(page.locator(".podium-person.place-1")).toContainText(
    "1 ronda ganada",
  );
  await page.screenshot({ path: "test-results/results.png", fullPage: true });
  await page.getByRole("button", { name: "Consultar resultados" }).click();
  await expect(page.getByRole("dialog")).toContainText(
    "Desempate por la corona",
  );
  await page.getByRole("button", { name: "Cerrar ventana" }).click();
  await page
    .getByRole("button", { name: "Volver al menú y crear otro" })
    .click();
  await page.getByRole("button", { name: "Historial", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Ver resultados" }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
test("audios y participantes locales, referencias protegidas y respaldo con archivos", async ({
  page,
}) => {
  await play(page);
  await page
    .getByRole("button", { name: "Participantes", exact: true })
    .click();
  await page.getByRole("button", { name: "Agregar participante" }).click();
  await page
    .getByRole("textbox", { name: "Nombre o nickname" })
    .fill("DJ Prueba");
  await page
    .locator("input[type=file]")
    .setInputFiles("public/audio/sounds/robot.wav");
  await expect(
    page.getByRole("button", { name: "Guardar participante" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Guardar participante" }).click();
  await expect(
    page.getByRole("heading", { name: "DJ Prueba", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Editar", exact: true })
    .last()
    .click();
  await expect(page.getByRole("dialog")).toContainText("robot");
  await page.getByRole("button", { name: "Cerrar ventana" }).click();
  await page
    .getByRole("button", { name: "Eliminar a La Chispa", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Eliminar participante", exact: true })
    .click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "aparece en un concurso",
  );
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await page.getByRole("button", { name: "Cerrar aviso" }).click();
  await page.getByRole("button", { name: "Sonidos", exact: true }).click();
  await page.getByRole("button", { name: "Cargar sonidos" }).click();
  await page
    .locator("input[type=file]")
    .setInputFiles([
      "public/audio/sounds/bird.wav",
      "public/audio/sounds/bubble.wav",
    ]);
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(page.locator(".sound-row")).toHaveCount(7);
  await page.getByRole("button", { name: "Abrir ajustes y respaldos" }).click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar respaldo" }).click();
  const download = await downloadPromise;
  const downloadPath = await download.path();
  const raw = JSON.parse(await readFile(downloadPath!, "utf8"));
  expect(
    raw.sounds.filter((s: { audioData?: string }) => s.audioData).length,
  ).toBe(3);
  await page.getByRole("button", { name: "Cerrar ventana" }).click();
  await page
    .getByRole("button", { name: "Participantes", exact: true })
    .click();
  await page.getByRole("button", { name: "Eliminar a DJ Prueba" }).click();
  await page
    .getByRole("button", { name: "Eliminar participante", exact: true })
    .click();
  await expect(page.getByRole("heading", { name: "DJ Prueba" })).toHaveCount(0);
  await page.getByRole("button", { name: "Abrir ajustes y respaldos" }).click();
  await page.locator("input[type=file]").setInputFiles(downloadPath!);
  await expect(
    page.getByRole("heading", { name: "¿Reemplazar los datos actuales?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Importar y reemplazar" }).click();
  await expect(
    page.getByText("Respaldo importado. Todos los datos quedaron guardados."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cerrar ventana" }).click();
  await expect(
    page.getByRole("heading", { name: "DJ Prueba", exact: true }),
  ).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", { name: "Participantes", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Reproducir robot", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Pausar robot", exact: true }),
  ).toBeVisible();
});
test("offline recupera datos, abre las dos rutas y reproduce audio local", async ({
  page,
  context,
}) => {
  await play(page);
  await expect(page.getByText("Listo sin conexión")).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Tus concursos." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Sonidos", exact: true }).click();
  await page
    .getByRole("button", { name: "Reproducir Robot con hipo", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Pausar Robot con hipo", exact: true }),
  ).toBeVisible();
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "MIMIC LIVE!", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "¡VAMOS A JUGAR!" }).click();
  await expect(
    page.getByRole("heading", { name: "Tus concursos." }),
  ).toBeVisible();
});
test("administración y ejecución permanecen usables a 390 y 320 píxeles", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await play(page);
  await page.screenshot({
    path: "test-results/play-mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await setupDemo(page, 1);
  await page.getByRole("button", { name: "Omitir presentación" }).click();
  await page.getByRole("button", { name: "Escuchar el reto" }).click();
  await page.getByRole("button", { name: "Comenzar imitaciones" }).click();
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(page.locator(".turn-heading")).toHaveCSS("opacity", "1");
    await page.screenshot({
      path: `test-results/game-mobile-${width}.png`,
      fullPage: true,
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    await expect(
      page.getByRole("button", { name: "Siguiente participante" }),
    ).toBeVisible();
  }
});
test("un fallo de almacenamiento conserva los datos anteriores y permite volver a intentar", async ({
  page,
}) => {
  await play(page);
  await page
    .getByRole("button", { name: "Participantes", exact: true })
    .click();
  await page.getByRole("button", { name: "Agregar participante" }).click();
  await page
    .getByRole("textbox", { name: "Nombre o nickname" })
    .fill("Sin espacio");
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, key) {
      if (this.name === "snapshots")
        throw new DOMException("Storage quota exceeded", "QuotaExceededError");
      return original.call(this, value, key);
    };
  });
  await page.getByRole("button", { name: "Guardar participante" }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "No queda espacio",
  );
  await expect(
    page.getByRole("textbox", { name: "Nombre o nickname" }),
  ).toHaveValue("Sin espacio");
  await page.reload();
  await page
    .getByRole("button", { name: "Participantes", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Sin espacio", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator(".participant-card")).toHaveCount(4);
});
test("la configuración rechaza una ronda sin participantes y conserva el formulario", async ({
  page,
}) => {
  await play(page);
  await page.getByRole("button", { name: "Preparar show" }).click();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByRole("spinbutton", { name: "Rondas", exact: true }).fill("1");
  await page.getByText("Participantes de esta ronda", { exact: true }).click();
  const checkboxes = page.locator(".round-config").getByRole("checkbox");
  for (let i = 0; i < 4; i++) await checkboxes.nth(i).uncheck();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Revisa los participantes" }),
  ).toBeVisible();
  await checkboxes.first().check();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "¡Empezar el show!" }),
  ).toBeVisible();
});
test("la portada permite pausar el movimiento y mantiene su navegación en móvil", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const pause = page.getByRole("button", { name: "Pausar animaciones" });
  await expect(pause).toBeVisible();
  await pause.click();
  await expect(
    page.getByRole("button", { name: "Reanudar animaciones" }),
  ).toHaveAttribute("aria-pressed", "true");
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const brand = await page.locator(".landing-nav .brand").boundingBox();
    const nav = await page.locator(".landing-nav nav").boundingBox();
    expect(brand!.x + brand!.width).toBeLessThanOrEqual(nav!.x);
    expect(nav!.x + nav!.width).toBeLessThanOrEqual(width);
    await expect(
      page.getByRole("button", { name: "¡VAMOS A JUGAR!" }),
    ).toBeInViewport();
  }
});
