import { useState, useEffect, useCallback } from "react";
import { Button } from "../components/Button";
import { request } from "./request";

type Status = {
  configured: boolean;
  local: boolean;
  redirect: string;
  email?: string;
  pending?: string;
};
export function DriveSettings() {
  const [status, setStatus] = useState<Status>();
  const [error, setError] = useState("");
  const [waiting, setWaiting] = useState(false);
  const refresh = useCallback(async () => {
    try {
      setStatus(await request("drive/status"));
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    void refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refresh]);
  async function connect() {
    const popup = window.open(
      "about:blank",
      "_blank",
      "popup,width=540,height=720",
    );
    if (!popup)
      return setError("Allow pop-ups for this console and try again.");
    popup.opener = null;
    setWaiting(true);
    try {
      const result = await request("drive/connect", {});
      popup.location.replace(result.url);
    } catch (e) {
      popup.close();
      setError((e as Error).message);
    } finally {
      setWaiting(false);
    }
  }
  async function disconnect() {
    if (
      !window.confirm(
        "Revoke Google Drive access? Your APKs will stay in place. Folder automation will stop.",
      )
    )
      return;
    setWaiting(true);
    try {
      await request("drive/disconnect", {});
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setWaiting(false);
    }
  }
  return (
    <section className="panel drive-settings">
      <h2>Google Drive</h2>
      {error && <p role="alert">{error}</p>}
      {status && (
        <>
          {status.email ? (
            <>
              <p>
                Connected as <strong>{status.email}</strong>
              </p>
              <p>
                New uploads go to a private Pending Releases folder. Publishing
                moves the live APK to Latest version and archives the previous
                one in Older Versions.
              </p>
              <Button
                size="compact"
                variant="secondary"
                target="_blank"
                rel="noopener"
                href={
                  "https://drive.google.com/drive/folders/" + status.pending
                }
              >
                Pending Releases
              </Button>{" "}
              <Button
                size="compact"
                variant="ghost"
                onClick={disconnect}
                disabled={waiting}
              >
                Disconnect
              </Button>
            </>
          ) : (
            <>
              <p>
                Use a dedicated Google account with Editor access to both Selene
                release folders. Google will request full Drive access to manage
                existing files. Connecting creates a private Pending Releases
                folder.
              </p>
              {!status.configured && (
                <>
                  <strong>Set up Google OAuth</strong>
                  <ol>
                    <li>
                      Enable Google Drive API and create a Web application OAuth
                      client in Google Cloud.
                    </li>
                    <li>
                      Register this redirect URI<code>{status.redirect}</code>
                    </li>
                    <li>
                      {status.local ? (
                        <>
                          Save the downloaded client JSON as{" "}
                          <code>~/.selene-console/google-client.json</code> or
                          configure the server environment.
                        </>
                      ) : (
                        "Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET on the server."
                      )}
                    </li>
                  </ol>
                  <Button
                    variant="secondary"
                    size="compact"
                    href="https://console.cloud.google.com/auth/clients"
                    target="_blank"
                    rel="noopener"
                  >
                    Google Cloud
                  </Button>{" "}
                </>
              )}
              {status.configured && (
                <Button size="compact" disabled={waiting} onClick={connect}>
                  Connect Google Drive
                </Button>
              )}
            </>
          )}
        </>
      )}
      <Button size="compact" variant="ghost" onClick={refresh}>
        Refresh status
      </Button>
    </section>
  );
}

export async function uploadApk(file: File, name: string, bytes: number) {
  if (file.name !== name || file.size !== bytes)
    throw new Error(
      "Select " + name + " with the exact size recorded by the build.",
    );
  const { url } = await request("drive/upload", { name, bytes });
  const response = await fetch(url, {
    method: "PUT",
    headers: { "Content-Type": "application/vnd.android.package-archive" },
    body: file,
    credentials: "omit",
    redirect: "error",
  });
  if (!response.ok)
    throw new Error(
      "Drive upload failed. Check Pending Releases before retrying.",
    );
  const saved = await response.json();
  if (
    !/^[\w-]{10,150}$/.test(saved.id) ||
    saved.name !== name ||
    Number(saved.size) !== bytes
  )
    throw new Error("Drive did not confirm the APK. Check Pending Releases.");
  return "https://drive.google.com/file/d/" + saved.id + "/view";
}
