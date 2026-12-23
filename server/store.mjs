import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  scryptSync,
} from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

const PROJECT = "https://jaxujqaouweslbsefgfw.supabase.co";
const TOKEN_RE = /^[a-f0-9]{64}$/;
const B64URL_RE = /^[A-Za-z0-9_-]+$/;

export function readCookie(req, name) {
  const raw = req.headers.cookie;
  if (!raw) return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = raw.match(new RegExp(`(?:^|; *)${escaped}=([^;]+)`));
  return match ? match[1] : null;
}

export function createCipher(secret, context) {
  const key = scryptSync(secret, context, 32);
  return {
    seal(payload) {
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", key, iv);
      const data = Buffer.concat([
        cipher.update(JSON.stringify(payload)),
        cipher.final(),
      ]);
      return Buffer.concat([iv, cipher.getAuthTag(), data]).toString(
        "base64url",
      );
    },
    open(token) {
      if (typeof token !== "string" || !B64URL_RE.test(token)) return null;
      try {
        const raw = Buffer.from(token, "base64url");
        if (raw.length < 29) return null;
        const decipher = createDecipheriv(
          "aes-256-gcm",
          key,
          raw.subarray(0, 12),
        );
        decipher.setAuthTag(raw.subarray(12, 28));
        return JSON.parse(
          Buffer.concat([
            decipher.update(raw.subarray(28)),
            decipher.final(),
          ]).toString("utf8"),
        );
      } catch {
        return null;
      }
    },
  };
}

function remoteConfig() {
  const { SUPABASE_URL, SUPABASE_ANON_KEY, SELENE_READER_TOKEN } = process.env;
  if (
    SUPABASE_URL !== PROJECT ||
    !SUPABASE_ANON_KEY ||
    !TOKEN_RE.test(SELENE_READER_TOKEN || "")
  ) {
    return null;
  }
  return {
    url: SUPABASE_URL,
    anonKey: SUPABASE_ANON_KEY,
    credential: SELENE_READER_TOKEN,
  };
}

export function createStateRpc(fetchImpl = fetch) {
  return async (options) => {
    const cfg = remoteConfig();
    if (!cfg) {
      throw new Error("Console database storage is not configured.");
    }
    const response = await fetchImpl(cfg.url + "/rest/v1/rpc/console_state", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
      headers: {
        apikey: cfg.anonKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        credential: cfg.credential,
        options,
      }),
    });
    if (!response.ok) {
      throw new Error("Console state request failed.");
    }
    return response.json();
  };
}

function atomicWrite(file, content, dir) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const tmp = file + "." + randomBytes(16).toString("hex");
  writeFileSync(tmp, content, { mode: 0o600, flag: "wx" });
  renameSync(tmp, file);
}

/**
 * Abstracts persistent console state (PIN hash, encrypted Drive token,
 * login rate limiting, and Drive operation lock).
 * - Local dev / Render with SELENE_DATA_DIR: uses files in `dir` + memory.
 * - Vercel / hosted without SELENE_DATA_DIR: uses Supabase `console_state` RPC.
 */
export function createConsoleStore({ remote, dir, fetchImpl = fetch }) {
  const accessFile = dir ? join(dir, "access.json") : "";
  const driveFile = dir ? join(dir, "drive.enc") : "";
  const rpc = remote ? createStateRpc(fetchImpl) : null;
  let failures = [];
  let localBusy = false;

  return {
    remote,
    configured() {
      return remote ? !!remoteConfig() : !!dir;
    },
    async getAccess() {
      let raw = null;
      if (remote) {
        const res = await rpc({ mode: "get", key: "access" });
        raw = res?.value ?? null;
      } else if (existsSync(accessFile)) {
        raw = readFileSync(accessFile, "utf8");
      }
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === "object") {
        // Backward compatibility for legacy access.json without version field
        return { ...parsed, v: parsed.v || "legacy" };
      }
      return null;
    },
    async setAccess(record) {
      const serialized = JSON.stringify(record);
      if (remote) {
        await rpc({ mode: "set", key: "access", value: serialized });
      } else {
        atomicWrite(accessFile, serialized, dir);
      }
    },
    async getDriveBlob() {
      if (remote) {
        const res = await rpc({ mode: "get", key: "drive" });
        return res?.value ? Buffer.from(res.value, "base64") : null;
      }
      return existsSync(driveFile) ? readFileSync(driveFile) : null;
    },
    async setDriveBlob(buf) {
      if (remote) {
        await rpc({
          mode: "set",
          key: "drive",
          value: buf.toString("base64"),
        });
      } else {
        atomicWrite(driveFile, buf, dir);
      }
    },
    async deleteDriveBlob() {
      if (remote) {
        await rpc({ mode: "delete", key: "drive" });
      } else if (existsSync(driveFile)) {
        unlinkSync(driveFile);
      }
    },
    async checkRateLimit() {
      if (remote) {
        const res = await rpc({ mode: "rate_check" });
        return (res?.count ?? 0) < 5;
      }
      failures = failures.filter((t) => Date.now() - t < 60000);
      return failures.length < 5;
    },
    async recordFailure() {
      if (remote) {
        await rpc({ mode: "rate_fail" });
      } else {
        failures.push(Date.now());
      }
    },
    async clearFailures() {
      if (remote) {
        await rpc({ mode: "rate_clear" });
      } else {
        failures = [];
      }
    },
    async withLock(fn) {
      if (!remote) {
        if (localBusy) return { locked: false };
        localBusy = true;
        try {
          return { locked: true, result: await fn() };
        } finally {
          localBusy = false;
        }
      }
      const owner = randomBytes(16).toString("hex");
      const res = await rpc({
        mode: "lock_acquire",
        name: "drive",
        owner,
        ttl_ms: 60000,
      });
      if (!res?.acquired) return { locked: false };
      try {
        return { locked: true, result: await fn() };
      } finally {
        try {
          await rpc({ mode: "lock_release", name: "drive", owner });
        } catch {
          // Lease expires naturally if release fails during a transient error.
        }
      }
    },
  };
}
