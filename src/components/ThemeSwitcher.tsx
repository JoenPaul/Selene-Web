import { useState } from "react";
import { MdCheck } from "react-icons/md";
import { THEME_PRESETS, type ThemeId } from "../config/content";
import { Atmosphere } from "./Atmosphere";

type Filter = "all" | "core" | "seasonal";

export function ThemeSwitcher({
  themeId,
  onSelect,
}: {
  themeId: ThemeId;
  onSelect: (id: ThemeId) => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const visible =
    filter === "all"
      ? THEME_PRESETS
      : THEME_PRESETS.filter((preset) => preset.group === filter);

  return (
    <section id="themes" className="section section-alt">
      <div className="wrap">
        <div className="section-head-split" data-reveal>
          <div className="section-head">
            <span className="eyebrow is-cyan">SET YOUR READING SKY</span>
            <h2>Ten flat themes &amp; seasonal skies</h2>
            <p>
              Pick any preset to re-theme the entire page live — including Paper
              and Mist light modes, and four animated particle skies.
            </p>
          </div>
          <div className="segmented" role="group" aria-label="Filter theme presets">
            {(
              [
                ["all", "All (10)"],
                ["core", "Core (6)"],
                ["seasonal", "Seasonal (4)"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={filter === id ? "is-active" : ""}
                aria-pressed={filter === id}
                onClick={() => setFilter(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className={`themes-grid is-${filter}`}>
          {visible.map((preset) => {
            const active = preset.id === themeId;
            return (
              <button
                key={preset.id}
                type="button"
                className={`theme-card ${active ? "is-active" : ""}`}
                aria-pressed={active}
                onClick={() => onSelect(preset.id)}
                data-reveal
              >
                <div
                  className={`theme-swatch ${preset.group === "seasonal" ? "is-tall" : ""}`}
                  style={{
                    background: preset.canvas,
                    borderColor: preset.accent,
                  }}
                >
                  {preset.group === "seasonal" && (
                    <Atmosphere
                      kind={preset.particle}
                      accent={preset.accent}
                      cyan={preset.cyan}
                      preview
                    />
                  )}
                  <span
                    className="swatch-bar"
                    style={{ background: preset.surface }}
                  />
                  <span className="swatch-dots">
                    <i style={{ background: preset.accent }} />
                    <i style={{ background: preset.cyan }} />
                  </span>
                </div>
                <div className="theme-card-meta">
                  <strong>{preset.name}</strong>
                  <span className={active ? "is-active" : ""}>
                    {active ? (
                      <>
                        <MdCheck size={12} aria-hidden="true" /> Active
                      </>
                    ) : (
                      preset.subtitle
                    )}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
