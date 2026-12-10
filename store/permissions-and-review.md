# Permissions, Single Purpose und Prüfer-Anleitung

## Single Purpose

> Transfers bookmarks created in the browser to the user's own self-hosted start instance and adds
> the currently open tab as a bookmark on request.

## Begründung je Permission

| Permission | Begründung für die Prüfung |
|---|---|
| `bookmarks` | Kernfunktion: neue Lesezeichen aus dem Lesezeichenbaum lesen, um sie zu importieren. Löschen nur, wenn der Nutzer „Browser-Lesezeichen löschen" aktiv einschaltet, und erst nach bestätigtem Import durch den Server. |
| `storage` | Speichert lokal Server-URL, Token, Einstellungen, eine `installationId` und die Wiederhol-Warteschlange für fehlgeschlagene Importe. |
| `activeTab` | Nur beim Klick auf „Aktuelle Seite hinzufügen": Titel und URL des gerade aktiven Tabs lesen, um genau diesen Eintrag zu senden. Kein Zugriff ohne Klick. |
| `alarms` | Plant den wiederkehrenden Lauf, der die lokale Warteschlange erneut an den Server schickt. Kein Zugriff auf Nutzerdaten. |
| `optional_host_permissions` (`http(s)://*/*`) | Wird **optional und erst beim Speichern in den Einstellungen** angefragt, und nur für den Origin des vom Nutzer eingetragenen Servers (`https://start.example.com/*`). Ohne diesen Zugriff kann die Erweiterung den Server nicht erreichen. Wird nie für fremde Domains angefragt. |

Keine Content-Scripts, keine `<all_urls>`-Pflichtberechtigung, kein `tabs`-Zugriff auf beliebige
Tabs, kein Zugriff auf Verlauf, Cookies, Downloads oder Formulare.

## Notes for certification (Testanleitung für Prüfer)

The extension is a client for a **self-hosted** server; it has no hosted backend. To test, run the
public server component locally (Python 3.11+, no database):

```bash
git clone https://github.com/momentum24111/start
cd start
python -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python app.py          # http://127.0.0.1:8080
```

Create an API token (either through the UI under *Settings → Browser Extension*, or directly):

```bash
curl -X POST http://127.0.0.1:8080/api/settings/browser-extension/generate-token
```

Then:

1. Install the extension. The popup shows "Not configured" / "Nicht eingerichtet".
2. Open the extension's options page.
3. Enter `http://127.0.0.1:8080` as start server URL and the token from step 2 as API token.
4. Click "Test connection" – the status must turn green ("Connected"). This is the moment the
   optional host permission for `http://127.0.0.1:8080/*` is requested.
5. Create a bookmark in the browser (Ctrl+D / Cmd+D). It appears in the start dashboard within a few
   seconds; the popup's "Sync now" button shows the counters.

Without a reachable server the extension intentionally does nothing but show an error state. No
Google/Microsoft account, no payment, no remote configuration is involved.

## Weitere Angaben für das Formular

- **Keine** Ferndatenübertragung an den Entwickler. Die einzige Verbindung ist die vom Nutzer
  konfigurierte Server-URL.
- **Kein** Tracking, keine Analyse, keine Werbung, keine Cookies.
- Alle Daten bleiben in `chrome.storage.local` des Browsers bzw. auf dem Server des Nutzers.
- Löschen: Erweiterung deinstallieren entfernt alle lokalen Daten; Token in start widerrufen macht
  den Zugang ungültig.
