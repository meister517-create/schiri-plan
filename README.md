# Schiri-Plan

Schiedsrichter-Ansetzungen für zwei Bereiche: **Herren** und **Damen**. Läuft über GitHub Pages
(Branch `main`, Ordner `/ (root)`), Daten über Firebase Firestore.

## Links für die Mannschaften

- Herren: `https://meister517-create.github.io/schiri-plan/?herren`
- Damen: `https://meister517-create.github.io/schiri-plan/?damen`

Ohne Zusatz fragt die App einmal „Herren oder Damen?“ und merkt sich die Wahl auf dem Gerät.
Jeder Bereich hat eigene Spiele, eigenen Kader, eigene Historie, Tauschanfragen, Einstellungen und
Verantwortliche. Die Regel „Team 1 pfeift Team 2“ gilt pro Bereich (H1/H2 bzw. D1/D2).

## Verwaltung

- Herren: Passwort wie bisher (Firebase-Nutzer `adminEmail` aus firebase-config.js). Das ist der
  Gesamt-Admin: er kommt in beiden Bereichen in die Verwaltung und hat dort „Zu den … wechseln“.
- Damen: eigenes Passwort (Firebase-Nutzer `meister517+damen@googlemail.com`). Kommt nur in die Damen-Verwaltung.
  Andere E-Mail gewünscht? In firebase-config.js `damenAdminEmail: "…"` ergänzen und in firestore.rules anpassen.

Daten in Firestore: Herren direkt (`games`, `people`, …), Damen unter `bereiche/damen/…`.

## Dateien

- `index.html` – die App
- `firebase-config.js` – Verbindung zu Firebase und Admin-E-Mail
- `firestore.rules` – Sicherheitsregeln (in der Firebase-Konsole unter Firestore > Regeln einfügen)
- `erinnerung.mjs` + `.github/workflows/erinnerung.yml` – E-Mail-Erinnerung, je Bereich an dessen Verantwortliche
- `firebase-*-compat.js` – Firebase-Bibliothek, `logo.png` – Vereinslogo

Secrets für die Erinnerung (Settings > Secrets and variables > Actions):
`FIREBASE_SERVICE_ACCOUNT`, `GMAIL_USER`, `GMAIL_APP_PASSWORD`.

Testmail: Actions > Schiri-Erinnerung > Run workflow, Haken bei „Testmail senden“ setzen und starten.
Jeder Bereich mit eingetragenen Verantwortlichen bekommt dann eine Mail mit dem aktuellen Stand,
nichts wird als gemeldet gespeichert.
