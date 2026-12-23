import { useRef, useState } from "react";
import { MdArrowUpward, MdClose, MdContentCopy, MdCheck } from "react-icons/md";
import { INSTALL_STEPS } from "../config/content";
import { useRelease } from "../config/release";
import { Button, DownloadButton } from "./Button";

export function Footer({
  onStaticNotice,
  staticClicked,
}: {
  onStaticNotice: () => void;
  staticClicked: boolean;
}) {
  const releaseConfig=useRelease();
  const notesRef = useRef<HTMLDialogElement>(null);
  const [installOpen, setInstallOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const copyChecksum = async () => {
    if (!releaseConfig.sha1) return;
    try {
      await navigator.clipboard.writeText(releaseConfig.sha1);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard denial in restricted environments
    }
  };

  return (
    <footer className="section section-alt footer-section">
      <div className="wrap footer-inner" data-reveal>
        <h2 className="footer-title">One more chapter.</h2>
        <p className="footer-copy">
          Built for the quiet hours between adventures. Honest platform status,
          zero bloat, and no fake store badges.
        </p>

        <DownloadButton onStaticNotice={onStaticNotice} />

        <div className="footer-links">
          <span>
            v{releaseConfig.version} · {releaseConfig.sizeLabel}
          </span>
          {releaseConfig.backupUrl && (
            <Button variant="ghost" size="compact" href={releaseConfig.backupUrl}>
              GitHub backup
            </Button>
          )}
          <Button
            variant="ghost"
            size="compact"
            onClick={() => notesRef.current?.showModal()}
          >
            Release notes
          </Button>
          <Button
            variant="ghost"
            size="compact"
            onClick={() => setInstallOpen((v) => !v)}
            aria-expanded={installOpen}
          >
            How to install APK
          </Button>
          {releaseConfig.sha1 && (
            <Button variant="ghost" size="compact" onClick={copyChecksum}>
              {copied ? (
                <>
                  <MdCheck size={14} aria-hidden="true" /> SHA-1 copied
                </>
              ) : (
                <>
                  <MdContentCopy size={14} aria-hidden="true" /> Copy SHA-1
                </>
              )}
            </Button>
          )}
        </div>

        {staticClicked && !releaseConfig.apkUrl && (
          <p className="static-banner" role="status">
            {releaseConfig.staticNotice}
          </p>
        )}

        <div className={`install-strip ${installOpen ? "is-open" : ""}`}>
          {INSTALL_STEPS.map((item) => (
            <div className="install-step" key={item.step}>
              <span className="step-num">{item.step}</span>
              <span>{item.label}</span>
            </div>
          ))}
        </div>

        <div className="footer-bottom">
          <span className="plat-ready">Android APK · {releaseConfig.apkUrl ? "Available" : "Pending link"}</span>
          <span className="plat-planned">iOS / Web / Desktop · Planned</span>
          <Button variant="ghost" size="compact" href="#discover">
            Back to top <MdArrowUpward size={14} aria-hidden="true" />
          </Button>
        </div>
      </div>

      <dialog
        ref={notesRef}
        className="selene-dialog"
        aria-label="Release notes"
        onClick={(e) => {
          if (e.target === notesRef.current) notesRef.current.close();
        }}
      >
        <div className="dialog-body dialog-notes">
          <div className="dialog-head">
            <div>
              <strong>Release notes</strong>
              <span>Selene changelog history</span>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-compact"
              aria-label="Close release notes"
              onClick={() => notesRef.current?.close()}
            >
              <MdClose size={18} aria-hidden="true" />
            </button>
          </div>
          <div className="notes-scroll">
            {releaseConfig.history.map((entry) => (
              <article key={entry.version} className="release-entry">
                <div className="release-entry-head">
                  <strong>v{entry.version}</strong>
                  <span>{entry.date}</span>
                </div>
                {entry.groups.map((g) => (
                  <div key={g.heading} className="release-group">
                    <h4>{g.heading}</h4>
                    <ul>
                      {g.items.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </article>
            ))}
          </div>
        </div>
      </dialog>
    </footer>
  );
}
