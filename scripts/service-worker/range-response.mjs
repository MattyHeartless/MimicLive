// Self-contained: embedded into the generated service worker at build time.
export async function rangeResponse(response, range) {
  if (!range || response.status !== 200) return response;
  const blob = await response.blob();
  const size = blob.size;
  const headers = new Headers(response.headers);
  // Cache API exposes decoded bytes, even when origin headers describe gzip/zstd.
  headers.delete("Content-Encoding");
  headers.delete("Transfer-Encoding");
  headers.delete("Content-Length");
  headers.delete("Content-Range");
  headers.set("Accept-Ranges", "bytes");
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  let start = 0,
    end = size - 1;
  let valid = !!match && !!(match[1] || match[2]);
  if (valid) {
    if (match[1]) {
      start = Number(match[1]);
      const requestedEnd = match[2] ? Number(match[2]) : end;
      valid = Number.isSafeInteger(requestedEnd);
      end = Math.min(requestedEnd, end);
    } else {
      const suffix = Number(match[2]);
      valid = Number.isSafeInteger(suffix) && suffix > 0;
      start = Math.max(0, size - suffix);
    }
  }
  if (
    !valid ||
    !size ||
    !Number.isSafeInteger(start) ||
    start < 0 ||
    start > end ||
    start >= size
  ) {
    headers.set("Content-Range", `bytes */${size}`);
    headers.set("Content-Length", "0");
    return new Response(null, { status: 416, headers });
  }
  headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  headers.set("Content-Length", String(end - start + 1));
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    statusText: "Partial Content",
    headers,
  });
}
