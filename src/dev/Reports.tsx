import { useState, useEffect, useRef } from "react";
import { MdArrowForward, MdClose, MdRefresh } from "react-icons/md";
import { Button } from "../components/Button";
import { request } from "./request";

type Reader = {
  username: string;
  level: number;
  current_exp: number;
  title: string;
  streak: number;
  top_genre: string | null;
  joined: string;
  followers: number;
  following: number;
  comments: number;
  earned: number;
  marked: number;
};
type Day = {
  report_date: string;
  readers: number;
  chapters: number;
  joined: number;
  comments: number;
};
type Report = {
  updated: string;
  total: number;
  matches: number;
  readers: Reader[];
  active: number;
  daily: Day[];
  genres: { genre: string; readers: number }[];
  follows: number;
  comments: number;
  reactions: number;
  marked: number;
};
const labels = {
  readers: "Completing readers",
  chapters: "Chapters earned",
  joined: "New readers",
  comments: "Comments",
};
type Metric = keyof typeof labels;
const fmt = (n: number) => n.toLocaleString("en-US");
const date = (iso: string) =>
  new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
function Metrics({ values }: { values: Record<string, number> }) {
  return (
    <div className="metrics">
      {Object.entries(values).map(([label, value]) => (
        <section className="panel" key={label}>
          <span>{label}</span>
          <strong>{fmt(value)}</strong>
        </section>
      ))}
    </div>
  );
}

function Activity({ daily }: { daily: Day[] }) {
  const [metric, setMetric] = useState<Metric>("readers");
  const data = daily.map((d) => d[metric]);
  const days = data.length;
  const step = Math.max(1, Math.ceil(Math.max(...data) / 4));
  const x = (i: number) => (i * 600) / (days - 1);
  const y = (v: number) => 164 - (v * 40) / step;
  return (
    <section className="panel activity">
      <div className="row">
        <h2>Daily activity</h2>
        <select
          aria-label="Chart metric"
          value={metric}
          onChange={(e) => setMetric(e.target.value as Metric)}
        >
          {Object.entries(labels).map(([key, value]) => (
            <option key={key} value={key}>
              {value}
            </option>
          ))}
        </select>
      </div>
      <div className="plot">
        <div>
          {[4, 3, 2, 1, 0].map((n) => (
            <span key={n}>{step * n}</span>
          ))}
        </div>
        <svg
          viewBox="0 0 600 168"
          preserveAspectRatio="none"
          role="img"
          aria-label={labels[metric] + ", daily peak " + Math.max(...data)}
        >
          {[0, 1, 2, 3, 4].map((n) => (
            <line
              key={n}
              x1="0"
              x2="600"
              y1={y(step * n)}
              y2={y(step * n)}
              stroke="var(--border)"
            />
          ))}
          <polyline
            points={data.map((v, i) => x(i) + "," + y(v)).join(" ")}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="3"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
          {data.map((v, i) => (
            <circle
              key={i}
              cx={x(i)}
              cy={y(v)}
              r={days <= 14 ? 4 : 2}
              fill="var(--accent)"
            >
              <title>
                {date(daily[i].report_date)} · {v}
              </title>
            </circle>
          ))}
        </svg>
      </div>
      <div className="axis">
        {[0, 1 / 3, 2 / 3, 1].map((n) => (
          <span key={n}>
            {date(daily[Math.round(n * (days - 1))].report_date)}
          </span>
        ))}
      </div>
    </section>
  );
}

function Directory({
  report,
  index,
  move,
}: {
  report: Report;
  index: number;
  move: (index: number) => void;
}) {
  const [reader, setReader] = useState<Reader>();

  return (
    <section className="panel directory">
      <div className="row">
        <h2>Reader directory</h2>
        <span>
          {fmt(report.matches)} of {fmt(report.total)}
        </span>
      </div>
      {!report.readers.length && <p>No matching readers.</p>}
      {report.readers.map((r) => (
        <Button
          className="readerRow"
          key={r.username}
          variant="ghost"
          onClick={() => {
            setReader(r);
          }}
        >
          <span>
            {r.username}
            <small>{r.title}</small>
          </span>
          <span>
            Level {r.level}
            <small>{r.current_exp} EXP</small>
          </span>
          <span>
            {r.followers} followers<small>Joined {r.joined}</small>
          </span>
          <MdArrowForward />
        </Button>
      ))}
      {report.matches > 20 && (
        <div className="row">
          <Button
            variant="secondary"
            disabled={!index}
            onClick={() => move(index - 1)}
          >
            Previous
          </Button>
          {index + 1} / {Math.ceil(report.matches / 20)}
          <Button
            variant="secondary"
            disabled={(index + 1) * 20 >= report.matches}
            onClick={() => move(index + 1)}
          >
            Next
          </Button>
        </div>
      )}
      {reader && (
        <ReaderDetails reader={reader} close={() => setReader(undefined)} />
      )}
    </section>
  );
}

export function Reports({
  page,
  openCatalog,
}: {
  page: string;
  openCatalog: () => void;
}) {
  const directory = page === "Readers";
  const [days, setDays] = useState(7);
  const [index, move] = useState(0);
  const [query, search] = useState("");
  const [refresh, reload] = useState(0);
  const [report, setReport] = useState<Report>();
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setReport(undefined);
    setError("");
    const timer = setTimeout(
      () => {
        request("readers", { days, search: query.trim(), page: index })
          .then((data) => {
            if (active) setReport(data);
          })
          .catch((e) => {
            if (active) setError(e.message);
          });
      },
      query ? 280 : 0,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [days, query, index, refresh]);
  const sum = (metric: Metric) =>
    report?.daily.reduce((n, d) => n + d[metric], 0) ?? 0;
  return (
    <>
      <div className="row range">
        <span aria-live="polite">
          {error
            ? "Report unavailable"
            : report
              ? "Supabase · Updated " +
                new Date(report.updated).toLocaleTimeString()
              : "Loading from Supabase…"}
        </span>
        <div className="filters">
          {directory ? (
            <input
              type="search"
              aria-label="Search usernames"
              placeholder="Search usernames"
              value={query}
              maxLength={24}
              onChange={(e) => {
                move(0);
                search(e.target.value);
              }}
            />
          ) : (
            <select
              aria-label="Time range"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
            >
              {[7, 14, 30, 90].map((n) => (
                <option key={n} value={n}>
                  Last {n} days
                </option>
              ))}
            </select>
          )}
          <Button
            variant="secondary"
            size="compact"
            aria-label="Refresh"
            title="Refresh"
            onClick={() => reload(refresh + 1)}
          >
            <MdRefresh size={18} />
          </Button>
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      {report &&
        (directory ? (
          <Directory report={report} index={index} move={move} />
        ) : (
          <>
            <Metrics
              values={{
                "Total readers": report.total,
                "New readers": sum("joined"),
                "Completing readers": report.active,
                "Earned completions": sum("chapters"),
              }}
            />
            <div className="charts">
              <Activity daily={report.daily} />
              <section className="panel">
                <div className="row">
                  <h2>Top genres</h2>
                  <Button variant="ghost" size="compact" onClick={openCatalog}>
                    Catalog
                    <MdArrowForward />
                  </Button>
                </div>
                <small>One top genre per reader</small>
                {report.genres.map((g) => (
                  <div key={g.genre} className="genre">
                    <div className="row">
                      {g.genre}
                      <span>{g.readers}</span>
                    </div>
                    <div>
                      <div
                        style={{
                          width: (100 * g.readers) / report.total + "%",
                        }}
                      />
                    </div>
                  </div>
                ))}
              </section>
            </div>
            <p>
              Completing readers earned at least one chapter reward during the
              selected period. Rereads and imported chapters are excluded.
            </p>
            <h2 className="totals">Community totals</h2>
            <Metrics
              values={{
                "Marked read": report.marked,
                Follows: report.follows,
                "Visible comments": report.comments,
                Reactions: report.reactions,
              }}
            />
            {page === "Analytics" && (
              <section className="panel">
                <h2>Daily breakdown</h2>
                <p>
                  Sign-ups and visible comments use UTC. Completions use the
                  reading date synced by the app.
                </p>
                <div className="tableScroll" tabIndex={0}>
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>New readers</th>
                        <th>Completing readers</th>
                        <th>Earned completions</th>
                        <th>Comments</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.daily
                        .slice()
                        .reverse()
                        .map((d) => (
                          <tr key={d.report_date}>
                            <td>{d.report_date}</td>
                            <td>{d.joined}</td>
                            <td>{d.readers}</td>
                            <td>{d.chapters}</td>
                            <td>{d.comments}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </>
        ))}
    </>
  );
}
function ReaderDetails({
  reader: r,
  close,
}: {
  reader: Reader;
  close: () => void;
}) {
  const [name, setName] = useState("Loading name…");
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    let active = true;
    const modal = dialog.current!;
    modal.showModal();
    request("reader-name", { username: r.username })
      .then((data) => {
        if (active) setName(data.name || "Name unavailable");
      })
      .catch((e) => {
        if (active) setName(e.message);
      });
    return () => {
      active = false;
      modal.close();
    };
  }, [r.username]);
  const joined = new Date(r.joined + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
    day: "numeric",
    timeZone: "UTC",
  });
  return (
    <dialog
      className="panel readerDetails"
      ref={dialog}
      aria-labelledby="reader-name"
      onClose={close}
    >
      <div className="readerHeading">
        <span className="readerInitials" aria-hidden="true">
          {r.username.slice(0, 2).toUpperCase()}
        </span>
        <div>
          <h2 id="reader-name">{r.username}</h2>
          <div className="privateName" aria-live="polite">
            {name}
          </div>
        </div>
        <Button
          variant="ghost"
          aria-label="Close"
          onClick={() => dialog.current?.close()}
        >
          <MdClose size={20} />
        </Button>
      </div>
      <div className="readerMeta">
        <span>{r.title}</span>
        <time dateTime={r.joined} title="UTC">
          Joined {joined}
        </time>
      </div>
      <section className="readerLevel">
        <div>
          <strong>Level {r.level}</strong>
          <span>{fmt(r.current_exp)} / 250 EXP</span>
        </div>
        <progress max={250} value={r.current_exp} aria-label="Level progress" />
      </section>
      <section>
        <h3>Reading</h3>
        <dl className="readingGrid">
          <div>
            <dt>Marked read</dt>
            <dd>{fmt(r.marked)}</dd>
          </div>
          <div>
            <dt>Earned completions</dt>
            <dd>{fmt(r.earned)}</dd>
          </div>
          <div>
            <dt>Reading streak</dt>
            <dd>
              {r.streak} {r.streak === 1 ? "day" : "days"}
            </dd>
          </div>
          <div>
            <dt>Top genre</dt>
            <dd>{r.top_genre || "Unspecified"}</dd>
          </div>
        </dl>
      </section>
      <section>
        <h3>Community</h3>
        <dl className="socialGrid">
          <div>
            <dt>Followers</dt>
            <dd>{fmt(r.followers)}</dd>
          </div>
          <div>
            <dt>Following</dt>
            <dd>{fmt(r.following)}</dd>
          </div>
          <div>
            <dt>Comments</dt>
            <dd>{fmt(r.comments)}</dd>
          </div>
        </dl>
      </section>
    </dialog>
  );
}
