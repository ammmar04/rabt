// Run after npm run build. Exercise an isolated copy of the production build
// with a disposable in-memory Postgres instance. No Neon URL or real logins.
import test from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createRequire } from "node:module";
import { PGlite } from "@electric-sql/pglite";
import { setupDatabase } from "../lib/setup.ts";
import { collectionDays } from "../lib/types.ts";

const built = existsSync(".next/BUILD_ID");

test("production cache, borrowing and admin changes", {
  skip: built ? false : "Run npm run build first",
}, async t => {
  const dir = mkdtempSync(join(tmpdir(), "rabt-test-"));
  const pg = new PGlite();
  let server, app;
  t.after(async () => {
    server?.close();
    await app?.close();
    await pg.close();
    delete globalThis.__rabtDb;
    rmSync(dir, { recursive: true, force: true });
  });
  cpSync(".next", join(dir, ".next"), {
    recursive: true, filter: path => resolve(path) !== resolve(".next/cache"),
  });
  for (const path of ["package.json", "next.config.ts", "public/link-preview.html"]) {
    cpSync(path, join(dir, path));
  }
  symlinkSync(resolve("node_modules"), join(dir, "node_modules"), "junction");
  process.env.NODE_ENV = "production";
  process.env.DATABASE_URL = "";
  process.env.ADMIN_PASSWORD = randomUUID();
  process.env.AUTH_SECRET = randomUUID();
  let reads = 0;
  let ready = false;
  globalThis.__rabtDb = Promise.resolve({
    kind: "neon",
    async query(sql, params) {
      if (ready) {
        assert.doesNotMatch(sql, /information_schema|^\s*(ALTER|CREATE) /i);
        reads++;
      }
      return (await pg.query(sql, params)).rows;
    },
    exec(sql) {
      assert.equal(ready, false, "schema setup during a request");
      return pg.exec(sql);
    },
  });
  await setupDatabase();
  await setupDatabase();
  ready = true;
  const require = createRequire(import.meta.url);
  const { encodeReply } = require("next/dist/compiled/react-server-dom-webpack/client.node");
  const hostname = "127.0.0.1";
  server = createServer();
  server.listen(0, hostname);
  await once(server, "listening");
  const { port } = server.address();
  app = require("next")({ dir, dev: false, hostname, port });
  await app.prepare();
  server.on("request", app.getRequestHandler());
  const origin = "http://" + hostname + ":" + port;
  const manifest = JSON.parse(readFileSync(".next/server/server-reference-manifest.json", "utf8")).node;
  const ids = new Map(Object.entries(manifest).map(([id, action]) => [action.exportedName, id]));
  const itemId = "R-412";
  const item = "/item/" + itemId;
  const borrow = "/borrow/" + itemId;
  let cookie;
  async function get(path, headers = {}) {
    const res = await fetch(origin + path, { headers });
    assert.equal(res.status, 200, path);
    return res.text();
  }
  async function action(name, fields, withState = false) {
    const publicAction = name === "submitBorrowRequest";
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.set(key, value);
    const args = publicAction ? [fields] : withState ? [null, form] : [form];
    const headers = { Origin: origin, "Next-Action": ids.get(name), Accept: "text/x-component" };
    if (!publicAction && cookie) headers.cookie = cookie;
    const res = await fetch(origin + (publicAction ? borrow : "/admin"), {
      method: "POST", headers, body: await encodeReply(args), redirect: "manual",
    });
    assert.ok([200, 303].includes(res.status), name);
    if (name === "signIn") cookie = res.headers.get("set-cookie")?.split(";")[0];
    return res.text();
  }
  const version = async () => Number(await get("/api/inventory-version"));
  const badge = async () => (await get(item)).match(/class="badge badge--[^"]+">([^<]+)/)?.[1];
  const count = async () => Number((await get("/")).match(/<strong>[^0-9]*([0-9]+)<\/strong>/)?.[1]);

  assert.match(await get("/", { "user-agent": "facebookexternalhit/1.1" }), /og:description/);
  const initial = await version();
  assert.equal(reads, 0);
  const pages = ["/", "/catalogue", item, borrow, "/about", "/privacy", "/contribute", "/how-it-works"];
  for (const path of pages) await get(path);
  const warm = reads;
  assert.ok(warm > 0);
  for (const path of pages) await get(path);
  await get("/catalogue?category=suits");
  await version();
  assert.equal(reads, warm, "repeat public reads should not wake the database");

  const n = await count();
  assert.equal(await badge(), "Available");
  const date = collectionDays("0").find(d => !d.closed).iso;
  const request = {
    itemId, date, time: "11:00", method: "Email", contact: "test@example.org",
    name: "Test", contribution: "Not this time",
  };
  const submit = () => action("submitBorrowRequest", request);
  const reference = result => result.match(/"ref":"(RB-[A-Z0-9]+)"/)?.[1];
  const attempts = await Promise.all([submit(), submit()]);
  const refs = attempts.map(reference).filter(Boolean);
  assert.equal(refs.length, 1, "only one concurrent request can hold the garment");
  assert.equal(await count(), n - 1);
  assert.equal(await badge(), "On hold");
  assert.ok((await get(borrow)).includes("Someone has already requested this piece"));
  assert.ok(await version() > initial);
  for (const path of ["/", "/catalogue", item, borrow]) {
    assert.equal((await get(path)).includes(refs[0]), false, path + " leaked a reference");
  }
  await action("signIn", { password: process.env.ADMIN_PASSWORD }, true);
  assert.ok(cookie);
  await action("closeRequestAction", {
    ref: refs[0], status: "cancelled", reason: "Borrower cancelled",
  }, true);
  assert.equal(await count(), n);
  assert.equal(await badge(), "Available");

  const ref = reference(await submit());
  assert.ok(ref);
  await action("handOverAction", { ref, due_date: date, due_time: "11:00" }, true);
  assert.equal(await badge(), "Borrowed");
  await action("markReturned", { lending: "1", next: "available" });
  assert.equal(await badge(), "Available");
  const beforeEdit = await version();
  await action("quickStatus", { id: itemId, status: "repair" });
  assert.equal(await badge(), "Under repair");
  assert.ok(await version() > beforeEdit);
  await action("saveItem", {
    editing: itemId, name: "Revised test trousers", category: "trousers",
    size: "XL", status: "available", colour_hex: "#FFFFFF",
  }, true);
  for (const path of [item, "/catalogue", borrow]) {
    assert.ok((await get(path)).includes("Revised test trousers"), path);
  }
  await action("removeItem", { id: itemId });
  assert.equal((await get("/catalogue")).includes(itemId), false);
  assert.equal((await fetch(origin + item)).status, 404);
});
