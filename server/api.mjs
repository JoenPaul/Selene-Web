import { installDrive } from "./drive.mjs";
import { searchCatalog } from "./catalog.mjs";
import { readerMetrics } from "./readers.mjs";
import { createCipher, createConsoleStore, readCookie } from "./store.mjs";
import express from "express";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, resolve } from "node:path";
import { homedir } from "node:os";

const derive = promisify(scrypt);
const token = () => randomBytes(32).toString("hex");
const defaultPin = "12345678";
const valid = (value) => typeof value === "string" && /^\d{6,8}$/.test(value);
const lifetime = 3600000;

export function portalApi(local = false) {
  const api = express();
  api.disable("x-powered-by");
  const isVercel = !!process.env.VERCEL;
  const dir =
    process.env.SELENE_DATA_DIR ||
    (local ? join(homedir(), ".selene-console") : "");
  const remote = !local && (isVercel || !dir);
  const store = createConsoleStore({ remote, dir });
  const origin = local ? "" : (process.env.SELENE_ORIGIN || "").replace(/\/+$/, "");
  const initial = process.env.SELENE_INITIAL_PIN || (local ? defaultPin : "");
  // Require a stable session secret on serverless/hosted deployments so cookies
  // validate cleanly across cold starts and multiple instances.
  const sessionSecret =
    process.env.SELENE_SESSION_SECRET ||
    (local ? token() : "");
  const sessionCipher = sessionSecret
    ? createCipher(sessionSecret, "selene-dev-session")
    : null;
  let busy = false;
  const cookie = {
    httpOnly: true,
    sameSite: "strict",
    secure: !local,
    path: "/api/dev",
  };
  api.get(
    "/published",
    (_, res, next) => {
      res.set("Cache-Control", "no-store");
      next();
    },
    readerMetrics(local, "feed"),
  );
  api.use(async (req, res, next) => {
    res.set("Cache-Control", "no-store");
    const here = "http://" + req.headers.host;
    if (
      local
        ? !/^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(here) ||
          !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
            req.socket.remoteAddress,
          )
        : !origin?.startsWith("https://") ||
          !sessionCipher ||
          !store.configured() ||
          (!remote && resolve(dir).startsWith(resolve("dist")))
    ) {
      return res
        .status(503)
        .json({ error: "Console unavailable. Check server configuration." });
    }
    if (
      req.method !== "GET" &&
      (req.headers.origin !== (local ? here : origin) ||
        !req.is("application/json"))
    ) {
      return res.sendStatus(403);
    }
    const sealed = readCookie(req, "seleneDev");
    if (sealed && sessionCipher) {
      const payload = sessionCipher.open(sealed);
      if (
        payload &&
        typeof payload.id === "string" &&
        payload.exp > Date.now()
      ) {
        try {
          const access = await store.getAccess();
          if (access && payload.v === access.v) {
            res.locals.id = payload.id;
            res.locals.privateAccess = !!payload.pa;
          }
        } catch {
          // Treat transient store errors as unauthenticated rather than trusting stale cookies.
        }
      }
    }
    next();
  });
  api.use("/drive", express.json({ limit: "4kb" }));
  const driveRelease = installDrive(api, {
    dir,
    local,
    origin,
    store,
    sessionSecret,
    cookieBase: cookie,
  });
  api.post(
    "/releases",
    express.json({ limit: "18kb" }),
    readerMetrics(local, "releases", driveRelease),
  );
  api.use(express.json({ limit: "1kb" }));
  api.get("/release-build", (_, res) => {
    if (!res.locals.id || !res.locals.privateAccess) return res.sendStatus(403);
    if (!local) return res.json({ manifest: null });
    const apkDir = fileURLToPath(
      new URL(
        "../../Selene/selene/build/app/outputs/flutter-apk/",
        import.meta.url,
      ),
    );
    try {
      const entries = readdirSync(apkDir).filter((name) =>
        /^Selene-\d+\.\d+\.\d+\+\d+\.release\.json$/.test(name),
      );
      const number = (name) => Number(name.split("+")[1].split(".")[0]);
      const latest = entries.sort((a, b) => number(b) - number(a))[0];
      if (!latest) return res.json({ manifest: null });
      const manifest = JSON.parse(readFileSync(join(apkDir, latest), "utf8"));
      const base = latest.slice(0, -".release.json".length);
      if (
        base !== "Selene-" + manifest.version + "+" + manifest.build ||
        statSync(join(apkDir, base + ".apk")).size !== manifest.bytes
      )
        return res
          .status(409)
          .json({ error: "APK and release file do not match." });
      return res.json({ manifest });
    } catch (e) {
      if (e.code === "ENOENT") return res.json({ manifest: null });
      return res
        .status(422)
        .json({ error: "Unable to read the local release file." });
    }
  });
  api.get("/session", (_, res) => res.json({ signedIn: !!res.locals.id }));
  api.post("/readers", readerMetrics(local));
  api.post("/support", readerMetrics(local, "support"));
  api.post("/reader-name", readerMetrics(local, "name"));
  api.post("/catalog", readerMetrics(local, "catalog"));
  api.post("/anilist", searchCatalog);
  api.post("/logout", (req, res) => {
    // A delayed page exit must never clear a newer login cookie.
    if (req.body?.closing === true) return res.sendStatus(204);
    res.clearCookie("seleneDev", cookie).json({});
  });
  api.post(["/login", "/pin"], async (req, res) => {
    const change = req.path === "/pin";
    if (change && !res.locals.id) return res.sendStatus(401);
    const { pin, nextPin } = req.body || {};
    if (
      !valid(pin) ||
      (change && (!valid(nextPin) || nextPin === pin || nextPin === defaultPin))
    )
      return res.status(400).json({
        error:
          "Choose a different PIN with 6 to 8 digits. The setup PIN is reserved.",
      });
    if (busy)
      return res
        .status(429)
        .json({ error: "Please wait a minute before trying again." });
    busy = true;
    try {
      if (!(await store.checkRateLimit()))
        return res
          .status(429)
          .json({ error: "Please wait a minute before trying again." });
      const save = async (value) => {
        const salt = token();
        const hash = (await derive(value, salt, 64)).toString("hex");
        const record = { salt, hash, v: randomBytes(16).toString("hex") };
        await store.setAccess(record);
        return record;
      };
      let access = await store.getAccess();
      if (!access) {
        if (!valid(initial) || (!local && initial === defaultPin))
          return res
            .status(503)
            .json({ error: "Set a private starting PIN on the server." });
        access = await save(initial);
      }
      if (
        (!local && pin === defaultPin) ||
        !timingSafeEqual(
          await derive(pin, access.salt, 64),
          Buffer.from(access.hash, "hex"),
        )
      ) {
        await store.recordFailure();
        return res.status(403).json({ error: "Incorrect PIN. Try again." });
      }
      if (change) {
        access = await save(nextPin);
      }
      await store.clearFailures();
      const sealed = sessionCipher.seal({
        id: token(),
        exp: Date.now() + lifetime,
        pa: change || pin !== defaultPin,
        v: access.v,
      });
      res
        .cookie("seleneDev", sealed, { ...cookie, maxAge: lifetime })
        .json({ signedIn: true });
    } catch {
      res.status(503).json({ error: "Console storage unavailable." });
    } finally {
      busy = false;
    }
  });
  api.use((_error, _req, res, _next) =>
    res.status(500).json({ error: "Console storage unavailable." }),
  );
  return api;
}
