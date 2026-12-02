import { test } from "node:test";
import assert from "node:assert/strict";
import { rangeResponse } from "../../scripts/service-worker/range-response.mjs";

function cached() {
  return new Response(new Uint8Array([10, 20, 30, 40, 50]), {
    headers: {
      "Content-Type": "audio/wav",
      "Content-Encoding": "gzip",
      "Content-Length": "99",
      ETag: '"same-audio"',
    },
  });
}
test("los audios guardados responden por partes con bytes y encabezados coherentes", async () => {
  const response = await rangeResponse(cached(), "bytes=0-1");
  assert.equal(response.status, 206);
  assert.equal(response.headers.get("Content-Range"), "bytes 0-1/5");
  assert.equal(response.headers.get("Content-Length"), "2");
  assert.equal(response.headers.get("Content-Encoding"), null);
  assert.equal(response.headers.get("Accept-Ranges"), "bytes");
  assert.equal(response.headers.get("Content-Type"), "audio/wav");
  assert.deepEqual(
    new Uint8Array(await response.arrayBuffer()),
    new Uint8Array([10, 20]),
  );
});
test("admite rangos abiertos y desde el final del audio", async () => {
  assert.deepEqual(
    new Uint8Array(
      await (await rangeResponse(cached(), "bytes=2-")).arrayBuffer(),
    ),
    new Uint8Array([30, 40, 50]),
  );
  assert.deepEqual(
    new Uint8Array(
      await (await rangeResponse(cached(), "bytes=-2")).arrayBuffer(),
    ),
    new Uint8Array([40, 50]),
  );
  assert.equal(
    (await rangeResponse(cached(), "bytes=0-100")).headers.get("Content-Range"),
    "bytes 0-4/5",
  );
});
test("rechaza rangos imposibles y conserva respuestas sin petición parcial", async () => {
  for (const range of [
    "bytes=5-",
    "bytes=2-1",
    "bytes=-0",
    "bytes=-",
    "bytes=0-1,3-4",
    "bytes=99999999999999999999-",
    "otro",
  ]) {
    const response = await rangeResponse(cached(), range);
    assert.equal(response.status, 416, range);
    assert.equal(response.headers.get("Content-Range"), "bytes */5");
  }
  const full = cached();
  assert.equal(await rangeResponse(full, null), full);
  const partial = new Response("OK", { status: 206 });
  assert.equal(await rangeResponse(partial, "bytes=0-1"), partial);
});
