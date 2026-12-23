import { useEffect, useState, useRef } from "react";
import {
  MdInfoOutline,
  MdChevronRight,
  MdExpandMore,
  MdClose,
  MdSearch,
  MdRefresh,
} from "react-icons/md";
import { Button } from "../components/Button";
import { request } from "./request";

type Series = { title: string; genres: string[] };
type CatalogData = {
  total: number;
  matches: number;
  categories: string[];
  preferences: { genre: string; readers: number }[];
  genres: { genre: string; score: number }[];
  titles: Title[];
};
type SearchData = {
  more: boolean;
  titles: (Series & {
    id: number;
    score: number | null;
    origin: string;
    status: string;
  })[];
};

function Pages({
  page,
  more,
  move,
}: {
  page: number;
  more: boolean;
  move: (n: number) => void;
}) {
  if (!page && !more) return null;
  return (
    <div className="row paging">
      <Button
        size="compact"
        variant="secondary"
        disabled={!page}
        onClick={() => move(page - 1)}
      >
        Previous
      </Button>
      Page {page + 1}
      <Button
        size="compact"
        variant="secondary"
        disabled={!more}
        onClick={() => move(page + 1)}
      >
        Next
      </Button>
    </div>
  );
}

function CatalogSearch() {
  const [term, setTerm] = useState("");
  const [query, submit] = useState({ term: "", id: 0 });
  return (
    <section className="panel">
      <h2>Search Selene and AniList</h2>
      <p>
        Search all saved titles and aliases, regardless of ranking filters. Only
        the submitted query is sent to AniList.
      </p>
      <form
        className="catalogFilters"
        onSubmit={(e) => {
          e.preventDefault();
          const text = term.trim().replace(/\s+/g, " ");
          if (text) submit({ term: text, id: query.id + 1 });
        }}
      >
        <input
          type="search"
          maxLength={120}
          value={term}
          required
          onChange={(e) => setTerm(e.target.value)}
          aria-label="Catalog title"
          placeholder="Search by title or alias"
        />
        <Button type="submit" size="compact" disabled={!term.trim()}>
          <MdSearch size={18} />
          Search
        </Button>
      </form>
      {query.term && (
        <>
          <h3>Results for “{query.term}”</h3>
          <SourceResults
            key={"selene" + query.id}
            query={query}
            source="catalog"
          />
          <SourceResults
            key={"ani" + query.id}
            query={query}
            source="anilist"
          />
        </>
      )}
    </section>
  );
}

function SourceResults({
  query,
  source,
}: {
  query: { term: string };
  source: "catalog" | "anilist";
}) {
  const [page, move] = useState(0);
  const [result, setResult] = useState<SearchData | CatalogData>();
  const [selected, select] = useState<Title>();
  const [error, setError] = useState("");
  const saved = source === "catalog";

  useEffect(() => {
    let active = true;
    setResult(undefined);
    setError("");
    request(
      source,
      saved ? { search: query.term, page } : { term: query.term, page },
    )
      .then((data) => {
        if (active) setResult(data);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [source, query, saved, page]);
  return (
    <section className="sourceResults">
      <h3>{saved ? "Saved in Selene" : "AniList"}</h3>
      {error ? (
        <p role="alert">{error}</p>
      ) : !result ? (
        <p role="status">Searching…</p>
      ) : !result.titles.length ? (
        <p role="status">
          {saved
            ? "No matching saved titles."
            : "No matching AniList listings."}
        </p>
      ) : "matches" in result ? (
        <>
          {result.titles.map((t) => (
            <Button
              key={t.title}
              variant="ghost"
              className="seriesLine"
              onClick={() => select(t)}
            >
              <div>
                <b>{t.title}</b>
                <small>{t.genres.join(" · ") || "No genre listed"}</small>
              </div>
              <strong>{count(t.saves, "bookmark")}</strong>
              <MdChevronRight size={20} />
            </Button>
          ))}
          <Pages
            page={page}
            more={(page + 1) * 20 < result.matches}
            move={move}
          />
        </>
      ) : (
        <>
          {result.titles.map((t) => (
            <article className="seriesLine" key={t.id}>
              <div>
                <a
                  href={"https://anilist.co/manga/" + t.id}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t.title}
                </a>
                <small>
                  {[t.origin, t.status, ...t.genres]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              </div>
              <strong>{t.score == null ? "Unrated" : t.score + "%"}</strong>
            </article>
          ))}

          <Pages page={page} more={result.more} move={move} />
        </>
      )}
      {selected && (
        <TitleDetails title={selected} close={() => select(undefined)} />
      )}
    </section>
  );
}

const statuses = {
  reading: "Reading",
  completed: "Completed",
  planToRead: "Plan to Read",
  onHold: "On Hold",
  dropped: "Dropped",
};
const options = {
  saves: "Most Bookmarked",
  reading: "Currently reading",
  chapters: "Most read",
  recent: "Trending",
  planToRead: "Most anticipated",
  completed: "Most completed",
  onHold: "Most on hold",
  dropped: "Most dropped",
  favorites: "Most favorited",
};
type Metric = keyof typeof options;
type Title = Series &
  Record<Metric, number> & {
    score: number;
    position: number;
    started: number;
    week_count: number;
    month_count: number;
    quarter_count: number;
  };
const basis: Record<Metric, string> = {
  saves: "unique bookmarks",
  reading: "current readers",
  completed: "readers who marked the series completed",
  onHold: "readers who put the series on hold",
  planToRead: "readers planning to read",
  dropped: "readers who dropped the series",
  chapters: "completed chapters",
  recent: "recent completions",
  favorites: "favorites",
};
const count = (value: number, word: string) =>
  value.toLocaleString() + " " + word + (value === 1 ? "" : "s");

function TitleDetails({
  title: t,
  close,
}: {
  title: Title;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      className="panel readerDetails"
      ref={dialog}
      aria-labelledby="series-heading"
      onClose={close}
    >
      <div className="row">
        <h2 id="series-heading">{t.title}</h2>
        <Button
          variant="ghost"
          aria-label="Close"
          onClick={() => dialog.current?.close()}
        >
          <MdClose size={20} />
        </Button>
      </div>
      <small>{t.genres.join(" · ") || "No genre listed"}</small>
      <h3>Library status · {count(t.saves, "reader")}</h3>
      {Object.entries(statuses).map(([key, label]) => {
        const n = t[key as keyof typeof statuses];
        const share = (n * 100) / t.saves;
        return (
          <div className="genre" key={key}>
            <div className="row">
              {label}
              <span>
                {n} · {Math.round(share)}%
              </span>
            </div>
            <div>
              <div style={{ width: share + "%" }} />
            </div>
          </div>
        );
      })}
      <h3>Engagement</h3>
      <dl className="socialGrid">
        {Object.entries({
          Started: t.started,
          Favorites: t.favorites,
          "Chapters read": t.chapters,
        }).map(([key, value]) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <h3>New chapter completions</h3>
      <dl className="socialGrid">
        {[t.week_count, t.month_count, t.quarter_count].map((n, i) => (
          <div key={i}>
            <dt>{[7, 30, 90][i]} days</dt>
            <dd>{n}</dd>
          </div>
        ))}
      </dl>
      <small>
        Recent counts exclude imported chapters and rereads. Status percentages
        use all readers who saved this title.
      </small>
    </dialog>
  );
}

function Guide() {
  const [open, toggle] = useState(false);
  return (
    <div className="guide">
      <Button
        variant="secondary"
        className="guideToggle"
        aria-expanded={open}
        aria-controls="genre-guide"
        onClick={() => toggle(!open)}
      >
        <MdInfoOutline size={21} aria-hidden="true" />
        How Selene ranks genres
        <MdExpandMore size={22} aria-hidden="true" />
      </Button>
      <div hidden={!open} id="genre-guide">
        <p>
          <b>Reader preferences.</b> Each reader contributes one top genre to
          Overview. Every completed chapter counts once for each genre on its
          saved series. A started series without completions counts once.
        </p>
        <p>
          More saved series break ties, then alphabetical order. Readers without
          a top genre stay unranked.
        </p>
        <p>
          <b>Genre rankings.</b> Each saved title contributes its selected
          metric to every genre it belongs to. Two titles saved by one reader
          count as two bookmarks.{" "}
        </p>
        <p>
          <b>Breaking ties.</b> When scores match, titles and genres rank by
          more favorites, then more completed chapters, then more readers with
          Reading status. Alphabetical order breaks any remaining tie. Searching
          keeps the original positions.
        </p>
      </div>
    </div>
  );
}

export function Catalog() {
  const [tab, setTab] = useState("Rankings");
  const [metric, setMetric] = useState<Metric>("saves");
  const [days, setDays] = useState(7);
  const [selected, select] = useState<Title>();
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [page, move] = useState(0);
  const [version, refresh] = useState(0);
  const [data, setData] = useState<CatalogData>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const external = tab === "Catalog search";
  const genres = tab === "Genres";
  const completions = metric === "chapters" || metric === "recent";
  useEffect(() => {
    if (external) return;
    let active = true;
    setBusy(true);
    setError("");
    const timer = setTimeout(
      () => {
        request("catalog", {
          search: search.trim(),
          category,
          page,
          metric,
          days,
        })
          .then((value) => {
            if (active) setData(value);
          })
          .catch((e) => {
            if (active) setError(e.message);
          })
          .finally(() => {
            if (active) setBusy(false);
          });
      },
      search ? 250 : 0,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [external, search, category, page, version, metric, days]);
  const preferences = data?.preferences || [];
  const ranked = preferences.filter((g) => g.genre !== "Unspecified");
  const unknown =
    preferences.find((g) => g.genre === "Unspecified")?.readers || 0;
  const readers = preferences.reduce((sum, g) => sum + g.readers, 0);
  return (
    <div className="catalog">
      <div className="row">
        <div className="filters">
          {["Rankings", "Genres", "Catalog search"].map((label) => (
            <Button
              key={label}
              variant={tab === label ? "primary" : "secondary"}
              size="compact"
              aria-pressed={tab === label}
              onClick={() => setTab(label)}
            >
              {label}
            </Button>
          ))}
        </div>
        {!external && (
          <Button
            size="compact"
            variant="secondary"
            aria-label="Refresh catalog"
            title="Refresh catalog"
            onClick={() => refresh(version + 1)}
          >
            <MdRefresh size={18} />
          </Button>
        )}
      </div>
      {external ? (
        <CatalogSearch />
      ) : (
        <>
          <Guide />
          <section className="panel">
            <div className="row">
              <h2>
                {options[metric]} ·{" "}
                {genres ? "Genres" : category || "All genres"}
              </h2>
              <div className="filters">
                <select
                  aria-label="Rank by"
                  value={metric}
                  onChange={(e) => {
                    setMetric(e.target.value as Metric);
                    move(0);
                  }}
                >
                  {Object.entries(options).map(([value, label]) => (
                    <option value={value} key={value}>
                      {label}
                    </option>
                  ))}
                </select>
                {metric === "recent" && (
                  <select
                    aria-label="Trending period"
                    value={days}
                    onChange={(e) => {
                      setDays(Number(e.target.value));
                      move(0);
                    }}
                  >
                    {[7, 30, 90].map((n) => (
                      <option value={n} key={n}>
                        Last {n} days
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
            <p>
              {metric === "recent"
                ? "New chapter completions in the selected period."
                : metric === "chapters"
                  ? "Completed chapters including imports, excluding rereads."
                  : metric === "saves"
                    ? "All five library statuses count."
                    : metric === "favorites"
                      ? "Saved titles marked as favorites."
                      : "Based on the " +
                        statuses[metric] +
                        " library status."}{" "}
              {genres
                ? "Select a genre to see its top titles."
                : "Select a title for its status and activity breakdown."}
            </p>
            {!genres && (
              <div className="catalogFilters">
                <input
                  type="search"
                  placeholder="Search saved titles"
                  aria-label="Search saved titles"
                  value={search}
                  maxLength={120}
                  onChange={(e) => {
                    move(0);
                    setSearch(e.target.value);
                  }}
                />
                <select
                  aria-label="Genre"
                  value={category}
                  onChange={(e) => {
                    move(0);
                    setCategory(e.target.value);
                  }}
                >
                  <option value="">All genres</option>
                  {data?.categories.map((g) => (
                    <option key={g}>{g}</option>
                  ))}
                </select>
              </div>
            )}
            {error ? (
              <p role="alert">{error}</p>
            ) : busy ? (
              <p role="status">Loading catalog…</p>
            ) : (
              data &&
              (genres ? (
                <>
                  {!data.genres.length && (
                    <p role="status">
                      No genres with recorded activity for this ranking.
                    </p>
                  )}
                  {data.genres.map((g, i) => (
                    <Button
                      variant="ghost"
                      className="seriesLine"
                      key={g.genre}
                      onClick={() => {
                        move(0);
                        setSearch("");
                        setCategory(g.genre);
                        setTab("Rankings");
                      }}
                    >
                      <span>#{i + 1}</span>
                      <div>
                        <b>{g.genre}</b>
                      </div>
                      <strong>
                        {count(
                          g.score,
                          completions
                            ? "chapter"
                            : metric === "favorites"
                              ? "favorite"
                              : "bookmark",
                        )}
                      </strong>
                      <MdChevronRight size={20} />
                    </Button>
                  ))}
                </>
              ) : (
                <>
                  <p role="status">
                    {data.matches
                      ? search.trim()
                        ? data.matches + " of " + data.total + " ranked titles"
                        : count(data.total, "title") +
                          " ranked by " +
                          basis[metric]
                      : search || category
                        ? "No matching titles"
                        : "No titles with recorded activity for this ranking."}
                  </p>
                  {data.titles.map((t) => (
                    <Button
                      variant="ghost"
                      key={t.title}
                      className="seriesLine"
                      onClick={() => select(t)}
                    >
                      <span>#{t.position}</span>
                      <div>
                        <b>{t.title}</b>
                        <small>
                          {t.genres.join(" · ") || "No genre listed"}
                        </small>
                      </div>
                      <strong>
                        {count(t.score, completions ? "chapter" : "reader")}
                        <small>
                          {metric === "favorites"
                            ? count(t.saves, "bookmark")
                            : count(t.favorites, "favorite")}
                        </small>
                      </strong>
                      <MdChevronRight size={20} />
                    </Button>
                  ))}
                  <Pages
                    page={page}
                    more={(page + 1) * 20 < data.matches}
                    move={move}
                  />
                </>
              ))
            )}
          </section>
          {genres && data && !error && (
            <section className="panel">
              <h2>Top reader preferences</h2>
              <small>
                {readers - unknown} of {readers} readers have a top genre ·{" "}
                {unknown} unspecified
              </small>
              {ranked.map((g) => (
                <div key={g.genre} className="genre">
                  <div className="row">
                    {g.genre}
                    <strong>
                      {count(g.readers, "reader")} ·{" "}
                      {Math.round((g.readers * 100) / readers)}%
                    </strong>
                  </div>
                  <div>
                    <div style={{ width: (g.readers * 100) / readers + "%" }} />
                  </div>
                </div>
              ))}
            </section>
          )}
          {selected && (
            <TitleDetails title={selected} close={() => select(undefined)} />
          )}
        </>
      )}
    </div>
  );
}
