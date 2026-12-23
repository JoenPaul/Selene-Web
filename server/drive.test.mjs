import test from "node:test";
import assert from "node:assert/strict";
import { latest, older, syncRelease } from "./drive.mjs";

function fixture() {
  const pending = "pending";
  const ids = ["firstRelease01", "nextRelease002"];
  const releases = ids.map((id, i) => ({
    build: i + 2,
    version: "1." + (i + 1) + ".0",
    size_label: "64.0 MB",
    apk_url: "https://drive.google.com/file/d/" + id + "/view",
    is_active: i === 0,
  }));
  const files = ids.map((id, i) => ({
    id,
    name: "Selene-" + releases[i].version + "+" + (i + 2) + ".apk",
    size: 64 * 1048576,
    parents: [i ? pending : latest],
    permissions: [{ type: "anyone", role: "reader" }],
  }));
  const client = {
    contents: async () => files.filter((f) => f.parents[0] === latest),
    file: async (id) => files.find((f) => f.id === id),
    move: async (id, from, to) => {
      const f = await client.file(id);
      assert.equal(f.parents[0], from);
      f.parents = [to];
    },
  };
  const run = (mode = "activate", i = 1, failure = "") =>
    syncRelease(
      client,
      pending,
      { mode, build: i + 2, apk_url: releases[i].apk_url },
      async (body) => {
        if (body.mode !== "list") {
          if (failure === "database") throw Error("database");
          releases[i].is_active = body.mode === "activate";
          if (failure === "timeout") throw Error("timeout");
        }
        return { releases: structuredClone(releases) };
      },
    );
  return {
    client,
    files,
    run,
    releases,
    locations: () => files.map((f) => f.parents[0]),
  };
}
test("activation archives the prior APK and withdrawal restores it", async () => {
  const f = fixture();
  await f.run();
  assert.deepEqual(f.locations(), [older, latest]);
  await f.run("deactivate");
  assert.deepEqual(f.locations(), [latest, older]);
  await assert.rejects(f.run("deactivate", 0), /one active/);
});
test("unexpected items are untouched", async () => {
  const f = fixture();
  f.files.push({ id: "extra", parents: [latest] });
  await assert.rejects(f.run(), /Unexpected/);
  assert.deepEqual(f.locations(), [latest, "pending", latest]);
});
test("database rejection restores private staging", async () => {
  const f = fixture();
  await assert.rejects(f.run("activate", 1, "database"));
  assert.deepEqual(f.locations(), [latest, "pending"]);
});
test("lost response after commit retains correct locations", async () => {
  const f = fixture();
  await f.run("activate", 1, "timeout");
  assert.deepEqual(f.locations(), [older, latest]);
});
test("failed promotion restores archived APK", async () => {
  const f = fixture();
  const move = f.client.move;
  f.client.move = async (id, from, to) => {
    if (from === "pending") throw Error("network");
    return move(id, from, to);
  };
  await assert.rejects(f.run());
  assert.deepEqual(f.locations(), [latest, "pending"]);
});
test("unshared APK blocks publication", async () => {
  const f = fixture();
  f.files[1].permissions = [];
  await assert.rejects(f.run(), /Viewer/);
  assert.deepEqual(f.locations(), [latest, "pending"]);
  assert.equal(f.releases[1].is_active, false);
});
