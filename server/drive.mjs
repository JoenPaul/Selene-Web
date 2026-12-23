import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  scryptSync,
} from "node:crypto";
import { createCipher, readCookie } from "./store.mjs";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const latest = "1mDnxn_A2KLSikJxRO4MHSecmMmef_Frf";
export const older = "1Bwvq5DXsqJ4_3gpJNAKDr30-k08QtxuO";
const folder = "application/vnd.google-apps.folder";
const mime = "application/vnd.android.package-archive";
const base = "https://www.googleapis.com/drive/v3/";
const oauth = "https://oauth2.googleapis.com/";
const nonce = () => randomBytes(32).toString("base64url");
class Problem extends Error {}
function check(ok, message) {
  if (!ok) throw new Problem(message);
}
const errorText = (e) =>
  e instanceof Problem
    ? e.message
    : "Drive request failed. Check your connection and try again.";
const fields =
  "id,name,parents,size,trashed,mimeType,permissions(type,role,allowFileDiscovery),capabilities(canAddChildren,canEdit,canMoveItemWithinDrive)";
function driveClient(token) {
  async function send(url, method = "GET", body, extra = {}) {
    const response = await fetch(url, {
      method,
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
        ...extra,
      },
      body: body ? JSON.stringify(body) : undefined,
      redirect: "error",
      signal: AbortSignal.timeout(20000),
    });
    check(
      response.ok,
      "Google Drive refused the request. Check folder access and reconnect if needed.",
    );
    return response;
  }
  async function api(path, params = {}, method, body) {
    return (
      await send(base + path + "?" + new URLSearchParams(params), method, body)
    ).json();
  }
  async function file(id) {
    check(/^[\w-]{10,150}$/.test(id), "Invalid Drive ID.");
    const f = await api("files/" + id, { fields });
    check(!f.trashed, "A release file or folder is in the trash.");
    return f;
  }
  async function list(q) {
    const files = [];
    let pageToken;
    do {
      const page = await api("files", {
        q: "trashed=false and " + q,
        fields: "nextPageToken,incompleteSearch,files(" + fields + ")",
        pageSize: "100",
        ...(pageToken ? { pageToken } : {}),
      });
      check(!page.incompleteSearch, "Drive could not verify all files.");
      files.push(...page.files);
      pageToken = page.nextPageToken;
    } while (pageToken);
    return files;
  }
  return {
    file,
    contents: () => list("'" + latest + "' in parents"),
    move: async (id, from, to) =>
      api(
        "files/" + id,
        { addParents: to, removeParents: from, fields: "id,parents" },
        "PATCH",
        {},
      ),
    async setup() {
      for (const id of [latest, older]) {
        const f = await file(id);
        check(
          f.mimeType === folder && f.capabilities?.canAddChildren,
          "Give the connected account Editor access to both release folders.",
        );
      }
      const { user } = await api("about", { fields: "user(emailAddress)" });
      const pending = await list(
        "mimeType='" +
          folder +
          "' and 'me' in owners and appProperties has { key='selenePending' and value='" +
          latest +
          "' }",
      );
      const p =
        pending[0] ??
        (await api("files", { fields }, "POST", {
          name: "Pending Releases",
          mimeType: folder,
          appProperties: { selenePending: latest },
        }));
      check(
        !p.permissions?.some((x) => x.type === "anyone" || x.type === "domain"),
        "Pending Releases must be private.",
      );
      return { pending: p.id, email: user.emailAddress };
    },
    async upload(pending, name, bytes, origin) {
      const f = await file(pending);
      check(
        f.mimeType === folder &&
          f.permissions &&
          !f.permissions.some(
            (x) => x.type === "anyone" || x.type === "domain",
          ),
        "Pending Releases must be private.",
      );
      const r = await send(
        "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,size",
        "POST",
        { name, mimeType: mime, parents: [pending] },
        {
          "X-Upload-Content-Type": mime,
          "X-Upload-Content-Length": String(bytes),
          Origin: origin,
        },
      );
      const url = r.headers.get("location");
      check(
        url && new URL(url).origin === "https://www.googleapis.com",
        "Missing Google Drive upload session.",
      );
      return url;
    },
  };
}

const idOf = (r) =>
  r?.apk_url?.match(
    /^https:\/\/drive\.google\.com\/file\/d\/([\w-]{10,150})\/view$/,
  )?.[1];
const publicFile = (f) =>
  f.permissions?.some((p) => p.type === "anyone" && p.role === "reader");
export async function syncRelease(client, pending, body, rpc) {
  const rows = (await rpc({ mode: "list" })).releases;
  const row = rows.find((r) => r.build === body.build);
  check(
    row && row.apk_url === body.apk_url && idOf(row),
    "Release changed. Refresh before retrying.",
  );
  const active = rows
    .filter((r) => (r === row ? body.mode === "activate" : r.is_active))
    .sort((a, b) => b.build - a.build);
  const next = active[0];
  check(
    next,
    "Keep one active APK. Activate a replacement before withdrawing the last build.",
  );
  check(
    body.mode !== "activate" ||
      row === next ||
      publicFile(await client.file(idOf(row))),
    "A lower build cannot replace the live version. Publish a higher build.",
  );
  const target = idOf(next);
  const current = await client.contents();
  const plan = [];
  function validate(f, r) {
    check(
      f &&
        r &&
        f.name === "Selene-" + r.version + "+" + r.build + ".apk" &&
        f.parents?.length === 1 &&
        (Number(f.size) / 1048576).toFixed(1) + " MB" === r.size_label,
      "APK filename or size does not match the release. Check the Latest version folder.",
    );
  }
  const candidate = await client.file(target);
  validate(candidate, next);
  check(
    [pending, older, latest].includes(candidate.parents[0]),
    "Select an APK from your connected release folders.",
  );
  for (const f of current) {
    if (f.id === target) continue;
    const recorded = rows.find((r) => idOf(r) === f.id);
    check(
      recorded,
      "Unexpected item in Latest version. Move it out manually before publishing.",
    );
    validate(f, recorded);
    plan.push([f.id, latest, older]);
  }
  if (candidate.parents[0] !== latest)
    plan.push([target, candidate.parents[0], latest]);
  const undone = [];
  try {
    for (const [id, from, to] of plan) {
      undone.unshift([id, to, from]);
      await client.move(id, from, to);
    }
    const final = await client.contents();
    check(
      final.length === 1 && final[0].id === target,
      "Latest version must contain only the selected APK.",
    );
    for (const id of new Set([target, ...plan.map((p) => p[0])])) {
      const f = await client.file(id);
      check(
        f.parents[0] === (id === target ? latest : older) && publicFile(f),
        "Set both release folders to Anyone with the link · Viewer and verify the APK links.",
      );
    }
    try {
      return await rpc(body);
    } catch (e) {
      // A lost response can follow a successful database commit.
      let state;
      try {
        state = await rpc({ mode: "list" });
      } catch {
        undone.length = 0;
        throw new Problem(
          "Publication status is unknown. Check Supabase and Drive before retrying.",
        );
      }
      if (
        state.releases.some(
          (r) =>
            r.build === body.build &&
            r.is_active === (body.mode === "activate"),
        )
      )
        return state;
      throw e;
    }
  } catch (e) {
    let failed = false;
    for (const [id, from, to] of undone) {
      try {
        const parent = (await client.file(id)).parents[0];
        if (parent === from) await client.move(id, from, to);
        else if (parent !== to) failed = true;
      } catch {
        failed = true;
      }
    }
    check(
      !failed,
      "Could not restore every file. Check Latest version and Older Versions manually.",
    );
    throw e;
  }
}

export function installDrive(
  api,
  { dir, local, origin, store, sessionSecret, cookieBase },
) {
  const config = dir ? join(dir, "google-client.json") : "";
  const flowCookie = "seleneDriveFlow";
  const flowCookieOpts = {
    ...cookieBase,
    path: "/api/dev/drive",
  };
  const flowCipher = () =>
    sessionSecret ? createCipher(sessionSecret, "selene-drive-flow") : null;
  const here = (req) => (local ? "http://" + req.headers.host : origin);
  const redirect = (req) => here(req) + "/api/dev/drive/callback";
  function credentials() {
    const web =
      local && config && existsSync(config)
        ? JSON.parse(readFileSync(config, "utf8")).web
        : null;
    const client_id = process.env.GOOGLE_CLIENT_ID || web?.client_id;
    const client_secret =
      process.env.GOOGLE_CLIENT_SECRET || web?.client_secret;
    return client_id && client_secret ? { client_id, client_secret } : null;
  }
  function key() {
    const c = credentials();
    check(c, "Configure the Google OAuth client first.");
    return scryptSync(c.client_secret, "selene-drive:" + c.client_id, 32);
  }
  async function save(data) {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key(), iv);
    const encrypted = Buffer.concat([
      cipher.update(JSON.stringify(data)),
      cipher.final(),
    ]);
    await store.setDriveBlob(
      Buffer.concat([iv, cipher.getAuthTag(), encrypted]),
    );
  }
  async function read({ optional = false } = {}) {
    const data = await store.getDriveBlob();
    if (!data) {
      if (optional) return null;
      throw new Problem("Connect Drive in Settings first.");
    }
    try {
      const decipher = createDecipheriv(
        "aes-256-gcm",
        key(),
        data.subarray(0, 12),
      );
      decipher.setAuthTag(data.subarray(12, 28));
      return JSON.parse(
        Buffer.concat([
          decipher.update(data.subarray(28)),
          decipher.final(),
        ]).toString(),
      );
    } catch {
      throw new Problem(
        "Stored Drive connection could not be decrypted. Disconnect or reconnect in Settings.",
      );
    }
  }
  async function exchange(params) {
    const response = await fetch(oauth + "token", {
      method: "POST",
      body: new URLSearchParams({ ...credentials(), ...params }),
      signal: AbortSignal.timeout(12000),
    });
    check(
      response.ok,
      "Google authorization failed. Reconnect with the configured account.",
    );
    return response.json();
  }
  async function connected() {
    const { refresh_token, pending } = await read();
    const { access_token } = await exchange({
      grant_type: "refresh_token",
      refresh_token,
    });
    return { client: driveClient(access_token), pending };
  }
  async function exclusive(fn) {
    const out = await store.withLock(fn);
    check(
      out.locked,
      "Another release operation is in progress. Retry shortly.",
    );
    return out.result;
  }
  // The Google redirect is cross-site. Finish from this same-origin page
  // so the strict developer cookie and the initiating session are both required.
  api.get("/drive/callback", (_, res) => {
    const n = nonce();
    res
      .set({
        "Referrer-Policy": "no-referrer",
        "Content-Security-Policy":
          "default-src 'none'; script-src 'nonce-" +
          n +
          "'; connect-src 'self'; frame-ancestors 'none'",
      })
      .type("html")
      .send(`<!doctype html><title>Selene Drive</title><p>Connecting Google Drive…</p><script nonce="${n}">
      const params=new URLSearchParams(location.search);
      history.replaceState(null,"",location.pathname);
      fetch("/api/dev/drive/finish",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code:params.get("code"),state:params.get("state")})}).then(r=>r.json()).then(d=>{
       document.querySelector("p").textContent=d.error||"Connected. Return to Selene Settings.";
       if(!d.error)window.close();
      }).catch(()=>document.querySelector("p").textContent="Connection failed. Retry from Settings.");
    </script>`);
  });
  api.use("/drive", (req, res, next) => {
    if (!res.locals.privateAccess)
      return res
        .status(403)
        .json({ error: "Change the setup PIN to manage Google Drive." });
    next();
  });
  api.get("/drive/status", async (req, res) => {
    try {
      const configured = !!credentials();
      const saved = configured ? await read({ optional: true }) : null;
      res.json({
        configured,
        local,
        redirect: redirect(req),
        email: saved?.email,
        pending: saved?.pending,
      });
    } catch (e) {
      res.status(400).json({ error: errorText(e) });
    }
  });
  api.post("/drive/:action", async (req, res) => {
    try {
      const c = credentials();
      check(c, "Configure the OAuth client in Settings.");
      const action = req.params.action;
      if (action === "connect") {
        const cipher = flowCipher();
        check(cipher, "Console session secret is not configured.");
        const state = nonce(),
          verifier = nonce();
        const sealed = cipher.seal({
          state,
          verifier,
          sid: res.locals.id,
          expires: Date.now() + 600000,
        });
        res.cookie(flowCookie, sealed, { ...flowCookieOpts, maxAge: 600000 });
        const query = new URLSearchParams({
          client_id: c.client_id,
          redirect_uri: redirect(req),
          response_type: "code",
          scope: "https://www.googleapis.com/auth/drive",
          access_type: "offline",
          prompt: "consent select_account",
          state,
          code_challenge_method: "S256",
          code_challenge: createHash("sha256")
            .update(verifier)
            .digest("base64url"),
        });
        return res.json({
          url: "https://accounts.google.com/o/oauth2/v2/auth?" + query,
        });
      }
      const result = await exclusive(async () => {
        if (action === "finish") {
          const cipher = flowCipher();
          const flow = cipher?.open(readCookie(req, flowCookie));
          res.clearCookie(flowCookie, flowCookieOpts);
          check(
            flow &&
              flow.sid === res.locals.id &&
              flow.expires > Date.now() &&
              flow.state === req.body?.state &&
              req.body.code,
            "Authorization cancelled or expired. Return to Settings.",
          );
          const token = await exchange({
            grant_type: "authorization_code",
            redirect_uri: redirect(req),
            code: req.body.code,
            code_verifier: flow.verifier,
          });
          check(
            token.refresh_token,
            "Google did not grant offline access. Retry with consent.",
          );
          const info = await driveClient(token.access_token).setup();
          await save({ ...info, refresh_token: token.refresh_token });
          return {};
        }
        if (action === "disconnect") {
          const saved = await read();
          const r = await fetch(oauth + "revoke", {
            method: "POST",
            body: new URLSearchParams({ token: saved.refresh_token }),
            signal: AbortSignal.timeout(12000),
          });
          check(
            r.ok || r.status === 400,
            "Google could not revoke this connection.",
          );
          await store.deleteDriveBlob();
          return {};
        }
        if (action === "upload") {
          const { name, bytes } = req.body;
          check(
            typeof name === "string" &&
              /^Selene-\d+\.\d+\.\d+\+\d+\.apk$/.test(name) &&
              Number.isSafeInteger(bytes) &&
              bytes > 0 &&
              bytes <= 2147483648,
            "Invalid APK name or size.",
          );
          const { client, pending } = await connected();
          return { url: await client.upload(pending, name, bytes, here(req)) };
        }
        throw new Problem("Unknown action.");
      });
      res.json(result);
    } catch (e) {
      res.status(400).json({ error: errorText(e) });
    }
  });
  return async (body, rpc, res) => {
    try {
      const result = await exclusive(async () => {
        if (body.mode === "draft" || !(await store.getDriveBlob()))
          return rpc(body);
        const { client, pending } = await connected();
        return syncRelease(client, pending, body, rpc);
      });
      res.json(result);
    } catch (e) {
      res.status(409).json({
        error:
          e instanceof Problem
            ? e.message
            : "Release operation failed. Refresh and check Drive and Supabase.",
      });
    }
  };
}
