import { readFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";

const project = "https://jaxujqaouweslbsefgfw.supabase.co";

export function readerMetrics(local, report = "metrics", driveRelease) {
  const identity = report === "name";
  const catalog = report === "catalog";
  return async (req, res) => {
    const releases = report === "releases";
    const preview =
      releases && !res.locals.privateAccess && req.body?.mode === "list";
    const feed = report === "feed" || preview;
    if (report !== "feed" && !res.locals.id) return res.sendStatus(401);
    if (releases && !preview && !res.locals.privateAccess)
      return res.status(403).json({
        error: "Change the setup PIN in Settings to manage releases.",
      });
    if (
      releases &&
      !["list", "draft", "activate", "deactivate"].includes(req.body?.mode)
    )
      return res.sendStatus(400);
    const support = report === "support";
    if (support) {
      if (!res.locals.privateAccess)
        return res.status(403).json({
          error:
            "Change the setup PIN in Settings to open private submissions.",
        });
      if (!["feedback", "bugs", "update", "images"].includes(req.body?.mode))
        return res.sendStatus(400);
      if (
        ["update", "images"].includes(req.body.mode) &&
        !/^[0-9a-f-]{36}$/.test(req.body.id)
      )
        return res.sendStatus(400);
    }
    const handle = req.body?.username;
    const metric = req.body?.metric ?? "saves";
    if (
      catalog &&
      (![
        "saves",
        "reading",
        "completed",
        "planToRead",
        "onHold",
        "dropped",
        "favorites",
        "chapters",
        "recent",
      ].includes(metric) ||
        ![7, 30, 90].includes(req.body?.days ?? 7))
    )
      return res.status(400).json({ error: "Invalid ranking." });
    if (identity && !res.locals.privateAccess)
      return res
        .status(403)
        .json({ error: "Change the setup PIN in Settings to view names." });
    if (
      identity &&
      (typeof handle !== "string" || !/^[A-Za-z0-9_]{3,24}$/.test(handle))
    )
      return res.status(400).json({ error: "Invalid username." });
    const { days = 7, search = "", page = 0, category = "" } = req.body || {};
    if (
      ![7, 14, 30, 90].includes(days) ||
      typeof search !== "string" ||
      search.length > (catalog ? 120 : support ? 100 : 24) ||
      typeof category !== "string" ||
      category.length > 60 ||
      !Number.isInteger(page) ||
      page < 0 ||
      page > 1000000
    )
      return res.status(400).json({ error: "Invalid reader filters." });
    let config = process.env;
    if (
      local &&
      !(feed ? config.SUPABASE_ANON_KEY : config.SELENE_READER_TOKEN)
    ) {
      try {
        config = JSON.parse(
          readFileSync(
            join(homedir(), ".selene-console", "reader-access.json"),
            "utf8",
          ),
        );
      } catch {
        config = {};
      }
    }
    const { SUPABASE_URL, SUPABASE_ANON_KEY, SELENE_READER_TOKEN } = config;
    if (
      SUPABASE_URL !== project ||
      !SUPABASE_ANON_KEY ||
      (!feed && !/^[a-f0-9]{64}$/.test(SELENE_READER_TOKEN || ""))
    )
      return res
        .status(503)
        .json({ error: "Reader data is not configured on this server." });
    try {
      if (feed) {
        const response = await fetch(
          project +
            "/rest/v1/app_releases?select=version,build,date,apk_url,backup_url,size_label,notes&is_active=eq.true&order=build.desc&limit=30",
          {
            headers: { apikey: SUPABASE_ANON_KEY },
            redirect: "error",
            signal: AbortSignal.timeout(6000),
          },
        );
        if (!response.ok) return res.sendStatus(502);
        const rows = await response.json();
        return res.json(
          preview
            ? {
                preview: true,
                releases: rows.map((row) => ({ ...row, is_active: true })),
              }
            : rows,
        );
      }
      if (releases && req.body.mode !== "list") {
        const rpc = async (options) => {
          const result = await fetch(
            project + "/rest/v1/rpc/console_releases",
            {
              method: "POST",
              redirect: "error",
              signal: AbortSignal.timeout(12000),
              headers: {
                apikey: SUPABASE_ANON_KEY,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                credential: SELENE_READER_TOKEN,
                options,
              }),
            },
          );
          if (!result.ok) throw new Error("Release request failed");
          return result.json();
        };
        return driveRelease(req.body, rpc, res);
      }
      const result = await fetch(
        project +
          "/rest/v1/rpc/" +
          (releases
            ? "console_releases"
            : support
              ? "console_support"
              : catalog
                ? "catalog_rankings"
                : identity
                  ? "console_reader_name"
                  : "console_reader_metrics"),
        {
          method: "POST",
          redirect: "error",
          signal: AbortSignal.timeout(12000),
          headers: {
            apikey: SUPABASE_ANON_KEY,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(
            support || releases
              ? { credential: SELENE_READER_TOKEN, options: req.body }
              : identity
                ? { credential: SELENE_READER_TOKEN, handle }
                : catalog
                  ? {
                      credential: SELENE_READER_TOKEN,
                      term: search,
                      metric,
                      days,
                      category,
                      page_number: page,
                    }
                  : {
                      credential: SELENE_READER_TOKEN,
                      period_days: days,
                      lookup: search,
                      page_number: page,
                    },
          ),
        },
      );
      if (!result.ok && releases && result.status < 500)
        return res.status(400).json({
          error:
            "Couldn’t save or load releases. Check access, unique build and version, links and notes. Refresh before retrying.",
        });
      if (!result.ok)
        return res.status(502).json({
          error: "Supabase could not load the report. Check console access.",
        });
      const data = await result.json();
      if (identity) return res.json({ name: data.name ?? null });
      res.json({ ...data, updated: new Date().toISOString() });
    } catch {
      res.status(502).json({ error: "Unable to reach Supabase. Try again." });
    }
  };
}
