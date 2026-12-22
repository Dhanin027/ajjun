import { DatabaseSync } from "node:sqlite";
import { mkdirSync, chmodSync } from "node:fs";
import { dirname } from "node:path";
import { randomBytes, createHash, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { emptyState, seed } from "../src/domain.ts";
const scryptAsync = promisify(scrypt);
const options = { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 };
export const digest = (s) => createHash("sha256").update(s).digest("hex");
export const token = () => randomBytes(32).toString("hex");
export async function hashPassword(
  password,
  salt = randomBytes(16).toString("hex"),
) {
  if (
    typeof password !== "string" ||
    password.length < 12 ||
    password.length > 128
  )
    throw new Error("Use a password between 12 and 128 characters.");
  return (
    salt +
    ":" +
    (await scryptAsync(password, salt, 64, options)).toString("hex")
  );
}
export async function checkPassword(password, stored) {
  if (typeof password !== "string" || password.length > 128 || !stored)
    return false;
  const [salt, hash] = stored.split(":");
  const actual = await scryptAsync(password, salt, 64, options);
  return timingSafeEqual(actual, Buffer.from(hash, "hex"));
}
export function openStore(path, { demo = false } = {}) {
  process.umask(0o077);
  if (path !== ":memory:")
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(path);
  if (path !== ":memory:") chmodSync(path, 0o600);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, password TEXT NOT NULL, role TEXT CHECK(role IN ('admin','staff','viewer')) NOT NULL, active INTEGER DEFAULT 1 NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,csrf TEXT NOT NULL,expires INTEGER NOT NULL,seen INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS workspace(id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, state TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,actor INTEGER REFERENCES users(id),event TEXT NOT NULL,created TEXT NOT NULL);
 `);
  db.prepare("INSERT OR IGNORE INTO workspace VALUES(1,0,?)").run(
    JSON.stringify(demo ? seed() : emptyState()),
  );
  return db;
}
export function readState(db) {
  const row = db
    .prepare("SELECT state, revision FROM workspace WHERE id=1")
    .get();
  const state = JSON.parse(row.state);
  if (!Array.isArray(state.leads)) state.leads = [];
  return { state, revision: row.revision };
}
export function audit(db, actor, event) {
  db.prepare("INSERT INTO audit(actor,event,created) VALUES(?,?,?)").run(
    actor,
    event,
    new Date().toISOString(),
  );
}
export async function addUser(db, username, password, role) {
  if (
    !/^[a-z0-9._-]{3,60}$/.test(username) ||
    !["admin", "staff", "viewer"].includes(role)
  )
    throw new Error("Invalid username or role.");
  const encoded = await hashPassword(password);
  db.prepare("INSERT INTO users(username,password,role) VALUES(?,?,?)").run(
    username,
    encoded,
    role,
  );
}
export function disableUser(db, username) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const user = db
      .prepare("SELECT id,role,active FROM users WHERE username=?")
      .get(username);
    if (!user || !user.active) throw Error("Active account not found.");
    if (
      user.role === "admin" &&
      db
        .prepare(
          "SELECT count(*) AS n FROM users WHERE role='admin' AND active=1",
        )
        .get().n <= 1
    )
      throw Error("Cannot disable the last active administrator.");
    db.prepare("UPDATE users SET active=0 WHERE id=?").run(user.id);
    db.prepare("DELETE FROM sessions WHERE user_id=?").run(user.id);
    audit(db, null, "account_disabled:" + user.role);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
export async function rotatePassword(db, username, password) {
  const encoded = await hashPassword(password);
  db.exec("BEGIN IMMEDIATE");
  try {
    const u = db
      .prepare("SELECT id,role,active FROM users WHERE username=?")
      .get(username);
    if (!u || !u.active) throw Error("Active account not found.");
    db.prepare("UPDATE users SET password=? WHERE id=?").run(encoded, u.id);
    db.prepare("DELETE FROM sessions WHERE user_id=?").run(u.id);
    audit(db, null, "password_rotated:" + u.role);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
