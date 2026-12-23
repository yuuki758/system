// =========================================================
// offline.js – meldet den Offline-Helfer (sw.js) an, zeigt den
// Offline-Status und sagt Bescheid, wenn es eine neue Version gibt.
// =========================================================

const UPDATE_PAUSE = 60 * 1000; // höchstens einmal pro Minute nachschauen
let letztePruefung = 0;

function setzeOfflineStatus(text, klasse = '') {
  const el = document.getElementById('offline-status');
  el.textContent = text;
  el.className = 'text ' + klasse;
}

// Liegen alle Teile der Video-KI schon auf dem Gerät?
async function istKiGespeichert() {
  const adressen = [];
  for (const name of await caches.keys()) {
    if (!name.startsWith('system-ki-')) continue;
    const kopie = await caches.open(name);
    adressen.push(...(await kopie.keys()).map((anfrage) => anfrage.url));
  }
  return ['.mjs', '.wasm', '.task'].every((ende) => adressen.some((a) => a.endsWith(ende)));
}

async function zeigeOffline() {
  if (!('serviceWorker' in navigator)) return;
  document.getElementById('offline-ki').textContent = (await istKiGespeichert())
    ? 'Video-Analyse: auch offline bereit ✓'
    : 'Video-Analyse: Mach einmal mit Internet eine Analyse, danach geht sie auch offline.';
}

function zeigeUpdateHinweis() {
  document.getElementById('update-hinweis').hidden = false;
}

// Schickt dem Helfer eine Frage und wartet auf seine Antwort
async function pruefeUpdate() {
  if (!navigator.onLine || Date.now() - letztePruefung < UPDATE_PAUSE) return;
  letztePruefung = Date.now();

  const anmeldung = await navigator.serviceWorker.ready;
  anmeldung.update().catch(() => {}); // hat sich sw.js selbst geändert?
  const kanal = new MessageChannel();
  kanal.port1.onmessage = (antwort) => {
    if (antwort.data.neu) zeigeUpdateHinweis();
  };
  anmeldung.active.postMessage('pruefe-update', [kanal.port2]);
}

async function starteOffline() {
  document.getElementById('knopf-update').addEventListener('click', () => location.reload());

  if (!('serviceWorker' in navigator)) {
    setzeOfflineStatus('Offline-Modus geht nur über deine Internet-Adresse (GitHub Pages), nicht per Doppelklick auf die Datei.');
    return;
  }

  // Übernimmt ein NEUER Helfer (nicht der allererste), gibt es eine neue Version
  const gabEsSchonEinen = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (gabEsSchonEinen) zeigeUpdateHinweis();
  });

  try {
    const anmeldung = await navigator.serviceWorker.register('sw.js');
    // Klappt das Anlegen der Kopie nicht, wird der Helfer "redundant" (= weggeworfen)
    if (anmeldung.installing && !anmeldung.active) {
      const helfer = anmeldung.installing;
      helfer.addEventListener('statechange', () => {
        if (helfer.state === 'redundant') zeigeOfflineFehler();
      });
    }
    await navigator.serviceWorker.ready; // wartet, bis die Kopie fertig ist
    setzeOfflineStatus('Bereit ✓ Die App startet auch ohne Internet.', 'text-gut');
  } catch (fehler) {
    // Ohne Internet darf das Anmelden scheitern – die Kopie ist ja schon da
    if (gabEsSchonEinen) {
      setzeOfflineStatus('Bereit ✓ Die App startet auch ohne Internet.', 'text-gut');
    } else {
      console.warn('Offline-Modus:', fehler);
      zeigeOfflineFehler();
    }
    return;
  }

  if (gabEsSchonEinen) pruefeUpdate();
  // Auch nachschauen, wenn man vom Startbildschirm zur App zurückkommt
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') pruefeUpdate();
  });
}

function zeigeOfflineFehler() {
  setzeOfflineStatus('Noch nicht bereit. Öffne die App noch einmal mit Internet. Bleibt das so, fehlt beim Hochladen eine Datei.', 'text-schwach');
}
