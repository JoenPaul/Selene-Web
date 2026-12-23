import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { MdArrowDownward, MdCode } from "react-icons/md";
import { Atmosphere } from "./components/Atmosphere";
import { BrandMark } from "./components/BrandMark";
import { Button, DownloadButton, DownloadMeta } from "./components/Button";
import { CommunitySection } from "./components/CommunitySection";
import { Footer } from "./components/Footer";
import { InsideSelene } from "./components/InsideSelene";
import { ReaderHeroPreview } from "./components/ReaderHeroPreview";
import { ScrollMotion } from "./components/ScrollMotion";
import { ThemeSwitcher } from "./components/ThemeSwitcher";
import { TitlesSection } from "./components/TitlesSection";
import {
  NAV_ITEMS,
  THEME_IDS,
  THEME_PRESETS,
  type ThemeId,
} from "./config/content";
import { useRelease, watchReleases } from "./config/release";
import "./style.css";

function App() {
  const releaseConfig=useRelease();
  useEffect(watchReleases,[]);
  const [themeId, setThemeId] = useState<ThemeId>(() => {
    try {
      const saved = localStorage.getItem("selene-theme") as ThemeId | null;
      if (saved && THEME_IDS.includes(saved)) return saved;
    } catch {
      // ignore storage restrictions
    }
    return "midnight-lunar";
  });

  const [staticNoticeVisible, setStaticNoticeVisible] = useState(false);

  const activeTheme =
    THEME_PRESETS.find((t) => t.id === themeId) ?? THEME_PRESETS[0];

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", themeId);
    try {
      localStorage.setItem("selene-theme", themeId);
    } catch {
      // ignore storage restrictions
    }
    document
      .querySelector("meta[name='theme-color']")
      ?.setAttribute("content", activeTheme.canvas);
  }, [themeId, activeTheme.canvas]);

  const handleStaticDownloadClick = () => {
    setStaticNoticeVisible(true);
  };

  return (
    <div className="app-shell">
      <Atmosphere
        kind={activeTheme.particle}
        accent={activeTheme.accent}
        cyan={activeTheme.cyan}
        isLight={activeTheme.mode === "light"}
      />
      <ScrollMotion />

      {/* Top Sticky Header */}
      <header className="site-header">
        <div className="wrap header-inner">
          <a className="brand" href="#discover" aria-label="Selene home">
            <BrandMark size={30} />
            <span className="brand-wordmark">Selene</span>
          </a>

          <nav className="nav-rail" aria-label="Page sections">
            {NAV_ITEMS.map((item) => (
              <a key={item.id} href={`#${item.id}`}>
                {item.label}
              </a>
            ))}
          </nav>

          <DownloadButton compact onStaticNotice={handleStaticDownloadClick} />
        </div>
      </header>

      <main>
        {/* Hero */}
        <section id="discover" className="hero-section">
          <div className="wrap hero-grid">
            <div className="hero-copy">
              <div className="status-pill">
                <span className="status-dot" aria-hidden="true" />
                <span>
                  v{releaseConfig.version} · {releaseConfig.platformLabel}
                </span>
              </div>

              <h1 className="hero-title">
                A home for the stories
                <em> you stay up late to read.</em>
              </h1>

              <p className="hero-desc">
                One unified reader with an expanding multi-source catalog, pure
                OLED vertical scrolling, offline downloads, and a quiet reading
                sky that tracks every day you spend with a story.
              </p>

              <div className="hero-actions">
                <DownloadButton onStaticNotice={handleStaticDownloadClick} />
                <Button variant="ghost" href="#explore">
                  Explore features
                  <MdArrowDownward size={16} aria-hidden="true" />
                </Button>
              </div>

              <DownloadMeta showStaticNote={staticNoticeVisible} />

              <div className="hero-stats" role="list" aria-label="Key highlights">
                <div role="listitem">
                  <strong>Expanding</strong>
                  <span>Plug-in sources</span>
                </div>
                <div role="listitem">
                  <strong>10 Presets</strong>
                  <span>Core &amp; seasonal</span>
                </div>
                <div role="listitem">
                  <strong>Offline</strong>
                  <span>Saved chapters</span>
                </div>
                <div role="listitem">
                  <strong>iOS / Web</strong>
                  <span>Planned</span>
                </div>
              </div>
            </div>

            <ReaderHeroPreview />
          </div>
        </section>

        <ThemeSwitcher themeId={themeId} onSelect={setThemeId} />
        <TitlesSection />
        <InsideSelene />
        <CommunitySection />
      </main>

      <Button variant="secondary" size="compact" className="dev-link" href="/dev/"
        aria-label="Developer console" title="Developer console">
        <MdCode size={22} aria-hidden="true" />
      </Button>

      <Footer
        onStaticNotice={handleStaticDownloadClick}
        staticClicked={staticNoticeVisible}
      />
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
