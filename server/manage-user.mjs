import { resolve } from "node:path";
import { openStore, disableUser, rotatePassword } from "./store.mjs";
const [action, username] = process.argv.slice(2);
if (!["disable", "rotate"].includes(action) || !username)
  throw Error("Use disable or rotate followed by username.");
const db = openStore(resolve(process.env.CRM_DB || "data/ajjun.sqlite"));
try {
  if (action === "disable") disableUser(db, username.toLowerCase());
  else {
    if (!process.env.CRM_NEW_PASSWORD)
      throw Error("Set CRM_NEW_PASSWORD securely first.");
    await rotatePassword(
      db,
      username.toLowerCase(),
      process.env.CRM_NEW_PASSWORD,
    );
  }
  console.log("Account operation complete. All existing sessions revoked.");
} finally {
  db.close();
}
