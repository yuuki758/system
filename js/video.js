// =========================================================
// video.js – Ansicht "Video": Wurf filmen und von der KI auswerten lassen.
//
// Ablauf:
//  1. Du wählst ein Video (oder nimmst eins auf).
//  2. Wir springen Bild für Bild durchs Video (15 Bilder pro Sekunde).
//  3. Die KI "MediaPipe Pose" findet in jedem Bild 33 Körperpunkte.
//  4. videoanalyse.js rechnet daraus Winkel und Zeiten.
//  5. Wir zeigen das Ergebnis mit Skelett und Tipps.
//
// Die KI läuft komplett auf deinem Handy. Das Video verlässt es nie.
// Beim ersten Mal lädt sie ca. 15 MB aus dem Internet (danach bewahrt sw.js sie auf).
// =========================================================

const MEDIAPIPE_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODELL_URL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const BILDER_PRO_SEKUNDE = 15;
const MAX_SEKUNDEN = 15;

let poseErkenner = null;   // die geladene KI (nur einmal laden)
let zeitBasis = 0;         // MediaPipe will immer steigende Zeitstempel
let videoHand = 'rechts';
let letzteAnalyse = null;  // Ergebnis, das noch nicht gespeichert ist
let analyseLaeuft = false;

// ---------- KI laden ----------
async function ladePoseErkenner() {
  if (poseErkenner) return poseErkenner;
  // import() lädt eine JavaScript-Datei aus dem Internet erst, wenn wir sie brauchen
  const { FilesetResolver, PoseLandmarker } = await import(`${MEDIAPIPE_URL}/vision_bundle.mjs`);
  const dateien = await FilesetResolver.forVisionTasks(`${MEDIAPIPE_URL}/wasm`);

  // Erst mit Grafikchip (schnell) versuchen, sonst mit dem Prozessor
  for (const delegate of ['GPU', 'CPU']) {
    try {
      poseErkenner = await PoseLandmarker.createFromOptions(dateien, {
        baseOptions: { modelAssetPath: MODELL_URL, delegate },
        runningMode: 'VIDEO',
        numPoses: 1,
      });
      return poseErkenner;
    } catch (fehler) {
      console.warn(`MediaPipe mit ${delegate} ging nicht:`, fehler);
    }
  }
  throw new Error('KI konnte nicht gestartet werden');
}

// ---------- Video Bild für Bild ----------
function warteAuf(element, ereignis, zeitlimit = 3000) {
  return new Promise((fertig) => {
    const timer = setTimeout(fertig, zeitlimit);
    element.addEventListener(ereignis, () => { clearTimeout(timer); fertig(); }, { once: true });
  });
}

async function springeZu(video, sekunde) {
  video.currentTime = sekunde;
  await warteAuf(video, 'seeked');
}

function zeigeVideoStatus(text, anteil = null) {
  document.getElementById('video-status').hidden = false;
  document.getElementById('video-status-text').textContent = text;
  const balken = document.getElementById('video-status-balken');
  balken.parentElement.hidden = anteil === null;
  if (anteil !== null) balken.style.width = Math.round(anteil * 100) + '%';
}

async function analysiereVideo(datei) {
  if (analyseLaeuft) return;
  analyseLaeuft = true;
  letzteAnalyse = null;
  document.getElementById('video-ergebnis').hidden = true;
  const video = document.getElementById('video-quelle');

  try {
    zeigeVideoStatus('KI wird geladen … (beim ersten Mal bis zu 1 Minute)');
    const erkenner = await ladePoseErkenner();

    zeigeVideoStatus('Video wird geöffnet …');
    if (video.src) URL.revokeObjectURL(video.src);
    video.src = URL.createObjectURL(datei);
    await warteAuf(video, 'loadeddata', 8000);
    await video.play().catch(() => {}); // iPhone braucht einmal "play", um Bilder zu zeigen
    video.pause();

    // Manche Videos verraten ihre Länge erst, wenn man ans Ende springt
    if (!isFinite(video.duration)) {
      video.currentTime = 1e9;
      await warteAuf(video, 'durationchange', 3000);
    }

    const dauer = Math.min(video.duration || 0, MAX_SEKUNDEN);
    if (!dauer || !video.videoWidth) throw new Error('video-kaputt');

    // Durch das Video springen und in jedem Bild Körperpunkte suchen
    const frames = [];
    const schritt = 1 / BILDER_PRO_SEKUNDE;
    for (let t = 0; t < dauer; t += schritt) {
      await springeZu(video, t);
      const ergebnis = erkenner.detectForVideo(video, zeitBasis + Math.round(t * 1000));
      const landmarks = ergebnis.landmarks && ergebnis.landmarks[0];
      frames.push({ t, p: landmarks ? koerperPunkte(landmarks, videoHand, video.videoWidth, video.videoHeight) : null });
      zeigeVideoStatus(`KI schaut sich dein Video an … ${Math.round((t / dauer) * 100)} %`, t / dauer);
    }
    zeitBasis += Math.round(dauer * 1000) + 1000;

    const analyse = analysiereWurf(frames);
    if (analyse.fehler) {
      zeigeVideoStatus(analyse.fehler === 'keine-person'
        ? 'Keine Person erkannt. Filme dich seitlich, mit dem ganzen Körper im Bild und genug Licht.'
        : `Kein Wurf erkannt. Die ${videoHand === 'rechts' ? 'rechte' : 'linke'} Hand kam nie über den Kopf. Stimmt die Wurfhand?`);
      return;
    }

    letzteAnalyse = analyse;
    document.getElementById('video-status').hidden = true;
    await zeigeErgebnis(analyse, video);
  } catch (fehler) {
    console.error(fehler);
    zeigeVideoStatus(fehler.message === 'video-kaputt'
      ? 'Dieses Video kann nicht gelesen werden.'
      : 'Die KI konnte nicht geladen werden. Bist du mit dem Internet verbunden?');
  } finally {
    analyseLaeuft = false;
  }
}

// ---------- Skelett auf ein Standbild malen ----------
async function zeichneMoment(canvas, video, moment, beschriftung) {
  await springeZu(video, moment.t);
  const massstab = Math.min(1, 480 / video.videoWidth);
  canvas.width = Math.round(video.videoWidth * massstab);
  canvas.height = Math.round(video.videoHeight * massstab);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

  const p = moment.p;
  const s = (punkt) => [punkt.x * massstab, punkt.y * massstab];
  const dicke = Math.max(3, canvas.width / 90);

  ctx.lineCap = 'round';
  ctx.lineWidth = dicke;
  const linie = (a, b, farbe) => {
    ctx.strokeStyle = farbe;
    ctx.beginPath(); ctx.moveTo(...s(a)); ctx.lineTo(...s(b)); ctx.stroke();
  };
  linie(p.schulter, p.huefte, 'rgba(255,255,255,0.7)');
  linie(p.huefte, p.knie, '#5aa9ff');
  linie(p.knie, p.knoechel, '#5aa9ff');
  linie(p.schulter, p.ellbogen, '#ff7a1a');
  linie(p.ellbogen, p.hand, '#ff7a1a');

  ctx.fillStyle = '#fff';
  for (const punkt of [p.schulter, p.ellbogen, p.hand, p.huefte, p.knie, p.knoechel]) {
    ctx.beginPath(); ctx.arc(...s(punkt), dicke * 1.2, 0, Math.PI * 2); ctx.fill();
  }

  // Winkel direkt am Ellbogen anzeigen
  const grad = Math.round(winkel(p.schulter, p.ellbogen, p.hand)) + '°';
  const [ex, ey] = s(p.ellbogen);
  ctx.font = `800 ${Math.round(dicke * 5)}px system-ui, sans-serif`;
  ctx.lineWidth = dicke;
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.strokeText(grad, ex + dicke * 3, ey);
  ctx.fillStyle = '#ff7a1a';
  ctx.fillText(grad, ex + dicke * 3, ey);

  canvas.setAttribute('aria-label', beschriftung);
}

function technikZeilenHtml(werte) {
  return TECHNIK_WERTE.map((m) => {
    const wert = werte[m.id];
    if (wert === null || wert === undefined) {
      return `
        <div class="technik-zeile">
          <div class="technik-kopf"><span>${m.name}</span><strong>–</strong></div>
          <p class="hinweis">Nicht messbar – waren die Beine im Bild?</p>
        </div>`;
    }
    const [status, tipp] = m.bewerte(wert);
    return `
      <div class="technik-zeile technik-${status}">
        <div class="technik-kopf"><span>${m.name}</span><strong>${technikWertText(wert, m.einheit)}</strong></div>
        <p class="hinweis">Ideal: ${m.ideal} · ${tipp}</p>
      </div>`;
  }).join('');
}

async function zeigeErgebnis(analyse, video) {
  document.getElementById('video-ergebnis').hidden = false;
  await zeichneMoment(document.getElementById('bild-setzpunkt'), video, analyse.setzpunkt, 'Ladeposition');
  await zeichneMoment(document.getElementById('bild-abwurf'), video, analyse.abwurf, 'Abwurf');
  document.getElementById('video-werte').innerHTML = technikZeilenHtml(analyse.werte);
  document.getElementById('video-speichern').hidden = false;
  document.getElementById('video-ergebnis').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ---------- Speichern ----------
function speichereVideoAnalyse(treffer) {
  if (!letzteAnalyse) return;
  const eintrag = {
    id: Speicher.neueId(),
    datum: heuteAlsText(),
    hand: videoHand,
    treffer,                 // true, false oder null (= weiß nicht)
    werte: letzteAnalyse.werte,
    quelle: 'video',
    erstelltAm: new Date().toISOString(),
  };
  Speicher.aendern((d) => d.videoAnalysen.push(eintrag));
  letzteAnalyse = null;
  document.getElementById('video-speichern').hidden = true;
  zeigeVideoVerlauf();
  zeigeMeldung('Analyse gespeichert ✓');
}

// ---------- Verlauf: Konstanz und Treffer vs. Fehlwurf ----------
function zeigeVideoVerlauf() {
  const analysen = Speicher.laden().videoAnalysen;
  const container = document.getElementById('video-verlauf');

  if (analysen.length === 0) {
    container.innerHTML = '<div class="karte leer">Noch keine gespeicherten Analysen.</div>';
    return;
  }

  let html = '';

  // Konstanz: Wie stark schwanken deine Winkel von Wurf zu Wurf?
  const letzte = analysen.slice(-10);
  const ellbogen = letzte.map((a) => a.werte.ellbogen);
  const knie = letzte.map((a) => a.werte.knie).filter((w) => w !== null);
  if (letzte.length >= 3) {
    const zeile = (name, zahlen) => {
      const s = streuung(zahlen);
      if (s === null) return '';
      const status = s <= 5 ? 'gut' : s <= 10 ? 'mittel' : 'schwach';
      return `<div class="rekord"><span>${name}</span><strong class="text-${status}">± ${Math.round(s)}°</strong></div>`;
    };
    html += `
      <div class="karte">
        <h3 class="karten-titel">Konstanz <span class="hinweis">letzte ${letzte.length} Würfe</span></h3>
        ${zeile('Ellbogen', ellbogen)}${zeile('Knie', knie)}
        <p class="hinweis">So stark schwankt deine Technik. Je kleiner, desto gleichmäßiger wirfst du. Unter ± 5° ist top.</p>
      </div>`;
  }

  // Treffer vs. Fehlwurf: Was machst du bei Treffern anders?
  const treffer = analysen.filter((a) => a.treffer === true);
  const fehl = analysen.filter((a) => a.treffer === false);
  if (treffer.length >= 2 && fehl.length >= 2) {
    const zeilen = TECHNIK_WERTE.map((m) => {
      const schnitt = (liste) => durchschnitt(liste.map((a) => a.werte[m.id]).filter((w) => w !== null));
      const t = schnitt(treffer);
      const f = schnitt(fehl);
      if (t === null || f === null) return '';
      const runden = (w) => (m.einheit === '°' ? Math.round(w) : Math.round(w * 100) / 100);
      return `<tr><td>${m.name}</td><td>${technikWertText(runden(t), m.einheit)}</td><td>${technikWertText(runden(f), m.einheit)}</td></tr>`;
    }).join('');
    html += `
      <div class="karte">
        <h3 class="karten-titel">Treffer vs. Fehlwurf</h3>
        <table class="vergleich-tabelle">
          <tr><th></th><th class="text-gut">Treffer</th><th class="text-schwach">Fehlwurf</th></tr>
          ${zeilen}
        </table>
        <p class="hinweis">Durchschnitt aus ${treffer.length} Treffern und ${fehl.length} Fehlwürfen. Wo die Zahlen stark abweichen, liegt dein Fehler.</p>
      </div>`;
  }

  // Liste der letzten Analysen
  html += '<ul class="eintrags-liste">' + [...analysen].reverse().slice(0, 20).map((a) => {
    const ergebnis = a.treffer === true ? '<span class="abzeichen zuhause">Treffer</span>'
      : a.treffer === false ? '<span class="abzeichen fehl">Fehlwurf</span>' : '';
    return `
      <li>
        <details class="eintrag">
          <summary>
            <div class="eintrag-info">
              <div class="eintrag-titel">${datumSchoen(a.datum)} ${ergebnis}</div>
              <div class="eintrag-details">Ellbogen ${technikWertText(a.werte.ellbogen, '°')} · Knie ${technikWertText(a.werte.knie, '°')} · Streckung ${technikWertText(a.werte.streckung, '°')}</div>
            </div>
          </summary>
          <div class="eintrag-mehr">
            ${technikZeilenHtml(a.werte)}
            <button type="button" class="knopf-loeschen" data-video-loeschen="${a.id}">Analyse löschen</button>
          </div>
        </details>
      </li>`;
  }).join('') + '</ul>';

  container.innerHTML = html;
}

function zeigeVideo() {
  zeigeVideoVerlauf();
}

function starteVideo() {
  videoHand = Speicher.laden().wurfhand || 'rechts';
  setzeUmschalter('video-hand', videoHand);
  richteUmschalterEin('video-hand', (wert) => {
    videoHand = wert;
    Speicher.aendern((d) => { d.wurfhand = wert; });
  });

  document.getElementById('video-datei').addEventListener('change', (ereignis) => {
    const datei = ereignis.target.files[0];
    ereignis.target.value = ''; // dasselbe Video kann nochmal gewählt werden
    if (datei) analysiereVideo(datei);
  });

  document.getElementById('video-speichern').addEventListener('click', (ereignis) => {
    const knopf = ereignis.target.closest('[data-treffer]');
    if (!knopf) return;
    const wert = knopf.dataset.treffer;
    speichereVideoAnalyse(wert === 'ja' ? true : wert === 'nein' ? false : null);
  });

  document.getElementById('video-verlauf').addEventListener('click', (ereignis) => {
    const knopf = ereignis.target.closest('[data-video-loeschen]');
    if (!knopf || !confirm('Diese Analyse löschen?')) return;
    Speicher.aendern((d) => { d.videoAnalysen = d.videoAnalysen.filter((a) => a.id !== knopf.dataset.videoLoeschen); });
    zeigeVideoVerlauf();
  });
}
