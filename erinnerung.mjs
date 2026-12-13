// Schiri-Erinnerung: läuft über GitHub Actions (.github/workflows/erinnerung.yml).
// Prüft für jeden Bereich (Herren, Damen) offene Spiele (ohne Schiri, innerhalb der "Tage vorher"
// aus den Einstellungen) und neue Tauschanfragen und schickt eine E-Mail an die Verantwortlichen
// dieses Bereichs. Herren liegen direkt in der Datenbank, Damen unter bereiche/damen/.
// Jedes Spiel und jede Tauschanfrage wird nur einmal gemeldet.
// Testmail: beim manuellen Start "Testmail senden" anhaken. Dann geht immer eine Mail raus
// mit dem aktuellen Stand, und nichts wird als gemeldet gespeichert.
// Geheimnisse kommen aus den GitHub-Secrets, nichts davon steht in dieser Datei.
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import nodemailer from 'nodemailer';

const env = process.env;
const TEST = env.SCHIRI_TEST === '1';
const TESTMAIL = env.TESTMAIL === 'true';
if (!TEST && (!env.FIREBASE_SERVICE_ACCOUNT || !env.GMAIL_USER || !env.GMAIL_APP_PASSWORD)) {
  console.error('Es fehlen Secrets: FIREBASE_SERVICE_ACCOUNT, GMAIL_USER und GMAIL_APP_PASSWORD anlegen.');
  process.exit(1);
}
initializeApp(TEST ? { projectId: env.GCLOUD_PROJECT || 'demo-schiri' } : { credential: cert(JSON.parse(env.FIREBASE_SERVICE_ACCOUNT)) });
const db = getFirestore();

const [owner, repo] = String(env.GITHUB_REPOSITORY || '/').split('/');
const appUrl = env.APP_URL || (owner ? `https://${owner.toLowerCase()}.github.io/${repo}/` : '');

const berlin = d => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const today = berlin(new Date());
const addDays = (ymd, n) => { const d = new Date(ymd + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const fmt = ymd => { const d = new Date(ymd + 'T12:00:00Z'); return `${WD[d.getUTCDay()]}, ${ymd.slice(8, 10)}.${ymd.slice(5, 7)}.${ymd.slice(0, 4)}`; };
const title = g => g.kind === 'team' ? `${g.home} ${g.away}` : `${g.home} – ${g.away}`;
const when = g => g.time ? ` um ${g.time}${String(g.time).includes('+') ? '' : ' Uhr'}` : '';

const AREAS = [
  { key: 'herren', name: 'Herren', pre: '' },
  { key: 'damen', name: 'Damen', pre: 'bereiche/damen/' },
];
const transport = TEST ? nodemailer.createTransport({ jsonTransport: true })
  : nodemailer.createTransport({ service: 'gmail', auth: { user: env.GMAIL_USER, pass: env.GMAIL_APP_PASSWORD } });
let failed = false;

for (const A of AREAS) {
  const P = A.pre, tag = `[${A.name}]`;
  const settingsSnap = await db.doc(P + 'settings/main').get();
  if (!settingsSnap.exists) { console.log(`${tag} Bereich noch nicht eingerichtet, übersprungen.`); continue; }
  const settings = settingsSnap.data() || {};
  const season = settings.season || '';
  const lead = Number(settings.leadDays) || 5;
  const until = addDays(today, lead);

  const [gamesSnap, assignSnap, swapsSnap, contactsSnap, notifiedSnap] = await Promise.all([
    db.collection(P + 'games').where('season', '==', season).get(),
    db.collection(P + 'assign').get(),
    db.collection(P + 'swaps').where('status', '==', 'offen').get(),
    db.doc(P + 'private/contacts').get(),
    db.doc(P + 'private/notified').get(),
  ]);
  const assigned = new Set(assignSnap.docs.filter(d => d.data().personId).map(d => d.id));
  const notified = notifiedSnap.exists ? (notifiedSnap.data().games || {}) : {};
  const games = new Map(gamesSnap.docs.map(d => [d.id, d.data()]));

  const open = [...games.entries()]
    .filter(([id, g]) => g.date >= today && g.date <= until && !assigned.has(id) && (TESTMAIL || !notified[id]))
    .sort((a, b) => (a[1].date + (a[1].time || '')).localeCompare(b[1].date + (b[1].time || '')));
  const swaps = swapsSnap.docs.filter(d => TESTMAIL || !d.data().mailed);

  if (!TESTMAIL && !open.length && !swaps.length) { console.log(`${tag} Nichts zu melden (${today}, Saison ${season || '–'}, ${lead} Tage vorher).`); continue; }

  const c = contactsSnap.exists ? contactsSnap.data() : {};
  const to = ['r1', 'r2', 'r3'].map(k => c[k]?.email?.trim()).filter(e => e && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e));
  if (!to.length) {
    console.error(`${tag} Keine Verantwortlichen mit E-Mail hinterlegt (Verwaltung ${A.name} > Einstellungen).`);
    if (!TESTMAIL) failed = true;
    continue;
  }

  const link = appUrl ? `${appUrl}?${A.key}` : '';
  const lines = [];
  if (TESTMAIL) lines.push(`Das ist eine Testmail der Schiri-Erinnerung (${A.name}). Der Versand funktioniert.`, '', 'Aktueller Stand:', '');
  if (TESTMAIL && !open.length && !swaps.length) lines.push(`Nichts offen: alle Spiele der nächsten ${lead} Tage haben einen Schiri, keine Tauschanfragen.`, '');
  if (open.length) {
    lines.push(`Diese Spiele (${A.name}) haben noch keinen Schiri (nächste ${lead} Tage):`, '');
    for (const [, g] of open) lines.push(`- ${fmt(g.date)}${when(g)}: ${title(g)}`);
    lines.push('');
  }
  if (swaps.length) {
    lines.push(`Neue Tauschanfragen (${A.name}) warten auf deine Entscheidung (Verwaltung > Tausch):`, '');
    for (const d of swaps) {
      const x = d.data(), g = games.get(x.gameId);
      lines.push(`- ${x.fromName} möchte an ${x.toName} abgeben${g ? `: ${fmt(g.date)}${when(g)}, ${title(g)}` : ''}`);
    }
    lines.push('');
  }
  if (link) lines.push(`Zur App: ${link}`);
  const subject = [open.length ? `${open.length} Spiel${open.length > 1 ? 'e' : ''} ohne Schiri` : '', swaps.length ? `${swaps.length} Tauschanfrage${swaps.length > 1 ? 'n' : ''}` : ''].filter(Boolean).join(', ');
  const subjectLine = TESTMAIL ? `Schiri-Plan ${A.name}: Testmail${subject ? ` (${subject})` : ''}` : `Schiri-Plan ${A.name}: ${subject}`;

  const info = await transport.sendMail({ from: `Schiri-Plan <${env.GMAIL_USER || 'test@example.com'}>`, to: to.join(', '), subject: subjectLine, text: lines.join('\n') });
  if (TEST) console.log(info.message);

  if (TESTMAIL) { console.log(`${tag} Testmail an ${to.length} Empfänger geschickt: ${subjectLine}.`); continue; }

  // erst nach erfolgreichem Versand als gemeldet merken
  const stamp = new Date().toISOString();
  const batch = db.batch();
  if (open.length) batch.set(db.doc(P + 'private/notified'), { games: Object.fromEntries(open.map(([id]) => [id, stamp])) }, { merge: true });
  for (const d of swaps) batch.update(d.ref, { mailed: true });
  await batch.commit();
  console.log(`${tag} Gemeldet an ${to.length} Empfänger: ${subject}.`);
}
if (failed) process.exit(1);
