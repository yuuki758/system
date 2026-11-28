// =========================================================
// hilfen.js – kleine Werkzeuge, die mehrere Ansichten brauchen.
// =========================================================

// Date -> "2026-11-26" (so wollen es Datumsfelder haben)
function datumAlsText(d) {
  const monat = String(d.getMonth() + 1).padStart(2, '0');
  const tag = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${monat}-${tag}`;
}

function heuteAlsText() {
  return datumAlsText(new Date());
}

// "2026-11-26" -> "26.11.2026"
function datumSchoen(text) {
  const [jahr, monat, tag] = text.split('-');
  return `${tag}.${monat}.${jahr}`;
}

// "2026-11-26" -> "26.11."
function datumKurz(text) {
  const [, monat, tag] = text.split('-');
  return `${tag}.${monat}.`;
}

// 66.666 -> "67 %", null -> "–"
function quoteText(quote) {
  return quote === null ? '–' : Math.round(quote) + ' %';
}

// WICHTIG bei eigenem Text (Notizen, Gegner): Sonderzeichen unschädlich
// machen, damit z. B. "<b>" nicht als HTML ausgeführt wird.
function sicher(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

let meldungTimer;
function zeigeMeldung(text) {
  const el = document.getElementById('meldung');
  el.textContent = text;
  el.classList.add('sichtbar');
  clearTimeout(meldungTimer);
  meldungTimer = setTimeout(() => el.classList.remove('sichtbar'), 2200);
}

// Macht aus einer Knopf-Gruppe einen Umschalter (nur einer ist aktiv)
function richteUmschalterEin(containerId, beiAuswahl) {
  const container = document.getElementById(containerId);
  container.addEventListener('click', (ereignis) => {
    const knopf = ereignis.target.closest('[data-wert]');
    if (!knopf) return;
    setzeUmschalter(containerId, knopf.dataset.wert);
    beiAuswahl(knopf.dataset.wert);
  });
}

function setzeUmschalter(containerId, wert) {
  document.querySelectorAll(`#${containerId} [data-wert]`).forEach((k) => {
    k.classList.toggle('aktiv', k.dataset.wert === wert);
  });
}

// Eine Zählerzeile:  Beschriftung  [−] [ 0 ] [+]
// Die Knöpfe merken sich in data-ziel, welches Feld sie ändern.
function zaehlerHtml(id, beschriftung, extra = '') {
  return `
    <div class="zaehler">
      <span class="zaehler-label">${beschriftung}</span>
      <button type="button" class="zaehler-knopf" data-ziel="${id}" data-schritt="-1" aria-label="${beschriftung} weniger">−</button>
      <input type="number" inputmode="numeric" min="0" value="0" class="zaehler-wert" id="${id}" ${extra} aria-label="${beschriftung}">
      <button type="button" class="zaehler-knopf plus" data-ziel="${id}" data-schritt="1" aria-label="${beschriftung} mehr">+</button>
    </div>`;
}

// Liest eine Zahl aus einem Eingabefeld (leer oder Unsinn -> 0)
function leseZahl(id) {
  const zahl = parseInt(document.getElementById(id).value, 10);
  return isNaN(zahl) || zahl < 0 ? 0 : zahl;
}

// Wie leseZahl, aber leer bleibt leer (null) – z. B. fürs Ergebnis
function leseZahlOderLeer(id) {
  const zahl = parseInt(document.getElementById(id).value, 10);
  return isNaN(zahl) ? null : zahl;
}
