// =========================================================
// plan.js – Funktion 8: Trainingsplan zum Abhaken
//
// plan     = { mo: [Übung, ...], di: [...], ... }
// Übung    = { id, text, zuHause }   (zuHause = ohne Korb möglich)
// erledigt = { "2026-11-26": [übungsId, ...] }  (abgehakt an diesem Datum)
// =========================================================

const WOCHENTAGE = [
  { id: 'mo', name: 'Mo', lang: 'Montag' },
  { id: 'di', name: 'Di', lang: 'Dienstag' },
  { id: 'mi', name: 'Mi', lang: 'Mittwoch' },
  { id: 'do', name: 'Do', lang: 'Donnerstag' },
  { id: 'fr', name: 'Fr', lang: 'Freitag' },
  { id: 'sa', name: 'Sa', lang: 'Samstag' },
  { id: 'so', name: 'So', lang: 'Sonntag' },
];

// Startplan – kannst du in der App beliebig ändern
const STANDARD_PLAN = {
  mo: [
    { id: 'u1', text: 'Form-Shooting nah am Korb: 30 Treffer, nur eine Hand', zuHause: false },
    { id: 'u2', text: '50 Freiwürfe in 10er-Serien', zuHause: false },
    { id: 'u3', text: 'Liegend werfen: Ball 50× senkrecht hochwerfen (Handgelenk!)', zuHause: true },
  ],
  di: [
    { id: 'u4', text: 'Ballhandling: 10 Min. Dribbel-Drills', zuHause: true },
    { id: 'u5', text: 'Sprungkraft: 3×10 Hocksprünge', zuHause: true },
  ],
  mi: [
    { id: 'u6', text: 'Mikan-Drill: 3×1 Min. Korbleger links/rechts', zuHause: false },
    { id: 'u7', text: '5-Spot Mitteldistanz: je 10 Würfe', zuHause: false },
  ],
  do: [
    { id: 'u8', text: 'Vor dem Spiegel: 30 Wurfbewegungen ohne Ball, Ellbogen unter dem Ball', zuHause: true },
    { id: 'u9', text: 'Wandpässe: 3×30 einhändig', zuHause: true },
  ],
  fr: [
    { id: 'u10', text: 'Catch & Shoot Dreier: 5 Positionen × 10', zuHause: false },
    { id: 'u11', text: 'Freiwürfe unter Müdigkeit: nach jedem Sprint 2 Freiwürfe', zuHause: false },
  ],
  sa: [
    { id: 'u12', text: 'Visualisierung: 5 Min. Freiwurf-Routine im Kopf durchgehen', zuHause: true },
    { id: 'u13', text: 'Dehnen und Mobilität: 10 Min.', zuHause: true },
  ],
  so: [
    { id: 'u14', text: 'Regeneration: Pause oder lockerer Spaziergang', zuHause: true },
  ],
};

// Index des heutigen Tages (0 = Montag ... 6 = Sonntag)
function heuteWochentagIndex() {
  return (new Date().getDay() + 6) % 7; // getDay(): 0 = Sonntag -> umrechnen
}

let planTagIndex = heuteWochentagIndex();

// Datum des gewählten Wochentags in der aktuellen Woche
function datumFuerWochentag(index) {
  const d = new Date();
  d.setDate(d.getDate() - heuteWochentagIndex() + index);
  return datumAlsText(d);
}

function ladePlan(daten) {
  return daten.plan || JSON.parse(JSON.stringify(STANDARD_PLAN)); // Kopie des Startplans
}

function zeigePlan() {
  const daten = Speicher.laden();
  const plan = ladePlan(daten);
  const tag = WOCHENTAGE[planTagIndex];
  const datum = datumFuerWochentag(planTagIndex);
  const erledigt = daten.erledigt[datum] || [];
  const uebungen = plan[tag.id] || [];

  // Tag-Knöpfe Mo–So
  document.getElementById('plan-tage').innerHTML = WOCHENTAGE.map((t, i) => {
    const anzahl = (plan[t.id] || []).length;
    const fertig = (daten.erledigt[datumFuerWochentag(i)] || []).filter((id) => (plan[t.id] || []).some((u) => u.id === id)).length;
    const klassen = ['tag'];
    if (i === planTagIndex) klassen.push('aktiv');
    if (i === heuteWochentagIndex()) klassen.push('heute');
    if (anzahl > 0 && fertig === anzahl) klassen.push('fertig');
    return `<button type="button" class="${klassen.join(' ')}" data-tag="${i}">${t.name}<small>${fertig}/${anzahl}</small></button>`;
  }).join('');

  const titel = planTagIndex === heuteWochentagIndex() ? `Heute · ${tag.lang}` : tag.lang;
  document.getElementById('plan-tag-titel').textContent = `${titel}, ${datumKurz(datum)}`;

  const fertigAnzahl = uebungen.filter((u) => erledigt.includes(u.id)).length;
  document.getElementById('plan-fortschritt-text').textContent = `${fertigAnzahl}/${uebungen.length} erledigt`;
  document.getElementById('plan-fortschritt').style.width =
    uebungen.length ? (fertigAnzahl / uebungen.length) * 100 + '%' : '0%';

  document.getElementById('plan-liste').innerHTML = uebungen.length === 0
    ? '<li class="leer">Keine Übungen an diesem Tag.</li>'
    : uebungen.map((u) => `
      <li class="uebung ${erledigt.includes(u.id) ? 'erledigt' : ''}">
        <label>
          <input type="checkbox" data-uebung="${u.id}" ${erledigt.includes(u.id) ? 'checked' : ''}>
          <span class="haken"></span>
          <span class="uebung-text">${sicher(u.text)}${u.zuHause ? '<span class="abzeichen zuhause">ohne Korb</span>' : ''}</span>
        </label>
        <button type="button" class="knopf-x" data-loeschen="${u.id}" aria-label="Übung löschen">×</button>
      </li>`).join('');
}

function hakeAb(uebungId, istErledigt) {
  const datum = datumFuerWochentag(planTagIndex);
  Speicher.aendern((d) => {
    const liste = (d.erledigt[datum] || []).filter((id) => id !== uebungId);
    if (istErledigt) liste.push(uebungId);
    d.erledigt[datum] = liste;
  });
  zeigePlan();
}

function fuegeUebungHinzu(ereignis) {
  ereignis.preventDefault();
  const text = document.getElementById('uebung-text').value.trim();
  if (!text) { zeigeMeldung('Bitte eine Übung eingeben'); return; }

  Speicher.aendern((d) => {
    d.plan = ladePlan(d);
    const tagId = WOCHENTAGE[planTagIndex].id;
    d.plan[tagId] = d.plan[tagId] || [];
    d.plan[tagId].push({ id: Speicher.neueId(), text, zuHause: document.getElementById('uebung-zuhause').checked });
  });
  document.getElementById('uebung-text').value = '';
  document.getElementById('uebung-zuhause').checked = false;
  zeigePlan();
  zeigeMeldung('Übung hinzugefügt ✓');
}

function loescheUebung(uebungId) {
  if (!confirm('Diese Übung aus dem Plan löschen?')) return;
  Speicher.aendern((d) => {
    d.plan = ladePlan(d);
    const tagId = WOCHENTAGE[planTagIndex].id;
    d.plan[tagId] = d.plan[tagId].filter((u) => u.id !== uebungId);
  });
  zeigePlan();
}

function startePlan() {
  document.getElementById('plan-tage').addEventListener('click', (ereignis) => {
    const knopf = ereignis.target.closest('[data-tag]');
    if (!knopf) return;
    planTagIndex = Number(knopf.dataset.tag);
    zeigePlan();
  });

  const liste = document.getElementById('plan-liste');
  liste.addEventListener('change', (ereignis) => {
    if (ereignis.target.dataset.uebung) hakeAb(ereignis.target.dataset.uebung, ereignis.target.checked);
  });
  liste.addEventListener('click', (ereignis) => {
    const knopf = ereignis.target.closest('[data-loeschen]');
    if (knopf) loescheUebung(knopf.dataset.loeschen);
  });

  document.getElementById('formular-uebung').addEventListener('submit', fuegeUebungHinzu);
}
