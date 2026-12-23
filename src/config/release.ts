import { useSyncExternalStore } from "react";
// Instant fallback while the live feed is unavailable.
export interface ReleaseNoteGroup {
  heading: string;
  items: string[];
}

export interface ReleaseEntry {
  version: string;
  date: string;
  groups: ReleaseNoteGroup[];
}

export const releaseConfig = {
  appName: "Selene",
  version: "1.1.0+2",
  fileName: "Selene-1.1.0+2.apk",
  sizeLabel: "63.6 MB",
  releasedDate: "Dec 20, 2026",
  platformLabel: "Android APK",
  // Set to real HTTPS URLs when ready to enable live downloads:
  apkUrl: null as string | null,
  backupUrl: null as string | null,
  releaseNotesUrl: null as string | null,
  sha1: null as string | null,
  staticNotice: "Download link coming soon",
  history: [
    {
      version: "1.1.0+2",
      date: "2026-12-20",
      groups: [
        {
          heading: "Features",
          items: [
            "Sign in with a username or Google and sync your reading progress across devices.",
            "Discover stories from an expanding multi-source catalog, save chapters for offline reading, and pick up where you left off.",
            "Share three favorite series and collectible titles, follow readers, and compare levels and EXP in Community.",
          ],
        },
        {
          heading: "Improvements",
          items: [
            "Explore ten flat themes — including Paper and Mist light modes plus four animated seasonal skies.",
            "Review new chapters, follow-backs, and unlocked titles from navigation badges.",
          ],
        },
        {
          heading: "Fixes",
          items: [
            "Community now ranks the highest-level readers first across Global, Following, and Mutuals.",
            "Old and undated chapters no longer trigger new release alerts.",
          ],
        },
      ],
    },
  ] satisfies ReleaseEntry[],
};

type Published = {
  version: string;
  build: number;
  date: string;
  apk_url: string;
  backup_url: string | null;
  size_label: string;
  notes: Record<string, string[]>;
};
let snapshot = releaseConfig;
const listeners = new Set<() => void>();
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export function useRelease() {
  return useSyncExternalStore(subscribe, () => snapshot);
}
export function watchReleases() {
  let active = true,
    loading = false;
  async function refresh() {
    if (document.hidden || loading) return;
    loading = true;
    try {
      const response = await fetch("/api/dev/published", {
        cache: "no-store",
        credentials: "omit",
      });
      if (!response.ok) return;
      const rows: Published[] = await response.json();
      if (!active || !Array.isArray(rows)) return;
      const latest = rows[0];
      const history = rows.map((r) => ({
        version: r.version + "+" + r.build,
        date: r.date,
        groups: ["Major", "Minor"]
          .filter((k) => r.notes[k]?.length)
          .map((heading) => ({ heading, items: r.notes[heading] })),
      }));
      const version = history[0]?.version;
      const next = latest
        ? {
            ...releaseConfig,
            version,
            fileName: "Selene-" + version + ".apk",
            sizeLabel: latest.size_label,
            releasedDate: new Date(
              latest.date + "T00:00:00Z",
            ).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
              timeZone: "UTC",
            }),
            apkUrl: latest.apk_url,
            backupUrl: latest.backup_url,
            history,
          }
        : releaseConfig;
      if (JSON.stringify(snapshot) !== JSON.stringify(next)) {
        snapshot = next;
        listeners.forEach((fn) => fn());
      }
    } catch {
      /* Keep the last successful response during connectivity loss. */
    } finally {
      loading = false;
    }
  }
  void refresh();
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("online", refresh);
  const timer = setInterval(refresh, 60000);
  return () => {
    active = false;
    clearInterval(timer);
    document.removeEventListener("visibilitychange", refresh);
    window.removeEventListener("online", refresh);
  };
}
