import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MyinstantsService,
  myinstantsUrl,
} from "../src/features/sounds/myinstants-service";
import { importBackup } from "../src/lib/backup/backup";
import type { Snapshot } from "../src/types/domain";

const config = {
  baseUrl: "https://api.example.com/v1/",
  authorization: "Permiso de prueba",
};
const item = {
  id: "hola-123",
  title: "Hola",
  url: "https://www.myinstants.com/en/instant/hola-123/",
  mp3: "https://www.myinstants.com/media/sounds/hola.mp3",
};
function response(page = 1) {
  return Response.json({ status: 200, page, has_next: page < 3, data: [item] });
}

test("contrato: México, búsqueda, recientes, páginas y caché sin consultas duplicadas", async () => {
  let now = 10000;
  const urls: URL[] = [];
  const service = new MyinstantsService(
    config,
    async (input) => {
      const url = new URL(String(input));
      urls.push(url);
      return response(Number(url.searchParams.get("page")));
    },
    () => now,
  );
  const [a, b] = await Promise.all([
    service.list("trending"),
    service.list("trending"),
  ]);
  assert.deepEqual(a, b);
  assert.equal(urls.length, 1);
  assert.equal(urls[0].pathname, "/v1/trending");
  assert.equal(urls[0].searchParams.get("q"), "mx");
  a.sounds.length = 0;
  assert.equal((await service.list("trending")).sounds.length, 1);
  now += 1000;
  await service.list("best", "", 2);
  assert.equal(urls[1].searchParams.get("q"), "mx");
  assert.equal(urls[1].searchParams.get("page"), "2");
  now += 1000;
  await service.list("search", " qué risa ");
  assert.equal(urls[2].searchParams.get("q"), "qué risa");
  now += 1000;
  await service.list("recent");
  assert.equal(urls[3].searchParams.has("q"), false);
  now += 301000;
  await service.list("trending");
  assert.equal(urls.length, 5);
});
test("bloquea consultas sin autorización y rechaza desafíos HTML sin ejecutarlos", async () => {
  let requests = 0;
  const request: typeof fetch = async () => {
    requests++;
    return new Response("<script>challenge()</script>", {
      headers: { "Content-Type": "text/html" },
    });
  };
  await assert.rejects(
    new MyinstantsService({ ...config, authorization: "" }, request).list(
      "recent",
    ),
    /autorización/,
  );
  assert.equal(requests, 0);
  await assert.rejects(
    new MyinstantsService(config, request).list("recent"),
    /no está disponible/,
  );
  assert.equal(requests, 1);
});
test("maneja CORS/red, respuestas cambiadas y referencias ajenas al proveedor", async () => {
  await assert.rejects(
    new MyinstantsService(config, async () => {
      throw new TypeError("Failed to fetch");
    }).list("recent"),
    /biblioteca/,
  );
  await assert.rejects(
    new MyinstantsService(config, async () => Response.json({ data: [] })).list(
      "recent",
    ),
    /cambió/,
  );
  for (const url of [
    "http://www.myinstants.com/media/sounds/a.mp3",
    "https://evil.com/media/sounds/a.mp3",
    "https://www.myinstants.com@evil.com/media/sounds/a.mp3",
    "https://www.myinstants.com/media/sounds/a.mp3?redirect=evil",
    "https://www.myinstants.com:4430/media/sounds/a.mp3",
  ])
    assert.throws(() => myinstantsUrl(url, true));
});
test("limita consultas y respeta la pausa 429 sin reintentar automáticamente", async () => {
  let now = 0;
  const service = new MyinstantsService(
    config,
    async () =>
      new Response(null, { status: 429, headers: { "Retry-After": "120" } }),
    () => now,
  );
  await assert.rejects(service.list("recent"), /pidió una pausa/);
  now += 61000;
  await assert.rejects(service.list("recent"), /Espera/);
  now += 60000;
  await assert.rejects(service.list("recent"), /pidió una pausa/);
  const normal = new MyinstantsService(
    config,
    async (input) =>
      response(Number(new URL(String(input)).searchParams.get("page"))),
    () => now,
  );
  for (let page = 1; page <= 10; page++) {
    await normal.list("recent", "", page);
    now += 1000;
  }
  await assert.rejects(normal.list("recent", "", 11), /Espera/);
});
test("solo descarga un MP3 autorizado, valida tamaño y contenido", async () => {
  const sound = {
    id: item.id,
    name: item.title,
    sourceUrl: item.url,
    mp3: item.mp3,
  };
  let requests = 0;
  const service = new MyinstantsService(config, async () => {
    requests++;
    return new Response(new Uint8Array([0x49, 0x44, 0x33, 1]), {
      headers: { "Content-Type": "audio/mpeg" },
    });
  });
  await assert.rejects(service.download(sound, ""), /autorización/);
  assert.equal(requests, 0);
  assert.equal((await service.download(sound, "Soy el autor")).size, 4);
  assert.equal(requests, 1);
  await assert.rejects(
    new MyinstantsService(
      config,
      async () =>
        new Response("fake", { headers: { "Content-Type": "audio/mpeg" } }),
    ).download(sound, "Permiso"),
    /MP3 válido/,
  );
  await assert.rejects(
    new MyinstantsService(
      config,
      async () =>
        new Response("", {
          headers: {
            "Content-Type": "audio/mpeg",
            "Content-Length": "52428801",
          },
        }),
    ).download(sound, "Permiso"),
    /tamaño/,
  );
});
test("respaldo conserva procedencia y bytes; rechaza reproducción remota y audio ausente", async () => {
  const data: Snapshot = {
    version: 1,
    participants: [],
    contests: [],
    preferences: {
      master: 1,
      sound: 1,
      welcome: 1,
      sfx: 1,
      muteEffects: false,
      muted: false,
      motion: true,
    },
    sounds: [],
  };
  const sound = {
    id: "copy",
    name: "Hola",
    sourceType: "uploaded",
    duration: 1,
    createdAt: 1,
    external: {
      provider: "myinstants",
      id: item.id,
      sourceUrl: item.url,
      permissionReference: "Soy su autor",
      importedAt: 1,
    },
    audioData: "data:audio/mpeg;base64,SUQzAQ==",
  };
  const file = (value: unknown) =>
    new File([JSON.stringify(value)], "backup.json");
  const restored = await importBackup(file({ ...data, sounds: [sound] }));
  assert.deepEqual(restored.sounds[0].external, sound.external);
  assert.equal(restored.sounds[0].audioBlob?.size, 4);
  await assert.rejects(
    importBackup(
      file({ ...data, sounds: [{ ...sound, sourcePath: item.mp3 }] }),
    ),
    /dentro del respaldo/,
  );
  await assert.rejects(
    importBackup(
      file({ ...data, sounds: [{ ...sound, audioData: undefined }] }),
    ),
    /audio/,
  );
});
