// =========================================================
// sw.js – der "Service Worker": macht die App offline nutzbar.
//
// Stell ihn dir wie einen Helfer zwischen App und Internet vor:
//  1. Beim ersten Öffnen legt er eine Kopie aller App-Dateien aufs Handy.
//  2. Danach startet die App immer aus dieser Kopie – auch ohne Internet.
//  3. Gibt es Internet, schaut er im Hintergrund nach neuen Dateien.
//
// Deine Würfe liegen NICHT hier, sondern weiter im localStorage
// (speicher.js). Dieser Helfer fasst sie nie an.
//
// WICHTIG: Diese Datei muss neben index.html liegen (nicht in js/).
// Kommt eine neue Datei zur App dazu, muss sie unten in die Liste.
// =========================================================

const APP_KOPIE = 'system-app';
const KI_KOPIE = 'system-ki-0.10.14';

// Ohne diese Dateien läuft die App nicht
const APP_DATEIEN = [
  'index.html',
  'css/style.css',
  'js/speicher.js',
  'js/statistik.js',
  'js/wurfkarte.js',
  'js/diagramme.js',
  'js/hilfen.js',
  'js/eintragen.js',
  'js/auswertung.js',
  'js/ziele.js',
  'js/plan.js',
  'js/backup.js',
  'js/videoanalyse.js',
  'js/video.js',
  'js/claude.js',
  'js/offline.js',
  'js/app.js',
];

// Schön, aber nicht nötig: fehlt eine davon, geht es trotzdem
const EXTRA_DATEIEN = ['manifest.json', 'icon.svg', 'icon-180.png', 'icon-512.png'];

// Die KI für die Video-Analyse kommt von diesen Adressen
const KI_ADRESSEN = [
  'https://cdn.jsdelivr.net/npm/@mediapipe/',
  'https://storage.googleapis.com/mediapipe-models/',
];

const adresse = (datei) => new URL(datei, self.registration.scope).href;

// ---------- Dateien holen und vergleichen ----------

// Holt alle Dateien frisch aus dem Internet. Fehlt eine wichtige,
// gibt es einen Fehler und die alte Kopie bleibt, wie sie ist.
// So mischen sich nie alte und neue Dateien.
async function holeAlleDateien() {
  const wichtige = APP_DATEIEN.map(async (datei) => {
    const antwort = await fetch(adresse(datei), { cache: 'no-cache' });
    if (!antwort.ok) throw new Error(`${datei} nicht gefunden`);
    return [adresse(datei), antwort];
  });
  const extras = EXTRA_DATEIEN.map(async (datei) => {
    const antwort = await fetch(adresse(datei), { cache: 'no-cache' }).catch(() => null);
    return antwort && antwort.ok ? [adresse(datei), antwort] : null;
  });
  const alle = await Promise.all([...wichtige, ...extras]);
  return alle.filter(Boolean);
}

async function istAnders(alt, neu) {
  if (!alt) return true;
  const a = new Uint8Array(await alt.arrayBuffer());
  const b = new Uint8Array(await neu.clone().arrayBuffer());
  return a.length !== b.length || a.some((wert, i) => wert !== b[i]);
}

// Gibt true zurück, wenn sich etwas geändert hat
async function aktualisiereKopie() {
  const neue = await holeAlleDateien();
  const kopie = await caches.open(APP_KOPIE);
  const geaendert = [];
  for (const [url, antwort] of neue) {
    if (await istAnders(await kopie.match(url), antwort)) geaendert.push([url, antwort]);
  }
  await Promise.all(geaendert.map(([url, antwort]) => kopie.put(url, antwort)));
  return geaendert.length > 0;
}

// ---------- Lebenslauf des Helfers ----------

// "install": einmal, wenn der Helfer neu ist -> Kopie anlegen
self.addEventListener('install', (ereignis) => {
  ereignis.waitUntil(aktualisiereKopie().then(() => self.skipWaiting()));
});

// "activate": der Helfer übernimmt -> alte KI-Kopien wegräumen
self.addEventListener('activate', (ereignis) => {
  ereignis.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith('system-ki-') && name !== KI_KOPIE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

// Die App fragt: "Gibt es etwas Neues?" (siehe js/offline.js)
self.addEventListener('message', (ereignis) => {
  if (ereignis.data !== 'pruefe-update') return;
  const antworte = (neu) => ereignis.ports[0].postMessage({ neu });
  ereignis.waitUntil(
    aktualisiereKopie().then(antworte, () => antworte(false)) // kein Internet -> nichts Neues
  );
});

// "fetch": jedes Mal, wenn die App eine Datei braucht
self.addEventListener('fetch', (ereignis) => {
  const anfrage = ereignis.request;
  if (anfrage.method !== 'GET') return;

  if (KI_ADRESSEN.some((start) => anfrage.url.startsWith(start))) {
    ereignis.respondWith(kiDatei(anfrage.url));
    return;
  }
  if (anfrage.url.startsWith(self.registration.scope)) {
    ereignis.respondWith(appDatei(anfrage));
  }
});

// App-Dateien: erst die Kopie, sonst das Internet
async function appDatei(anfrage) {
  const url = new URL(anfrage.url);
  url.search = '';
  url.hash = '';
  // ".../system/" meint in Wirklichkeit ".../system/index.html"
  const gesucht = url.href === self.registration.scope ? adresse('index.html') : url.href;
  const kopie = await caches.open(APP_KOPIE);
  return (await kopie.match(gesucht)) || fetch(anfrage);
}

// KI-Dateien (groß!): beim ersten Benutzen laden und dann behalten
async function kiDatei(url) {
  const kopie = await caches.open(KI_KOPIE);
  const vorhanden = await kopie.match(url);
  if (vorhanden) return vorhanden;

  const antwort = await fetch(url, { mode: 'cors', credentials: 'omit' });
  if (antwort.ok) {
    // Falls der Speicher voll ist: egal, die Analyse läuft trotzdem
    await kopie.put(url, antwort.clone()).catch(() => {});
  }
  return antwort;
}
