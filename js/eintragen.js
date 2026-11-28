// =========================================================
// eintragen.js – die Ansicht "Eintragen"
// Funktionen 1 (Würfe), 3 (Wurfkarte), 4 (Spiel), 10 (Tagesform), 11 (Notiz)
// =========================================================

let gewaehlterTyp = 'training';   // 'training' oder 'spiel'
let kartenWuerfe = [];            // Würfe auf der Wurfkarte, in Tipp-Reihenfolge
let kartenModusTreffer = true;    // true = nächster Tipp ist ein Treffer
let punkteManuell = false;        // hat der Nutzer die Punkte selbst geändert?
// Welche Unterart bekommt ein Tipp auf die Wurfkarte?
const kartenUnterart = { korbleger: 'rechts', wurf: 'stand' }; // wurf = Mitteldistanz + Dreier
const tagesform = { schlaf: null, energie: null, stimmung: null };

// TAGESFORM_WERTE steht in statistik.js (wird auch fürs Diagramm gebraucht)

// ---------- Aufbau ----------

// ID-Teil eines Zählers: "freiwurf" oder "korbleger-reverse-links"
function zaehlerSchluessel(artId, teilId) {
  return teilId ? `${artId}-${teilId}` : artId;
}

// Kleiner Zähler (für Unterarten, zwei passen nebeneinander)
function miniZaehlerHtml(schluessel, feld) {
  const id = `${feld}-${schluessel}`;
  const name = feld === 'treffer' ? 'Treffer' : 'Versuche';
  return `
    <div class="mini-zaehler">
      <span class="mini-label">${name}</span>
      <div class="mini-reihe">
        <button type="button" class="zaehler-knopf" data-ziel="${id}" data-schritt="-1" aria-label="${name} weniger">−</button>
        <input type="number" inputmode="numeric" min="0" value="0" class="zaehler-wert" id="${id}" data-art="${schluessel}" data-feld="${feld}" aria-label="${name}">
        <button type="button" class="zaehler-knopf plus" data-ziel="${id}" data-schritt="1" aria-label="${name} mehr">+</button>
      </div>
    </div>`;
}

function baueEintragsFormular() {
  // Zähler pro Wurfart. Hat eine Art Unterarten, gibt es pro Unterart ein Paar Zähler.
  document.getElementById('wurfart-karten').innerHTML = WURFARTEN.map((art) => {
    const unterarten = UNTERARTEN[art.id];
    const inhalt = unterarten
      ? unterarten.map((u) => {
        const s = zaehlerSchluessel(art.id, u.id);
        return `
          <div class="unterart">
            <div class="unterart-kopf"><span>${u.name}</span><span id="quote-${s}">–</span></div>
            <div class="mini-zaehler-paar">${miniZaehlerHtml(s, 'treffer')}${miniZaehlerHtml(s, 'versuche')}</div>
          </div>`;
      }).join('')
      : zaehlerHtml('treffer-' + art.id, 'Treffer', `data-art="${art.id}" data-feld="treffer"`) +
        zaehlerHtml('versuche-' + art.id, 'Versuche', `data-art="${art.id}" data-feld="versuche"`);
    return `
      <div class="karte">
        <div class="karten-kopf">
          <h3>${art.name}<span class="wurfart-punkte">${art.punkte} P</span></h3>
          <span class="wurfart-quote" id="quote-${art.id}">–</span>
        </div>
        ${inhalt}
      </div>`;
  }).join('');

  // Auswahl für Würfe auf der Wurfkarte
  const chips = (liste, aktiv) => liste.map((u) =>
    `<button type="button" class="chip ${u.id === aktiv ? 'aktiv' : ''}" data-wert="${u.id}">${u.name.replace('Aus dem ', '').replace('Aus der ', '')}</button>`).join('');
  document.getElementById('karte-korbleger').innerHTML = chips(UNTERARTEN.korbleger, kartenUnterart.korbleger);
  document.getElementById('karte-bewegung').innerHTML = chips(UNTERARTEN.mitteldistanz, kartenUnterart.wurf);

  // Zähler für die Spielstatistik
  document.getElementById('spiel-zaehler').innerHTML =
    SPIEL_WERTE.map((w) => zaehlerHtml('spiel-' + w.id, w.name)).join('');

  // Tagesform: je Zeile 5 Knöpfe
  document.getElementById('tagesform-zeilen').innerHTML = TAGESFORM_WERTE.map((w) => `
    <div class="bewertung">
      <span class="zaehler-label">${w.name}</span>
      <div class="bewertung-knoepfe" data-form="${w.id}">
        ${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-zahl="${n}">${n}</button>`).join('')}
      </div>
    </div>`).join('');

  // Spielfeld
  document.getElementById('wurfkarte-eingabe').innerHTML = spielfeldSvg('wurfkarte-svg');
}

// ---------- Zähler ----------

// Regel: Treffer dürfen nie mehr sein als Versuche
function pruefeTrefferRegel(artId, geaendert) {
  let treffer = leseZahl('treffer-' + artId);
  let versuche = leseZahl('versuche-' + artId);
  if (treffer > versuche) {
    if (geaendert === 'treffer') versuche = treffer; // Versuche mitziehen
    else treffer = versuche;                          // Treffer kürzen
  }
  document.getElementById('treffer-' + artId).value = treffer;
  document.getElementById('versuche-' + artId).value = versuche;
}

function nachZaehlerAenderung(feld) {
  if (feld.dataset.art) pruefeTrefferRegel(feld.dataset.art, feld.dataset.feld);
  if (feld.id === 'spiel-punkte') punkteManuell = true;
  aktualisiereVorschau();
}

function leseFormularWuerfe() {
  const wuerfe = {};
  for (const art of WURFARTEN) {
    const unterarten = UNTERARTEN[art.id];
    if (!unterarten) {
      wuerfe[art.id] = {
        treffer: leseZahl('treffer-' + art.id),
        versuche: leseZahl('versuche-' + art.id),
      };
      continue;
    }
    // Hauptart = Summe aller Unterarten
    const w = { treffer: 0, versuche: 0, teile: {} };
    for (const u of unterarten) {
      const s = zaehlerSchluessel(art.id, u.id);
      const teil = { treffer: leseZahl('treffer-' + s), versuche: leseZahl('versuche-' + s) };
      w.teile[u.id] = teil;
      w.treffer += teil.treffer;
      w.versuche += teil.versuche;
    }
    wuerfe[art.id] = w;
  }
  return wuerfe;
}

// Quoten live anzeigen (+ Punkte automatisch, solange nicht selbst geändert)
function aktualisiereVorschau() {
  const wuerfe = leseFormularWuerfe();
  for (const art of WURFARTEN) {
    const w = wuerfe[art.id];
    document.getElementById('quote-' + art.id).textContent = quoteText(berechneQuote(w.treffer, w.versuche));
    for (const teilId in w.teile || {}) {
      const t = w.teile[teilId];
      document.getElementById('quote-' + zaehlerSchluessel(art.id, teilId)).textContent =
        t.versuche ? `${t.treffer}/${t.versuche} · ${quoteText(berechneQuote(t.treffer, t.versuche))}` : '–';
    }
  }
  const summe = summiereWuerfe(wuerfe);
  document.getElementById('vorschau-gesamt').textContent = summe.versuche === 0
    ? '–'
    : `${summe.treffer}/${summe.versuche} · ${quoteText(berechneQuote(summe.treffer, summe.versuche))}`;

  if (!punkteManuell) {
    document.getElementById('spiel-punkte').value = punkteAusWuerfen(wuerfe);
  }
}

// ---------- Wurfkarte ----------

function tippeAufWurfkarte(ereignis) {
  const svg = document.getElementById('wurfkarte-svg');
  const p = feldPunktAusTipp(svg, ereignis);
  if (p.x < 0 || p.x > FELD.breite || p.y < 0 || p.y > FELD.hoehe) return;

  const art = artFuerPosition(p.x, p.y);
  const wurf = {
    x: Math.round(p.x),
    y: Math.round(p.y),
    treffer: kartenModusTreffer,
    art: art,
    unterart: art === 'korbleger' ? kartenUnterart.korbleger : kartenUnterart.wurf,
    zone: zoneFuer(p.x, p.y),
  };
  kartenWuerfe.push(wurf);
  zaehleKartenWurf(wurf, +1);
  zeichneKartenWuerfe();
}

function macheKartenWurfRueckgaengig() {
  const wurf = kartenWuerfe.pop(); // letzten Wurf entfernen
  if (!wurf) return;
  zaehleKartenWurf(wurf, -1);
  zeichneKartenWuerfe();
}

// Ein Kartenwurf zählt bei den Zählern mit (richtung +1 = dazu, -1 = weg)
function zaehleKartenWurf(wurf, richtung) {
  const s = UNTERARTEN[wurf.art] ? zaehlerSchluessel(wurf.art, wurf.unterart) : wurf.art;
  const versucheFeld = document.getElementById('versuche-' + s);
  const trefferFeld = document.getElementById('treffer-' + s);
  versucheFeld.value = Math.max(0, leseZahl(versucheFeld.id) + richtung);
  if (wurf.treffer) trefferFeld.value = Math.max(0, leseZahl(trefferFeld.id) + richtung);
  pruefeTrefferRegel(s, 'versuche');
  aktualisiereVorschau();
}

function zeichneKartenWuerfe() {
  document.getElementById('wurfkarte-svg-inhalt').innerHTML = kartenWuerfe.map((w) => wurfMarkierung(w)).join('');

  const info = document.getElementById('karten-info');
  const letzter = kartenWuerfe[kartenWuerfe.length - 1];
  if (!letzter) {
    info.textContent = 'Tippe, wo du geworfen hast';
  } else {
    const treffer = kartenWuerfe.filter((w) => w.treffer).length;
    const name = wurfartName(letzter.unterart ? `${letzter.art}:${letzter.unterart}` : letzter.art);
    info.textContent = `${treffer}/${kartenWuerfe.length} · zuletzt ${name} ${letzter.treffer ? '✓' : '✗'}`;
  }
}

// ---------- Typ, Tagesform ----------

function waehleTyp(typ) {
  gewaehlterTyp = typ;
  document.getElementById('karte-spiel').hidden = typ !== 'spiel';
}

function tippeTagesform(ereignis) {
  const knopf = ereignis.target.closest('[data-zahl]');
  if (!knopf) return;
  const gruppe = knopf.parentElement;
  const id = gruppe.dataset.form;
  const zahl = Number(knopf.dataset.zahl);
  // Nochmal auf dieselbe Zahl tippen = Auswahl aufheben
  tagesform[id] = tagesform[id] === zahl ? null : zahl;
  gruppe.querySelectorAll('button').forEach((b) => {
    b.classList.toggle('aktiv', Number(b.dataset.zahl) === tagesform[id]);
  });
}

// ---------- Speichern ----------

function speichereEintrag(ereignis) {
  ereignis.preventDefault();

  const wuerfe = leseFormularWuerfe();
  if (summiereWuerfe(wuerfe).versuche === 0) {
    zeigeMeldung('Trag mindestens einen Wurf ein');
    return;
  }

  let spiel = null;
  if (gewaehlterTyp === 'spiel') {
    spiel = {
      gegner: document.getElementById('spiel-gegner').value.trim(),
      ergebnis: { wir: leseZahlOderLeer('ergebnis-wir'), gegner: leseZahlOderLeer('ergebnis-gegner') },
    };
    for (const w of SPIEL_WERTE) spiel[w.id] = leseZahl('spiel-' + w.id);
  }

  const hatTagesform = Object.values(tagesform).some((wert) => wert !== null);

  // So sieht ein gespeicherter Eintrag aus:
  const eintrag = {
    id: Speicher.neueId(),
    datum: document.getElementById('eingabe-datum').value || heuteAlsText(),
    typ: gewaehlterTyp,
    wuerfe: wuerfe,
    wurfkarte: kartenWuerfe,
    spiel: spiel,
    tagesform: hatTagesform ? { ...tagesform } : null,
    notiz: document.getElementById('eingabe-notiz').value.trim(),
    quelle: 'manuell', // später z. B. 'video'
    erstelltAm: new Date().toISOString(),
  };

  Speicher.eintragHinzufuegen(eintrag);
  setzeFormularZurueck();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  zeigeMeldung('Gespeichert ✓');
}

function setzeFormularZurueck() {
  document.querySelectorAll('#formular-eintrag .zaehler-wert').forEach((f) => { f.value = 0; });
  ['spiel-gegner', 'ergebnis-wir', 'ergebnis-gegner', 'eingabe-notiz'].forEach((id) => {
    document.getElementById(id).value = '';
  });
  kartenWuerfe = [];
  punkteManuell = false;
  for (const id in tagesform) tagesform[id] = null;
  document.querySelectorAll('.bewertung-knoepfe button').forEach((b) => b.classList.remove('aktiv'));
  zeichneKartenWuerfe();
  aktualisiereVorschau();
}

// ---------- Start ----------

function starteEintragen() {
  baueEintragsFormular();
  document.getElementById('eingabe-datum').value = heuteAlsText();

  const formular = document.getElementById('formular-eintrag');

  // Alle +/− Knöpfe mit einem einzigen Zuhörer ("Event Delegation")
  formular.addEventListener('click', (ereignis) => {
    const knopf = ereignis.target.closest('.zaehler-knopf');
    if (!knopf) return;
    const feld = document.getElementById(knopf.dataset.ziel);
    feld.value = Math.max(0, leseZahl(feld.id) + Number(knopf.dataset.schritt));
    nachZaehlerAenderung(feld);
  });

  // Direkt eintippen
  formular.addEventListener('change', (ereignis) => {
    if (ereignis.target.classList.contains('zaehler-wert')) nachZaehlerAenderung(ereignis.target);
  });
  formular.addEventListener('input', (ereignis) => {
    if (ereignis.target.id === 'spiel-punkte') punkteManuell = true;
    if (ereignis.target.classList.contains('zaehler-wert')) aktualisiereVorschau();
  });
  // Beim Antippen Inhalt markieren -> sofort überschreiben
  formular.addEventListener('focusin', (ereignis) => {
    if (ereignis.target.classList.contains('zaehler-wert')) ereignis.target.select();
  });

  richteUmschalterEin('umschalter-typ', waehleTyp);
  richteUmschalterEin('karten-modus', (wert) => { kartenModusTreffer = wert === 'treffer'; });
  richteUmschalterEin('karte-korbleger', (wert) => { kartenUnterart.korbleger = wert; });
  richteUmschalterEin('karte-bewegung', (wert) => { kartenUnterart.wurf = wert; });
  document.getElementById('wurfkarte-svg').addEventListener('click', tippeAufWurfkarte);
  document.getElementById('knopf-rueckgaengig').addEventListener('click', macheKartenWurfRueckgaengig);
  document.getElementById('tagesform-zeilen').addEventListener('click', tippeTagesform);
  formular.addEventListener('submit', speichereEintrag);

  aktualisiereVorschau();
}
