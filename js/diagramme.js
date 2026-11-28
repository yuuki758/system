// =========================================================
// diagramme.js – Funktion 6: selbst gezeichnete Diagramme (SVG).
// Ohne fremde Bibliothek, damit die App auch offline läuft.
// =========================================================

// Liniendiagramm: Quote pro Eintrag über die Zeit.
// punkte = [{ datum, typ, quote, treffer, versuche }, ...] (älteste zuerst)
function zeichneLinienDiagramm(container, punkte) {
  if (punkte.length < 2) {
    container.innerHTML = '<p class="leer">Ab 2 Einträgen siehst du hier deinen Verlauf.</p>';
    return;
  }

  const B = 340, H = 200;                       // Größe der Zeichenfläche
  const links = 36, rechts = 12, oben = 12, unten = 26;
  const x = (i) => links + (i * (B - links - rechts)) / (punkte.length - 1);
  const y = (q) => oben + ((100 - q) * (H - oben - unten)) / 100;

  let svg = `<svg viewBox="0 0 ${B} ${H}" class="diagramm-svg">`;

  // Hilfslinien bei 0, 25, 50, 75, 100 %
  for (const q of [0, 25, 50, 75, 100]) {
    svg += `<line x1="${links}" x2="${B - rechts}" y1="${y(q)}" y2="${y(q)}" class="raster"/>`;
    svg += `<text x="${links - 6}" y="${y(q) + 4}" class="achse" text-anchor="end">${q}%</text>`;
  }

  // Datum unter erstem und letztem Punkt
  svg += `<text x="${x(0)}" y="${H - 6}" class="achse" text-anchor="start">${datumKurz(punkte[0].datum)}</text>`;
  svg += `<text x="${x(punkte.length - 1)}" y="${H - 6}" class="achse" text-anchor="end">${datumKurz(punkte[punkte.length - 1].datum)}</text>`;

  // Die Linie
  const pfad = punkte.map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(i)} ${y(p.quote)}`).join(' ');
  svg += `<path d="${pfad}" class="linie"/>`;

  // Punkte (Farbe = Training oder Spiel) + größere unsichtbare Tippflächen
  punkte.forEach((p, i) => {
    svg += `<circle cx="${x(i)}" cy="${y(p.quote)}" r="4.5" class="datenpunkt ${p.typ}"/>`;
    svg += `<circle cx="${x(i)}" cy="${y(p.quote)}" r="14" class="tippflaeche" data-i="${i}"/>`;
  });
  svg += '</svg><div class="tooltip" hidden></div>';
  container.innerHTML = svg;

  // Tippen/Zeigen auf einen Punkt zeigt die Details
  const tooltip = container.querySelector('.tooltip');
  const zeige = (ereignis) => {
    const ziel = ereignis.target.closest('.tippflaeche');
    if (!ziel) return;
    const p = punkte[Number(ziel.dataset.i)];
    tooltip.innerHTML = `${datumSchoen(p.datum)} · ${p.typ === 'spiel' ? 'Spiel' : 'Training'}<br><strong>${quoteText(p.quote)}</strong> (${p.treffer}/${p.versuche})`;
    tooltip.style.left = (x(Number(ziel.dataset.i)) / B) * 100 + '%';
    tooltip.style.top = (y(p.quote) / H) * 100 + '%';
    tooltip.hidden = false;
  };
  container.addEventListener('pointerover', zeige);
  container.addEventListener('click', zeige);
  container.addEventListener('pointerleave', () => { tooltip.hidden = true; });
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
