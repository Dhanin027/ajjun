import { resolve } from "node:path";
import { openStore, addUser, audit } from "./store.mjs";
const [username, role = "admin"] = process.argv.slice(2);
if (!username || !process.env.CRM_NEW_PASSWORD)
  throw Error(
    "Set CRM_NEW_PASSWORD securely in the shell and specify username and role. Never put password in arguments.",
  );
const db = openStore(resolve(process.env.CRM_DB || "data/ajjun.sqlite"));
try {
  await addUser(db, username.toLowerCase(), process.env.CRM_NEW_PASSWORD, role);
  audit(db, null, "account_created:" + role);
  console.log("User created:", username, role);
} finally {
  db.close();
}
