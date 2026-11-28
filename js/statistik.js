// =========================================================
// statistik.js – reine Rechenfunktionen.
//
// Kein HTML, kein Speicher: Zahlen rein, Zahlen raus.
// So kann später jede Quelle (Handeingabe, Video-Auswertung)
// dieselben Rechnungen benutzen.
// =========================================================

// Alle Wurfarten an einer Stelle. Neue Wurfart? Hier ergänzen –
// Formular, Statistik und Ziele bauen sich automatisch daraus.
const WURFARTEN = [
  { id: 'freiwurf',      name: 'Freiwurf',      kurz: 'FW', punkte: 1 },
  { id: 'korbleger',     name: 'Korbleger',     kurz: 'KL', punkte: 2 },
  { id: 'mitteldistanz', name: 'Mitteldistanz', kurz: 'MD', punkte: 2 },
  { id: 'dreier',        name: 'Dreier',        kurz: '3P', punkte: 3 },
];

// Tagesform: drei Werte von 1 (schlecht) bis 5 (top)
const TAGESFORM_WERTE = [
  { id: 'schlaf',   name: 'Schlaf' },
  { id: 'energie',  name: 'Energie' },
  { id: 'stimmung', name: 'Stimmung' },
];

// Unterkategorien. Die Hauptart ist immer die SUMME ihrer Unterarten.
// Gespeichert wird das so:
//   wuerfe.korbleger = { treffer: 5, versuche: 8,
//     teile: { rechts: {treffer: 3, versuche: 4}, links: {...}, ... } }
// Ältere Einträge haben kein "teile" – sie zählen dann nur bei der Hauptart.
const UNTERARTEN = {
  korbleger: [
    { id: 'rechts',         name: 'Rechts' },
    { id: 'links',          name: 'Links' },
    { id: 'reverse-rechts', name: 'Reverse rechts' },
    { id: 'reverse-links',  name: 'Reverse links' },
  ],
  mitteldistanz: [
    { id: 'stand',    name: 'Aus dem Stand' },
    { id: 'bewegung', name: 'Aus der Bewegung' },
  ],
  dreier: [
    { id: 'stand',    name: 'Aus dem Stand' },
    { id: 'bewegung', name: 'Aus der Bewegung' },
  ],
};

// Eine Unterart wird mit "art:teil" angesprochen, z. B. "korbleger:reverse-links"
function teileSchluessel(schluessel) {
  const [art, teil] = schluessel.split(':');
  return { art, teil: teil || null };
}

// "korbleger:reverse-links" -> "Korbleger Reverse links"
function wurfartName(schluessel) {
  if (schluessel === 'gesamt') return 'Gesamt';
  const { art: artId, teil } = teileSchluessel(schluessel);
  const art = WURFARTEN.find((a) => a.id === artId);
  let name = art ? art.name : artId;
  if (teil) {
    const u = (UNTERARTEN[artId] || []).find((x) => x.id === teil);
    if (u) name += ' ' + u.name.replace('Aus dem', 'aus dem').replace('Aus der', 'aus der');
  }
  return name;
}

// Alle Unterarten mehrerer Einträge zusammenzählen
// -> { korbleger: { rechts: {treffer, versuche}, ... }, mitteldistanz: {...}, dreier: {...} }
function summiereUnterarten(eintraege) {
  const summe = {};
  for (const artId in UNTERARTEN) {
    summe[artId] = {};
    for (const u of UNTERARTEN[artId]) summe[artId][u.id] = { treffer: 0, versuche: 0 };
  }
  for (const e of eintraege) {
    for (const artId in UNTERARTEN) {
      const teile = e.wuerfe[artId] && e.wuerfe[artId].teile;
      if (!teile) continue;
      for (const u of UNTERARTEN[artId]) {
        if (!teile[u.id]) continue;
        summe[artId][u.id].treffer += teile[u.id].treffer;
        summe[artId][u.id].versuche += teile[u.id].versuche;
      }
    }
  }
  return summe;
}

// Quote in Prozent. Ohne Versuche gibt es keine Quote -> null.
function berechneQuote(treffer, versuche) {
  if (versuche === 0) return null;
  return (treffer / versuche) * 100;
}

// Alle Wurfarten EINES Eintrags zusammenzählen.
function summiereWuerfe(wuerfe) {
  let treffer = 0;
  let versuche = 0;
  for (const art of WURFARTEN) {
    const w = wuerfe[art.id];
    if (w) {
      treffer += w.treffer;
      versuche += w.versuche;
    }
  }
  return { treffer, versuche };
}

// Punkte aus den Treffern: Freiwurf 1, Korbleger/Mitteldistanz 2, Dreier 3
function punkteAusWuerfen(wuerfe) {
  let punkte = 0;
  for (const art of WURFARTEN) {
    if (wuerfe[art.id]) punkte += wuerfe[art.id].treffer * art.punkte;
  }
  return punkte;
}

// VIELE Einträge zusammenzählen – gesamt und pro Wurfart.
function summiereEintraege(eintraege) {
  const proArt = {};
  for (const art of WURFARTEN) proArt[art.id] = { treffer: 0, versuche: 0 };

  for (const eintrag of eintraege) {
    for (const art of WURFARTEN) {
      const w = eintrag.wuerfe[art.id];
      if (w) {
        proArt[art.id].treffer += w.treffer;
        proArt[art.id].versuche += w.versuche;
      }
    }
  }
  return { gesamt: summiereWuerfe(proArt), proArt };
}

// Treffer/Versuche/Quote eines Eintrags für 'gesamt', eine Wurfart
// oder eine Unterart ("korbleger:links")
function werteVonEintrag(eintrag, schluessel) {
  const leer = { treffer: 0, versuche: 0 };
  const { art, teil } = teileSchluessel(schluessel);
  let w;
  if (schluessel === 'gesamt') w = summiereWuerfe(eintrag.wuerfe);
  else if (teil) w = (eintrag.wuerfe[art] && eintrag.wuerfe[art].teile && eintrag.wuerfe[art].teile[teil]) || leer;
  else w = eintrag.wuerfe[art] || leer;
  return { treffer: w.treffer, versuche: w.versuche, quote: berechneQuote(w.treffer, w.versuche) };
}

// Gemeinsame Quote mehrerer Einträge (gewichtet nach Würfen)
function quoteVonEintraegen(eintraege, artId) {
  let treffer = 0;
  let versuche = 0;
  for (const e of eintraege) {
    const w = werteVonEintrag(e, artId);
    treffer += w.treffer;
    versuche += w.versuche;
  }
  return berechneQuote(treffer, versuche);
}

// typ ist 'alle', 'training' oder 'spiel'
function filtereNachTyp(eintraege, typ) {
  if (typ === 'alle') return eintraege;
  return eintraege.filter((e) => e.typ === typ);
}

// Älteste zuerst. Kopie mit [...], damit das Original unverändert bleibt.
function sortiereChronologisch(eintraege) {
  return [...eintraege].sort((a, b) =>
    a.datum.localeCompare(b.datum) || a.erstelltAm.localeCompare(b.erstelltAm)
  );
}

// =========================================================
// Funktion 5: Form – sind die letzten 5 Einträge besser als davor?
// =========================================================
function berechneForm(eintraegeChrono, artId = 'gesamt') {
  const mitWuerfen = eintraegeChrono.filter((e) => werteVonEintrag(e, artId).versuche > 0);
  if (mitWuerfen.length < 2) return null;

  let neu, alt;
  if (mitWuerfen.length > 5) {
    neu = mitWuerfen.slice(-5);       // die letzten 5
    alt = mitWuerfen.slice(-10, -5);  // die 5 davor
  } else {
    // Noch wenig Daten: zweite Hälfte mit erster Hälfte vergleichen
    const mitte = Math.floor(mitWuerfen.length / 2);
    alt = mitWuerfen.slice(0, mitte);
    neu = mitWuerfen.slice(mitte);
  }

  const quoteNeu = quoteVonEintraegen(neu, artId);
  const quoteAlt = quoteVonEintraegen(alt, artId);
  const differenz = quoteNeu - quoteAlt;

  let richtung = 'gleich';
  if (differenz > 2) richtung = 'besser';
  if (differenz < -2) richtung = 'schlechter';

  return {
    richtung,
    differenz,
    quoteNeu,
    quoteAlt,
    verlauf: mitWuerfen.slice(-5).map((e) => werteVonEintrag(e, artId).quote),
  };
}

// =========================================================
// Funktion 4: Spielstatistik im Schnitt
// =========================================================
const SPIEL_WERTE = [
  { id: 'punkte',       name: 'Punkte' },
  { id: 'rebounds',     name: 'Rebounds' },
  { id: 'assists',      name: 'Assists' },
  { id: 'steals',       name: 'Steals' },
  { id: 'ballverluste', name: 'Ballverluste' },
  { id: 'fouls',        name: 'Fouls' },
  { id: 'minuten',      name: 'Minuten' },
];

function berechneSpielSchnitt(eintraege) {
  const spiele = eintraege.filter((e) => e.typ === 'spiel' && e.spiel);
  if (spiele.length === 0) return null;

  const schnitt = {};
  for (const wert of SPIEL_WERTE) {
    const summe = spiele.reduce((s, e) => s + (e.spiel[wert.id] || 0), 0);
    schnitt[wert.id] = summe / spiele.length;
  }

  let siege = 0;
  let niederlagen = 0;
  for (const e of spiele) {
    const erg = e.spiel.ergebnis;
    if (erg && erg.wir !== null && erg.gegner !== null) {
      if (erg.wir > erg.gegner) siege++;
      else if (erg.wir < erg.gegner) niederlagen++;
    }
  }
  return { anzahl: spiele.length, schnitt, siege, niederlagen };
}

// =========================================================
// Funktion 9: Serien und Rekorde
// =========================================================

// "2026-11-26" -> Tagesnummer (zum Rechnen mit Tagesabständen)
function tagesNummer(datumText) {
  const [j, m, t] = datumText.split('-').map(Number);
  return Math.round(Date.UTC(j, m - 1, t) / 86400000);
}

function berechneRekorde(eintraege, heuteText) {
  const rekorde = {
    trefferSerie: null,  // längste Trefferserie (aus der Wurfkarte)
    besteQuote: null,    // bester Eintrag ab 10 Würfen
    bestProArt: {},      // bester Eintrag je Wurfart ab 5 Versuchen
    bestesSpiel: null,   // meiste Punkte
    tageAktuell: 0,      // Tage in Folge bis heute
    tageRekord: 0,
  };

  for (const e of eintraege) {
    // Trefferserie: Würfe auf der Wurfkarte der Reihe nach durchgehen
    let serie = 0;
    for (const wurf of e.wurfkarte || []) {
      serie = wurf.treffer ? serie + 1 : 0;
      if (serie > 0 && (!rekorde.trefferSerie || serie > rekorde.trefferSerie.anzahl)) {
        rekorde.trefferSerie = { anzahl: serie, eintrag: e };
      }
    }

    const gesamt = werteVonEintrag(e, 'gesamt');
    if (gesamt.versuche >= 10 && (!rekorde.besteQuote || gesamt.quote > rekorde.besteQuote.quote)) {
      rekorde.besteQuote = { ...gesamt, eintrag: e };
    }

    for (const art of WURFARTEN) {
      const w = werteVonEintrag(e, art.id);
      const bisher = rekorde.bestProArt[art.id];
      if (w.versuche >= 5 && (!bisher || w.quote > bisher.quote)) {
        rekorde.bestProArt[art.id] = { ...w, eintrag: e };
      }
    }

    if (e.typ === 'spiel' && e.spiel) {
      if (!rekorde.bestesSpiel || e.spiel.punkte > rekorde.bestesSpiel.spiel.punkte) {
        rekorde.bestesSpiel = e;
      }
    }
  }

  // Tage in Folge: jedes Datum nur einmal, aufsteigend sortiert
  const tage = [...new Set(eintraege.map((e) => tagesNummer(e.datum)))].sort((a, b) => a - b);
  let lauf = 0;
  for (let i = 0; i < tage.length; i++) {
    lauf = i > 0 && tage[i] === tage[i - 1] + 1 ? lauf + 1 : 1;
    rekorde.tageRekord = Math.max(rekorde.tageRekord, lauf);
  }
  // Aktuelle Serie zählt nur, wenn der letzte Tag heute oder gestern war
  const heute = tagesNummer(heuteText);
  if (tage.length > 0 && heute - tage[tage.length - 1] <= 1) rekorde.tageAktuell = lauf;

  return rekorde;
}

// ---------- Fortschritt über lange Zeit (Diagramm) ----------

const ZEITRAEUME = [
  { id: 'monat',  name: '1 Monat',   tage: 30 },
  { id: 'quartal', name: '3 Monate', tage: 91 },
  { id: 'jahr',   name: '1 Jahr',    tage: 365 },
  { id: 'alles',  name: 'Alles',     tage: null },
];

const MONATE = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const MAX_PUNKTE = 40; // mehr Punkte passen nicht sinnvoll aufs Handy

// Montag der Woche eines Datums ("2026-11-26" -> "2026-11-23")
function wochenStart(datumText) {
  const d = new Date(datumText + 'T12:00:00');
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return datumAlsText(d);
}

// auswahl = 'gesamt', eine Wurfart-ID oder ein Tagesform-Wert ('schlaf' …)
// Gibt { punkte, gruppe } zurück. gruppe = 'eintrag' | 'woche' | 'monat':
// Bei vielen Einträgen fassen wir automatisch Wochen oder Monate zusammen.
function berechneFortschritt(eintraegeChrono, auswahl, zeitraumId, heuteText) {
  const zeitraum = ZEITRAEUME.find((z) => z.id === zeitraumId);
  const istTagesform = TAGESFORM_WERTE.some((w) => w.id === auswahl);
  const grenze = zeitraum.tage === null ? -Infinity : tagesNummer(heuteText) - zeitraum.tage;

  // 1) Einzelwerte pro Eintrag sammeln
  const werte = [];
  for (const e of eintraegeChrono) {
    if (tagesNummer(e.datum) < grenze) continue;
    if (istTagesform) {
      const wert = e.tagesform ? e.tagesform[auswahl] : null;
      if (wert !== null && wert !== undefined) werte.push({ datum: e.datum, typ: e.typ, summe: wert, anzahl: 1 });
    } else {
      const w = werteVonEintrag(e, auswahl);
      if (w.versuche > 0) werte.push({ datum: e.datum, typ: e.typ, treffer: w.treffer, versuche: w.versuche, anzahl: 1 });
    }
  }

  // 2) Zu viele Punkte? Dann nach Woche, notfalls nach Monat zusammenfassen
  let gruppe = 'eintrag';
  let gruppen = werte;
  for (const art of ['woche', 'monat']) {
    if (gruppen.length <= MAX_PUNKTE) break;
    gruppe = art;
    const schluessel = (datum) => (art === 'woche' ? wochenStart(datum) : datum.slice(0, 7) + '-01');
    const map = new Map();
    for (const w of werte) {
      const k = schluessel(w.datum);
      const g = map.get(k) || { datum: k, typ: w.typ, summe: 0, treffer: 0, versuche: 0, anzahl: 0 };
      if (g.typ !== w.typ) g.typ = 'misch';     // Training UND Spiel in dieser Gruppe
      g.summe += w.summe || 0;
      g.treffer += w.treffer || 0;
      g.versuche += w.versuche || 0;
      g.anzahl += w.anzahl;
      map.set(k, g);
    }
    gruppen = [...map.values()];
  }

  // 3) In Diagramm-Punkte umwandeln
  const punkte = gruppen.map((g) => {
    const [jahr, monat] = g.datum.split('-');
    const titel = gruppe === 'monat' ? `${MONATE[monat - 1]} ${jahr}`
      : gruppe === 'woche' ? `Woche ab ${datumSchoen(g.datum)}`
      : datumSchoen(g.datum);
    const kurz = gruppe === 'monat' ? `${MONATE[monat - 1]} ${jahr.slice(2)}` : datumKurz(g.datum);
    if (istTagesform) {
      const schnitt = g.summe / g.anzahl;
      return { datum: g.datum, typ: g.typ, wert: schnitt, titel, kurz,
        text: g.anzahl > 1 ? `Ø ${schnitt.toFixed(1).replace('.', ',')} aus ${g.anzahl} Einträgen` : `${schnitt} von 5` };
    }
    return { datum: g.datum, typ: g.typ, wert: (g.treffer / g.versuche) * 100, titel, kurz,
      text: `${Math.round((g.treffer / g.versuche) * 100)} % (${g.treffer}/${g.versuche})` };
  });

  return { punkte, gruppe, istTagesform };
}
