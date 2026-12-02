import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdtemp,
  mkdir,
  readFile,
  writeFile,
  rm,
  utimes,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, dirname, basename } from "node:path";
import http from "node:http";
import { createApplication } from "../../server/app.mjs";

const wav = await readFile(
  new URL("../../public/audio/sounds/robot.wav", import.meta.url),
);
async function fixture(t) {
  const directory = await mkdtemp(join(tmpdir(), "mimic-bank-test-"));
  const root = join(directory, "out");
  const dataDir = join(directory, "sounds");
  await mkdir(join(root, "play"), { recursive: true });
  await writeFile(join(root, "index.html"), "<h1>MIMIC LIVE!</h1>");
  await writeFile(join(root, "play/index.html"), "<h1>Juego</h1>");
  await writeFile(join(root, "sw.js"), "// offline");
  const app = await createApplication({ root, dataDir });
  await new Promise((resolve) => app.server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  t.after(async () => {
    await new Promise((resolve) => app.server.close(resolve));
    await app.bank.settled();
    assert.equal(dirname(resolve(directory)), resolve(tmpdir()));
    assert.ok(basename(directory).startsWith("mimic-bank-test-"));
    await rm(directory, { recursive: true, force: true });
  });
  return { ...app, base, root, dataDir };
}
function form(name = "Robot compartido", bytes = wav, filename = "robot.wav") {
  const body = new FormData();
  body.set("file", new Blob([bytes], { type: "audio/wav" }), filename);
  body.set("name", name);
  body.set("category", "Pruebas");
  body.set("duration", "2.4");
  return body;
}
async function upload(base, name) {
  const response = await fetch(base + "/api/bank", {
    method: "POST",
    body: form(name),
  });
  assert.equal(response.status, 201);
  return response.json();
}
test("el banco se administra sin cuenta, reproduce rangos y conserva archivos retirados", async (t) => {
  const { base } = await fixture(t);
  assert.deepEqual(await (await fetch(base + "/api/bank")).json(), {
    sounds: [],
  });
  assert.deepEqual(await (await fetch(base + "/api/bank/")).json(), {
    sounds: [],
  });
  const sound = await upload(base, "Mi ruido");
  assert.match(sound.id, /^bank-[a-f0-9-]{36}$/);
  assert.equal(sound.sourceType, "shared");
  assert.equal(sound.size, wav.length);
  assert.equal(
    (await (await fetch(base + "/api/bank")).json()).sounds.length,
    1,
  );
  const file = await fetch(base + sound.sourcePath);
  assert.equal(file.headers.get("content-type"), "audio/wav");
  assert.deepEqual(Buffer.from(await file.arrayBuffer()), wav);
  const ranged = await fetch(base + sound.sourcePath, {
    headers: { Range: "bytes=0-43" },
  });
  assert.equal(ranged.status, 206);
  assert.deepEqual(
    Buffer.from(await ranged.arrayBuffer()),
    wav.subarray(0, 44),
  );
  const suffix = await fetch(base + sound.sourcePath, {
    headers: { Range: "bytes=-10" },
  });
  assert.equal(suffix.status, 206);
  assert.deepEqual(Buffer.from(await suffix.arrayBuffer()), wav.subarray(-10));
  const head = await fetch(base + sound.sourcePath, { method: "HEAD" });
  assert.equal(head.headers.get("content-length"), String(wav.length));
  assert.equal((await head.text()).length, 0);
  assert.equal(
    (
      await fetch(base + sound.sourcePath, {
        headers: { Range: "bytes=999999999-" },
      })
    ).status,
    416,
  );
  const changed = await fetch(base + "/api/bank/" + sound.id, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Robot nuevo", category: "Máquinas" }),
  });
  assert.equal(changed.status, 200);
  assert.equal((await changed.json()).name, "Robot nuevo");
  assert.equal(
    (await fetch(base + "/api/bank/" + sound.id, { method: "DELETE" })).status,
    204,
  );
  assert.deepEqual(await (await fetch(base + "/api/bank")).json(), {
    sounds: [],
  });
  assert.equal((await fetch(base + sound.sourcePath)).status, 200);
  assert.equal(
    (
      await fetch(base + "/api/bank/" + sound.id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Otra vez" }),
      })
    ).status,
    404,
  );
});
test("dos instancias sobre el mismo volumen conservan las cargas concurrentes", async (t) => {
  const { base, root, dataDir } = await fixture(t);
  const second = await createApplication({ root, dataDir });
  await new Promise((resolve) => second.server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => second.server.close(resolve)));
  const secondBase = `http://127.0.0.1:${second.server.address().port}`;
  const sounds = await Promise.all(
    Array.from({ length: 6 }, (_, i) =>
      upload(i % 2 ? secondBase : base, `Ruido ${i}`),
    ),
  );
  assert.deepEqual(
    (await second.bank.list()).map((s) => s.id).sort(),
    sounds.map((s) => s.id).sort(),
  );
  const catalogue = JSON.parse(
    await readFile(join(dataDir, "catalog.json"), "utf8"),
  );
  assert.equal(catalogue.sounds.length, 6);
});
test("rechaza archivos falsos, metadatos inválidos y solicitudes de otros sitios", async (t) => {
  const { base } = await fixture(t);
  assert.equal(
    (
      await fetch(base + "/api/bank", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      })
    ).status,
    415,
  );
  assert.equal(
    (await fetch(base + "/api/bank", { method: "POST", body: form("", wav) }))
      .status,
    422,
  );
  assert.equal(
    (
      await fetch(base + "/api/bank", {
        method: "POST",
        body: form("Fake", Buffer.from("<html>bad</html>"), "fake.wav"),
      })
    ).status,
    422,
  );
  assert.equal(
    (
      await fetch(base + "/api/bank", {
        method: "POST",
        body: form("Ataque"),
        headers: { Origin: "https://otro-sitio.example" },
      })
    ).status,
    403,
  );
  assert.deepEqual(await (await fetch(base + "/api/bank")).json(), {
    sounds: [],
  });
  assert.equal((await fetch(base + "/api/bank/bank-abc/audio")).status, 404);
  assert.equal(
    (await fetch(base + "/api/bank/%2e%2e%2fsecret/audio")).status,
    404,
  );
});
test("rechaza cargas demasiado grandes antes de leer el archivo", async (t) => {
  const { base } = await fixture(t);
  const status = await new Promise((resolve, reject) => {
    const request = http.request(
      base + "/api/bank",
      {
        method: "POST",
        headers: {
          "Content-Type": "multipart/form-data; boundary=test",
          "Content-Length": 51 * 1024 * 1024,
        },
      },
      (response) => {
        response.resume();
        resolve(response.statusCode);
      },
    );
    request.setTimeout(3000, () =>
      request.destroy(new Error("La carga excedida no se rechazó a tiempo.")),
    );
    request.on("error", reject);
    request.end();
  });
  assert.equal(status, 413);
});
test("sirve las pantallas, actualizaciones y errores HTTP sin exponer el volumen", async (t) => {
  const { base } = await fixture(t);
  assert.equal((await fetch(base + "/")).status, 200);
  assert.equal(
    (await fetch(base + "/play/")).headers.get("cache-control"),
    "no-cache",
  );
  assert.equal(
    (await fetch(base + "/sw.js")).headers.get("cache-control"),
    "no-store",
  );
  assert.equal((await fetch(base + "/data/sounds/catalog.json")).status, 404);
  assert.equal((await fetch(base + "/no-existe")).status, 404);
});
test("recupera una escritura interrumpida y conserva un catálogo dañado para su restauración", async (t) => {
  const { base, dataDir, root } = await fixture(t);
  const lock = join(dataDir, ".catalogue-lock");
  await mkdir(lock);
  const lease = join(lock, "11111111-1111-1111-1111-111111111111.lease");
  await writeFile(lease, "");
  const expired = new Date(Date.now() - 180000);
  await utimes(lease, expired, expired);
  await upload(base, "Después de recuperar");
  const catalogue = join(dataDir, "catalog.json");
  await writeFile(catalogue, "{archivo incompleto");
  await assert.rejects(
    createApplication({ root, dataDir }),
    /No se pudo abrir el catálogo/,
  );
  assert.equal(await readFile(catalogue, "utf8"), "{archivo incompleto");
});
