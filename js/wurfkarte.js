// =========================================================
// wurfkarte.js – Funktion 3: das Spielfeld.
//
// Das Feld ist ein SVG-Bild mit eigenem Koordinatensystem:
// 500 breit, 470 hoch (= halbes FIBA-Feld, 1 Meter ≈ 33,3 Einheiten).
// Oben ist die Grundlinie mit dem Korb.
//
// Jeder Wurf wird gespeichert als { x, y, treffer, art, zone }.
// Eine spätere Video-Auswertung kann genau dieses Format liefern.
// =========================================================

const FELD = {
  breite: 500,
  hoehe: 470,
  korbX: 250,
  korbY: 52.5,        // 1,575 m von der Grundlinie
  dreierRadius: 225,  // 6,75 m
  eckeX: 30,          // in den Ecken ist die Dreierlinie gerade (0,9 m vom Rand)
  eckeY: 100,
  freiwurfY: 193,     // Freiwurflinie (5,8 m von der Grundlinie)
  freiwurfLinks: 168, // so breit wie die Zone
  freiwurfRechts: 332,
  freiwurfToleranz: 20, // so weit daneben darf man tippen (Finger sind ungenau)
};

// Liegt der Tipp auf der Freiwurflinie?
function istFreiwurflinie(x, y) {
  return Math.abs(y - FELD.freiwurfY) <= FELD.freiwurfToleranz &&
    x >= FELD.freiwurfLinks - 10 && x <= FELD.freiwurfRechts + 10;
}

function abstandZumKorb(x, y) {
  return Math.hypot(x - FELD.korbX, y - FELD.korbY);
}

// Winkel vom Korb aus: 0° = gerade vor dem Korb, minus = links, plus = rechts
function winkelZumKorb(x, y) {
  return (Math.atan2(x - FELD.korbX, y - FELD.korbY) * 180) / Math.PI;
}

// Welche Wurfart ist an dieser Stelle?
function artFuerPosition(x, y) {
  // Die Wurfkarte kennt nur Freiwurf, Mitteldistanz und Dreier.
  // Korbleger werden unten bei den Zählern eingetragen.
  if (istFreiwurflinie(x, y)) return 'freiwurf';
  const inEcke = y <= FELD.eckeY && (x < FELD.eckeX || x > FELD.breite - FELD.eckeX);
  if (inEcke || abstandZumKorb(x, y) > FELD.dreierRadius) return 'dreier';
  return 'mitteldistanz';
}

// Zonen für die farbige Auswertung (x/y = wo die Zahl angezeigt wird)
const ZONEN = [
  { id: 'fw',     name: 'Freiwurf',            gruppe: 'freiwurf', x: 250, y: 140 },
  { id: 'md-l2',  name: 'Grundlinie links',    gruppe: 'mitte',  x: 112, y: 92 },
  { id: 'md-l1',  name: '45° links',           gruppe: 'mitte',  x: 150, y: 175 },
  { id: 'md-m',   name: 'Mitte (Mitteldistanz)', gruppe: 'mitte', x: 250, y: 228 },
  { id: 'md-r1',  name: '45° rechts',          gruppe: 'mitte',  x: 350, y: 175 },
  { id: 'md-r2',  name: 'Grundlinie rechts',   gruppe: 'mitte',  x: 388, y: 92 },
  { id: 'd-l2',   name: 'Ecke links (3P)',     gruppe: 'dreier', x: 40,  y: 150 },
  { id: 'd-l1',   name: 'Flügel links (3P)',   gruppe: 'dreier', x: 80,  y: 300 },
  { id: 'd-m',    name: 'Mitte (3P)',          gruppe: 'dreier', x: 250, y: 345 },
  { id: 'd-r1',   name: 'Flügel rechts (3P)',  gruppe: 'dreier', x: 420, y: 300 },
  { id: 'd-r2',   name: 'Ecke rechts (3P)',    gruppe: 'dreier', x: 460, y: 150 },
];

// Ab welcher Quote eine Zone "stark" (gut) oder "okay" (mittel) ist –
// je weiter weg, desto niedriger die Grenze.
const ZONEN_GRENZEN = {
  freiwurf: { gut: 75, mittel: 60 },
  mitte:  { gut: 45, mittel: 35 },
  dreier: { gut: 38, mittel: 28 },
};

function zoneFuer(x, y) {
  const art = artFuerPosition(x, y);
  if (art === 'freiwurf') return 'fw';
  const w = winkelZumKorb(x, y);
  let seite = 'm';
  if (w < -55) seite = 'l2';
  else if (w < -18) seite = 'l1';
  else if (w > 55) seite = 'r2';
  else if (w > 18) seite = 'r1';
  return (art === 'dreier' ? 'd-' : 'md-') + seite;
}

// Zählt alle Kartenwürfe mehrerer Einträge pro Zone
function summiereZonen(eintraege) {
  const zonen = {};
  for (const z of ZONEN) zonen[z.id] = { treffer: 0, versuche: 0 };
  for (const e of eintraege) {
    for (const wurf of e.wurfkarte || []) {
      if (!zonen[wurf.zone]) continue;
      zonen[wurf.zone].versuche++;
      if (wurf.treffer) zonen[wurf.zone].treffer++;
    }
  }
  return zonen;
}

function zonenBewertung(zone, quote) {
  if (quote === null) return 'leer';
  const grenze = ZONEN_GRENZEN[zone.gruppe];
  if (quote >= grenze.gut) return 'gut';
  if (quote >= grenze.mittel) return 'mittel';
  return 'schwach';
}

// ---------- Zusammenfassung in Worten ----------
// Gibt eine Liste kurzer Sätze zurück, z. B.
// "Am meisten wirfst du von: 45° rechts (12 Würfe, 58 %) …"
// Wird in der Statistik angezeigt UND im Text für Claude benutzt.
function beschreibeWurfkarte(eintraege) {
  const wuerfe = eintraege.flatMap((e) => e.wurfkarte || []);
  if (wuerfe.length === 0) return [];

  const zonen = summiereZonen(eintraege);
  const prozent = (t, v) => Math.round((t / v) * 100) + ' %';
  const treffer = wuerfe.filter((w) => w.treffer).length;
  const saetze = [];

  saetze.push(`${wuerfe.length} Würfe auf der Wurfkarte: ${treffer} Treffer, ${wuerfe.length - treffer} Fehlwürfe (${prozent(treffer, wuerfe.length)}).`);

  // Verteilung nach Entfernung
  const anteil = (art) => wuerfe.filter((w) => w.art === art).length;
  const fw = anteil('freiwurf');
  saetze.push(`Verteilung: ${prozent(fw, wuerfe.length)} Freiwürfe, ${prozent(anteil('mitteldistanz'), wuerfe.length)} Mitteldistanz, ${prozent(anteil('dreier'), wuerfe.length)} Dreier.`);

  // Die 3 Zonen mit den meisten Würfen
  const mitWuerfen = ZONEN
    .map((z) => ({ ...z, ...zonen[z.id] }))
    .filter((z) => z.versuche > 0);
  const haeufigste = [...mitWuerfen].sort((a, b) => b.versuche - a.versuche).slice(0, 3);
  saetze.push('Am meisten wirfst du von: ' +
    haeufigste.map((z) => `${z.name} (${z.treffer}/${z.versuche}, ${prozent(z.treffer, z.versuche)})`).join(', ') + '.');

  // Stärkste und schwächste Zone (erst ab 3 Würfen aussagekräftig)
  const genug = mitWuerfen.filter((z) => z.versuche >= 3);
  if (genug.length >= 2) {
    const q = (z) => z.treffer / z.versuche;
    const beste = genug.reduce((a, b) => (q(b) > q(a) ? b : a));
    const schlechteste = genug.reduce((a, b) => (q(b) < q(a) ? b : a));
    saetze.push(`Stärkste Zone: ${beste.name} (${prozent(beste.treffer, beste.versuche)}). Schwächste Zone: ${schlechteste.name} (${prozent(schlechteste.treffer, schlechteste.versuche)}).`);
  }

  // Links gegen rechts (vom Korb aus gesehen)
  const seite = (f) => wuerfe.filter((w) => f(winkelZumKorb(w.x, w.y)) && w.zone !== 'fw');
  const links = seite((w) => w < -18);
  const rechts = seite((w) => w > 18);
  if (links.length >= 3 && rechts.length >= 3) {
    const t = (liste) => liste.filter((w) => w.treffer).length;
    saetze.push(`Links triffst du ${prozent(t(links), links.length)} (${t(links)}/${links.length}), rechts ${prozent(t(rechts), rechts.length)} (${t(rechts)}/${rechts.length}).`);
  }

  // Zonen, in denen du (fast) nie wirfst
  const nie = ZONEN.filter((z) => zonen[z.id].versuche === 0).map((z) => z.name);
  if (nie.length > 0 && nie.length < ZONEN.length) {
    saetze.push(`Noch keine Würfe aus: ${nie.join(', ')}.`);
  }
  return saetze;
}

// ---------- Zeichnen ----------

// Gibt das Spielfeld als SVG-Text zurück. "inhalt" wird obendrauf gezeichnet.
function spielfeldSvg(id, inhalt = '') {
  return `
    <svg id="${id}" class="spielfeld" viewBox="0 0 ${FELD.breite} ${FELD.hoehe}" role="img" aria-label="Spielfeld">
      <rect x="0" y="0" width="500" height="470" class="feld-boden"/>
      <g class="feld-linien">
        <rect x="1" y="1" width="498" height="468"/>
        <rect x="168" y="1" width="164" height="192" class="feld-zone"/>
        <circle cx="250" cy="193" r="60"/>
        <path d="M 30 1 L 30 100 A 225 225 0 0 0 470 100 L 470 1"/>
        <path d="M 208 52.5 A 42 42 0 0 0 292 52.5"/>
        <path d="M 190 469 A 60 60 0 0 1 310 469"/>
        <line x1="220" y1="40" x2="280" y2="40"/>
      </g>
      <line x1="168" y1="193" x2="332" y2="193" class="feld-freiwurf"/>
      <circle cx="250" cy="52.5" r="8" class="feld-korb"/>
      <g id="${id}-inhalt">${inhalt}</g>
    </svg>`;
}

// Ein Treffer = ausgefüllter Kreis, ein Fehlwurf = X
// groesse < 1 macht die Markierung kleiner (bei sehr vielen Würfen)
function wurfMarkierung(wurf, groesse = 1) {
  if (wurf.treffer) {
    return `<circle cx="${wurf.x}" cy="${wurf.y}" r="${9 * groesse}" class="markierung-treffer"/>`;
  }
  const d = 7 * groesse;
  return `<path d="M ${wurf.x - d} ${wurf.y - d} L ${wurf.x + d} ${wurf.y + d} M ${wurf.x + d} ${wurf.y - d} L ${wurf.x - d} ${wurf.y + d}" class="markierung-fehl"/>`;
}

// Farbige Kreise mit Quote für jede Zone
function zonenBlasen(zonenSummen) {
  return ZONEN.map((zone) => {
    const s = zonenSummen[zone.id];
    const quote = berechneQuote(s.treffer, s.versuche);
    const bewertung = zonenBewertung(zone, quote);
    return `
      <g class="zone zone-${bewertung}">
        <title>${zone.name}: ${s.treffer}/${s.versuche}</title>
        <circle cx="${zone.x}" cy="${zone.y}" r="27"/>
        <text x="${zone.x}" y="${zone.y + 2}" class="zone-quote">${quote === null ? '–' : Math.round(quote) + '%'}</text>
        <text x="${zone.x}" y="${zone.y + 16}" class="zone-anzahl">${s.versuche ? s.treffer + '/' + s.versuche : ''}</text>
      </g>`;
  }).join('');
}

// Rechnet einen Fingertipp (Bildschirm-Pixel) in Feld-Koordinaten um
function feldPunktAusTipp(svg, ereignis) {
  const punkt = svg.createSVGPoint();
  punkt.x = ereignis.clientX;
  punkt.y = ereignis.clientY;
  return punkt.matrixTransform(svg.getScreenCTM().inverse());
}
