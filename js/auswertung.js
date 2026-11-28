// =========================================================
// auswertung.js – die Ansicht "Statistik"
// Funktionen 2 (Quote), 3 (Zonen), 4 (Spiele), 5 (Form),
// 6 (Diagramme), 9 (Rekorde) und die Liste mit Notizen.
// =========================================================

let gewaehlterFilter = 'alle';  // 'alle', 'training', 'spiel'
let diagrammArt = 'gesamt';     // welche Wurfart im Verlaufsdiagramm

function zeigeStatistik() {
  const alle = sortiereChronologisch(Speicher.alleEintraege());
  const eintraege = filtereNachTyp(alle, gewaehlterFilter);

  zeigeGesamt(eintraege);
  zeigeProArt(eintraege);
  zeigeZonen(eintraege);
  zeigeVerlauf(eintraege);
  zeigeVergleich(alle);       // vergleicht immer Training mit Spiel
  zeigeSpielSchnitt(alle);
  zeigeRekorde(alle);
  zeigeEintragsListe(eintraege);
}

// ---------- Funktion 2 + 5: Gesamtquote und Form ----------

function formHtml(form) {
  if (!form) return '';
  const pfeil = { besser: '▲', schlechter: '▼', gleich: '●' }[form.richtung];
  const wort = { besser: 'Form steigt', schlechter: 'Form sinkt', gleich: 'Form stabil' }[form.richtung];
  const vorzeichen = form.differenz > 0 ? '+' : '';
  return `
    <div class="form form-${form.richtung}">
      ${miniBalken(form.verlauf)}
      <div>
        <strong>${pfeil} ${wort}</strong>
        <small>${quoteText(form.quoteNeu)} zuletzt · vorher ${quoteText(form.quoteAlt)} (${vorzeichen}${Math.round(form.differenz)})</small>
      </div>
    </div>`;
}

function zeigeGesamt(eintraege) {
  const summe = summiereEintraege(eintraege).gesamt;
  document.getElementById('stat-gesamt-quote').textContent = quoteText(berechneQuote(summe.treffer, summe.versuche));
  document.getElementById('stat-gesamt-text').textContent = summe.versuche === 0
    ? 'Noch keine Würfe eingetragen'
    : `${summe.treffer} von ${summe.versuche} Würfen getroffen`;
  document.getElementById('stat-form').innerHTML = formHtml(berechneForm(eintraege, 'gesamt'));
}

function zeigeProArt(eintraege) {
  const summe = summiereEintraege(eintraege);
  document.getElementById('stat-pro-art').innerHTML = WURFARTEN.map((art) => {
    const w = summe.proArt[art.id];
    const quote = berechneQuote(w.treffer, w.versuche);
    const form = berechneForm(eintraege, art.id);
    const pfeil = form ? { besser: '▲', schlechter: '▼', gleich: '' }[form.richtung] : '';
    return `
      <div class="art-zeile">
        <div class="art-zeile-kopf">
          <span>${art.name} <small>${w.treffer}/${w.versuche}</small></span>
          <span><small class="form-${form ? form.richtung : ''}">${pfeil}</small> ${quoteText(quote)}</span>
        </div>
        <div class="balken"><div class="balken-fuellung" style="width: ${quote || 0}%"></div></div>
      </div>`;
  }).join('');
}

// ---------- Funktion 3: Zonen-Karte ----------

function zeigeZonen(eintraege) {
  const zonen = summiereZonen(eintraege);
  const anzahl = Object.values(zonen).reduce((s, z) => s + z.versuche, 0);
  document.getElementById('stat-zonen').innerHTML = spielfeldSvg('zonen-svg', zonenBlasen(zonen));
  document.getElementById('stat-zonen-hinweis').textContent = anzahl === 0
    ? 'Noch keine Würfe auf der Wurfkarte. Tippe beim Eintragen aufs Spielfeld.'
    : `${anzahl} Würfe von der Wurfkarte. Die Grenzen für „stark“ hängen von der Entfernung ab.`;
}

// ---------- Funktion 6: Diagramme ----------

function zeigeVerlauf(eintraege) {
  const punkte = eintraege
    .map((e) => ({ datum: e.datum, typ: e.typ, ...werteVonEintrag(e, diagrammArt) }))
    .filter((p) => p.versuche > 0)
    .slice(-30); // höchstens die letzten 30 Einträge
  zeichneLinienDiagramm(document.getElementById('stat-verlauf'), punkte);
}

function zeigeVergleich(alle) {
  const training = summiereEintraege(filtereNachTyp(alle, 'training'));
  const spiel = summiereEintraege(filtereNachTyp(alle, 'spiel'));

  const zeilen = [{ name: 'Gesamt', training: training.gesamt, spiel: spiel.gesamt }];
  for (const art of WURFARTEN) {
    zeilen.push({ name: art.name, training: training.proArt[art.id], spiel: spiel.proArt[art.id] });
  }
  const container = document.getElementById('stat-vergleich');
  zeichneVergleich(container, zeilen);

  // Ein Satz, der das Wichtigste zusammenfasst
  const qT = berechneQuote(training.gesamt.treffer, training.gesamt.versuche);
  const qS = berechneQuote(spiel.gesamt.treffer, spiel.gesamt.versuche);
  if (qT !== null && qS !== null) {
    const diff = Math.round(qS - qT);
    const satz = diff < 0
      ? `Im Spiel triffst du ${-diff} Prozentpunkte schlechter als im Training.`
      : `Im Spiel triffst du ${diff} Prozentpunkte besser als im Training.`;
    container.insertAdjacentHTML('beforeend', `<p class="hinweis">${satz}</p>`);
  }
}

// ---------- Funktion 4: Spiele im Schnitt ----------

function zeigeSpielSchnitt(alle) {
  const container = document.getElementById('stat-spiele');
  const s = berechneSpielSchnitt(alle);
  if (!s) {
    container.innerHTML = '<p class="leer">Noch keine Spiele eingetragen.</p>';
    return;
  }
  const kachel = (wert, name) => `<div class="kachel"><strong>${wert}</strong><span>${name}</span></div>`;
  container.innerHTML = `
    <div class="kacheln">
      ${kachel(s.anzahl, 'Spiele')}
      ${kachel(`${s.siege}–${s.niederlagen}`, 'Siege–Niederl.')}
      ${SPIEL_WERTE.map((w) => kachel(s.schnitt[w.id].toFixed(1).replace('.', ','), w.name + ' Ø')).join('')}
    </div>`;
}

// ---------- Funktion 9: Serien und Rekorde ----------

function zeigeRekorde(alle) {
  const r = berechneRekorde(alle, heuteAlsText());
  const zeile = (titel, wert, info) =>
    `<div class="rekord"><span>${titel}</span><strong>${wert}</strong><small>${info}</small></div>`;

  let html = '';
  html += r.trefferSerie
    ? zeile('Längste Trefferserie', `${r.trefferSerie.anzahl} in Folge`, datumSchoen(r.trefferSerie.eintrag.datum))
    : zeile('Längste Trefferserie', '–', 'Wird aus der Wurfkarte gezählt');
  html += r.besteQuote
    ? zeile('Beste Quote (ab 10 Würfen)', quoteText(r.besteQuote.quote), `${r.besteQuote.treffer}/${r.besteQuote.versuche} am ${datumSchoen(r.besteQuote.eintrag.datum)}`)
    : zeile('Beste Quote (ab 10 Würfen)', '–', 'Noch kein Eintrag mit 10 Würfen');
  for (const art of WURFARTEN) {
    const b = r.bestProArt[art.id];
    if (b) html += zeile(`Bester Tag ${art.name}`, quoteText(b.quote), `${b.treffer}/${b.versuche} am ${datumSchoen(b.eintrag.datum)}`);
  }
  if (r.bestesSpiel) {
    const sp = r.bestesSpiel.spiel;
    const gegen = sp.gegner ? ` gegen ${sicher(sp.gegner)}` : '';
    html += zeile('Bestes Spiel', `${sp.punkte} Punkte`, `${datumSchoen(r.bestesSpiel.datum)}${gegen} · ${sp.rebounds} Reb · ${sp.assists} Ast`);
  }
  html += zeile('Tage in Folge aktiv', `${r.tageAktuell}`, `Rekord: ${r.tageRekord} Tage`);
  document.getElementById('stat-rekorde').innerHTML = html;
}

// ---------- Liste aller Einträge (mit Details zum Aufklappen) ----------

function eintragDetailsHtml(e) {
  let html = '';
  if (e.spiel) {
    const sp = e.spiel;
    const erg = sp.ergebnis && sp.ergebnis.wir !== null && sp.ergebnis.gegner !== null
      ? ` · ${sp.ergebnis.wir}:${sp.ergebnis.gegner}` : '';
    html += `<p><strong>${sp.gegner ? 'vs. ' + sicher(sp.gegner) : 'Spiel'}${erg}</strong></p>`;
    html += `<p>${SPIEL_WERTE.map((w) => `${w.name} ${sp[w.id]}`).join(' · ')}</p>`;
  }
  if (e.tagesform) {
    const tf = e.tagesform;
    const t = (wert) => (wert === null ? '–' : wert);
    html += `<p>Schlaf ${t(tf.schlaf)} · Energie ${t(tf.energie)} · Stimmung ${t(tf.stimmung)}</p>`;
  }
  if (e.wurfkarte && e.wurfkarte.length) {
    html += `<div class="mini-feld">${spielfeldSvg('karte-' + e.id, e.wurfkarte.map(wurfMarkierung).join(''))}</div>`;
  }
  if (e.notiz) html += `<p class="notiz">${sicher(e.notiz)}</p>`;
  html += `<button type="button" class="knopf-loeschen" data-id="${e.id}">Eintrag löschen</button>`;
  return html;
}

function zeigeEintragsListe(eintraege) {
  const liste = document.getElementById('liste-eintraege');
  if (eintraege.length === 0) {
    liste.innerHTML = '<li class="leer">Noch keine Einträge. Tippe unten auf „Eintragen“.</li>';
    return;
  }

  // Neueste zuerst
  liste.innerHTML = [...eintraege].reverse().map((e) => {
    const summe = summiereWuerfe(e.wuerfe);
    const details = WURFARTEN
      .filter((art) => e.wuerfe[art.id] && e.wuerfe[art.id].versuche > 0)
      .map((art) => `${art.kurz} ${e.wuerfe[art.id].treffer}/${e.wuerfe[art.id].versuche}`)
      .join(' · ');
    const extras = (e.notiz ? ' · 📝' : '') + (e.wurfkarte && e.wurfkarte.length ? ' · 📍' : '');

    // <details> = Bereich, der sich beim Antippen aufklappt
    return `
      <li>
        <details class="eintrag">
          <summary>
            <div class="eintrag-info">
              <div class="eintrag-titel">
                ${datumSchoen(e.datum)}
                <span class="abzeichen ${e.typ}">${e.typ === 'spiel' ? 'Spiel' : 'Training'}</span>
              </div>
              <div class="eintrag-details">${details}${extras}</div>
            </div>
            <div class="eintrag-quote">${quoteText(berechneQuote(summe.treffer, summe.versuche))}</div>
          </summary>
          <div class="eintrag-mehr">${eintragDetailsHtml(e)}</div>
        </details>
      </li>`;
  }).join('');
}

// ---------- Start ----------

function starteAuswertung() {
  // Chips für das Verlaufsdiagramm
  document.getElementById('diagramm-art').innerHTML =
    [{ id: 'gesamt', name: 'Gesamt' }, ...WURFARTEN]
      .map((a) => `<button type="button" class="chip ${a.id === diagrammArt ? 'aktiv' : ''}" data-wert="${a.id}">${a.name}</button>`)
      .join('');

  richteUmschalterEin('filter-typ', (wert) => { gewaehlterFilter = wert; zeigeStatistik(); });
  richteUmschalterEin('diagramm-art', (wert) => {
    diagrammArt = wert;
    zeigeVerlauf(filtereNachTyp(sortiereChronologisch(Speicher.alleEintraege()), gewaehlterFilter));
  });

  document.getElementById('liste-eintraege').addEventListener('click', (ereignis) => {
    const knopf = ereignis.target.closest('.knopf-loeschen');
    if (!knopf) return;
    if (confirm('Diesen Eintrag wirklich löschen?')) {
      Speicher.eintragLoeschen(knopf.dataset.id);
      zeigeStatistik();
    }
  });
}
