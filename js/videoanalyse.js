// =========================================================
// videoanalyse.js – Wurftechnik aus Körperpunkten berechnen.
//
// Diese Datei kennt KEIN Video und KEINE KI. Sie bekommt nur
// eine Liste von Bildern ("Frames") mit Körperpunkten und
// rechnet daraus Winkel und Zeiten aus. Die KI (MediaPipe)
// liefert die Punkte – das passiert in video.js.
//
// Ein Frame: { t: Sekunde im Video, p: Körperpunkte oder null }
// Körperpunkte: { schulter, ellbogen, hand, huefte, knie, knoechel, nase }
//   jeder Punkt = { x, y, v }  (Pixel; y wächst nach UNTEN; v = Sicherheit 0–1)
// =========================================================

// Nummern der Punkte im MediaPipe-Körpermodell (33 Punkte insgesamt)
const KOERPER_NUMMERN = {
  rechts: { schulter: 12, ellbogen: 14, hand: 16, huefte: 24, knie: 26, knoechel: 28 },
  links:  { schulter: 11, ellbogen: 13, hand: 15, huefte: 23, knie: 25, knoechel: 27 },
};

// Wandelt die 33 KI-Punkte (Werte 0–1) in unsere benannten Pixel-Punkte um
function koerperPunkte(landmarks, hand, breite, hoehe) {
  const nummern = KOERPER_NUMMERN[hand];
  const punkt = (i) => ({ x: landmarks[i].x * breite, y: landmarks[i].y * hoehe, v: landmarks[i].visibility ?? 1 });
  const p = { nase: punkt(0) };
  for (const name in nummern) p[name] = punkt(nummern[name]);
  // Ohne sichtbaren Wurfarm ist das Bild nutzlos
  if (p.schulter.v < 0.5 || p.ellbogen.v < 0.5 || p.hand.v < 0.5) return null;
  return p;
}

// Winkel am Punkt b (in Grad) zwischen den Linien b→a und b→c.
// Beispiel: winkel(Schulter, Ellbogen, Hand) = Ellbogenwinkel.
function winkel(a, b, c) {
  const w1 = Math.atan2(a.y - b.y, a.x - b.x);
  const w2 = Math.atan2(c.y - b.y, c.x - b.x);
  let grad = Math.abs((w1 - w2) * 180 / Math.PI);
  if (grad > 180) grad = 360 - grad;
  return grad;
}

function median(zahlen) {
  if (zahlen.length === 0) return null;
  const s = [...zahlen].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

// Hauptfunktion: findet die wichtigen Momente eines Wurfs und misst sie.
function analysiereWurf(frames) {
  const gueltig = frames.filter((f) => f.p);
  if (gueltig.length < 8) return { fehler: 'keine-person' };

  // Körpergröße im Bild (Nase bis Knöchel) – damit "nah" und "fern" vergleichbar wird
  const groesse = median(gueltig.map((f) => f.p.knoechel.y - f.p.nase.y)) || 300;

  // 1) ABWURF: der Moment, in dem die Wurfhand (fast) am höchsten ist
  const hoechsteHand = Math.min(...gueltig.map((f) => f.p.hand.y));
  const abwurfIndex = gueltig.findIndex((f) =>
    f.p.hand.y <= hoechsteHand + 0.03 * groesse && f.p.hand.y < f.p.schulter.y);
  if (abwurfIndex < 0 || gueltig[abwurfIndex].p.hand.y > gueltig[abwurfIndex].p.nase.y) {
    return { fehler: 'kein-wurf' }; // Hand kam nie über den Kopf
  }
  const abwurf = gueltig[abwurfIndex];

  // Bilder kurz vor dem Abwurf
  const davor = (sekunden) => gueltig.filter((f) => f.t <= abwurf.t && f.t >= abwurf.t - sekunden);

  // 2) LADEPOSITION ("Set Point"): kleinster Ellbogenwinkel kurz vor dem Abwurf,
  //    während die Hand schon über der Schulter ist. Wir gehen vom Abwurf
  //    rückwärts, solange die Hand oben bleibt (also nur die eine Wurfbewegung).
  let kandidaten = [];
  for (let i = abwurfIndex; i >= 0 && abwurf.t - gueltig[i].t <= 1.0; i--) {
    if (gueltig[i].p.hand.y >= gueltig[i].p.schulter.y) break;
    kandidaten.push(gueltig[i]);
  }
  if (kandidaten.length === 0) kandidaten = davor(1.0);
  const ellbogenWinkel = (f) => winkel(f.p.schulter, f.p.ellbogen, f.p.hand);
  const setzpunkt = kandidaten.reduce((best, f) => (ellbogenWinkel(f) < ellbogenWinkel(best) ? f : best));

  // 3) KNIE: tiefste Beugung in den 1,5 Sekunden vor dem Abwurf
  const knieWinkel = (f) => winkel(f.p.huefte, f.p.knie, f.p.knoechel);
  const knieBilder = davor(1.5).filter((f) => f.p.knie.v >= 0.5 && f.p.knoechel.v >= 0.5);
  const knie = knieBilder.length >= 3
    ? knieBilder.reduce((best, f) => (knieWinkel(f) < knieWinkel(best) ? f : best))
    : null;

  // 4) STRECKUNG: wie gerade der Arm beim Abwurf ist (größter Winkel kurz danach)
  const kurzDanach = gueltig.filter((f) => f.t >= abwurf.t && f.t <= abwurf.t + 0.15);
  const gestreckt = kurzDanach.reduce((best, f) => (ellbogenWinkel(f) > ellbogenWinkel(best) ? f : best));
  const streckung = ellbogenWinkel(gestreckt);

  // 5) FOLLOW-THROUGH: wie lange die Hand nach dem Abwurf über dem Kopf bleibt
  let ende = abwurf.t;
  for (let i = abwurfIndex; i < gueltig.length; i++) {
    if (gueltig[i].p.hand.y >= gueltig[i].p.nase.y) break;
    ende = gueltig[i].t;
  }

  return {
    setzpunkt: { t: setzpunkt.t, p: setzpunkt.p },
    abwurf: { t: gestreckt.t, p: gestreckt.p }, // fürs Bild: Arm ganz gestreckt
    werte: {
      ellbogen: Math.round(ellbogenWinkel(setzpunkt)),
      knie: knie ? Math.round(knieWinkel(knie)) : null,
      streckung: Math.round(streckung),
      followThrough: Math.round((ende - abwurf.t) * 100) / 100,
      rhythmus: knie ? Math.round((abwurf.t - knie.t) * 100) / 100 : null,
    },
  };
}

// ---------- Bewertung: Was ist gut, was nicht? ----------
// Richtwerte für einen sauberen Sprungwurf (seitlich gefilmt).
// "bewerte" gibt [Status, Tipp] zurück. Status: 'gut' | 'mittel' | 'schwach'
const TECHNIK_WERTE = [
  {
    id: 'ellbogen', name: 'Ellbogen in der Ladeposition', einheit: '°', ideal: '80–100°',
    bewerte(w) {
      if (w >= 80 && w <= 100) return ['gut', 'Schöner rechter Winkel – genau so.'];
      const status = w >= 65 && w <= 115 ? 'mittel' : 'schwach';
      return [status, w > 100
        ? 'Arm zu offen. Ball etwas tiefer laden, Ellbogen unter den Ball.'
        : 'Arm zu stark angewinkelt. Ball nicht so weit hinter den Kopf nehmen.'];
    },
  },
  {
    id: 'knie', name: 'Kniebeugung', einheit: '°', ideal: '110–145°',
    bewerte(w) {
      if (w >= 110 && w <= 145) return ['gut', 'Gute Kraft aus den Beinen.'];
      const status = w >= 95 && w <= 160 ? 'mittel' : 'schwach';
      return [status, w > 145
        ? 'Mehr in die Knie gehen – die Kraft für den Wurf kommt aus den Beinen.'
        : 'Sehr tief. Das kostet Zeit; etwas weniger beugen.'];
    },
  },
  {
    id: 'streckung', name: 'Armstreckung beim Abwurf', einheit: '°', ideal: 'über 160°',
    bewerte(w) {
      if (w >= 160) return ['gut', 'Arm voll durchgestreckt.'];
      return [w >= 145 ? 'mittel' : 'schwach', 'Arm ganz durchstrecken – zum Korb hoch „ausschießen“.'];
    },
  },
  {
    id: 'followThrough', name: 'Follow-through halten', einheit: ' s', ideal: 'mind. 0,5 s',
    bewerte(w) {
      if (w >= 0.5) return ['gut', 'Hand bleibt oben – sehr gut.'];
      return [w >= 0.25 ? 'mittel' : 'schwach', 'Hand nach dem Abwurf länger oben lassen („Hand in den Korb“), bis der Ball ankommt.'];
    },
  },
  {
    id: 'rhythmus', name: 'Rhythmus (Knie → Abwurf)', einheit: ' s', ideal: 'unter 0,7 s',
    bewerte(w) {
      if (w <= 0.7) return ['gut', 'Flüssige Bewegung aus einem Guss.'];
      return [w <= 1.0 ? 'mittel' : 'schwach', 'Flüssiger werfen: aus den Beinen direkt in den Wurf, ohne Pause oben.'];
    },
  },
];

// Zahl hübsch mit Komma: 0.5 -> "0,5"
function technikWertText(wert, einheit) {
  if (wert === null || wert === undefined) return '–';
  return String(wert).replace('.', ',') + einheit;
}

// Durchschnitt und Streuung (Standardabweichung) – für "Wie konstant bist du?"
function durchschnitt(zahlen) {
  return zahlen.length ? zahlen.reduce((s, z) => s + z, 0) / zahlen.length : null;
}

function streuung(zahlen) {
  if (zahlen.length < 2) return null;
  const mittel = durchschnitt(zahlen);
  return Math.sqrt(durchschnitt(zahlen.map((z) => (z - mittel) ** 2)));
}
