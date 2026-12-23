# Selene Web — Project Blueprint & Mandatory Rules

> **CRITICAL DIRECTIVE FOR AGENTS:**
> Read and follow every rule in this file before planning, writing, editing, or reviewing code in `Selene Web`.

---

## 1. Mandatory Project Rules

### Rule 1 — Always Run an Optimization Round on Every Change
Every single change made to this project **must** end with an overall project optimization round covering:
- **Code & bundle hygiene:** Remove unused imports, dead CSS, redundant wrappers, and unused dependencies. Keep runtime dependencies minimal.
- **Render & motion smoothness:** Target 60/120 FPS. Memoize static arrays/grids, isolate high-frequency updates (scroll progress, theme switch, dimmer slider, scrubber), pause `<canvas>` particles and `<video>` clips offscreen via `IntersectionObserver` and when `document.hidden`, and cap DPR cleanly (`Math.min(devicePixelRatio, 1.5)`).
- **Accessibility & reduced motion:** Honor `prefers-reduced-motion: reduce`, maintain keyboard navigation, visible `:focus-visible` outlines, and WCAG contrast across **all 10 themes** (dark **and** light).
- **Assets & loading:** Self-host fonts (`preload`), use `preload="metadata"` + static posters on videos, avoid layout shift (explicit aspect ratios / intrinsic sizes).
- **Verification:** Run `npm run build` (`tsc --noEmit && vite build`) and inspect the built site output before finishing.

### Rule 2 — Download Button & Live Release Hosting (No Redeploy Per Release)
- Do **not** wire a fake URL, dead `#` jump, or external placeholder link for the APK download.
- Never place `.apk` files inside `public/` or host them on Render (5 GB free bandwidth cap). Host release APKs on **Google Drive** (*Anyone with the link → Viewer*) with an optional GitHub Releases backup mirror.
- Keep `src/config/release.ts` as the **instant fallback** while loading or offline, and fetch the live release from Supabase `app_releases` (`is_active = true`, highest `build`, public read-only via RLS) so new releases update the Download button, version pill, and release notes **without redeploying Render**.
- While neither a live row nor `release.ts` provides `apkUrl`, keep download buttons **static** (`aria-disabled="true"` / clear `"Download link coming soon"` state or subtle non-destructive inline note).
- Never show fake Play Store or App Store badges. Keep platform availability honest (*Android APK · Planned: iOS / Web / Desktop*).

### Rule 3 — Consistent Buttons, UI Hierarchy & Content Hierarchy
- **Button Tiers (use the shared `<Button />` component everywhere — never ad-hoc button styles):**
  - **Primary:** Solid `var(--accent)` background, `var(--on-accent)` bold text, `12px` radius (`10px` compact). Reserved strictly for main conversion / active primary actions (e.g., Download for Android).
  - **Secondary:** Solid `var(--surface)`, `1px solid var(--border)`, `var(--text)` label. Used for secondary controls and toggles.
  - **Ghost / Link:** Transparent background, `var(--text)` or `var(--accent)` label with subtle hover surface/underline. Used for ancillary links (`Explore features`, `Release notes`, `Back to top`).
  - **Compact:** Smaller padding variant for the header CTA and compact rows — same token rules.
- **Strict Flat Brand Identity ("Midnight Lunar"):**
  - **Zero decorative gradients, glows, or 3D shadows** ("No AI Slop"). Use flat solid tokens (`--canvas`, `--surface`, `--border`, `--accent`, `--cyan`, `--text`, `--muted`), crisp `1px` borders, and intentional spacing.
  - Typography: `DM Serif Display` for wordmark and editorial display headings; `DM Sans` for body copy, controls, labels, and metadata.
  - Maintain clear typographic scale: eyebrow (`11px` uppercase tracked) → section heading (`DM Serif Display` clamp) → body (`15–17px` muted) → card title (`15–18px` bold) → metadata (`11–13px` muted).
- **Theme Parity:** Every component must use CSS custom properties so switching across **all 10 presets** — 6 core (**Midnight Lunar**, **Ethereal Amethyst**, **Pure OLED**, **Paper**, **Mist**, **Dusk**) and 4 animated seasonal skies (**Winter Aurora**, **Summer Canopy**, **Autumn Harvest**, **Spring Sakura**) — works cleanly in both dark and light modes.
- **Content Rules:**
  - Never hardcode "10 sources" as a fixed ceiling; describe the catalog as **expanding** (*"expanding multi-source catalog"*).
  - Do not copy commercial/copyrighted cover art. Use clean vector illustrations or user-provided recordings.
  - **Inside Selene (`#explore`):** Designed for **recorded app clips** (`MP4 / WebM` muted loops with tap-to-enlarge modal) dropped into `public/clips/` once recorded.

---

## 2. Source Sibling References (Read-Only)
- Flutter app blueprint: `../Selene` (do **not** modify from this workspace).
- Landing page cadence reference: `../FocusQuest Web` (do **not** modify from this workspace).
- Figma visualization: `https://www.figma.com/design/OEouJmFGMDEdlrNv2tgAq7`

---

## 3. Directory Map
- `index.html` — Pre-paint theme loader, font preloads, metadata.
- `public/fonts/` — Self-hosted `DMSans.ttf`, `DMSerifDisplay.ttf`, OFL licenses.
- `public/branding/` — `selene-mark.svg`, `selene_logo.png`.
- `public/clips/` — Drop real recorded `.webm` / `.mp4` app clips + poster images here.
- `src/config/release.ts` — Single source of truth for version, APK URLs (currently `null`), size, checksum, and release notes.
- `src/config/content.ts` — Copy, collectible titles, theme definitions, showcase clip slots, and sample 14-week heatmap data.
- `src/components/` — `Button`, `BrandMark`, `Atmosphere`, `ScrollMotion`, `ReaderHeroPreview`, `ThemeSwitcher`, `TitlesSection`, `InsideSelene`, `CommunitySection`, `Footer`.
- `src/style.css` — All 10 theme palettes, flat tokens, typography, responsive layouts, and motion rules.
