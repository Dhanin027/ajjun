import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { actionSchema, execute, permitted } from "../src/actions.ts";
import {
  audit,
  checkPassword,
  digest,
  readState,
  token,
  hashPassword,
} from "./store.mjs";

const MAX_BODY = 128 * 1024,
  SESSION_MS = 8 * 60 * 60 * 1000,
  IDLE_MS = 30 * 60 * 1000;
const sessionCookie = "ajjun_session";
const loginSchema = z
  .object({
    username: z
      .string()
      .min(3)
      .max(60)
      .regex(/^[a-zA-Z0-9._-]+$/),
    password: z.string().min(1).max(128),
  })
  .strict();
const commandSchema = z
  .object({ revision: z.number().int().nonnegative(), action: actionSchema })
  .strict();
class HttpError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}
const equal = (a, b) =>
  typeof a === "string" &&
  typeof b === "string" &&
  /^[a-f0-9]{64}$/.test(a) &&
  /^[a-f0-9]{64}$/.test(b) &&
  timingSafeEqual(Buffer.from(a), Buffer.from(b));
function security(res) {
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'",
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
}
function send(res, code, data) {
  res.writeHead(code, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(data));
}
async function json(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers["content-type"] || ""))
    throw new HttpError(415, "JSON required.");
  if (Number(req.headers["content-length"] || 0) > MAX_BODY)
    throw new HttpError(413, "Request too large.");
  let size = 0,
    chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new HttpError(413, "Request too large.");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new HttpError(400, "Invalid JSON.");
  }
}
function cookie(req) {
  return (
    (req.headers.cookie || "")
      .split(";")
      .map((c) => c.trim())
      .find((c) => c.startsWith(sessionCookie + "="))
      ?.slice(sessionCookie.length + 1) || ""
  );
}
function session(db, req) {
  const t = cookie(req);
  if (!/^[a-f0-9]{64}$/.test(t)) return null;
  const now = Date.now(),
    h = digest(t);
  const row = db
    .prepare(
      "SELECT sessions.*,users.username,users.role,users.active FROM sessions JOIN users ON users.id=sessions.user_id WHERE hash=?",
    )
    .get(h);
  if (!row || !row.active || row.expires <= now || row.seen <= now - IDLE_MS) {
    db.prepare("DELETE FROM sessions WHERE hash=?").run(h);
    return null;
  }
  if (now - row.seen > 60000)
    db.prepare("UPDATE sessions SET seen=? WHERE hash=?").run(now, h);
  return row;
}
export async function createApp({ db, origin, staticDir }) {
  const parsed = new URL(origin);
  if (
    parsed.origin !== origin ||
    !["https:", "http:"].includes(parsed.protocol) ||
    (parsed.protocol === "http:" &&
      !["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname))
  )
    throw new Error(
      "CRM_ORIGIN must be an exact HTTPS origin or local HTTP origin.",
    );
  const secure = parsed.protocol === "https:";
  const formatCookie = (value, age) =>
    sessionCookie +
    "=" +
    value +
    "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" +
    age +
    (secure ? "; Secure" : "");
  const dummy = await hashPassword(token());
  const attempts = new Map();
  let concurrent = 0;
  const checkRate = (key) => {
    const now = Date.now();
    for (const [k, v] of attempts) if (v.until <= now) attempts.delete(k);
    const old = attempts.get(key) || { count: 0, until: now + 15 * 60 * 1000 };
    if (
      old.count >= 5 ||
      (attempts.size >= 1000 && !attempts.has(key)) ||
      concurrent >= 2
    )
      throw new HttpError(429, "Too many login attempts. Try later.");
    attempts.set(key, { count: old.count + 1, until: old.until });
  };
  return createServer(async (req, res) => {
    security(res);
    if (secure) res.setHeader("Strict-Transport-Security", "max-age=31536000");
    try {
      const host = req.headers.host;
      if (host !== parsed.host) throw new HttpError(400, "Invalid host.");
      const url = new URL(req.url, origin);
      const path = url.pathname;
      const method = req.method;
      if (path.startsWith("/api/")) {
        if (
          method !== "GET" &&
          method !== "HEAD" &&
          req.headers.origin !== origin
        )
          throw new HttpError(403, "Invalid request origin.");
        if (path === "/api/login" && method === "POST") {
          const form = loginSchema.safeParse(await json(req));
          if (!form.success) throw new HttpError(400, "Invalid login input.");
          const username = form.data.username.toLowerCase(),
            user = db
              .prepare("SELECT * FROM users WHERE username=?")
              .get(username);
          // Socket IP only. Do not trust client-supplied forwarded headers.
          const key = "user:" + username,
            ipKey = "ip:" + String(req.socket.remoteAddress);
          checkRate(ipKey);
          checkRate(key);
          concurrent++;
          let ok;
          try {
            ok = await checkPassword(
              form.data.password,
              user?.password || dummy,
            );
          } finally {
            concurrent--;
          }
          if (!user || !user.active || !ok) {
            audit(db, user?.id || null, "login_failed");
            throw new HttpError(401, "Invalid username or password.");
          }
          attempts.delete(key);
          attempts.delete(ipKey);
          db.prepare("DELETE FROM sessions WHERE expires<? OR seen<?").run(
            Date.now(),
            Date.now() - IDLE_MS,
          );
          const t = token(),
            csrf = token(),
            now = Date.now(),
            previous = session(db, req);
          if (previous)
            db.prepare("DELETE FROM sessions WHERE hash=?").run(previous.hash);
          db.prepare("INSERT INTO sessions VALUES(?,?,?,?,?)").run(
            digest(t),
            user.id,
            csrf,
            now + SESSION_MS,
            now,
          );
          audit(db, user.id, "login");
          res.setHeader("Set-Cookie", formatCookie(t, SESSION_MS / 1000));
          return send(res, 200, {
            username: user.username,
            role: user.role,
            csrf,
            ...readState(db),
          });
        }
        const auth = session(db, req);
        if (!auth) throw new HttpError(401, "Sign in required.");
        if (
          method !== "GET" &&
          method !== "HEAD" &&
          !equal(req.headers["x-csrf-token"], auth.csrf)
        )
          throw new HttpError(403, "Invalid CSRF token.");
        if (path === "/api/session" && method === "GET")
          return send(res, 200, {
            username: auth.username,
            role: auth.role,
            csrf: auth.csrf,
            ...readState(db),
          });
        if (path === "/api/logout" && method === "POST") {
          db.prepare("DELETE FROM sessions WHERE hash=?").run(auth.hash);
          audit(db, auth.user_id, "logout");
          res.setHeader("Set-Cookie", formatCookie("", 0));
          return send(res, 200, { ok: true });
        }
        if (path === "/api/audit" && method === "GET") {
          if (auth.role !== "admin")
            throw new HttpError(403, "Administrator access required.");
          return send(res, 200, {
            entries: db
              .prepare(
                "SELECT audit.id, users.username AS actor, event,created FROM audit LEFT JOIN users ON users.id=audit.actor ORDER BY audit.id DESC LIMIT 200",
              )
              .all(),
          });
        }
        if (path === "/api/action" && method === "POST") {
          const validation = commandSchema.safeParse(await json(req));
          if (!validation.success)
            throw new HttpError(400, "Invalid action input.");
          const { revision, action } = validation.data;
          if (!permitted(auth.role, action)) {
            audit(db, auth.user_id, "denied:" + action.type);
            throw new HttpError(403, "Your role cannot perform this action.");
          }
          db.exec("BEGIN IMMEDIATE");
          try {
            const current = readState(db);
            if (current.revision !== revision)
              throw new HttpError(
                409,
                "Workspace changed. Refresh before retrying.",
              );
            let updated;
            try {
              updated = execute(current.state, action, "secure");
            } catch (e) {
              throw new HttpError(
                422,
                e instanceof Error ? e.message : "Invalid operation.",
              );
            }
            const stateJson = JSON.stringify(updated);
            if (Buffer.byteLength(stateJson) > 10 * 1024 * 1024)
              throw new HttpError(
                413,
                "Workspace capacity reached; contact administrator.",
              );
            db.prepare(
              "UPDATE workspace SET state=?, revision=revision+1 WHERE id=1",
            ).run(stateJson);
            audit(db, auth.user_id, action.type);
            db.exec("COMMIT");
            return send(res, 200, { state: updated, revision: revision + 1 });
          } catch (e) {
            db.exec("ROLLBACK");
            throw e;
          }
        }
        throw new HttpError(404, "Endpoint not found.");
      }
      if (!["GET", "HEAD"].includes(method))
        throw new HttpError(405, "Method not allowed.");
      let file, mime;
      if (path === "/" || path === "/index.html") {
        file = join(staticDir, "index.html");
        mime = "text/html; charset=utf-8";
      } else if (
        /^\/assets\/[a-zA-Z0-9_.-]+\.(js|css|svg|png|woff2)$/.test(path)
      ) {
        file = resolve(staticDir, "." + path);
        mime = path.endsWith(".js")
          ? "text/javascript; charset=utf-8"
          : path.endsWith(".css")
            ? "text/css; charset=utf-8"
            : path.endsWith(".svg")
              ? "image/svg+xml"
              : path.endsWith(".png")
                ? "image/png"
                : "font/woff2";
      } else throw new HttpError(404, "Not found.");
      let body;
      try {
        body = await readFile(file);
      } catch {
        throw new HttpError(
          404,
          "Asset unavailable. Build the secure application first.",
        );
      }
      res.writeHead(200, {
        "Content-Type": mime,
        "Cache-Control": path.startsWith("/assets/")
          ? "public, max-age=31536000, immutable"
          : "no-store",
      });
      res.end(method === "HEAD" ? undefined : body);
    } catch (e) {
      if (res.headersSent || res.destroyed) return;
      const code = e instanceof HttpError ? e.code : 500;
      send(res, code, {
        error: code === 500 ? "Internal server error." : e.message,
      });
    }
  });
}
