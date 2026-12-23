# Selene Web — TODO

> Reminder (per [AGENTS.md](AGENTS.md)): Every code change ends with an **optimization round** and `npm run build`. Keep download buttons **static** until the APK host URL is ready, and follow the shared `<Button />`, flat token, and content hierarchy rules.

---

## High Priority — Make Static Sections Interactive

- [ ] **1. Make Collectible Titles (`#titles`) interactive** (`src/components/TitlesSection.tsx`)
  - Turn each title chip under **Level Path**, **Time of Day**, and **Reading Habit** into a keyboard-accessible interactive button.
  - Clicking/selecting a title should preview how it looks **equipped beneath a sample reader header** (e.g., avatar + `@reader` + selected title + unlock requirement, category badge, and progress hint).
  - Highlight the selected chip with the active theme's accent border/fill (flat tokens only, matching Rule 3).
  - Also align card heights cleanly when a title wraps to 2 lines (e.g., *Archmage of the Archive*).

- [ ] **2. Make Community highlight cards (`#community`) interactive** (`src/components/CommunitySection.tsx`)
  - Turn the 4 top highlight cards (**Leaderboards**, **Reader Showcase**, **Series Comments**, **Account Sync**) into interactive selector tabs/cards.
  - Selecting a card reveals a live flat preview panel underneath (or inline modal/drawer) showing that feature in action:
    - **Leaderboards:** `Global / Following / Mutuals` switcher with sample ranked rows and equipped titles.
    - **Reader Showcase:** Preview card showing 3 pinned favorite series slots + equipped collectible titles.
    - **Series Comments:** Selene-only sample thread with a clickable **spoiler reveal**, sort pill (`Newest / Most Liked`), and reaction toggles (`❤️ 😂 🔥 😭 😮 👍`).
    - **Account Sync:** Clean summary of Google / username sign-in, private real names, and offline preservation on return.
  - Balance vertical spacing inside **Sources & Offline Mode** so the card matches the height/density of the **14-Week Reading Sky** beside it.

---

## Media & Release Prep (When Ready)

- [x] **Record & add real app clips (`#explore`)**
  - All 4 clips cropped (`crop=720:1508:0:56` → `540×1132`), smoothed to 60fps CFR H.264, posterized, and wired live with `hasClip: true` in `src/config/content.ts`.

- [ ] **Connect live releases from Supabase `app_releases` (no Render redeploy)** (`src/config/release.ts`)
  - Fetch the latest active row (`is_active = true`, highest `build`, public read-only via RLS) so the version pill, Download button, and Release notes dialog update automatically when a new APK is published.
  - Point `apkUrl` to the **Google Drive** share link (*Anyone with the link → Viewer*) and optional `backupUrl` to GitHub Releases. Never put `.apk` files in `public/`.
  - Keep `src/config/release.ts` as the instant fallback while loading or offline, and keep Download buttons static until a real `apkUrl` is available.

---

## Housekeeping / Optimization Backlog

- [ ] Uninstall unused `@tailwindcss/vite` / `tailwindcss` from `devDependencies` (removed `@import "tailwindcss"` during CSS cleanup).
- [ ] Double-check contrast, focus rings, and touch targets on all interactive cards across all **10 themes** (dark + **Paper** / **Mist** light modes).
