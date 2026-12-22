import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import {
  openStore,
  addUser,
  readState,
  digest,
  disableUser,
  rotatePassword,
} from "../server/store.mjs";
import { createApp } from "../server/app.mjs";

test("secure server: authentication, role boundaries, CSRF, validation, atomic persistence and audit", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "ajjun-security-"));
  const path = join(dir, "crm.sqlite");
  let db = openStore(path),
    app;
  const password = "Test-" + randomBytes(24).toString("hex");
  t.after(async () => {
    if (app?.listening) await new Promise((r) => app.close(r));
    try {
      db.close();
    } catch {
      /* closed */
    }
    rmSync(dir, { recursive: true, force: true });
  });
  for (const role of ["admin", "staff", "viewer"])
    await addUser(db, role + "qa", password, role);
  const origin = "http://127.0.0.1:8793";
  app = await createApp({ db, origin, staticDir: join(dir, "dist") });
  app.listen(8793, "127.0.0.1");
  await once(app, "listening");
  const call = async (
    path,
    { method = "GET", body, cookie, csrf, from = origin, headers = {} } = {},
  ) => {
    const h = {
      ...(method === "POST"
        ? { Origin: from, "Content-Type": "application/json" }
        : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...(csrf ? { "X-CSRF-Token": csrf } : {}),
      ...headers,
    };
    const r = await fetch(origin + "/api/" + path, {
      method,
      headers: h,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return {
      code: r.status,
      json: await r.json(),
      cookie: r.headers.get("set-cookie"),
      headers: r.headers,
    };
  };
  const login = async (role) => {
    const r = await call("login", {
      method: "POST",
      body: { username: role + "qa", password },
    });
    assert.equal(r.code, 200);
    assert.match(r.cookie, /HttpOnly/);
    assert.match(r.cookie, /SameSite=Strict/);
    assert.equal(r.json.role, role);
    return {
      cookie: r.cookie.split(";")[0],
      csrf: r.json.csrf,
      revision: r.json.revision,
    };
  };
  const action = (auth, act, revision = auth.revision, extra = {}) =>
    call("action", {
      method: "POST",
      cookie: auth.cookie,
      csrf: auth.csrf,
      body: { revision, action: act },
      ...extra,
    });
  assert.equal((await call("session")).code, 401);
  const rejected = await call("login", {
    method: "POST",
    body: { username: "adminqa", password: "incorrect" },
  });
  assert.equal(rejected.code, 401);
  assert.equal(
    (
      await call("login", {
        method: "POST",
        from: "https://evil.example",
        body: { username: "adminqa", password },
      })
    ).code,
    403,
  );
  const admin = await login("admin"),
    staff = await login("staff"),
    viewer = await login("viewer");
  assert.equal((await call("session", { cookie: admin.cookie })).code, 200);
  assert.equal(
    (await call("session", { cookie: "ajjun_session=" + "f".repeat(64) })).code,
    401,
  );
  const client = {
    id: "c-test",
    name: "Synthetic Client",
    contact: "Tester",
    phone: "",
    email: "test@example.com",
    city: "Coimbatore",
    notes: "",
  };
  const create = { type: "saveClient", data: client };
  assert.equal((await action(viewer, create)).code, 403);
  assert.equal(
    (await action(staff, { type: "company", name: "Unauthorized" })).code,
    403,
  );
  assert.equal((await action(admin, { type: "resetDemo" })).code, 403);
  assert.equal((await action(admin, create, 0, { csrf: "bad" })).code, 403);
  assert.equal(
    (await action(admin, create, 0, { from: "https://evil.example" })).code,
    403,
  );
  assert.equal(
    (
      await action(admin, {
        type: "saveClient",
        data: { ...client, role: "admin" },
      })
    ).code,
    400,
  );
  assert.equal(
    (
      await action(admin, {
        type: "saveClient",
        data: { ...client, email: "not-an-email" },
      })
    ).code,
    400,
  );
  assert.equal(
    (await action(admin, { type: "badAction", state: {} })).code,
    400,
  );
  assert.equal(
    (
      await action(admin, {
        type: "saveItem",
        data: {
          id: "bad",
          name: "Bad",
          sku: "B",
          category: "Fabric",
          unit: "m",
          rate: -100,
          stock: 1,
          reorder: 1,
        },
      })
    ).code,
    400,
  );
  const result = await action(staff, create);
  assert.equal(result.code, 200);
  assert.equal(result.json.state.clients[0].name, client.name);
  assert.equal(result.json.revision, 1);
  assert.equal(
    (await action(admin, { ...create, data: { ...client, id: "other" } }, 0))
      .code,
    409,
  );
  assert.equal(
    (
      await action(
        admin,
        { type: "saveClient", data: { ...client, id: "other" } },
        1,
      )
    ).code,
    422,
  );
  assert.equal(readState(db).revision, 1);
  assert.equal((await call("audit", { cookie: staff.cookie })).code, 403);
  const audit = await call("audit", { cookie: admin.cookie });
  assert.equal(audit.code, 200);
  assert(audit.json.entries.some((e) => e.event === "saveClient"));
  assert(audit.json.entries.some((e) => e.event === "denied:saveClient"));
  const r = await call("session", { cookie: viewer.cookie });
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  assert.match(
    r.headers.get("content-security-policy"),
    /frame-ancestors 'none'/,
  );
  assert.equal(r.headers.get("cache-control"), "no-store");
  assert.equal(
    (
      await call("logout", {
        method: "POST",
        cookie: admin.cookie,
        csrf: admin.csrf,
      })
    ).code,
    200,
  );
  assert.equal((await call("session", { cookie: admin.cookie })).code, 401);
  db.prepare("UPDATE sessions SET expires=? WHERE hash=?").run(
    Date.now() - 100,
    digest(viewer.cookie.split("=")[1]),
  );
  assert.equal((await call("session", { cookie: viewer.cookie })).code, 401);
  for (let i = 0; i < 6; i++) {
    const a = await call("login", {
      method: "POST",
      body: { username: "invalidqa", password: "wrong" },
    });
    if (i === 5) assert.equal(a.code, 429);
  }
  await new Promise((r) => app.close(r));
  db.close();
  db = openStore(path);
  assert.equal(readState(db).state.clients[0].name, client.name);
  assert.equal(readState(db).revision, 1);
});
test("account revocation and password rotation revoke existing sessions; last admin is protected", async () => {
  const db = openStore(":memory:");
  try {
    const pwd = "Test-" + randomBytes(24).toString("hex");
    await addUser(db, "admin2", pwd, "admin");
    await addUser(db, "staff2", pwd, "staff");
    assert.throws(() => disableUser(db, "admin2"), /last active administrator/);
    const user = db
      .prepare("SELECT id FROM users WHERE username='staff2'")
      .get();
    db.prepare("INSERT INTO sessions VALUES(?,?,?,?,?)").run(
      "synthetic",
      user.id,
      "test",
      Date.now() + 100000,
      Date.now(),
    );
    await rotatePassword(
      db,
      "staff2",
      "Next-" + randomBytes(24).toString("hex"),
    );
    assert.equal(
      db
        .prepare("SELECT count(*) AS n FROM sessions WHERE user_id=?")
        .get(user.id).n,
      0,
    );
    db.prepare("INSERT INTO sessions VALUES(?,?,?,?,?)").run(
      "synthetic2",
      user.id,
      "test",
      Date.now() + 100000,
      Date.now(),
    );
    disableUser(db, "staff2");
    assert.equal(
      db.prepare("SELECT active FROM users WHERE id=?").get(user.id).active,
      0,
    );
    assert.equal(
      db
        .prepare("SELECT count(*) AS n FROM sessions WHERE user_id=?")
        .get(user.id).n,
      0,
    );
  } finally {
    db.close();
  }
});
