import { mkdir, readFile, rename, unlink, open } from "node:fs/promises";
import { join, extname } from "node:path";
import { randomUUID } from "node:crypto";
import { withCatalogueLock } from "./catalogue-lock.mjs";

export const MAX_AUDIO_BYTES = 50 * 1024 * 1024;
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const idPattern =
  /^bank-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const formats = {
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".m4a": "audio/mp4",
};
function fields(input) {
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const category =
    typeof input.category === "string" ? input.category.trim() : "";
  if (!name || name.length > 80)
    throw new HttpError(422, "Escribe un nombre de hasta 80 caracteres.");
  if (category.length > 40)
    throw new HttpError(422, "La categoría puede tener hasta 40 caracteres.");
  return { name, category: category || undefined };
}
function audioType(fileName, bytes) {
  const extension = extname(fileName).toLowerCase();
  const valid =
    extension === ".wav"
      ? bytes.toString("ascii", 0, 4) === "RIFF" &&
        bytes.toString("ascii", 8, 12) === "WAVE"
      : extension === ".mp3"
        ? bytes.toString("ascii", 0, 3) === "ID3" ||
          (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)
        : extension === ".ogg"
          ? bytes.toString("ascii", 0, 4) === "OggS"
          : extension === ".m4a"
            ? bytes.toString("ascii", 4, 8) === "ftyp"
            : false;
  if (bytes.length < 12 || !valid)
    throw new HttpError(422, "El archivo no es un MP3, WAV, OGG o M4A válido.");
  return { extension, mimeType: formats[extension] };
}
async function atomicWrite(file, content) {
  const temporary = `${file}.${randomUUID()}.tmp`;
  try {
    const handle = await open(temporary, "wx");
    try {
      await handle.writeFile(content);
      await handle.sync();
    } finally {
      await handle.close();
    }
    await rename(temporary, file);
  } catch (error) {
    await unlink(temporary).catch(() => {});
    throw error;
  }
}
export function publicSound(sound) {
  return {
    id: sound.id,
    name: sound.name,
    category: sound.category,
    duration: sound.duration,
    sourceType: "shared",
    purpose: "sound",
    sourcePath: `/api/bank/${sound.id}/audio`,
    createdAt: sound.createdAt,
    size: sound.size,
  };
}
export async function openBank(directory) {
  await mkdir(directory, { recursive: true });
  const cataloguePath = join(directory, "catalog.json");
  async function readCatalogue() {
    const stored = JSON.parse(await readFile(cataloguePath, "utf8"));
    if (stored.version !== 1 || !Array.isArray(stored.sounds))
      throw new Error("Catálogo incompatible.");
    const entries = stored.sounds;
    const ids = new Set();
    for (const sound of entries) {
      if (
        !idPattern.test(sound.id) ||
        ids.has(sound.id) ||
        !formats[sound.extension] ||
        sound.mimeType !== formats[sound.extension] ||
        !Number.isFinite(sound.duration) ||
        sound.duration <= 0 ||
        !Number.isFinite(sound.createdAt) ||
        !Number.isSafeInteger(sound.size) ||
        sound.size <= 0 ||
        sound.size > MAX_AUDIO_BYTES ||
        (sound.archivedAt !== undefined && !Number.isFinite(sound.archivedAt))
      )
        throw new Error("El catálogo contiene datos inválidos.");
      fields(sound);
      ids.add(sound.id);
    }
    return entries;
  }
  let entries;
  await withCatalogueLock(directory, async () => {
    try {
      entries = await readCatalogue();
    } catch (error) {
      if (error.code !== "ENOENT")
        throw new Error(
          "No se pudo abrir el catálogo del banco. Revisa su respaldo y los permisos del volumen.",
          { cause: error },
        );
      entries = [];
      await atomicWrite(
        cataloguePath,
        JSON.stringify({ version: 1, sounds: entries }),
      );
    }
  });
  let queue = Promise.resolve();
  function transaction(operation) {
    const result = queue.then(() =>
      withCatalogueLock(directory, async () => {
        entries = await readCatalogue();
        return operation();
      }),
    );
    queue = result.catch(() => {});
    return result;
  }
  async function persist(next) {
    await atomicWrite(
      cataloguePath,
      JSON.stringify({ version: 1, sounds: next }),
    );
    entries = next;
  }
  return {
    async list() {
      return (await readCatalogue())
        .filter((s) => !s.archivedAt)
        .map(publicSound);
    },
    async add(input, fileName, bytes) {
      const details = fields(input);
      const duration = Number(input.duration);
      if (!Number.isFinite(duration) || duration <= 0 || duration > 86400)
        throw new HttpError(422, "La duración del audio no es válida.");
      if (!bytes.length || bytes.length > MAX_AUDIO_BYTES)
        throw new HttpError(413, "Cada audio puede ocupar hasta 50 MB.");
      const format = audioType(fileName, bytes);
      return transaction(async () => {
        const sound = {
          id: `bank-${randomUUID()}`,
          ...details,
          ...format,
          duration,
          size: bytes.length,
          createdAt: Date.now(),
        };
        const path = join(directory, sound.id + sound.extension);
        await atomicWrite(path, bytes);
        try {
          await persist([...entries, sound]);
        } catch (error) {
          await unlink(path).catch(() => {});
          throw error;
        }
        return publicSound(sound);
      });
    },
    async edit(id, input) {
      const details = fields(input);
      return transaction(async () => {
        const current = entries.find((s) => s.id === id && !s.archivedAt);
        if (!current)
          throw new HttpError(404, "Este sonido ya no está en el banco.");
        const updated = { ...current, ...details };
        await persist(entries.map((s) => (s.id === id ? updated : s)));
        return publicSound(updated);
      });
    },
    async archive(id) {
      return transaction(async () => {
        const current = entries.find((s) => s.id === id && !s.archivedAt);
        if (!current)
          throw new HttpError(404, "Este sonido ya no está en el banco.");
        await persist(
          entries.map((s) =>
            s.id === id ? { ...s, archivedAt: Date.now() } : s,
          ),
        );
      });
    },
    async file(id) {
      if (!idPattern.test(id))
        throw new HttpError(404, "No se encontró el sonido.");
      // Retired files remain addressable so saved contests never lose their source.
      const sound = (await readCatalogue()).find((s) => s.id === id);
      if (!sound) throw new HttpError(404, "No se encontró el sonido.");
      return {
        path: join(directory, sound.id + sound.extension),
        mimeType: sound.mimeType,
      };
    },
    async settled() {
      await queue;
    },
  };
}
