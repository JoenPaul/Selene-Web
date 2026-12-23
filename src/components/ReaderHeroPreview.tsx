import { useEffect, useRef, useState } from "react";
import { MdKeyboardArrowDown, MdNavigateBefore, MdNavigateNext } from "react-icons/md";
import { SOURCE_PREVIEW_LIST } from "../config/content";

const SPEEDS = [0, 1, 2, 3] as const;

export function ReaderHeroPreview() {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [overlayVisible, setOverlayVisible] = useState(true);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(0);
  const [brightness, setBrightness] = useState(85);
  const [sourceIndex, setSourceIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [expEarned, setExpEarned] = useState(false);

  const source = SOURCE_PREVIEW_LIST[sourceIndex];

  useEffect(() => {
    const el = viewportRef.current;
    if (!el || speed === 0) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    let last = performance.now();
    let visible = true;

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(el);

    const step = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      if (visible && !document.hidden) {
        const max = el.scrollHeight - el.clientHeight;
        if (max > 0) {
          const nextTop = el.scrollTop + dt * 0.045 * speed;
          if (nextTop >= max) {
            el.scrollTop = max;
            setSpeed(0);
            setExpEarned(true);
            return;
          }
          el.scrollTop = nextTop;
        }
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [speed]);

  const handleScroll = () => {
    const el = viewportRef.current;
    if (!el) return;
    const max = el.scrollHeight - el.clientHeight;
    const pct = max <= 0 ? 0 : Math.round((el.scrollTop / max) * 100);
    setProgress(pct);
    if (pct >= 96 && !expEarned) {
      setExpEarned(true);
    }
  };

  const handleScrub = (value: number) => {
    const el = viewportRef.current;
    if (!el) return;
    const max = el.scrollHeight - el.clientHeight;
    el.scrollTop = (value / 100) * max;
    setProgress(value);
  };

  const cycleSource = () => {
    setSourceIndex((i) => (i + 1) % SOURCE_PREVIEW_LIST.length);
  };

  const cycleSpeed = () => {
    setSpeed((s) => SPEEDS[(SPEEDS.indexOf(s) + 1) % SPEEDS.length]);
  };

  const restartChapter = () => {
    const el = viewportRef.current;
    if (el) el.scrollTo({ top: 0, behavior: "smooth" });
    setExpEarned(false);
    setProgress(0);
  };

  return (
    <div className="reader-showcase">
      <div className="oled-phone" aria-label="Interactive OLED vertical reader preview">
        <div
          className="oled-viewport"
          ref={viewportRef}
          onScroll={handleScroll}
          onClick={() => setOverlayVisible((v) => !v)}
          role="region"
          aria-label="Scrollable chapter preview — click to toggle overlay controls"
        >
          {/* Panel 1 */}
          <div className="webtoon-panel panel-gate">
            <svg viewBox="0 0 296 220" className="panel-art" aria-hidden="true">
              <circle cx="222" cy="54" r="22" fill="#8FA8FF" />
              <circle cx="231" cy="47" r="19" fill="#0C101B" />
              <circle cx="64" cy="40" r="2" fill="#F2F4F8" fillOpacity="0.65" />
              <circle cx="122" cy="26" r="1.5" fill="#5CE1E6" fillOpacity="0.8" />
              <path
                d="M0 220 L0 150 L68 106 L128 148 L204 96 L296 158 L296 220 Z"
                fill="#141B2D"
              />
              <path
                d="M0 220 L52 164 L112 190 L182 136 L256 192 L296 170 L296 220 Z"
                fill="#192238"
              />
              <rect
                x="134"
                y="124"
                width="28"
                height="44"
                rx="2"
                fill="#0B0D14"
                stroke="#5CE1E6"
                strokeWidth="1.5"
              />
            </svg>
            <div className="panel-meta">
              <span className="panel-eyebrow">CHAPTER 42</span>
              <strong className="panel-title">The Moonlit Gate</strong>
            </div>
            <span className="speech-bubble">“Wait… one more chapter.”</span>
          </div>

          {/* Panel 2 */}
          <div className="webtoon-panel panel-slash">
            <svg viewBox="0 0 296 184" className="panel-art" aria-hidden="true">
              <path
                d="M-10 150 Q130 16 310 56"
                stroke="#5CE1E6"
                strokeWidth="3.5"
                fill="none"
              />
              <path
                d="M-10 170 Q145 42 310 82"
                stroke="#8FA8FF"
                strokeWidth="1.8"
                fill="none"
                strokeOpacity="0.75"
              />
              <circle cx="192" cy="56" r="4" fill="#F2F4F8" />
              <circle cx="118" cy="96" r="2.5" fill="#5CE1E6" />
            </svg>
            <span className="panel-sfx">FLASH!</span>
            <span className="reader-inline-tag">Gapless OLED scroll · 0px seam</span>
          </div>

          {/* Panel 3 */}
          <div className="webtoon-panel panel-end">
            <span className="panel-eyebrow muted">END OF CHAPTER 42</span>
            <strong className="panel-title">Up next: Chapter 43</strong>
            <p className="panel-end-copy">
              Seamless scroll flows right into the next chapter — or tap below.
            </p>
            <button
              type="button"
              className="btn btn-primary btn-compact"
              onClick={(e) => {
                e.stopPropagation();
                restartChapter();
              }}
            >
              Replay preview
            </button>
          </div>
        </div>

        {/* Brightness dimmer scrim */}
        <div
          className="oled-dimmer"
          aria-hidden="true"
          style={{ opacity: Math.max(0, (100 - brightness) / 100) }}
        />

        {/* +25 EXP Toast */}
        <div
          className={`exp-toast ${expEarned ? "is-visible" : ""}`}
          role="status"
          aria-live="polite"
        >
          <span className="exp-dot" aria-hidden="true" />
          +25 EXP Earned · Ch. 42
        </div>

        {/* Top Overlay */}
        <div className={`reader-bar reader-bar-top ${overlayVisible ? "" : "is-hidden"}`}>
          <div className="reader-bar-title">
            <strong>The Moonlit Gate</strong>
            <span>Chapter 42 of 118</span>
          </div>
          <button
            type="button"
            className="reader-source-chip"
            onClick={(e) => {
              e.stopPropagation();
              cycleSource();
            }}
            aria-label={`Switch preview source (currently ${source.name})`}
          >
            <span>{source.name}</span>
            <MdKeyboardArrowDown size={14} aria-hidden="true" />
          </button>
        </div>

        {/* Bottom Overlay */}
        <div className={`reader-bar reader-bar-bottom ${overlayVisible ? "" : "is-hidden"}`}>
          <div className="reader-scrub">
            <span>{progress}%</span>
            <input
              type="range"
              min={0}
              max={100}
              value={progress}
              onChange={(e) => handleScrub(Number(e.target.value))}
              aria-label="Chapter scroll progress"
            />
          </div>
          <div className="reader-controls">
            <button
              type="button"
              className={`reader-chip ${speed > 0 ? "is-active" : ""}`}
              onClick={(e) => {
                e.stopPropagation();
                cycleSpeed();
              }}
            >
              {speed === 0 ? "Auto Off" : `Auto ${speed}x`}
            </button>
            <label
              className="reader-dim-control"
              onClick={(e) => e.stopPropagation()}
            >
              <span>Dim {brightness}%</span>
              <input
                type="range"
                min={35}
                max={100}
                value={brightness}
                onChange={(e) => setBrightness(Number(e.target.value))}
                aria-label="Reader brightness dimmer"
              />
            </label>
            <div className="reader-nav-arrows">
              <button
                type="button"
                className="reader-chip"
                onClick={(e) => {
                  e.stopPropagation();
                  restartChapter();
                }}
                aria-label="Restart chapter preview"
              >
                <MdNavigateBefore size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="reader-chip"
                onClick={(e) => {
                  e.stopPropagation();
                  handleScrub(100);
                  setExpEarned(true);
                }}
                aria-label="Jump to end of chapter preview"
              >
                <MdNavigateNext size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="reader-pills" aria-label="Reader highlights">
        <span className="meta-pill">
          <i style={{ background: "var(--accent)" }} aria-hidden="true" />
          Pure OLED #000000
        </span>
        <span className="meta-pill">
          <i style={{ background: "var(--cyan)" }} aria-hidden="true" />
          Auto-Scroll 1x–3x
        </span>
        <span className="meta-pill">
          <i style={{ background: "var(--muted)" }} aria-hidden="true" />
          Tap to Hide UI
        </span>
      </div>
    </div>
  );
}
