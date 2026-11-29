# AGENTS.md — Start Browser Extension

Browser-Add-on zum `start`-Dashboard: liest Lesezeichen aus dem Browser und importiert sie über die
API von `start`. Ein Add-on-Code für Chrome, Edge und Firefox, gebaut aus einer Quelle.
Privates Repo `momentum24111/start-browser-extension` (Branch `master`).

## Aufbau

| | |
|---|---|
| Sprache | TypeScript, gebündelt mit esbuild |
| Einstieg | `src/background/index.ts`, `src/popup/`, `src/options/` |
| Gemeinsamer Code | `src/shared/` (API-Client, Queue, Storage, URL-Normalisierung, i18n) |
| Manifeste | `manifests/` je Zielbrowser |
| Sprachen | `_locales/` |
| Tests | `tests/` (node:test über tsx) |

Kein Server, kein Container, kein Deploy — das Artefakt ist ein ZIP pro Browser.

## Bauen und prüfen

```bash
cd /home/hermes/projects/start-browser-extension
npm ci                 # exakt nach package-lock.json
npm run build          # erzeugt dist/chrome, dist/edge, dist/firefox
npm test               # 39 Tests (Stand 29.11.2026)
npm run typecheck      # tsc --noEmit
```

Verifiziert am 29.11.2026: `npm ci`, `npm run build` und `npm test` liefen durch (39 Tests grün,
alle drei Ziele gebaut). `dist/` und `node_modules/` sind in `.gitignore` — nie committen.

## Ladepfad für Tests im Browser

`dist/chrome` (bzw. `dist/edge`) als „entpackte Erweiterung" laden. Für Firefox das
`dist/firefox`-Verzeichnis. Die Build-Ausgabe enthält `manifest.json`, `background.js`, `popup/`,
`options/`, `_locales/`, `assets/`.

## Zugangsdaten

Der API-Token wird vom Nutzer auf der Optionsseite eingetragen und im Browser-Speicher gehalten —
**niemals** im Code hinterlegen. Fehlermeldungen maskieren `Bearer`-Werte bereits
(`src/shared/api.ts`), diese Eigenschaft erhalten.

## Verhältnis zu `start`

Die Gegenseite liegt im Repo `momentum24111/start`: `app/browser_extension.py` und
`docs/browser-extension-api.md`. Änderungen an der API-Schnittstelle müssen dort und hier
zusammenpassen; `start` ist die führende Instanz (Kategorien, Reihenfolge, Favoriten).

## Herkunft

Der Code lag bis 29.11.2026 nur auf dem NAS (`/mnt/proxmox/start-browser-extension`) ohne
Versionskontrolle. An diesem Tag als initialer Commit ins Repo übernommen (42 Dateien, ohne
`node_modules`, `dist` und `Thumbs.db`).
