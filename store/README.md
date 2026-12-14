# Store-Unterlagen – start Browser Extension

Alles, was für die Einreichung bei **Microsoft Edge Add-ons** (und optional Chrome Web Store)
gebraucht wird. Die ZIPs selbst entstehen mit `npm run package` in `dist/`.

## Dateien

| Datei | Zweck |
|---|---|
| `listing-de.md` / `listing-en.md` | Name, Kurzbeschreibung, ausführliche Beschreibung, Suchbegriffe |
| `permissions-and-review.md` | Single Purpose, Begründung je Permission, Testanleitung für Prüfer |
| `privacy-policy.md` | Datenschutzerklärung als Text (Quelle) |
| `privacy-policy.html` | dieselbe Erklärung als hostbare Seite – **muss öffentlich erreichbar sein** |
| `assets/logo-300.png` | Store-Logo, 300 × 300 px |
| `assets/promo-440x280.png` | kleine Werbekachel, 440 × 280 px |
| `assets/large-tile-1400x560.png` | große Werbekachel, 1400 × 560 px |
| `assets/screenshot-1-options.png` | Einstellungsseite, 1280 × 800 px |
| `assets/screenshot-2-popup.png` | Popup im Einsatz, 1280 × 800 px |
| `assets/screenshot-3-sync.png` | Popup nach einem Sync, 1280 × 800 px |
| `assets/privacy-page-live.png` | Beleg: die Datenschutzseite live auf baratella.de |
| `assets/*-en.png` | dieselben Motive für den englischen Store-Eintrag (UI auf Englisch gerendert) |

## Datenschutz-URL

**Live und geprüft (10.12.2026):** <https://www.baratella.de/datenschutz/start-extension.html>

Liegt auf dem cPanel-Hosting in `/home/tppec2y9rnoh/webseiten/datenschutz/start-extension.html`
(Dokumentwurzel von baratella.de ist `/home/tppec2y9rnoh/webseiten`, eine Kirby-Installation; die
Datei wird statisch ausgeliefert und läuft nicht durch Kirby). Bei einer Textänderung: Datei hier
anpassen und erneut hochladen – die URL bleibt gleich.

## Produktseite

**Live:** <https://www.baratella.de/products/start/> – One-Pager zum Projekt (was es ist, Funktionen,
Installation, Erweiterung, MCP, GitHub-Link). Quellen liegen nicht im Repo: die Seite nutzt das
Kirby-Stylesheet der Website (`/assets/css/index.css`) und deren Header; Inhalt unter
`/home/tppec2y9rnoh/webseiten/products/start/` (`index.html`, `startpage.webp`, `settings.webp`,
`extension.webp`).

## Screenshots: was sie zeigen

Die Bilder sind Renderings der **echten** HTML/CSS-Oberfläche aus `dist/` (kein Mockup). Damit die
Seiten ohne installierte Erweiterung laufen, sind die `chrome.*`-APIs durch einen Shim ersetzt und
die angezeigten Zahlen (142 geprüft, 139 vorhanden, 3 importiert) sind Beispieldaten. Die Server-URL
im Screenshot ist `start.example.com`, also bewusst kein echter Host.

## Einreichung bei Edge Add-ons – Reihenfolge

1. Paket prüfen: `npm run package`, dann `dist/start-edge-<version>.zip` verwenden
   (`manifest.json` liegt im Wurzelverzeichnis – so verlangt es der Store).
2. Microsoft-Konto anlegen und im **Partner Center** für das Edge-Programm registrieren
   (kostenlos, Verifizierung per E-Mail).
3. Neues Produkt „New extension" → ZIP hochladen.
4. Reiter ausfüllen:
   - **Availability**: Märkte, Sichtbarkeit `Hidden` (nicht in der Suche, Installation nur per Link)
   - **Properties**: Kategorie z. B. „Productivity", Datenschutz-URL
     `https://www.baratella.de/datenschutz/start-extension.html`
   - **Privacy**: Single Purpose + Begründung je Permission aus `permissions-and-review.md`
   - **Store listing**: Texte aus `listing-de.md`, Logo, Screenshots
   - **Notes for certification**: Testanleitung aus `permissions-and-review.md`
5. „Publish" → Zertifizierung dauert laut Microsoft bis zu 7 Werktage.

## Regeln für spätere Updates

- **Version in `manifests/chromium.json` und `manifests/firefox.json` erhöhen**, sonst wird das
  Paket abgelehnt.
- Nach dem ersten manuellen Upload lässt sich der Upload per Edge-Add-ons-API automatisieren
  (API-Key + Client-ID im Partner Center). Erst einrichten, wenn die erste Version durch ist.
- Konto, Verifizierung und Einreichung macht der Nutzer – die Zugangsdaten gehören nicht in den Chat.
