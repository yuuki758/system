// =========================================================
// diagramme.js – Funktion 6: selbst gezeichnete Diagramme (SVG).
// Ohne fremde Bibliothek, damit die App auch offline läuft.
// =========================================================

// Prozent-Skala (Trefferquote) und 1–5-Skala (Tagesform)
const SKALA_PROZENT = { min: 0, max: 100, linien: [0, 25, 50, 75, 100], text: (w) => w + '%' };
const SKALA_FORM = { min: 1, max: 5, linien: [1, 2, 3, 4, 5], text: (w) => String(w) };

// Liniendiagramm über die Zeit.
// punkte = [{ wert, typ, titel, kurz, text }, ...] (älteste zuerst)
//   typ = 'training' | 'spiel' | 'misch' (bestimmt die Farbe)
//   titel/text = was beim Antippen erscheint, kurz = Beschriftung unten
function zeichneLinienDiagramm(container, punkte, skala = SKALA_PROZENT) {
  if (punkte.length < 2) {
    container.innerHTML = '<p class="leer">Ab 2 Einträgen siehst du hier deinen Verlauf.</p>';
    return;
  }

  const B = 340, H = 200;                       // Größe der Zeichenfläche
  const links = 36, rechts = 12, oben = 12, unten = 26;
  const x = (i) => links + (i * (B - links - rechts)) / (punkte.length - 1);
  const y = (w) => oben + ((skala.max - w) * (H - oben - unten)) / (skala.max - skala.min);

  let svg = `<svg viewBox="0 0 ${B} ${H}" class="diagramm-svg">`;

  // Waagerechte Hilfslinien
  for (const w of skala.linien) {
    svg += `<line x1="${links}" x2="${B - rechts}" y1="${y(w)}" y2="${y(w)}" class="raster"/>`;
    svg += `<text x="${links - 6}" y="${y(w) + 4}" class="achse" text-anchor="end">${skala.text(w)}</text>`;
  }

  // Beschriftung unter erstem und letztem Punkt
  svg += `<text x="${x(0)}" y="${H - 6}" class="achse" text-anchor="start">${punkte[0].kurz}</text>`;
  svg += `<text x="${x(punkte.length - 1)}" y="${H - 6}" class="achse" text-anchor="end">${punkte[punkte.length - 1].kurz}</text>`;

  // Trendlinie: gleitender Durchschnitt über 5 Punkte (zeigt die Richtung, ohne Zacken)
  if (punkte.length >= 6) {
    const trend = punkte.map((_, i) => {
      const fenster = punkte.slice(Math.max(0, i - 4), i + 1);
      return fenster.reduce((s, p) => s + p.wert, 0) / fenster.length;
    });
    svg += `<path d="${trend.map((w, i) => `${i === 0 ? 'M' : 'L'} ${x(i)} ${y(w)}`).join(' ')}" class="trendlinie"/>`;
  }

  // Die Linie
  const pfad = punkte.map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(i)} ${y(p.wert)}`).join(' ');
  svg += `<path d="${pfad}" class="linie"/>`;

  // Punkte (Farbe = Training oder Spiel) + größere unsichtbare Tippflächen
  const radius = punkte.length > 25 ? 3.5 : 4.5;
  punkte.forEach((p, i) => {
    svg += `<circle cx="${x(i)}" cy="${y(p.wert)}" r="${radius}" class="datenpunkt ${p.typ}"/>`;
    svg += `<circle cx="${x(i)}" cy="${y(p.wert)}" r="14" class="tippflaeche" data-i="${i}"/>`;
  });
  svg += '</svg><div class="tooltip" hidden></div>';
  container.innerHTML = svg;

  // Tippen/Zeigen auf einen Punkt zeigt die Details
  const tooltip = container.querySelector('.tooltip');
  const zeige = (ereignis) => {
    const ziel = ereignis.target.closest('.tippflaeche');
    if (!ziel) return;
    const p = punkte[Number(ziel.dataset.i)];
    const typText = { training: 'Training', spiel: 'Spiel', misch: 'Training + Spiel' }[p.typ];
    tooltip.innerHTML = `${p.titel} · ${typText}<br><strong>${p.text}</strong>`;
    tooltip.style.left = (x(Number(ziel.dataset.i)) / B) * 100 + '%';
    tooltip.style.top = (y(p.wert) / H) * 100 + '%';
    tooltip.hidden = false;
  };
  // "onclick =" statt addEventListener: ersetzt den alten Zuhörer beim Neuzeichnen
  container.onpointerover = zeige;
  container.onclick = zeige;
  container.onpointerleave = () => { tooltip.hidden = true; };
}

// Vergleich Training vs. Spiel: zwei Balken pro Wurfart
// zeilen = [{ name, training: {treffer, versuche}, spiel: {treffer, versuche} }]
function zeichneVergleich(container, zeilen) {
  const balken = (typ, w) => {
    const quote = berechneQuote(w.treffer, w.versuche);
    return `
      <div class="vergleich-balken" title="${typ === 'spiel' ? 'Spiel' : 'Training'}: ${w.treffer}/${w.versuche}">
        <div class="balken"><div class="balken-fuellung ${typ}" style="width: ${quote || 0}%"></div></div>
        <span>${quoteText(quote)}</span>
      </div>`;
  };

  container.innerHTML = zeilen.map((z) => `
    <div class="vergleich-zeile">
      <div class="vergleich-name">${z.name}</div>
      ${balken('training', z.training)}
      ${balken('spiel', z.spiel)}
    </div>`).join('');
}

// Mini-Balken für die Form (letzte 5 Einträge)
function miniBalken(quoten) {
  return `<div class="mini-balken">${quoten.map((q) =>
    `<span style="height: ${Math.max(4, q || 0)}%" title="${quoteText(q)}"></span>`).join('')}</div>`;
}
