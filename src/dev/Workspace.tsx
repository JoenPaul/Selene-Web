import { useEffect, useRef, useState } from "react";
import {
  MdArrowForward,
  MdOutlineBugReport,
  MdOutlineStarOutline,
  MdClose,
  MdRefresh,
} from "react-icons/md";
import { Button } from "../components/Button";
import { request } from "./request";

type Entry = { username: string; version: string; submitted: string };
type Rating = Entry & { rating: number; comment: string };
type Bug = Entry & {
  id: string;
  title: string;
  description: string;
  category: string;
  status: string;
  priority: string;
  attachments: number;
  diagnostics: Record<string, string> | null;
};
type Inbox = {
  items: (Bug | Rating)[];
  total: number;
  versions: string[];
  counts?: number[];
  average: number | null;
  trends?: { version: string; average: number; count: number }[];
  open: number;
  critical: number;
  resolved: number;
  topCategory: string | null;
};
const statuses = [
  "New",
  "In review",
  "In progress",
  "Resolved",
  "Closed",
  "Duplicate",
];
const priorities = ["Low", "Medium", "High", "Critical"];
const when = (stamp: string) => new Date(stamp).toLocaleString();
const stars = [5, 4, 3, 2, 1];
function Details({
  item,
  close,
  refresh,
}: {
  item: Rating | Bug;
  close: () => void;
  refresh: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const bug = "id" in item ? item : null;
  const [status, setStatus] = useState(bug?.status);
  const [priority, setPriority] = useState(bug?.priority);
  const [images, setImages] = useState<string[]>();
  const [error, setError] = useState("");
  const [imageError, setImageError] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const modal = ref.current!;
    modal.showModal();
    let active = true;
    if (bug?.attachments)
      request("support", { mode: "images", id: bug.id })
        .then((d) => {
          if (active) setImages(d.images);
        })
        .catch(() => {
          if (active) setImageError(true);
        });
    return () => {
      active = false;
      modal.close();
    };
  }, [bug]);
  async function save() {
    setSaving(true);
    setError("");
    try {
      await request("support", {
        mode: "update",
        id: bug!.id,
        status,
        priority,
      });
      refresh();
      ref.current?.close();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <dialog
      className="panel supportDialog"
      ref={ref}
      aria-labelledby="submission-title"
      onClose={close}
      onCancel={(e) => {
        if (saving) e.preventDefault();
      }}
    >
      <div className="row">
        <span className="caption">
          {bug ? bug.category : "Reader feedback"}
        </span>
        <Button
          disabled={saving}
          variant="ghost"
          aria-label="Close"
          onClick={() => ref.current?.close()}
        >
          <MdClose size={20} />
        </Button>
      </div>
      <h2 id="submission-title">
        {"rating" in item ? item.rating + " out of 5 stars" : item.title}
      </h2>
      <small>
        {item.username} · v{item.version} · {when(item.submitted)}
      </small>
      <p className="supportBody">
        {"comment" in item
          ? item.comment || "No comment provided."
          : item.description}
      </p>
      {bug && (
        <>
          {bug.diagnostics && (
            <>
              <h3>Diagnostics</h3>
              <p>{Object.values(bug.diagnostics).join(" · ")}</p>
            </>
          )}
          {imageError ? (
            <p role="alert">
              Could not load screenshots. Reopen the report to retry.
            </p>
          ) : bug.attachments > 0 && !images ? (
            <p>Loading screenshots…</p>
          ) : null}
          {images?.map((src, i) => (
            <img
              key={i}
              alt={"Screenshot " + (i + 1)}
              src={"data:image/png;base64," + src}
            />
          ))}
          <div className="filters">
            <label>
              Status
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {statuses.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Priority
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              >
                {priorities.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>
          {error && <p role="alert">{error}</p>}
          <Button disabled={saving} onClick={save}>
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </>
      )}
    </dialog>
  );
}

export function Workspace({ page }: { page: string }) {
  const bugs = page === "Bug reports";
  const [data, setData] = useState<Inbox>();
  const [selected, select] = useState<Bug | Rating>();
  const [filter, setFilter] = useState("");
  const [version, setVersion] = useState("");
  const [priority, setPriority] = useState("");
  const [search, setSearch] = useState("");
  const [index, move] = useState(0);
  const [revision, refresh] = useState(0);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setBusy(true);
    setError("");
    const timer = setTimeout(
      () => {
        request("support", {
          mode: bugs ? "bugs" : "feedback",
          page: index,
          search,
          version,
          priority,
          ...(bugs ? { status: filter } : { rating: Number(filter) }),
        })
          .then((d) => {
            if (active) setData(d);
          })
          .catch((e) => {
            if (active) {
              setData(undefined);
              setError(e.message);
            }
          })
          .finally(() => {
            if (active) setBusy(false);
          });
      },
      search ? 250 : 0,
    );
    return () => {
      clearTimeout(timer);
      active = false;
    };
  }, [bugs, filter, priority, version, search, index, revision]);
  const n = data?.counts?.reduce((a, b) => a + b, 0) ?? 0;
  return (
    <>
      {data && bugs && (
        <div className="metrics">
          {Object.entries({
            "Open bugs": data.open,
            "Critical open": data.critical,
            Resolved: data.resolved,
            "Top category": data.topCategory || "—",
          }).map(([label, value]) => (
            <section className="panel" key={label}>
              <span>{label}</span>
              <strong className={typeof value === "string" ? "topic" : ""}>
                {value}
              </strong>
            </section>
          ))}
        </div>
      )}
      {data && !bugs && (
        <div className="charts">
          <section className="panel">
            <div className="row">
              <h2>Ratings · {version || "All versions"}</h2>
              <strong>
                {data.average == null
                  ? "No ratings"
                  : data.average + " / 5 · " + n + " ratings"}
              </strong>
            </div>
            {stars.map((star) => {
              const value = data.counts![star - 1];
              return (
                <div className="genre" key={star}>
                  <div className="row">
                    {star} {star === 1 ? "star" : "stars"}
                    <span>{value}</span>
                  </div>
                  <div>
                    <div style={{ width: (n ? (100 * value) / n : 0) + "%" }} />
                  </div>
                </div>
              );
            })}
          </section>
          <section className="panel">
            <h2>By version</h2>
            {!data.trends?.length ? (
              <p>No feedback yet.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Version</th>
                    <th>Avg.</th>
                    <th>Ratings</th>
                  </tr>
                </thead>
                <tbody>
                  {data.trends.map((t) => (
                    <tr key={t.version}>
                      <td>{t.version}</td>
                      <td>{t.average}</td>
                      <td>{t.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      )}
      <section className="panel queue support">
        <div className="row">
          <h2>{bugs ? "Bug inbox" : "Reader feedback"}</h2>
          <Button
            variant="secondary"
            size="compact"
            onClick={() => refresh((v) => v + 1)}
          >
            <MdRefresh size={18} />
            Refresh
          </Button>
        </div>
        <div className="filters">
          <input
            type="search"
            value={search}
            aria-label="Search submissions"
            placeholder={
              bugs ? "Search bugs or readers" : "Search comments or readers"
            }
            maxLength={100}
            onChange={(e) => {
              move(0);
              setSearch(e.target.value);
            }}
          />
          <select
            aria-label="App version"
            value={version}
            onChange={(e) => {
              move(0);
              setVersion(e.target.value);
            }}
          >
            <option value="">All versions</option>
            {data?.versions.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <select
            aria-label={bugs ? "Status" : "Rating"}
            value={filter}
            onChange={(e) => {
              move(0);
              setFilter(e.target.value);
            }}
          >
            <option value="">{bugs ? "All statuses" : "All ratings"}</option>
            {bugs
              ? statuses.map((s) => <option key={s}>{s}</option>)
              : stars.map((s) => (
                  <option key={s} value={s}>
                    {s} / 5
                  </option>
                ))}
          </select>
          {bugs && (
            <select
              aria-label="Priority"
              value={priority}
              onChange={(e) => {
                move(0);
                setPriority(e.target.value);
              }}
            >
              <option value="">All priorities</option>
              {priorities.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          )}
        </div>
        {busy ? (
          <p role="status">Loading submissions…</p>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : (
          data && (
            <>
              <p role="status">
                {data.total
                  ? data.total + " submission" + (data.total === 1 ? "" : "s")
                  : search || version || filter || priority
                    ? "No matching submissions."
                    : bugs
                      ? "No bugs reported yet."
                      : "No ratings submitted yet."}
              </p>
              {data.items.map((item) => (
                <Button
                  key={
                    "id" in item ? item.id : item.username + ":" + item.version
                  }
                  className="ticket"
                  variant="ghost"
                  onClick={() => select(item)}
                >
                  {"id" in item ? (
                    <MdOutlineBugReport />
                  ) : (
                    <MdOutlineStarOutline />
                  )}
                  <span>
                    {"id" in item
                      ? item.title
                      : item.comment.slice(0, 140) || "Rating only"}
                    <small>
                      {item.username} · v{item.version} · {when(item.submitted)}
                    </small>
                    {"id" in item && (
                      <small>
                        {item.category} · {item.priority} priority
                        {item.attachments
                          ? " · " + item.attachments + " image(s)"
                          : ""}
                      </small>
                    )}
                  </span>
                  <span
                    className="tag"
                    data-status={"id" in item ? item.status : undefined}
                  >
                    {"id" in item ? item.status : item.rating + " / 5"}
                  </span>
                  <MdArrowForward />
                </Button>
              ))}
              {(index > 0 || data.total > 25) && (
                <div className="row">
                  <Button
                    variant="secondary"
                    disabled={!index}
                    onClick={() => move(index - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={(index + 1) * 25 >= data.total}
                    onClick={() => move(index + 1)}
                  >
                    Next
                  </Button>
                </div>
              )}
            </>
          )
        )}
        {selected && (
          <Details
            item={selected}
            close={() => select(undefined)}
            refresh={() => refresh((v) => v + 1)}
          />
        )}
      </section>
    </>
  );
}
