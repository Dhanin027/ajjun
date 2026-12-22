import { resolve } from "node:path";
import { openStore } from "./store.mjs";
import { createApp } from "./app.mjs";
const host = "127.0.0.1",
  port = Number(process.env.CRM_PORT || 8780);
if (!Number.isInteger(port) || port < 1024 || port > 65535)
  throw Error("Invalid CRM_PORT");
const origin = process.env.CRM_ORIGIN || "http://127.0.0.1:" + port;
const db = openStore(resolve(process.env.CRM_DB || "data/ajjun.sqlite"));
if (
  !db
    .prepare("SELECT 1 FROM users WHERE role='admin' AND active=1 LIMIT 1")
    .get()
)
  throw Error(
    "Create an administrator with npm run user:add first. No default accounts exist.",
  );
const app = await createApp({ db, origin, staticDir: resolve("dist-secure") });
app.listen(port, host, () =>
  console.log(
    "Ajjun secure mode listening on " + origin + " (bound to localhost)",
  ),
);
for (const sig of ["SIGINT", "SIGTERM"])
  process.on(sig, () =>
    app.close(() => {
      db.close();
      process.exit(0);
    }),
  );
