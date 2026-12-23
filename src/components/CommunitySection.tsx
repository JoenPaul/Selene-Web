import { useMemo, useState } from "react";
import { MdKeyboardArrowDown, MdWifi, MdWifiOff } from "react-icons/md";
import {
  COMMUNITY_HIGHLIGHTS,
  SAMPLE_HEATMAP_WEEKS,
  SOURCE_PREVIEW_LIST,
} from "../config/content";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const LEVEL_LABELS = [
  "Rest day",
  "1 chapter",
  "2–3 chapters",
  "4–5 chapters",
  "6+ chapters",
];

function buildDateLabel(weekIndex: number, dayIndex: number) {
  const daysAgo = (SAMPLE_HEATMAP_WEEKS.length - 1 - weekIndex) * 7 + (6 - dayIndex);
  const d = new Date(2026, 11, 20);
  d.setDate(d.getDate() - daysAgo);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function CommunitySection() {
  const [selectedSquare, setSelectedSquare] = useState<{
    date: string;
    day: string;
    level: number;
  }>({ date: "Dec 20", day: "Sun", level: 2 });

  const [offline, setOffline] = useState(false);
  const [sourceId, setSourceId] = useState<string>(SOURCE_PREVIEW_LIST[0].id);

  const squares = useMemo(
    () =>
      SAMPLE_HEATMAP_WEEKS.map((week, wIdx) =>
        week.split("").map((ch, dIdx) => ({
          key: `${wIdx}-${dIdx}`,
          level: Number(ch),
          day: DAYS[dIdx],
          date: buildDateLabel(wIdx, dIdx),
        })),
      ),
    [],
  );

  const activeSource =
    SOURCE_PREVIEW_LIST.find((s) => s.id === sourceId) ?? SOURCE_PREVIEW_LIST[0];

  return (
    <section id="community" className="section">
      <div className="wrap">
        <div className="section-head" data-reveal>
          <span className="eyebrow">COMMUNITY &amp; TELEMETRY</span>
          <h2>Read together, keep your pace</h2>
          <p>
            Follow friends, share your top three favorites, and track quiet
            consistency across 14 weeks — with offline chapters ready whenever
            your signal drops.
          </p>
        </div>

        <div className="highlights-grid">
          {COMMUNITY_HIGHLIGHTS.map((item) => (
            <article
              className="highlight-card"
              key={item.title}
              style={{ ["--card-accent" as string]: item.accent }}
              data-reveal
            >
              <span
                className="highlight-bar"
                style={{ background: item.accent }}
                aria-hidden="true"
              />
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </article>
          ))}
        </div>

        <div className="playground-grid">
          {/* 14-Week Reading Sky */}
          <article className="panel-card" data-reveal>
            <div className="panel-head">
              <h3>14-Week Reading Sky</h3>
              <span className="streak-pill">14-day streak</span>
            </div>

            <div
              className="heatmap-grid"
              role="group"
              aria-label="Interactive 14-week sample reading activity heatmap"
            >
              {squares.map((week, wIdx) => (
                <div className="heatmap-col" key={wIdx}>
                  {week.map((sq) => {
                    const active =
                      selectedSquare.date === sq.date &&
                      selectedSquare.day === sq.day;
                    return (
                      <button
                        key={sq.key}
                        type="button"
                        className={`heat-cell heat-l${sq.level} ${active ? "is-selected" : ""}`}
                        aria-label={`${sq.date} (${sq.day}): ${LEVEL_LABELS[sq.level]}`}
                        onMouseEnter={() => setSelectedSquare(sq)}
                        onFocus={() => setSelectedSquare(sq)}
                        onClick={() => setSelectedSquare(sq)}
                      />
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="heatmap-foot">
              <span aria-live="polite">
                <strong>
                  {selectedSquare.date} ({selectedSquare.day})
                </strong>{" "}
                · {LEVEL_LABELS[selectedSquare.level]}
              </span>
              <span className="heatmap-legend" aria-hidden="true">
                Less
                {[0, 1, 2, 3, 4].map((lvl) => (
                  <i key={lvl} className={`heat-l${lvl}`} />
                ))}
                More
              </span>
            </div>
          </article>

          {/* Source Switcher & Offline Toggle */}
          <article className="panel-card" data-reveal>
            <div className="panel-head">
              <h3>Sources &amp; Offline Mode</h3>
              <div className="segmented is-compact" role="group" aria-label="Preview connection mode">
                <button
                  type="button"
                  className={!offline ? "is-active-online" : ""}
                  aria-pressed={!offline}
                  onClick={() => setOffline(false)}
                >
                  <MdWifi size={13} aria-hidden="true" /> Online
                </button>
                <button
                  type="button"
                  className={offline ? "is-active-offline" : ""}
                  aria-pressed={offline}
                  onClick={() => setOffline(true)}
                >
                  <MdWifiOff size={13} aria-hidden="true" /> Offline
                </button>
              </div>
            </div>

            <div className="source-select-wrap">
              <select
                className="source-select"
                aria-label="Preview active chapter source"
                value={sourceId}
                disabled={offline}
                onChange={(e) => setSourceId(e.target.value)}
              >
                {SOURCE_PREVIEW_LIST.map((src) => (
                  <option value={src.id} key={src.id}>
                    {src.name} — {src.note}
                  </option>
                ))}
              </select>
              <MdKeyboardArrowDown
                size={16}
                className="source-chevron"
                aria-hidden="true"
              />
            </div>

            <div className="source-chip-row">
              {SOURCE_PREVIEW_LIST.map((src) => (
                <button
                  key={src.id}
                  type="button"
                  disabled={offline}
                  className={`source-chip ${!offline && src.id === sourceId ? "is-active" : ""}`}
                  onClick={() => setSourceId(src.id)}
                >
                  {src.name}
                </button>
              ))}
            </div>

            <p className="panel-copy">
              {offline
                ? "Airplane Mode active: online catalogs pause cleanly while your downloaded chapters and cached covers stay ready to read."
                : `Active: ${activeSource.name}. Swap sources mid-chapter without losing scroll position. Signed adapter updates widen coverage over time — never raw APKs or JARs.`}
            </p>

            <div className={`offline-status-bar ${offline ? "is-offline" : ""}`}>
              <span>
                {offline
                  ? "Only downloaded chapters available"
                  : "Ch. 41–42 · Cached locally with cover art"}
              </span>
              <strong>{offline ? "✓ 2 Saved Offline" : "✓ Offline Ready"}</strong>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
