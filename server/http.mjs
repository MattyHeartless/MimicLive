import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import { HttpError } from "./bank.mjs";

export function json(response, status, body) {
  const content = JSON.stringify(body);
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(content),
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(content);
}
export function readBody(request, limit) {
  if (Number(request.headers["content-length"]) > limit) {
    request.resume();
    return Promise.reject(
      new HttpError(413, "El archivo supera el tamaño permitido."),
    );
  }
  return new Promise((resolve, reject) => {
    let chunks = [],
      size = 0,
      failed = false;
    request.on("data", (chunk) => {
      if (failed) return;
      size += chunk.length;
      if (size > limit) {
        failed = true;
        chunks = [];
        reject(new HttpError(413, "El archivo supera el tamaño permitido."));
      } else chunks.push(chunk);
    });
    request.once("end", () => {
      if (!failed) resolve(Buffer.concat(chunks));
    });
    request.once("error", reject);
    request.once("aborted", () =>
      reject(
        new HttpError(400, "La carga se interrumpió. Inténtalo de nuevo."),
      ),
    );
  });
}
export async function serveFile(
  request,
  response,
  file,
  { mimeType = "application/octet-stream", cache = "no-cache" } = {},
) {
  let info;
  try {
    info = await stat(file);
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "ENOTDIR")
      throw new HttpError(404, "No se encontró el archivo.");
    throw error;
  }
  if (!info.isFile()) throw new HttpError(404, "No se encontró el archivo.");
  const headers = {
    "Content-Type": mimeType,
    "Cache-Control": cache,
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
  };
  let start = 0,
    end = info.size - 1,
    status = 200;
  const range = request.headers.range;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match || (!match[1] && !match[2])) {
      response.writeHead(416, {
        ...headers,
        "Content-Range": `bytes */${info.size}`,
      });
      response.end();
      return;
    }
    if (match[1]) {
      start = Number(match[1]);
      end = match[2] ? Math.min(Number(match[2]), end) : end;
    } else start = Math.max(0, info.size - Number(match[2]));
    if (
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      start > end ||
      start >= info.size
    ) {
      response.writeHead(416, {
        ...headers,
        "Content-Range": `bytes */${info.size}`,
      });
      response.end();
      return;
    }
    status = 206;
    headers["Content-Range"] = `bytes ${start}-${end}/${info.size}`;
  }
  headers["Content-Length"] = Math.max(0, end - start + 1);
  response.writeHead(status, headers);
  if (request.method === "HEAD" || info.size === 0) {
    response.end();
    return;
  }
  try {
    await pipeline(createReadStream(file, { start, end }), response);
  } catch (error) {
    if (error.code !== "ERR_STREAM_PREMATURE_CLOSE" && !response.destroyed)
      response.destroy(error);
  }
}
