import {
  mkdir,
  readdir,
  stat,
  unlink,
  rmdir,
  writeFile,
  utimes,
} from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";

// A brief disk lease also coordinates old/new containers during replacement.
export async function withCatalogueLock(directory, operation) {
  const lock = join(directory, ".catalogue-lock");
  const lease = join(lock, `${randomUUID()}.lease`);
  const deadline = Date.now() + 15000;
  for (;;) {
    try {
      await mkdir(lock);
      break;
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      const files = await readdir(lock).catch(() => []);
      for (const file of files) {
        if (!/^[0-9a-f-]{36}\.lease$/.test(file)) continue;
        const path = join(lock, file);
        const info = await stat(path).catch(() => undefined);
        if (info && Date.now() - info.mtimeMs > 120000)
          await unlink(path).catch(() => {});
      }
      const info = await stat(lock).catch(() => undefined);
      if (!files.length && info && Date.now() - info.mtimeMs > 120000)
        await rmdir(lock).catch(() => {});
      else if (files.length) await rmdir(lock).catch(() => {});
      if (Date.now() > deadline) {
        const busy = new Error(
          "El banco está terminando otra carga. Inténtalo de nuevo en un momento.",
        );
        busy.status = 503;
        throw busy;
      }
      await delay(30);
    }
  }
  try {
    await writeFile(lease, "", { flag: "wx" });
  } catch (error) {
    await rmdir(lock).catch(() => {});
    throw error;
  }
  const heartbeat = setInterval(() => {
    const now = new Date();
    void utimes(lease, now, now).catch(() => {});
  }, 30000);
  heartbeat.unref();
  try {
    return await operation();
  } finally {
    clearInterval(heartbeat);
    await unlink(lease).catch(() => {});
    await rmdir(lock).catch(() => {});
  }
}
