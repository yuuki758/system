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

function wurfartName(artId) {
  if (artId === 'gesamt') return 'Gesamt';
  const art = WURFARTEN.find((a) => a.id === artId);
  return art ? art.name : artId;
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

// Treffer/Versuche/Quote eines Eintrags für eine Wurfart oder 'gesamt'
function werteVonEintrag(eintrag, artId) {
  const w = artId === 'gesamt'
    ? summiereWuerfe(eintrag.wuerfe)
    : (eintrag.wuerfe[artId] || { treffer: 0, versuche: 0 });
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
