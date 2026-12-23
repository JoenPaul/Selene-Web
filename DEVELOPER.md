# Selene developer console

Run npm ci and npm run dev. Open /dev/ from the code icon at the bottom right of the landing page. Vite dev and preview accept the local setup PIN 12345678 until you change it in Settings. They share ~/.selene-console/access.json by default. This file contains a salted hash. Keep it outside the site and source tree.

Overview, Readers and Analytics read the app's Supabase project via the console server. Bug reports and Feedback are live. Change the default PIN in Settings to open submissions. The support route uses the server credential for access to private submissions and updates to bug status and priority. The console always uses Pure OLED. The PIN is shared. Before opening this console to a team, add individual developer accounts, roles and audit logging.

## Reader data

The local server reads ~/.selene-console/reader-access.json. Keep it outside this project. Hosted environments require SUPABASE_URL, SUPABASE_ANON_KEY (publishable key) and SELENE_READER_TOKEN as private server environment variables. Use the configured local values only in trusted server environments. Never use VITE_ variables or a service role key. The local setup PIN works only on loopback. Change it before using the console on a shared machine.

The console_reader_metrics migration has already been applied to the app project. The private console_access table deliberately has no client policies. Only a digest of the random 32-byte token is provisioned there. To rotate access, generate a fresh 32-byte random token encoded in lowercase hexadecimal, replace the singleton digest with the SHA-256 of the UTF-8 token string through a trusted database administrator, and update authorized server environments. Never commit the token. Removing the singleton disables all report access.

The server accepts POST /api/dev/readers with a valid PIN session. Search matches username substrings, 20 entries per page. Analytics periods are 7, 14, 30 or 90 calendar days through today (UTC). Completing readers are distinct owners with an earned chapter mark in the window. This does not measure logins, app opens or time spent reading. Genre counts reflect profile preferences. The total marked read count includes all currently marked records.

## Hosted service

Build with npm ci && npm run build and run npm start from the project root on a single Node web service. A static dist upload alone cannot verify PINs. Set these server environment variables before launch.

- SELENE_ORIGIN — exact public HTTPS origin without a trailing slash
- SELENE_DATA_DIR — absolute private directory on persistent storage outside the project
- SELENE_INITIAL_PIN — private starting PIN with 6–8 digits, different from the local default. Used only when access.json does not exist. Remove it after setup.

Use a separate storage directory for each environment. Sessions expire after one hour or a server restart. Changing the PIN invalidates all earlier sessions. Failed attempts are limited to five per minute across the single server. The landing page remains available when the console is unconfigured.

## Vercel deployment

`vercel.json` serves the built `dist/` site (`/` and `/dev/`) and routes `/api/dev/*` to the serverless function `api/dev.mjs`. On Vercel (or any hosted server without `SELENE_DATA_DIR`), persistent console state moves automatically to Supabase via `supabase/migrations/20261223020000_console_state.sql` and sessions / Drive OAuth state use encrypted `HttpOnly` cookies. Local `vite dev` / `vite preview` continue using `~/.selene-console/` unchanged.

1. Apply `supabase/migrations/20261223020000_console_state.sql` to the Supabase project.
2. Push `Selene Web` to a Git repository and import it into Vercel (build: `npm run build`, output: `dist`).
3. Configure these Production environment variables in Vercel (never use `VITE_` prefixes):
   - `SELENE_ORIGIN` — exact public HTTPS origin without a trailing slash (e.g. `https://your-project.vercel.app`)
   - `SELENE_SESSION_SECRET` — random 32+ byte secret for encrypting session and Drive OAuth cookies
   - `SELENE_INITIAL_PIN` — private starting PIN (6–8 digits, not `12345678`); remove after changing it in Settings
   - `SUPABASE_URL` — `https://jaxujqaouweslbsefgfw.supabase.co`
   - `SUPABASE_ANON_KEY` — Supabase publishable key
   - `SELENE_READER_TOKEN` — 64-character hex server credential matching `selene_internal.console_access`
   - `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` — Google Web application OAuth client
4. In Google Cloud (`selene-518600` → Auth/Clients), register `https://<your-vercel-domain>/api/dev/drive/callback` as an authorized redirect URI on the Web OAuth client.
5. After deploying, unlock `/dev/`, change the PIN in **Settings**, remove `SELENE_INITIAL_PIN`, and connect Google Drive once in **Settings → Google Drive**.



## Private names

POST /api/dev/reader-name requests one exact username from the console_reader_name migration. A session using the local default PIN cannot retrieve names. After changing the PIN in Settings, any developer with the shared PIN can view names. Treat the server credential as private data access. Directory, search and analytics responses contain no real names. The detail dialog discards its name on close. The app and public profile schema are unchanged.

## Catalog

The catalog_rankings function reads synced reading.v1.* library entries and returns aggregate title counts without owner identifiers. Titles match by trimmed case-insensitive name. A saved series counts once per reader, regardless of library status. Title and genre ranks use descending score, favorites, completions, readers in Reading status, then alphabetical order. Searching a saved title or alias preserves its position. The separate profile genre distribution uses the same top_genre values as Overview. Unspecified profiles are included in the percentage denominator and shown separately.

Rankings default to all bookmarks. Other options filter by active library status, favorite flag, recorded chapter claims or new completions in the last 7, 30 or 90 days through today (UTC). Titles with zero scores are omitted. If one reader has duplicate same-name entries, the entry with the most recorded completions supplies its status and activity. Genre scores sum title scores once per distinct genre. The app tracks rereads by date without a series ID and stores progress within a chapter, so neither is used for series rankings.

Catalog search independently checks all saved titles and AniList, with separate results and pagination. Only the submitted term and page go to AniList. No app library entries or reader identities are submitted.



## Feedback and bugs

The app migration reader_feedback_and_bugs adds feedback and bug_reports. Authenticated readers use reader_support to submit reports or edit their own rating for the installed version. Direct table access is denied. The console_support function expects the private credential provisioned by this project. The server must have the same credential in production and requires a non-default PIN session. Screenshots are stored in the report as up to three private PNGs of 1 MiB each, loaded on demand. Do not log request bodies or screenshot contents. The feedback summary follows the version filter while individual rows also respect search and star filters.
## Google Drive release automation

Use one console server with persistent private SELENE_DATA_DIR storage. Finish changing the setup PIN before connecting. Use a dedicated Google account with Editor access to the existing Latest version and Older Versions folders. Set both public folders to Anyone with the link, Viewer. Pending Releases is created in the connected account's My Drive outside the public parent. Keep it private.

1. Enable Google Drive API in Google Cloud. Configure OAuth consent and add the dedicated account as a test user if needed. The server requests the restricted drive scope for listing and moving existing files. This grant covers the account's entire Drive. Avoid personal accounts. External apps in testing can require fresh authorization after seven days.
2. Create a Web application OAuth client. Copy the exact callback URI shown in Settings → Google Drive. Use localhost during development. Register the HTTPS production URI separately.
3. Locally store the downloaded Web client JSON in ~/.selene-console/google-client.json outside the repository. In production set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET on the server alongside SELENE_ORIGIN. Never expose credentials in Vite variables. The server encrypts drive.enc with a key derived from the OAuth secret. Protect both, keep the data directory outside the web root, and disconnect before rotating the OAuth secret.
4. Refresh status, connect, and approve in Google's window. The console validates both fixed folder IDs. Closing the portal signs out the developer but keeps the server connection. Disconnect revokes the Google grant.
5. In Releases select the generated release file, then upload the matching APK. The browser sends its bytes to a Google resumable upload URL. Keep that URL private. Review and save the inactive entry. Activate to publish. While connected, the highest active build goes in Latest version. Other previously published APKs move to Older Versions. Keep at least one active build. The portal never deletes APKs.
6. If a release operation fails, refresh the release list and inspect both folders before retrying. Moves and Supabase commits are separate requests. A crashed server or unreachable database may require manual reconciliation. Avoid concurrent changes from other consoles, Drive or SQL. Disconnected consoles retain manual publishing.

Run node --test server/drive.test.mjs to test simulated file moves.
