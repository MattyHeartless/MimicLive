export type Feed = "trending" | "search" | "recent" | "best";
export interface ExternalSound {
  id: string;
  name: string;
  sourceUrl: string;
  mp3: string;
}
export interface SoundPage {
  sounds: ExternalSound[];
  page: number;
  hasNext: boolean;
}
const MAX_BYTES = 50 * 1024 * 1024;
const unavailable =
  "Myinstants no está disponible o no permite esta conexión. Tu biblioteca y tus concursos siguen funcionando.";

export function myinstantsUrl(value: unknown, audio = false): string {
  if (typeof value !== "string")
    throw new Error("Myinstants devolvió un enlace inválido.");
  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    !["www.myinstants.com", "myinstants.com"].includes(url.hostname) ||
    url.port ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !(
      audio
        ? /^\/media\/sounds\/[\w%.-]+\.mp3$/i
        : /^\/[a-z]{2}(?:-[a-z]{2})?\/instant\/[\w-]+\/$/i
    ).test(url.pathname)
  )
    throw new Error(
      "El enlace recibido no pertenece a un sonido de Myinstants.",
    );
  return url.href;
}

/** Direct CORS requests only. No scraping, challenge execution or proxy fallback. */
export class MyinstantsService {
  private cache = new Map<string, { expires: number; value: SoundPage }>();
  private pending = new Map<string, Promise<SoundPage>>();
  private requests: number[] = [];
  private blockedUntil = 0;
  private lastRequest = -Infinity;
  constructor(
    private config: { baseUrl: string; authorization: string },
    private request: typeof fetch = (...args) => fetch(...args),
    private now: () => number = Date.now,
  ) {}
  get enabled() {
    return Boolean(this.config.authorization.trim());
  }
  private authorize() {
    if (!this.enabled)
      throw new Error(
        "La conexión está pendiente de autorización de Myinstants. Puedes seguir usando tu biblioteca y el banco compartido.",
      );
  }
  private limit() {
    const now = this.now();
    this.requests = this.requests.filter((t) => now - t < 60000);
    if (
      now < this.blockedUntil ||
      now - this.lastRequest < 1000 ||
      this.requests.length >= 10
    )
      throw new Error(
        "Espera un momento antes de consultar Myinstants otra vez.",
      );
    this.lastRequest = now;
    this.requests.push(now);
  }
  private async fetch(url: string, maxBytes: number, audio = false) {
    this.authorize();
    this.limit();
    try {
      const response = await this.request(url, {
        mode: "cors",
        credentials: "omit",
        redirect: "error",
        signal: AbortSignal.timeout(20000),
        cache: "no-store",
      });
      if (response.status === 429) {
        const seconds = Number(response.headers.get("retry-after"));
        this.blockedUntil =
          this.now() +
          Math.max(
            60000,
            Number.isFinite(seconds)
              ? Math.min(seconds * 1000, 3600000)
              : 60000,
          );
        throw new Error("Myinstants pidió una pausa. Inténtalo más tarde.");
      }
      if (!response.ok) throw new Error(unavailable);
      const type = response.headers.get("content-type") || "";
      if (
        !(
          audio
            ? /^(audio\/(mpeg|mp3)|application\/octet-stream)(;|$)/i
            : /^application\/json(;|$)/i
        ).test(type)
      )
        throw new Error(unavailable);
      if (Number(response.headers.get("content-length")) > maxBytes)
        throw new Error("El archivo recibido supera el tamaño permitido.");
      const reader = response.body?.getReader();
      if (!reader) throw new Error(unavailable);
      const chunks: Uint8Array<ArrayBuffer>[] = [];
      let size = 0;
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > maxBytes)
            throw new Error("El archivo recibido supera el tamaño permitido.");
          chunks.push(new Uint8Array(value));
        }
      } catch (error) {
        await reader.cancel();
        throw error;
      } finally {
        reader.releaseLock();
      }
      return new Blob(chunks, {
        type: audio ? "audio/mpeg" : "application/json",
      });
    } catch (error) {
      if (
        error instanceof TypeError ||
        (error instanceof Error &&
          ["TimeoutError", "AbortError"].includes(error.name))
      )
        throw new Error(unavailable);
      throw error;
    }
  }
  async list(feed: Feed, query = "", page = 1): Promise<SoundPage> {
    this.authorize();
    if (
      !["trending", "search", "recent", "best"].includes(feed) ||
      !Number.isSafeInteger(page) ||
      page < 1 ||
      page > 1000 ||
      query.length > 100
    )
      throw new Error("Revisa la búsqueda o la página solicitada.");
    const base = new URL(this.config.baseUrl);
    if (
      base.protocol !== "https:" ||
      base.username ||
      base.password ||
      base.search ||
      base.hash
    )
      throw new Error("Configura una dirección HTTPS válida para la API.");
    const url = new URL(feed, base.href.replace(/\/?$/, "/"));
    url.searchParams.set("page", String(page));
    if (feed !== "recent")
      url.searchParams.set("q", feed === "search" ? query.trim() : "mx");
    const key = url.href;
    const cached = this.cache.get(key);
    if (cached && cached.expires > this.now())
      return structuredClone(cached.value);
    const existing = this.pending.get(key);
    if (existing) return structuredClone(await existing);
    const promise = this.load(key, page);
    this.pending.set(key, promise);
    try {
      return structuredClone(await promise);
    } finally {
      this.pending.delete(key);
    }
  }
  private async load(url: string, page: number): Promise<SoundPage> {
    const blob = await this.fetch(url, 1024 * 1024);
    let data;
    try {
      data = JSON.parse(await blob.text());
    } catch {
      throw new Error(
        "La API no devolvió datos válidos. Tu biblioteca sigue disponible.",
      );
    }
    if (
      data.status !== 200 ||
      !Array.isArray(data.data) ||
      data.data.length > 100 ||
      data.page !== page ||
      typeof data.has_next !== "boolean"
    )
      throw new Error(
        "La API cambió su respuesta. Tu biblioteca sigue disponible.",
      );
    const sounds: ExternalSound[] = data.data.map(
      (s: Record<string, unknown>) => {
        if (
          typeof s.id !== "string" ||
          !/^[\w-]{1,200}$/.test(s.id) ||
          typeof s.title !== "string" ||
          !s.title.trim() ||
          s.title.length > 300
        )
          throw new Error("La API devolvió un sonido inválido.");
        const sourceUrl = myinstantsUrl(s.url);
        if (!new URL(sourceUrl).pathname.endsWith(`/instant/${s.id}/`))
          throw new Error("La API devolvió una referencia inconsistente.");
        return {
          id: s.id,
          name: s.title.trim(),
          sourceUrl,
          mp3: myinstantsUrl(s.mp3, true),
        };
      },
    );
    const value = {
      sounds: [...new Map(sounds.map((s) => [s.id, s])).values()],
      page,
      hasNext: data.has_next,
    };
    if (this.cache.size >= 30)
      this.cache.delete(this.cache.keys().next().value!);
    this.cache.set(url, { value, expires: this.now() + 300000 });
    return value;
  }
  async download(
    sound: ExternalSound,
    permissionReference: string,
  ): Promise<Blob> {
    this.authorize();
    if (!permissionReference.trim())
      throw new Error("Indica la autorización de uso de este audio.");
    myinstantsUrl(sound.sourceUrl);
    const blob = await this.fetch(
      myinstantsUrl(sound.mp3, true),
      MAX_BYTES,
      true,
    );
    const bytes = new Uint8Array(await blob.slice(0, 3).arrayBuffer());
    if (
      !(bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) &&
      !(bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)
    )
      throw new Error("La descarga no contiene un MP3 válido.");
    return blob;
  }
}
