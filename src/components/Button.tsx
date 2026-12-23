import { type ReactNode } from "react";
import { MdDownload } from "react-icons/md";
import { useRelease } from "../config/release";

export type ButtonVariant = "primary" | "secondary" | "ghost";
export type ButtonSize = "default" | "compact";

interface SharedProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: ReactNode;
}

type ButtonAsButton = SharedProps &
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    href?: undefined;
  };

type ButtonAsLink = SharedProps &
  React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string;
  };

export function Button({
  variant = "primary",
  size = "default",
  className = "",
  children,
  ...rest
}: ButtonAsButton | ButtonAsLink) {
  const classes = `btn btn-${variant} ${size === "compact" ? "btn-compact" : ""} ${className}`.trim();
  if ("href" in rest && rest.href) {
    return (
      <a className={classes} {...rest}>
        {children}
      </a>
    );
  }
  return (
    <button
      type="button"
      className={classes}
      {...(rest as React.ButtonHTMLAttributes<HTMLButtonElement>)}
    >
      {children}
    </button>
  );
}

/**
 * Rule 2: Centralized download button driven by `releaseConfig`.
 * While `apkUrl` is `null`, it renders as a clean static front-end button
 * without a dead link or fake jump.
 */
export function DownloadButton({
  compact = false,
  onStaticNotice,
}: {
  compact?: boolean;
  onStaticNotice?: () => void;
}) {
  const releaseConfig=useRelease();
  const isReady = Boolean(releaseConfig.apkUrl);
  const label = compact ? "Download" : "Download for Android";

  if (isReady && releaseConfig.apkUrl) {
    return (
      <Button
        variant="primary"
        size={compact ? "compact" : "default"}
        href={releaseConfig.apkUrl}
        aria-label={`Download ${releaseConfig.appName} ${releaseConfig.version} for Android`}
      >
        {!compact && <MdDownload size={18} aria-hidden="true" />}
        <span>{label}</span>
      </Button>
    );
  }

  return (
    <Button
      variant="primary"
      size={compact ? "compact" : "default"}
      aria-disabled="true"
      data-static-download="true"
      title={releaseConfig.staticNotice}
      onClick={onStaticNotice}
    >
      {!compact && <MdDownload size={18} aria-hidden="true" />}
      <span>{label}</span>
    </Button>
  );
}

export function DownloadMeta({ showStaticNote }: { showStaticNote?: boolean }) {
  const releaseConfig=useRelease();
  return (
    <div className="dl-meta">
      <span>
        {releaseConfig.fileName} · {releaseConfig.sizeLabel} ·{" "}
        {releaseConfig.releasedDate}
      </span>
      {releaseConfig.backupUrl ? (
        <>
          <span className="dl-meta-sep" aria-hidden="true">
            ·
          </span>
          <a className="inline-link" href={releaseConfig.backupUrl}>
            GitHub backup mirror
          </a>
        </>
      ) : !releaseConfig.apkUrl ? (
        <>
          <span className="dl-meta-sep" aria-hidden="true">
            ·
          </span>
          <span className={showStaticNote ? "dl-status-active" : "dl-status"}>
            {releaseConfig.staticNotice}
          </span>
        </>
      ) : null}
    </div>
  );
}
