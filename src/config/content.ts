export type ThemeId =
  | "midnight-lunar"
  | "ethereal-amethyst"
  | "pure-oled"
  | "paper"
  | "mist"
  | "dusk"
  | "winter"
  | "summer"
  | "autumn"
  | "sakura";

export type ParticleKind = "stars" | "winter" | "summer" | "autumn" | "sakura";

export interface ThemePreset {
  id: ThemeId;
  name: string;
  subtitle: string;
  group: "core" | "seasonal";
  mode: "dark" | "light";
  particle: ParticleKind;
  canvas: string;
  surface: string;
  border: string;
  accent: string;
  cyan: string;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "midnight-lunar",
    name: "Midnight Lunar",
    subtitle: "Default · Dark",
    group: "core",
    mode: "dark",
    particle: "stars",
    canvas: "#0B0D14",
    surface: "#151926",
    border: "#23293D",
    accent: "#8FA8FF",
    cyan: "#5CE1E6",
  },
  {
    id: "ethereal-amethyst",
    name: "Ethereal Amethyst",
    subtitle: "Dark",
    group: "core",
    mode: "dark",
    particle: "stars",
    canvas: "#120C1F",
    surface: "#1C1430",
    border: "#2E224A",
    accent: "#C084FC",
    cyan: "#5CE1E6",
  },
  {
    id: "pure-oled",
    name: "Pure OLED",
    subtitle: "True Black",
    group: "core",
    mode: "dark",
    particle: "stars",
    canvas: "#000000",
    surface: "#0D1017",
    border: "#1F2433",
    accent: "#8FA8FF",
    cyan: "#5CE1E6",
  },
  {
    id: "paper",
    name: "Paper",
    subtitle: "Light · Warm",
    group: "core",
    mode: "light",
    particle: "stars",
    canvas: "#F8F4EB",
    surface: "#FFFDF8",
    border: "#DAD6CA",
    accent: "#116961",
    cyan: "#80501F",
  },
  {
    id: "mist",
    name: "Mist",
    subtitle: "Light · Cool",
    group: "core",
    mode: "light",
    particle: "stars",
    canvas: "#F1F5FA",
    surface: "#FFFFFF",
    border: "#CFD9E6",
    accent: "#315D99",
    cyan: "#126779",
  },
  {
    id: "dusk",
    name: "Dusk",
    subtitle: "Soft Dark",
    group: "core",
    mode: "dark",
    particle: "stars",
    canvas: "#222A40",
    surface: "#2D3851",
    border: "#45526B",
    accent: "#B6C6FF",
    cyan: "#86DED3",
  },
  {
    id: "winter",
    name: "Winter Aurora",
    subtitle: "Falling snow",
    group: "seasonal",
    mode: "dark",
    particle: "winter",
    canvas: "#06152D",
    surface: "#12294B",
    border: "#254977",
    accent: "#7DD3FC",
    cyan: "#A5F3FC",
  },
  {
    id: "summer",
    name: "Summer Canopy",
    subtitle: "Fireflies",
    group: "seasonal",
    mode: "dark",
    particle: "summer",
    canvas: "#07222B",
    surface: "#10363D",
    border: "#20545A",
    accent: "#2DD4BF",
    cyan: "#FFD43B",
  },
  {
    id: "autumn",
    name: "Autumn Harvest",
    subtitle: "Maple leaves",
    group: "seasonal",
    mode: "dark",
    particle: "autumn",
    canvas: "#220D0A",
    surface: "#401B14",
    border: "#693120",
    accent: "#FD9A51",
    cyan: "#FBBF24",
  },
  {
    id: "sakura",
    name: "Spring Sakura",
    subtitle: "Cherry blossoms",
    group: "seasonal",
    mode: "dark",
    particle: "sakura",
    canvas: "#1E102C",
    surface: "#321E45",
    border: "#573267",
    accent: "#F9A8D4",
    cyan: "#FBCFE8",
  },
];

export const THEME_IDS = THEME_PRESETS.map((t) => t.id);

export interface TitleItem {
  name: string;
  requirement: string;
}

export interface TitleGroup {
  id: string;
  title: string;
  subtitle: string;
  accentVar: "var(--accent)" | "var(--cyan)" | "var(--planned)";
  items: TitleItem[];
}

export const TITLE_GROUPS: TitleGroup[] = [
  {
    id: "level",
    title: "Level Path",
    subtitle: "EXP & milestones",
    accentVar: "var(--accent)",
    items: [
      { name: "Moonlit Novice", requirement: "Level 1 · Starter" },
      { name: "Page Wanderer", requirement: "Level 10" },
      { name: "Keeper of Scrolls", requirement: "Level 25" },
      { name: "Archmage of the Archive", requirement: "Level 40" },
      { name: "Astral Sovereign", requirement: "Level 80" },
    ],
  },
  {
    id: "time",
    title: "Time of Day",
    subtitle: "When you read",
    accentVar: "var(--cyan)",
    items: [
      { name: "Night Owl", requirement: "12:00 AM – 4:00 AM" },
      { name: "Dawnbreaker", requirement: "5:00 AM – 7:00 AM" },
      { name: "Early Bird", requirement: "7:00 AM – 9:00 AM" },
      { name: "Twilight Scholar", requirement: "6:00 PM – 9:00 PM" },
    ],
  },
  {
    id: "habit",
    title: "Reading Habit",
    subtitle: "Streaks & genres",
    accentVar: "var(--planned)",
    items: [
      { name: "S-Rank Binge Reader", requirement: "25+ chapters in 1 day" },
      { name: "Murim Grandmaster", requirement: "50+ Murim chapters" },
      { name: "Regression Specialist", requirement: "50+ Regression chapters" },
      { name: "Unbroken Monarch", requirement: "30-day streak" },
    ],
  },
];

export interface ShowcaseClip {
  id: "reader" | "discover" | "series" | "library";
  title: string;
  caption: string;
  featured?: boolean;
}

export const SHOWCASE_CLIPS: ShowcaseClip[] = [
  {
    id: "reader",
    title: "Reader (Live Clip)",
    caption: "Scroll, tap UI, source swap & +25 EXP",
    featured: true,
  },
  {
    id: "discover",
    title: "Discover",
    caption: "Featured carousel & Top 10 by genre",
  },
  {
    id: "series",
    title: "Series & Sources",
    caption: "Unified list, jump & spoiler-safe comments",
  },
  {
    id: "library",
    title: "Chapter Downloads",
    caption: "Download chapters & read offline",
  },
];

export const COMMUNITY_HIGHLIGHTS = [
  {
    title: "Leaderboards",
    description: "Global, Following & Mutuals ranked by EXP and level.",
    accent: "var(--accent)",
  },
  {
    title: "Reader Showcase",
    description: "Pin 3 favorite series and collectible titles publicly.",
    accent: "var(--cyan)",
  },
  {
    title: "Series Comments",
    description: "Selene-only threads, spoiler tags, and 6 reactions.",
    accent: "var(--planned)",
  },
  {
    title: "Account Sync",
    description: "Google or username sign-in — real names stay private.",
    accent: "var(--online)",
  },
] as const;

export const SOURCE_PREVIEW_LIST = [
  { id: "auto", name: "Auto Router", note: "Recommended · Expanding catalog" },
  { id: "mangadex", name: "MangaDex", note: "Fastest match · High-res" },
  { id: "weebcentral", name: "Weeb Central", note: "Alternate mirror" },
  { id: "readcomics", name: "ReadComicsOnline", note: "Western comics & webtoons" },
  { id: "more", name: "+ More expanding", note: "Signed adapter updates" },
] as const;

/** 14 sample weeks x 7 days (0 rest -> 4 peak) ending on a 14-day streak. */
export const SAMPLE_HEATMAP_WEEKS = [
  "0201010",
  "1032001",
  "2120400",
  "0132100",
  "2301021",
  "1210402",
  "0031201",
  "2134030",
  "1340221",
  "0241200",
  "3112023",
  "0243120",
  "2213410",
  "1324232",
] as const;

export const NAV_ITEMS = [
  { id: "discover", label: "Discover" },
  { id: "themes", label: "Themes" },
  { id: "titles", label: "Titles" },
  { id: "explore", label: "Explore" },
  { id: "community", label: "Community" },
] as const;

export const INSTALL_STEPS = [
  { step: "1", label: "Download Selene-1.1.0+2.apk" },
  { step: "2", label: "Allow install from browser" },
  { step: "3", label: "Sign in & sync your reading sky" },
] as const;
