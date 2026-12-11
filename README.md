# Schiri-Plan

Schiedsrichter-Ansetzungen der Mannschaft. Läuft über GitHub Pages (Branch `main`, Ordner `/ (root)`),
Daten über Firebase Firestore. Die Verwaltung entsperrt das App-Passwort, das die App im Hintergrund
bei Firebase anmeldet.

- `index.html` – die App
- `firebase-config.js` – Verbindung zu deinem Firebase-Projekt und Admin-E-Mail
- `firestore.rules` – Vorlage für die Sicherheitsregeln (in der Firebase-Konsole einfügen)
- `erinnerung.mjs` + `.github/workflows/erinnerung.yml` – E-Mail-Erinnerung über GitHub Actions
- `logo.png` – Vereinslogo

Secrets für die Erinnerung (Settings > Secrets and variables > Actions):
`FIREBASE_SERVICE_ACCOUNT`, `GMAIL_USER`, `GMAIL_APP_PASSWORD`.
