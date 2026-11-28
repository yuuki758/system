// =========================================================
// ziele.js – Funktion 7: Ziele mit Fortschrittsbalken
// Ein Ziel: { id, art, ziel, bis, typ, erstelltAm }
// =========================================================

let zielTyp = 'alle';

// Aktuelle Quote = letzte 5 Einträge mit dieser Wurfart (und passendem Typ)
function aktuelleQuoteFuerZiel(ziel, eintraegeChrono) {
  const passend = filtereNachTyp(eintraegeChrono, ziel.typ)
    .filter((e) => werteVonEintrag(e, ziel.art).versuche > 0)
    .slice(-5);
  return quoteVonEintraegen(passend, ziel.art);
}

function zeigeZiele() {
  const daten = Speicher.laden();
  const eintraege = sortiereChronologisch(daten.eintraege);
  const container = document.getElementById('ziele-liste');

  if (daten.ziele.length === 0) {
    container.innerHTML = '<div class="karte leer">Noch keine Ziele. Leg unten dein erstes Ziel an, z. B. 70 % Freiwürfe.</div>';
    return;
  }

  const heute = tagesNummer(heuteAlsText());
  container.innerHTML = daten.ziele.map((ziel) => {
    const aktuell = aktuelleQuoteFuerZiel(ziel, eintraege);
    const fortschritt = aktuell === null ? 0 : Math.min(100, (aktuell / ziel.ziel) * 100);
    const tageUebrig = tagesNummer(ziel.bis) - heute;
    const erreicht = aktuell !== null && aktuell >= ziel.ziel;

    let status;
    if (erreicht) status = '<span class="status-gut">Erreicht! 🎉</span>';
    else if (tageUebrig < 0) status = '<span class="status-schwach">Zeit abgelaufen</span>';
    else if (aktuell === null) status = 'Noch keine Würfe dazu';
    else status = `noch ${Math.ceil(ziel.ziel - aktuell)} Prozentpunkte`;

    const typText = ziel.typ === 'alle' ? '' : ziel.typ === 'spiel' ? ' im Spiel' : ' im Training';

    return `
      <div class="karte ziel ${erreicht ? 'ziel-erreicht' : ''}">
        <div class="karten-kopf">
          <h3>${ziel.ziel} % ${wurfartName(ziel.art)}${typText}</h3>
          <button type="button" class="knopf-x" data-ziel-id="${ziel.id}" aria-label="Ziel löschen">×</button>
        </div>
        <p class="hinweis">bis ${datumSchoen(ziel.bis)} · ${tageUebrig >= 0 ? `${tageUebrig} Tage übrig` : 'vorbei'}</p>
        <div class="ziel-zahlen">
          <strong>${quoteText(aktuell)}</strong>
          <span>${status}</span>
        </div>
        <div class="balken balken-gross"><div class="balken-fuellung" style="width: ${fortschritt}%"></div></div>
      </div>`;
  }).join('');
}

function legeZielAn(ereignis) {
  ereignis.preventDefault();
  const quote = parseInt(document.getElementById('ziel-quote').value, 10);
  const bis = document.getElementById('ziel-bis').value;

  if (isNaN(quote) || quote < 1 || quote > 100) { zeigeMeldung('Zielquote zwischen 1 und 100 %'); return; }
  if (!bis) { zeigeMeldung('Bitte ein Datum wählen'); return; }

  const ziel = {
    id: Speicher.neueId(),
    art: document.getElementById('ziel-art').value,
    ziel: quote,
    bis: bis,
    typ: zielTyp,
    erstelltAm: new Date().toISOString(),
  };
  Speicher.aendern((d) => d.ziele.push(ziel));
  document.getElementById('ziel-quote').value = '';
  zeigeZiele();
  zeigeMeldung('Ziel angelegt ✓');
}

function starteZiele() {
  // Auswahl: jede Wurfart, darunter eingerückt ihre Unterarten
  document.getElementById('ziel-art').innerHTML =
    WURFARTEN.map((a) => `<option value="${a.id}">${a.name}</option>` +
      (UNTERARTEN[a.id] || []).map((u) => `<option value="${a.id}:${u.id}">&nbsp;&nbsp;↳ ${wurfartName(a.id + ':' + u.id)}</option>`).join('')
    ).join('') + '<option value="gesamt">Alle Würfe (gesamt)</option>';

  richteUmschalterEin('ziel-typ', (wert) => { zielTyp = wert; });
  document.getElementById('formular-ziel').addEventListener('submit', legeZielAn);

  document.getElementById('ziele-liste').addEventListener('click', (ereignis) => {
    const knopf = ereignis.target.closest('[data-ziel-id]');
    if (!knopf) return;
    if (confirm('Dieses Ziel löschen?')) {
      Speicher.aendern((d) => { d.ziele = d.ziele.filter((z) => z.id !== knopf.dataset.zielId); });
      zeigeZiele();
    }
  });
}
