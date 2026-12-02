import http from "node:http";
import { resolve, extname, sep } from "node:path";
import { stat } from "node:fs/promises";
import { openBank, HttpError, MAX_AUDIO_BYTES } from "./bank.mjs";
import { json, readBody, serveFile } from "./http.mjs";

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".m4a": "audio/mp4",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
};
export async function createApplication({
  root = resolve("out"),
  dataDir = resolve(".data/sounds"),
} = {}) {
  root = resolve(root);
  const bank = await openBank(dataDir);
  const server = http.createServer(async (request, response) => {
    response.setHeader("X-Content-Type-Options", "nosniff");
    try {
      const url = new URL(request.url, "http://localhost");
      let path = decodeURIComponent(url.pathname);
      if (path.startsWith("/api/bank/")) path = path.replace(/\/+$/, "");
      if (path === "/api/bank" || path.startsWith("/api/bank/")) {
        const method = request.method;
        if (!["GET", "HEAD"].includes(method)) {
          const origin = request.headers.origin;
          let sameOrigin = !origin;
          try {
            if (origin)
              sameOrigin = new URL(origin).host === request.headers.host;
          } catch {
            sameOrigin = false;
          }
          if (!sameOrigin)
            throw new HttpError(
              403,
              "Abre la vista del banco en esta aplicación para modificar los sonidos.",
            );
        }
        if (path === "/api/bank" && method === "GET") {
          json(response, 200, { sounds: await bank.list() });
          return;
        }
        if (path === "/api/bank" && method === "POST") {
          const contentType = request.headers["content-type"] || "";
          if (!contentType.startsWith("multipart/form-data;"))
            throw new HttpError(
              415,
              "Envía el archivo con el formulario de carga.",
            );
          const bytes = await readBody(request, MAX_AUDIO_BYTES + 32768);
          let form;
          try {
            form = await new Request("http://localhost/api/bank", {
              method: "POST",
              headers: { "Content-Type": contentType },
              body: bytes,
            }).formData();
          } catch {
            throw new HttpError(400, "No se pudo leer el archivo enviado.");
          }
          const file = form.get("file");
          if (
            !(file instanceof Blob) ||
            typeof file.name !== "string" ||
            form.getAll("file").length !== 1
          )
            throw new HttpError(422, "Elige un archivo de audio por carga.");
          const sound = await bank.add(
            {
              name: form.get("name"),
              category: form.get("category"),
              duration: form.get("duration"),
            },
            file.name,
            Buffer.from(await file.arrayBuffer()),
          );
          json(response, 201, sound);
          return;
        }
        const match = /^\/api\/bank\/(bank-[0-9a-f-]+)(\/audio)?$/.exec(path);
        if (match?.[2] && ["GET", "HEAD"].includes(method)) {
          const file = await bank.file(match[1]);
          await serveFile(request, response, file.path, {
            mimeType: file.mimeType,
            cache: "public, max-age=31536000, immutable",
          });
          return;
        }
        if (match && !match[2] && method === "PATCH") {
          if (
            !(request.headers["content-type"] || "").startsWith(
              "application/json",
            )
          )
            throw new HttpError(
              415,
              "Envía el nombre y la categoría como JSON.",
            );
          let fields;
          try {
            fields = JSON.parse(
              (await readBody(request, 4096)).toString("utf8"),
            );
          } catch (error) {
            if (error instanceof HttpError) throw error;
            throw new HttpError(400, "No se pudieron leer los cambios.");
          }
          if (!fields || typeof fields !== "object" || Array.isArray(fields))
            throw new HttpError(422, "Revisa el nombre y la categoría.");
          json(response, 200, await bank.edit(match[1], fields));
          return;
        }
        if (match && !match[2] && method === "DELETE") {
          await bank.archive(match[1]);
          response.writeHead(204, { "Cache-Control": "no-store" });
          response.end();
          return;
        }
        throw new HttpError(
          match || path === "/api/bank" ? 405 : 404,
          "Esta acción no está disponible.",
        );
      }
      if (!["GET", "HEAD"].includes(request.method))
        throw new HttpError(405, "Esta acción no está disponible.");
      let file = resolve(root, "." + path);
      if (file !== root && !file.startsWith(root + sep))
        throw new HttpError(403, "Esta ruta no está disponible.");
      if ((await stat(file).catch(() => undefined))?.isDirectory()) {
        if (!path.endsWith("/")) {
          response.writeHead(308, {
            Location: url.pathname + "/" + url.search,
          });
          response.end();
          return;
        }
        file = resolve(file, "index.html");
      }
      const cache =
        path === "/sw.js"
          ? "no-store"
          : path.startsWith("/_next/static/")
            ? "public, max-age=31536000, immutable"
            : "no-cache";
      await serveFile(request, response, file, {
        mimeType: types[extname(file)] || "application/octet-stream",
        cache,
      });
    } catch (error) {
      if (response.headersSent || response.destroyed) {
        if (!response.destroyed) response.destroy();
        return;
      }
      request.resume();
      const status =
        error instanceof HttpError || error.status === 503
          ? error.status
          : ["ENOSPC", "EDQUOT"].includes(error.code)
            ? 507
            : error instanceof URIError
              ? 400
              : 500;
      const message =
        error instanceof HttpError || error.status === 503
          ? error.message
          : status === 507
            ? "No queda espacio para más sonidos en el servidor."
            : status === 400
              ? "La dirección solicitada no es válida."
              : "No se pudo completar la operación. Inténtalo de nuevo.";
      if (status === 500)
        console.error("Error al atender una solicitud:", error.message);
      json(response, status, { error: message });
    }
  });
  server.requestTimeout = 120000;
  return { server, bank };
}
