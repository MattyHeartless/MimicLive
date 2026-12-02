import { resolve } from "node:path";
import { createApplication } from "./app.mjs";

const port = Number(process.env.PORT || 4317);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error("El puerto configurado no es válido.");
const host = process.env.MIMIC_HOST || "127.0.0.1";
const { server, bank } = await createApplication({
  root: resolve("out"),
  dataDir: process.env.BANK_DATA_DIR || resolve(".data/sounds"),
});
server.listen(port, host, () =>
  console.log(
    `MIMIC LIVE! http://${host}:${port} · Banco de sonidos disponible`,
  ),
);
let closing = false;
async function shutdown() {
  if (closing) return;
  closing = true;
  await new Promise((resolve) => server.close(resolve));
  await bank.settled();
}
process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
