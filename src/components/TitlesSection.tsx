import { TITLE_GROUPS } from "../config/content";

export function TitlesSection() {
  return (
    <section id="titles" className="section">
      <div className="wrap">
        <div className="section-head" data-reveal>
          <span className="eyebrow">EARNED CHAPTER BY CHAPTER</span>
          <h2>Collectible titles for every kind of reader</h2>
          <p>
            Stress-free +25 EXP awarded once per completed chapter — zero
            punishing anti-cheat timers. Equip your favorite title right beneath
            your username.
          </p>
        </div>

        <div className="titles-rows">
          {TITLE_GROUPS.map((group) => (
            <article
              className="title-row-card"
              key={group.id}
              style={{ ["--chip-accent" as string]: group.accentVar }}
              data-reveal
            >
              <div className="title-row-label">
                <h3 style={{ color: group.accentVar }}>{group.title}</h3>
                <span>{group.subtitle}</span>
              </div>
              <div className="title-row-items">
                {group.items.map((item) => (
                  <div className="title-chip" key={item.name}>
                    <strong>{item.name}</strong>
                    <span>{item.requirement}</span>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
