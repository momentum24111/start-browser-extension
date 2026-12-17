# start — Browser Extension

Companion extension for **[start](https://github.com/momentum24111/start)**, a minimal self-hosted
dashboard. It collects the bookmarks you create in the browser and sends them to your own `start`
instance — no cloud, no account, no telemetry.

<p>
  <img alt="Manifest V3" src="https://img.shields.io/badge/manifest-v3-1f6f5b">
  <img alt="Browsers" src="https://img.shields.io/badge/browsers-edge%20%7C%20chrome%20%7C%20firefox-444">
  <img alt="TypeScript" src="https://img.shields.io/badge/typescript-esbuild-3178c6">
  <img alt="Tests" src="https://img.shields.io/badge/tests-39%20passing-1f6f5b">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-blue">
</p>

![Popup of the extension](store/assets/screenshot-2-popup-en.png)

## What this is

`start` keeps your bookmarks in a dashboard you host yourself. This repository is the **browser
side**: a small Manifest V3 extension that watches for new bookmarks, sends title and URL to your
`start` server with a bearer token, and adds the page you are currently on with one click.

It is a collection tool, nothing else. Categories, descriptions, order and favourites live in
`start`. There is no two-way sync, and later edits to an already imported bookmark in the browser
are ignored.

| | |
|---|---|
| One codebase | TypeScript, bundled with esbuild |
| Three targets | `dist/chrome`, `dist/edge`, `dist/firefox` |
| No runtime dependencies | no framework, no remote assets, no analytics |
| Server side | lives in [momentum24111/start](https://github.com/momentum24111/start) |

## Features

- New bookmarks are picked up automatically and queued locally while the server is unreachable
- “Add current page” sends exactly the tab you clicked from
- Optional delete-after-import: only after the server confirmed the import, with a 0–30 s delay
- Manual full sync with per-run counters (checked / already present / imported / failed)
- Duplicate detection on two levels: the browser bookmark itself and the normalised URL
- Interface in German and English, follows the browser language

## How it works

```
Browser bookmark  →  extension queue  →  POST /api/browser-extension/bookmarks
                                              ↓
                                        start (FastAPI)
                                              ↓
                                    app/data/config.json
```

Endpoints, payloads and deduplication rules are documented on the server side:
[`docs/browser-extension-api.md`](https://github.com/momentum24111/start/blob/main/docs/browser-extension-api.md).

## Install

### From a store

Microsoft Edge Add-ons — *submission in review*. Chrome Web Store and AMO are not published yet.

### From source (development)

```bash
npm ci
npm run build      # dist/chrome, dist/edge, dist/firefox
```

Then load the matching folder as an unpacked extension:

| Browser | Where |
|---|---|
| Edge | `edge://extensions` → developer mode → *Load unpacked* → `dist/edge` |
| Chrome | `chrome://extensions` → developer mode → *Load unpacked* → `dist/chrome` |
| Firefox | `about:debugging#/runtime/this-firefox` → *Load Temporary Add-on* → `dist/firefox/manifest.json` |

Unpacked Chromium extensions only run while developer mode stays enabled, and the extension ID is
derived from the folder path — moving the folder means re-entering the token.

## Configuration

Open the extension options and fill in two fields:

| Setting | Meaning |
|---|---|
| start server URL | e.g. `https://start.example.com` |
| API token | created in `start` under *Settings → Browser Extension*, shown once |

The server stores only a SHA-256 hash of the token; the browser keeps it in `chrome.storage.local`.
Optional: automatic import (default on), delete-after-import (default off), delay before deletion.

The identity of a browser import is always `installationId + browserBookmarkId`. Title and URL are
never used for deduplication.

## Privacy

Bookmarks are sent to exactly one destination: the server URL **you** configured. There is no
telemetry, no analytics, no third-party endpoint, no remote configuration and no content script. The
extension reads no history, no form data and no page content.

Full policy: <https://www.baratella.de/datenschutz/start-extension.html>

![Settings page](store/assets/screenshot-1-options-en.png)

## Development

```bash
npm ci
npm run build       # all three targets
npm run package     # builds and writes dist/start-<target>-<version>.zip
npm test            # node:test, 39 tests
npm run typecheck   # tsc --noEmit
npm run dev         # rebuild on change
```

The ZIPs are deterministic (fixed timestamps), contain `manifest.json` at the root and are ready for
a store upload. `dist/` is generated and not tracked.

### Project layout

```text
src/background/   service worker: bookmark events, alarms, queue
src/popup/        toolbar popup
src/options/      settings page
src/shared/       api client, storage, queue, url normalisation, i18n
manifests/        chromium.json, firefox.json
_locales/         de + en
scripts/          build, packaging, icon generation
tests/            unit tests for the core logic
store/            store texts, privacy policy, logo and screenshots
```

## API contract

Implemented by the **start** backend; this repository ships no server code. Every request uses
`Authorization: Bearer <token>` and `Content-Type: application/json`.

| Endpoint | Purpose |
|---|---|
| `GET /api/browser-extension/status` | health check behind “Test connection” |
| `POST /api/browser-extension/bookmarks` | import a single new bookmark |
| `POST /api/browser-extension/bookmarks/sync` | batch sync (max 5000), returns per-item results |
| `POST /api/browser-extension/bookmarks/direct` | add the current tab |

Responses are `imported`, `already_imported` (single and batch) or `already_exists` (direct). A
batch sync only deletes browser bookmarks when the response carries per-item `results`.

## Releasing

1. Bump the version in `manifests/chromium.json` and `manifests/firefox.json`.
2. `npm run package` → `dist/start-edge-<version>.zip`.
3. Upload in the Microsoft Partner Center; the listing texts are in `store/listing-en.md` and
   `store/listing-de.md`, the assets in `store/assets/`.
4. Certification takes up to seven business days.

## Related

- **[start](https://github.com/momentum24111/start)** — the dashboard this extension talks to
- **[Project page](https://www.baratella.de/products/start/)** — what `start` is, with screenshots
- **[Privacy policy](https://www.baratella.de/datenschutz/start-extension.html)** — what the extension does with data

## License

MIT — see [LICENSE](LICENSE).
