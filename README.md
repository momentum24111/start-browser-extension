# start Browser Extension

Browser extension that collects bookmarks and sends them to a self-hosted [start](https://github.com/) instance.

## Purpose

`start` is the leading system for organizing bookmarks (categories, descriptions, favorites, editing).

This extension is only a **collection tool**:

Browser → Extension → HTTPS API → your start instance

There is no GitHub intermediate step, no XBEL file, and no third-party sync service.

## Architecture

- One shared TypeScript codebase for Firefox, Chrome, and Edge
- Browser-specific differences only in manifests (and a tiny browser abstraction)
- No React/Vue/Angular, no telemetry, no analytics, no remote assets at runtime
- Generated builds land in `dist/chrome`, `dist/edge`, and `dist/firefox`

## Supported browsers

- Mozilla Firefox (Manifest V3)
- Google Chrome (Manifest V3)
- Microsoft Edge (Manifest V3)

Chrome and Edge share the Chromium manifest. Firefox uses a compatible Firefox manifest.

## Development

### Requirements

- Node.js 18+

### Install

```bash
npm install
```

### Build

```bash
npm run build
```

Browser-specific:

```bash
npm run build:chrome
npm run build:edge
npm run build:firefox
```

Watch rebuilds:

```bash
npm run dev
```

Checks:

```bash
npm run typecheck
npm test
```

> **Windows note:** If the repository lives on a UNC network path (`\\server\share\...`), map a drive letter first (e.g. `net use Z: \\server\share`) and run npm from that drive. Native `cmd` postinstall scripts cannot use UNC working directories.

### Load unpacked locally

1. Run `npm run build`
2. Load the matching folder:
   - **Chrome**: `chrome://extensions` → Developer mode → Load unpacked → `dist/chrome`
   - **Edge**: `edge://extensions` → Developer mode → Load unpacked → `dist/edge`
   - **Firefox**: `about:debugging#/runtime/this-firefox` → Load Temporary Add-on → select `dist/firefox/manifest.json`

## Configuration

Open the extension options page and set:

| Setting | Default | Description |
|---|---|---|
| start server URL | _(empty)_ | e.g. `https://start.example.com` |
| API token | _(empty)_ | Bearer token from your start instance |
| Automatic sync | `true` | Import newly created browser bookmarks automatically |
| Delete after import | `false` | Delete browser bookmark only after confirmed success |

On first run the extension creates a durable `installationId` (UUID) in local extension storage.

Identity of a browser import is always:

`installationId + browserBookmarkId`

Title/URL are never used for deduplication.

## Privacy

The extension sends bookmarks **only** to the start instance URL configured by the user.

The extension developer receives no bookmarks, URLs, tokens, or usage data.

No telemetry, analytics, or third-party endpoints are included.

## Store builds

| Folder | Store / target |
|---|---|
| `dist/chrome` | Chrome Web Store |
| `dist/edge` | Microsoft Edge Add-ons |
| `dist/firefox` | Firefox Add-ons (AMO) |

## Icons

Master logo file:

- `assets/icons/favicon.svg`

PNG toolbar/store icons are generated from that SVG during `npm run build` (or `npm run icons`):

- `icon-16.png`
- `icon-32.png`
- `icon-48.png`
- `icon-64.png`
- `icon-128.png`

Do not maintain separate logo masters. Replace only `favicon.svg` when the brand mark changes.

## API contract

Implemented by the separate **start** backend repository. This extension does not ship backend code.

All requests use:

```http
Authorization: Bearer <API_TOKEN>
Content-Type: application/json
```

### `GET /api/browser-extension/status`

```json
{
  "success": true,
  "application": "start",
  "apiVersion": 1
}
```

### `POST /api/browser-extension/bookmarks`

Request:

```json
{
  "installationId": "<INSTALLATION_ID>",
  "browser": "firefox",
  "browserBookmarkId": "203",
  "title": "Example",
  "url": "https://example.com"
}
```

Response (new):

```json
{ "status": "imported", "bookmarkId": "<START_BOOKMARK_ID>" }
```

Response (already known):

```json
{ "status": "already_imported", "bookmarkId": "<START_BOOKMARK_ID>" }
```

### `POST /api/browser-extension/bookmarks/sync`

Request:

```json
{
  "installationId": "<INSTALLATION_ID>",
  "browser": "firefox",
  "bookmarks": [
    {
      "browserBookmarkId": "203",
      "title": "Example",
      "url": "https://example.com"
    }
  ]
}
```

Response (including per-item results required for safe delete-after-import):

```json
{
  "scanned": 2,
  "alreadyImported": 1,
  "imported": 1,
  "failed": 0,
  "durationMs": 48,
  "results": [
    { "browserBookmarkId": "203", "status": "already_imported" },
    { "browserBookmarkId": "204", "status": "imported" }
  ]
}
```

Without `results`, the extension will **not** delete any browser bookmarks after a batch sync.

### `POST /api/browser-extension/bookmarks/direct`

Request:

```json
{
  "installationId": "<INSTALLATION_ID>",
  "title": "Example",
  "url": "https://example.com"
}
```

Response:

```json
{ "status": "imported", "bookmarkId": "<START_BOOKMARK_ID>" }
```

or

```json
{ "status": "already_exists", "bookmarkId": "<START_BOOKMARK_ID>" }
```

## Project structure

```text
src/
  background/     service worker / background script
  popup/          toolbar popup
  options/        settings page
  shared/         api, storage, sync, queue, browser abstraction
assets/icons/     local icons only
_locales/         en + de
manifests/        chromium.json, firefox.json
scripts/          build + icon generation
dist/             generated browser builds
tests/            unit tests for core logic
```

## Scope (v1)

Included:

- Automatic import of new browser bookmarks
- Manual full sync
- Add current tab directly
- Local retry queue
- Optional delete-after-import (only after confirmed success)

Not included:

- Categories/tags/editing in the extension
- Two-way sync
- Mirroring deletions or edits from start back to the browser
