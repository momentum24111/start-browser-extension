# Datenschutzerklärung – start Browser Extension

Stand: 9. Dezember 2026

## Verantwortlich

Dieses Projekt wird ohne Angabe des bürgerlichen Namens betrieben (Projektkennung `momentum24111`).

Kontakt für alle Fragen zu dieser Erklärung und zu Datenschutzrechten:

- E-Mail: momentum24111@users.noreply.github.com
- oder ein Issue unter <https://github.com/momentum24111/start-browser-extension/issues>

## Worum es geht

Die Browser-Erweiterung „start" überträgt Lesezeichen aus dem Browser an eine **selbst gehostete**
start-Instanz, deren Adresse der Nutzer selbst einträgt. Die Erweiterung hat keinen eigenen Server.
Es gibt kein Benutzerkonto und keine Anmeldung bei einem Drittanbieter.

## Welche Daten verarbeitet werden

1. **Lesezeichen:** Titel und URL der Lesezeichen, die im Browser neu angelegt werden (bei
   automatischer Übertragung) sowie Titel und URL aller Lesezeichen, wenn der Nutzer in der
   Erweiterung manuell „Jetzt synchronisieren" auslöst.
2. **Aktuelle Seite:** Titel und URL des aktiven Tabs – ausschließlich, wenn der Nutzer in der
   Erweiterung auf „Aktuelle Seite hinzufügen" klickt.
3. **Konfiguration:** die Adresse der start-Instanz und der API-Token, die der Nutzer einträgt.
4. **Technische Kennung:** eine zufällig erzeugte Installationskennung (UUID), damit der Server
   bereits übertragene Lesezeichen wiedererkennt.

Nicht verarbeitet werden: Verlauf, Cookies, Formulardaten, Seiteninhalte, Kennwörter,
Standortdaten, Gerätekennungen oder Nutzungsstatistiken.

## Wo die Daten gespeichert werden

- **Im Browser:** Konfiguration, Installationskennung und die Warteschlange für noch nicht
  übertragene Lesezeichen liegen im lokalen Speicher der Erweiterung (`chrome.storage.local`) auf
  dem Gerät des Nutzers.
- **Auf dem Server:** Die übertragenen Lesezeichen speichert ausschließlich die start-Instanz, die
  der Nutzer selbst betreibt. Auf diese Daten hat der Anbieter der Erweiterung keinen Zugriff.

## Übermittlung an Dritte

Es findet **keine** Übermittlung an Dritte statt. Die einzige Netzwerkverbindung der Erweiterung ist
die vom Nutzer konfigurierte Adresse seiner start-Instanz. Es gibt keine Analyse-, Werbe- oder
Tracking-Dienste, keine Fernkonfiguration und keine externen Schriftarten oder Skripte.

## Rechtsgrundlage

Die Verarbeitung erfolgt zur Erfüllung der vom Nutzer angeforderten Funktion (Art. 6 Abs. 1 lit. b
DSGVO) und auf Grundlage des berechtigten Interesses an der Bereitstellung einer funktionierenden,
datensparsamen Erweiterung (Art. 6 Abs. 1 lit. f DSGVO).

## Speicherdauer und Löschung

Lokale Daten bleiben gespeichert, bis die Erweiterung deinstalliert wird. Einzelne Lesezeichen
löscht der Nutzer in seiner start-Instanz; eine Markierung sorgt dafür, dass sie nicht erneut
übertragen werden. Der API-Token lässt sich in start jederzeit widerrufen; danach ist die
Erweiterung bis zur Vergabe eines neuen Tokens wirkungslos.

## Rechte betroffener Personen

Es bestehen die Rechte auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung,
Datenübertragbarkeit und Widerspruch. Eine Nachricht an momentum24111@users.noreply.github.com oder ein
Issue im Repository genügt. Außerdem besteht ein Beschwerderecht bei einer Datenschutz-Aufsichtsbehörde.

## Änderungen

Diese Erklärung wird angepasst, wenn sich das Verhalten der Erweiterung ändert. Es gilt die jeweils
hier veröffentlichte Fassung.
