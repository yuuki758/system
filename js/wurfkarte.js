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
  korbNah: 70,        // bis ca. 2 m = Korbleger
};

function abstandZumKorb(x, y) {
  return Math.hypot(x - FELD.korbX, y - FELD.korbY);
}

// Winkel vom Korb aus: 0° = gerade vor dem Korb, minus = links, plus = rechts
function winkelZumKorb(x, y) {
  return (Math.atan2(x - FELD.korbX, y - FELD.korbY) * 180) / Math.PI;
}

// Welche Wurfart ist an dieser Stelle?
function artFuerPosition(x, y) {
  const inEcke = y <= FELD.eckeY && (x < FELD.eckeX || x > FELD.breite - FELD.eckeX);
  if (inEcke || abstandZumKorb(x, y) > FELD.dreierRadius) return 'dreier';
  if (abstandZumKorb(x, y) < FELD.korbNah) return 'korbleger';
  return 'mitteldistanz';
}

// Zonen für die farbige Auswertung (x/y = wo die Zahl angezeigt wird)
const ZONEN = [
  { id: 'korb',   name: 'Am Korb',             gruppe: 'korb',   x: 250, y: 100 },
  { id: 'md-l2',  name: 'Grundlinie links',    gruppe: 'mitte',  x: 112, y: 92 },
  { id: 'md-l1',  name: '45° links',           gruppe: 'mitte',  x: 150, y: 175 },
  { id: 'md-m',   name: 'Freiwurflinie',       gruppe: 'mitte',  x: 250, y: 215 },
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
  korb:   { gut: 60, mittel: 45 },
  mitte:  { gut: 45, mittel: 35 },
  dreier: { gut: 38, mittel: 28 },
};

function zoneFuer(x, y) {
  const art = artFuerPosition(x, y);
  if (art === 'korbleger') return 'korb';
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
      <circle cx="250" cy="52.5" r="8" class="feld-korb"/>
      <g id="${id}-inhalt">${inhalt}</g>
    </svg>`;
}

// Ein Treffer = ausgefüllter Kreis, ein Fehlwurf = X
function wurfMarkierung(wurf) {
  if (wurf.treffer) {
    return `<circle cx="${wurf.x}" cy="${wurf.y}" r="9" class="markierung-treffer"/>`;
  }
  const d = 7;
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
