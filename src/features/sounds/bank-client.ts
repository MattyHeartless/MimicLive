import type { Sound } from "@/types/domain";
export type SharedSound = Sound & { sourceType: "shared"; size: number };
const MAX_BYTES = 50 * 1024 * 1024;

async function bankRequest(path: string, options?: RequestInit) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 120000);
  try {
    const response = await fetch(path, {
      ...options,
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) {
      const error = await response.json().catch(() => undefined);
      throw new Error(
        typeof error?.error === "string"
          ? error.error
          : "No se pudo conectar al banco. Tus sonidos guardados siguen disponibles.",
      );
    }
    if (response.status === 204) return undefined;
    return await response.json();
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError")
      throw new Error("La conexión tardó demasiado. Inténtalo de nuevo.");
    if (error instanceof TypeError || error instanceof SyntaxError)
      throw new Error(
        "No se pudo conectar al banco. Tus sonidos guardados siguen disponibles.",
      );
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
export async function listBank(): Promise<SharedSound[]> {
  const result = await bankRequest("/api/bank");
  if (
    !Array.isArray(result?.sounds) ||
    result.sounds.some(
      (s: SharedSound) =>
        !s ||
        !/^bank-[0-9a-f-]{36}$/.test(s.id) ||
        typeof s.name !== "string" ||
        s.sourceType !== "shared" ||
        s.sourcePath !== `/api/bank/${s.id}/audio` ||
        !Number.isFinite(s.duration) ||
        s.duration <= 0 ||
        !Number.isSafeInteger(s.size) ||
        s.size <= 0 ||
        s.size > MAX_BYTES,
    )
  )
    throw new Error("No se pudo leer la lista del banco. Inténtalo de nuevo.");
  return result.sounds;
}
export async function addToBank(
  file: File,
  name: string,
  category: string,
  duration: number,
): Promise<SharedSound> {
  const form = new FormData();
  form.set("file", file);
  form.set("name", name);
  form.set("category", category);
  form.set("duration", String(duration));
  return bankRequest("/api/bank", { method: "POST", body: form });
}
export async function editBank(
  soundId: string,
  name: string,
  category: string,
) {
  return bankRequest(`/api/bank/${encodeURIComponent(soundId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, category }),
  });
}
export async function retireBank(soundId: string) {
  return bankRequest(`/api/bank/${encodeURIComponent(soundId)}`, {
    method: "DELETE",
  });
}
export async function downloadBank(sound: SharedSound): Promise<Sound> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 120000);
  try {
    const response = await fetch(sound.sourcePath!, {
      signal: controller.signal,
    });
    if (!response.ok || !response.body)
      throw new Error("No se pudo descargar el sonido. Inténtalo de nuevo.");
    const reader = response.body.getReader();
    const chunks: BlobPart[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        throw new Error("El audio supera los 50 MB permitidos.");
      }
      chunks.push(value as Uint8Array<ArrayBuffer>);
    }
    if (!size) throw new Error("El archivo de audio está vacío.");
    const type = (response.headers.get("Content-Type") || "").split(";")[0];
    if (!type.startsWith("audio/"))
      throw new Error("El archivo recibido no contiene un audio válido.");
    return { ...sound, audioBlob: new Blob(chunks, { type }) };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError")
      throw new Error("La descarga tardó demasiado. Inténtalo de nuevo.");
    if (error instanceof TypeError)
      throw new Error("Conéctate a internet para descargar este sonido.");
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
