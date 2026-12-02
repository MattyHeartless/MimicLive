import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

declare global {
  interface Window {
    microphoneTest: {
      streams: MediaStream[];
      requests: number;
      grantLater?: () => Promise<void>;
    };
  }
}

// Exercise the real browser recorder with a synthetic input, never a physical mic.
test.use({
  permissions: ["microphone"],
  launchOptions: {
    channel: "msedge",
    args: ["--use-fake-device-for-media-stream"],
  },
});

async function participants(page: Page) {
  await page.addInitScript(() => {
    window.microphoneTest = { streams: [], requests: 0 };
    const original = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      window.microphoneTest.requests++;
      const stream = await original(constraints);
      window.microphoneTest.streams.push(stream);
      return stream;
    };
  });
  await page.goto("/play/");
  await page
    .getByRole("button", { name: "Participantes", exact: true })
    .click();
}

async function microphoneStopped(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() =>
        window.microphoneTest.streams.every((stream) =>
          stream.getTracks().every((track) => track.readyState === "ended"),
        ),
      ),
    )
    .toBe(true);
}

test("grabar, escuchar, guardar y recuperar la bienvenida con respaldo", async ({
  page,
}) => {
  await participants(page);
  await page.getByRole("button", { name: "Agregar participante" }).click();
  await page
    .getByRole("textbox", { name: "Nombre o nickname" })
    .fill("DJ Micrófono");
  expect(await page.evaluate(() => window.microphoneTest.requests)).toBe(0);
  await page.getByRole("button", { name: "Grabar con micrófono" }).click();
  await expect(page.getByLabel("Tiempo de grabación")).toContainText(
    "0:01 / 1:00",
  );
  await expect(
    page.getByRole("button", { name: "Guardar participante" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Detener grabación" }).click();
  await expect(page.getByText("Escucha cómo quedó")).toBeVisible();
  await microphoneStopped(page);
  await page
    .getByRole("button", {
      name: "Reproducir Grabación de bienvenida",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Pausar Grabación de bienvenida",
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Usar esta grabación" }).click();
  await page.getByRole("button", { name: "Guardar participante" }).click();
  await expect(
    page.getByRole("heading", { name: "DJ Micrófono", exact: true }),
  ).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", { name: "Participantes", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: "Reproducir Bienvenida de DJ Micrófono",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Pausar Bienvenida de DJ Micrófono",
      exact: true,
    }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Abrir ajustes y respaldos" }).click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar respaldo" }).click();
  const path = await (await downloadPromise).path();
  const backup = JSON.parse(await readFile(path!, "utf8"));
  const recorded = backup.sounds.find(
    (s: { name: string }) => s.name === "Bienvenida de DJ Micrófono",
  );
  expect(recorded.audioData).toMatch(/^data:audio\/(webm|mp4|ogg);base64,/);
  expect(recorded.duration).toBeGreaterThan(0.2);
  await page.locator('input[type="file"]').setInputFiles(path!);
  await page.getByRole("button", { name: "Importar y reemplazar" }).click();
  await expect(
    page.getByText("Respaldo importado. Todos los datos quedaron guardados."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cerrar ventana" }).click();
  await page
    .getByRole("button", {
      name: "Reproducir Bienvenida de DJ Micrófono",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Pausar Bienvenida de DJ Micrófono",
      exact: true,
    }),
  ).toBeVisible();
});

test("cancelar y cerrar detienen el micrófono sin reemplazar la bienvenida", async ({
  page,
}) => {
  await participants(page);
  await page
    .locator(".participant-card")
    .first()
    .getByRole("button", { name: "Editar", exact: true })
    .click();
  await page
    .locator('input[type="file"]')
    .setInputFiles("public/audio/sounds/robot.wav");
  await expect(
    page.getByRole("button", { name: "Guardar participante" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Guardar participante" }).click();
  await page
    .locator(".participant-card")
    .first()
    .getByRole("button", { name: "Editar", exact: true })
    .click();
  await page.getByRole("button", { name: "Grabar con micrófono" }).click();
  await expect(
    page.getByRole("button", { name: "Detener grabación" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancelar grabación" }).click();
  await microphoneStopped(page);
  await expect(
    page
      .getByRole("dialog")
      .getByRole("button", { name: "Reproducir robot", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Grabar con micrófono" }).click();
  await expect(
    page.getByRole("button", { name: "Detener grabación" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await microphoneStopped(page);
  await expect(
    page.getByRole("button", { name: "Reproducir robot", exact: true }),
  ).toBeVisible();
});

test("permiso rechazado y navegador sin grabadora mantienen disponible la carga de archivos", async ({
  page,
}) => {
  await participants(page);
  await page.getByRole("button", { name: "Agregar participante" }).click();
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("Denied", "NotAllowedError");
    };
  });
  await page.getByRole("button", { name: "Grabar con micrófono" }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "No se permitió usar el micrófono",
  );
  await expect(page.locator('input[type="file"]')).toBeEnabled();
  await page.evaluate(() =>
    Object.defineProperty(window, "MediaRecorder", {
      value: undefined,
      configurable: true,
    }),
  );
  await page.getByRole("button", { name: "Grabar con micrófono" }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "Este navegador no permite grabar audio aquí",
  );
  await expect(page.locator('input[type="file"]')).toBeEnabled();
});

test("un permiso concedido después de cerrar la ventana no deja el micrófono encendido", async ({
  page,
}) => {
  await participants(page);
  await page.getByRole("button", { name: "Agregar participante" }).click();
  await page.evaluate(() => {
    const original = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    navigator.mediaDevices.getUserMedia = () =>
      new Promise((resolve) => {
        window.microphoneTest.grantLater = async () => {
          resolve(await original({ audio: true }));
        };
      });
  });
  await page.getByRole("button", { name: "Grabar con micrófono" }).click();
  await expect(
    page.getByText("Permite usar el micrófono en el aviso del navegador."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cerrar ventana" }).click();
  await page.evaluate(() => window.microphoneTest.grantLater!());
  await expect
    .poll(() => page.evaluate(() => window.microphoneTest.streams.length))
    .toBe(1);
  await microphoneStopped(page);
});
