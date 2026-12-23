import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createCipher, createConsoleStore, readCookie } from "./store.mjs";

test("cipher seals, opens and rejects tampered or wrong-key tokens", () => {
  const a = createCipher("secret-alpha-1234567890", "selene-test");
  const b = createCipher("secret-beta-0987654321", "selene-test");
  const sealed = a.seal({ id: "abc", pa: true, v: "v1" });
  assert.deepEqual(a.open(sealed), { id: "abc", pa: true, v: "v1" });
  assert.equal(b.open(sealed), null);
  assert.equal(a.open(sealed.slice(0, -2) + "AA"), null);
  assert.equal(a.open("not-valid!"), null);
});

test("readCookie parses exact cookie names safely", () => {
  const req = {
    headers: { cookie: "other=123; seleneDev=abc_def-1; seleneDev2=xyz" },
  };
  assert.equal(readCookie(req, "seleneDev"), "abc_def-1");
  assert.equal(readCookie(req, "seleneDriveFlow"), null);
});

test("local store stays compatible with legacy access.json and binary drive.enc", async () => {
  const dir = mkdtempSync(join(tmpdir(), "selene-store-"));
  try {
    writeFileSync(
      join(dir, "access.json"),
      JSON.stringify({ salt: "s", hash: "h" }),
    );
    const store = createConsoleStore({ remote: false, dir });
    assert.equal(store.configured(), true);
    assert.deepEqual(await store.getAccess(), {
      salt: "s",
      hash: "h",
      v: "legacy",
    });

    await store.setAccess({ salt: "s2", hash: "h2", v: "v2" });
    assert.deepEqual(await store.getAccess(), {
      salt: "s2",
      hash: "h2",
      v: "v2",
    });

    const blob = Buffer.from("encrypted-drive-bytes");
    await store.setDriveBlob(blob);
    assert.deepEqual(await store.getDriveBlob(), blob);
    await store.deleteDriveBlob();
    assert.equal(await store.getDriveBlob(), null);

    assert.equal(await store.checkRateLimit(), true);
    for (let i = 0; i < 5; i++) await store.recordFailure();
    assert.equal(await store.checkRateLimit(), false);
    await store.clearFailures();
    assert.equal(await store.checkRateLimit(), true);

    const locked = await store.withLock(async () => {
      const nested = await store.withLock(async () => "nope");
      assert.equal(nested.locked, false);
      return "ok";
    });
    assert.deepEqual(locked, { locked: true, result: "ok" });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("remote store persists access, drive blob, rate limits and lock via RPC", async () => {
  const prevUrl = process.env.SUPABASE_URL;
  const prevKey = process.env.SUPABASE_ANON_KEY;
  const prevTok = process.env.SELENE_READER_TOKEN;
  process.env.SUPABASE_URL = "https://jaxujqaouweslbsefgfw.supabase.co";
  process.env.SUPABASE_ANON_KEY = "anon-test-key";
  process.env.SELENE_READER_TOKEN = "a".repeat(64);
  try {
    const kv = new Map();
    let failCount = 0;
    let lockOwner = null;
    const mockFetch = async (_url, init) => {
      const { options } = JSON.parse(init.body);
      const reply = (body) =>
        new Response(JSON.stringify(body), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      switch (options.mode) {
        case "get":
          return reply({ value: kv.get(options.key) ?? null });
        case "set":
          kv.set(options.key, options.value);
          return reply({ ok: true });
        case "delete":
          kv.delete(options.key);
          return reply({ ok: true });
        case "rate_check":
          return reply({ count: failCount });
        case "rate_fail":
          return reply({ count: ++failCount });
        case "rate_clear":
          failCount = 0;
          return reply({ ok: true });
        case "lock_acquire":
          if (lockOwner && lockOwner !== options.owner)
            return reply({ acquired: false });
          lockOwner = options.owner;
          return reply({ acquired: true });
        case "lock_release":
          if (lockOwner === options.owner) lockOwner = null;
          return reply({ ok: true });
        default:
          return new Response("bad", { status: 400 });
      }
    };
    const store = createConsoleStore({ remote: true, fetchImpl: mockFetch });
    assert.equal(store.configured(), true);
    assert.equal(await store.getAccess(), null);
    await store.setAccess({ salt: "s", hash: "h", v: "v9" });
    assert.deepEqual(await store.getAccess(), {
      salt: "s",
      hash: "h",
      v: "v9",
    });

    const blob = Buffer.from("drive-secret-blob");
    await store.setDriveBlob(blob);
    assert.deepEqual(await store.getDriveBlob(), blob);
    await store.deleteDriveBlob();
    assert.equal(await store.getDriveBlob(), null);

    assert.equal(await store.checkRateLimit(), true);
    for (let i = 0; i < 5; i++) await store.recordFailure();
    assert.equal(await store.checkRateLimit(), false);
    await store.clearFailures();
    assert.equal(await store.checkRateLimit(), true);

    const out = await store.withLock(async () => "done");
    assert.deepEqual(out, { locked: true, result: "done" });
    assert.equal(lockOwner, null);
  } finally {
    if (prevUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = prevUrl;
    if (prevKey === undefined) delete process.env.SUPABASE_ANON_KEY;
    else process.env.SUPABASE_ANON_KEY = prevKey;
    if (prevTok === undefined) delete process.env.SELENE_READER_TOKEN;
    else process.env.SELENE_READER_TOKEN = prevTok;
  }
});
