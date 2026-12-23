import { useEffect, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import {
  MdMenu,
  MdArrowBack,
  MdArrowForward,
  MdCode,
  MdLockOutline,
  MdLogout,
  MdSettings,
  MdSystemUpdate,
  MdOutlineDashboard,
  MdOutlineBugReport,
  MdOutlineChatBubbleOutline,
  MdOutlineBarChart,
} from "react-icons/md";
import { Button } from "../components/Button";
import { BrandMark } from "../components/BrandMark";
import { Catalog } from "./Catalog";
import { MdOutlineLibraryBooks } from "react-icons/md";
import { Workspace } from "./Workspace";
import "../style.css";
import "./console.css";

import { request } from "./request";
import { DriveSettings } from "./DriveSettings";
import { Releases } from "./Releases";
import { Reports } from "./Reports";
import { MdPeopleOutline } from "react-icons/md";
function PinForm({
  change = false,
  onSuccess,
}: {
  change?: boolean;
  onSuccess: () => void;
}) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (change && data.nextPin !== data.confirm)
      return setMessage("New PINs do not match.");
    setBusy(true);
    setMessage("");
    try {
      await request(change ? "pin" : "login", {
        pin: data.pin,
        nextPin: data.nextPin,
      });
      form.reset();
      onSuccess();
      if (change)
        setMessage("PIN updated. Other sessions have been signed out.");
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function field(name: string, label: string) {
    return (
      <label>
        {label}
        <input
          name={name}
          required
          type="password"
          pattern="[0-9]{6,8}"
          inputMode="numeric"
          maxLength={8}
          autoComplete={name === "pin" ? "current-password" : "new-password"}
          placeholder="6–8 digits"
        />
      </label>
    );
  }
  return (
    <form onSubmit={submit}>
      {field("pin", change ? "Current PIN" : "Developer PIN")}
      {change && (
        <>
          {field("nextPin", "New PIN")}
          {field("confirm", "Confirm new PIN")}
        </>
      )}
      {message && <p role="status">{message}</p>}
      <Button type="submit" disabled={busy}>
        {busy ? "Checking…" : change ? "Change PIN" : "Unlock console"}
        <MdArrowForward size={18} />
      </Button>
    </form>
  );
}

const sections = [
  ["Overview", MdOutlineDashboard],
  ["Readers", MdPeopleOutline],
  ["Analytics", MdOutlineBarChart],
  ["Catalog", MdOutlineLibraryBooks],
  ["Bug reports", MdOutlineBugReport],
  ["Feedback", MdOutlineChatBubbleOutline],
  ["Releases", MdSystemUpdate],
  ["Settings", MdSettings],
] as const;
const brand = (
  <div className="brand">
    <BrandMark />
    <span className="brand-wordmark">Selene</span>
  </div>
);

function Console() {
  const [compact, setCompact] = useState(
    () => matchMedia("(max-width:1080px)").matches,
  );
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem("selene-sidebar") === "compact";
    } catch {
      return false;
    }
  });
  const [menu, setMenu] = useState(false);
  const expanded = compact ? menu : !collapsed;
  useEffect(() => {
    const size = matchMedia("(max-width:1080px)");
    function resize() {
      setCompact(size.matches);
      setMenu(false);
    }
    size.addEventListener("change", resize);
    return () => size.removeEventListener("change", resize);
  }, []);
  function toggle() {
    if (compact) return setMenu(!menu);
    setCollapsed(!collapsed);
    try {
      localStorage.setItem("selene-sidebar", collapsed ? "full" : "compact");
    } catch {
      /* Session only */
    }
  }
  const [session, setSession] = useState<"locked" | "open">("locked");
  const [page, setPage] = useState("Overview");
  const [error, setError] = useState("");

  useEffect(() => {
    if (session !== "open") return;
    let active = true;
    function leave() {
      active = false;
      flushSync(() => {
        setSession("locked");
        setPage("Overview");
        setMenu(false);
        setError("");
      });
      navigator.sendBeacon(
        "/api/dev/logout",
        new Blob([JSON.stringify({ closing: true })], {
          type: "application/json",
        }),
      );
    }
    async function check() {
      try {
        const result = await request("session");
        if (active && !result.signedIn) setSession("locked");
      } catch {
        if (active) setSession("locked");
      }
    }
    const timer = setInterval(check, 30000);
    window.addEventListener("pagehide", leave);
    window.addEventListener("focus", check);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", check);
      window.removeEventListener("pagehide", leave);
    };
  }, [session]);
  async function logout() {
    try {
      await request("logout", {});
      flushSync(() => setSession("locked"));
      window.location.replace("/");
    } catch {
      setError("Sign-out failed. Try again.");
    }
  }
  if (session !== "open")
    return (
      <main className="console gate">
        <section className="panel">
          {brand}
          <h1>Developer console</h1>
          <p>
            <MdLockOutline /> Restricted access
          </p>
          <PinForm onSuccess={() => setSession("open")} />
          <Button variant="ghost" href="/">
            <MdArrowBack />
            Back to Selene
          </Button>
        </section>
      </main>
    );
  return (
    <div className="console shell" data-expanded={expanded}>
      <aside
        onKeyDown={(event) => {
          if (event.key === "Escape" && compact && menu) {
            setMenu(false);
            document.getElementById("menu-toggle")?.focus();
          }
        }}
      >
        <div className="row">
          {(compact || expanded) && brand}
          <Button
            id="menu-toggle"
            variant="ghost"
            onClick={toggle}
            aria-expanded={expanded}
            aria-controls="console-nav"
            aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"}
            title={expanded ? "Collapse sidebar" : "Expand sidebar"}
          >
            <MdMenu size={22} />
          </Button>
        </div>
        <span className="caption">
          <MdCode size={17} />
          Developer console
        </span>
        <nav id="console-nav" aria-label="Developer console">
          {sections.map(([label, Icon]) => (
            <Button
              variant="ghost"
              key={label}
              aria-current={page === label ? "page" : undefined}
              title={label}
              aria-label={label}
              onClick={() => {
                setPage(label);
                setMenu(false);
                if (compact) document.getElementById("menu-toggle")?.focus();
              }}
            >
              <Icon size={20} />
              <span>{label}</span>
            </Button>
          ))}
        </nav>
        <Button
          variant="ghost"
          onClick={logout}
          title="Sign out"
          aria-label="Sign out"
        >
          <MdLogout size={20} />
          <span>Sign out</span>
        </Button>
      </aside>
      <main>
        <header>
          <h1>{page}</h1>
        </header>
        {error && <p role="alert">{error}</p>}
        {page === "Releases" && (
          <Releases
            pinForm={(onSuccess) => <PinForm change onSuccess={onSuccess} />}
          />
        )}
        {page === "Settings" && (
          <div className="settings">
            <section className="panel">
              <h2>Change PIN</h2>
              <p>
                Use 6–8 digits. Changing your PIN signs out other sessions.
              </p>
              <PinForm
                change
                onSuccess={() => {
                  setError("");
                  window.dispatchEvent(new Event("focus"));
                }}
              />
            </section>
            <DriveSettings />
          </div>
        )}
        {["Overview", "Readers", "Analytics"].includes(page) && (
          <Reports
            openCatalog={() => setPage("Catalog")}
            key={page === "Readers" ? "directory" : "summary"}
            page={page}
          />
        )}
        {page === "Catalog" && <Catalog />}
        {(page === "Feedback" || page === "Bug reports") && (
          <Workspace key={page} page={page} />
        )}
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<Console />);
