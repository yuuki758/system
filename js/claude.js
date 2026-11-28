// =========================================================
// claude.js – Knopf "Für Claude kopieren".
//
// Baut aus allen Daten einen kurzen, gut lesbaren Text und legt
// ihn in die Zwischenablage. Den fügst du im Claude-Projekt ein.
// Es wird nichts verschickt – du entscheidest, was du einfügst.
// =========================================================

function prozentText(treffer, versuche) {
  return versuche === 0 ? '–' : `${Math.round((treffer / versuche) * 100)} % (${treffer}/${versuche})`;
}

function zahlMitKomma(zahl, stellen = 1) {
  return zahl.toFixed(stellen).replace('.', ',');
}

// Wie triffst du an guten gegenüber schlechten Tagen?
function tagesformVergleich(eintraege) {
  const zeilen = [];
  for (const wert of TAGESFORM_WERTE) {
    const mit = eintraege.filter((e) => e.tagesform && e.tagesform[wert.id] != null);
    if (mit.length === 0) continue;
    const schnitt = durchschnitt(mit.map((e) => e.tagesform[wert.id]));
    let zeile = `- ${wert.name}: Ø ${zahlMitKomma(schnitt)} von 5`;
    const gut = summiereEintraege(mit.filter((e) => e.tagesform[wert.id] >= 4)).gesamt;
    const schlecht = summiereEintraege(mit.filter((e) => e.tagesform[wert.id] <= 2)).gesamt;
    if (gut.versuche > 0 && schlecht.versuche > 0) {
      zeile += ` · Quote bei 4–5: ${prozentText(gut.treffer, gut.versuche)}, bei 1–2: ${prozentText(schlecht.treffer, schlecht.versuche)}`;
    }
    zeilen.push(zeile);
  }
  return zeilen;
}

function textFuerClaude() {
  const daten = Speicher.laden();
  const alle = sortiereChronologisch(daten.eintraege);
  const training = filtereNachTyp(alle, 'training');
  const spiele = filtereNachTyp(alle, 'spiel');
  const z = [];

  z.push(`Meine Basketball-Statistik aus meiner App „System“ (Stand ${datumSchoen(heuteAlsText())})`);
  z.push('');

  if (alle.length === 0) {
    z.push('Noch keine Einträge.');
  } else {
    // Überblick
    const gesamt = summiereEintraege(alle).gesamt;
    z.push(`GESAMT: ${prozentText(gesamt.treffer, gesamt.versuche)} aus ${alle.length} Einträgen (${training.length} Training, ${spiele.length} Spiele), ${datumSchoen(alle[0].datum)} bis ${datumSchoen(alle[alle.length - 1].datum)}`);
    const form = berechneForm(alle, 'gesamt');
    if (form) {
      const wort = { besser: 'steigt', schlechter: 'sinkt', gleich: 'stabil' }[form.richtung];
      z.push(`Form: ${wort} (zuletzt ${Math.round(form.quoteNeu)} %, vorher ${Math.round(form.quoteAlt)} %)`);
    }
    z.push('');

    // Pro Wurfart, Training gegen Spiel
    z.push('PRO WURFART (gesamt | Training | Spiel):');
    const sA = summiereEintraege(alle).proArt;
    const sT = summiereEintraege(training).proArt;
    const sS = summiereEintraege(spiele).proArt;
    const uA = summiereUnterarten(alle);
    const uT = summiereUnterarten(training);
    const uS = summiereUnterarten(spiele);
    for (const art of WURFARTEN) {
      const w = (s) => prozentText(s[art.id].treffer, s[art.id].versuche);
      z.push(`- ${art.name}: ${w(sA)} | ${w(sT)} | ${w(sS)}`);
      // Unterarten eingerückt darunter
      for (const u of UNTERARTEN[art.id] || []) {
        if (uA[art.id][u.id].versuche === 0) continue;
        const t = (s) => prozentText(s[art.id][u.id].treffer, s[art.id][u.id].versuche);
        z.push(`    - ${u.name}: ${t(uA)} | ${t(uT)} | ${t(uS)}`);
      }
    }
    z.push('');

    // Wurfkarte in Worten
    const karte = beschreibeWurfkarte(alle);
    if (karte.length) {
      z.push('WURFKARTE (wo ich werfe):');
      // Die Sätze sind für die App in "du"-Form – für Claude in "ich"-Form
      karte.forEach((satz) => z.push('- ' + satz
        .replace('Am meisten wirfst du', 'Am meisten werfe ich')
        .replace('Links triffst du', 'Links treffe ich')));
      z.push('');
    }

    // Spiele
    const sp = berechneSpielSchnitt(alle);
    if (sp) {
      z.push(`SPIELE: ${sp.anzahl} Spiele, ${sp.siege} Siege, ${sp.niederlagen} Niederlagen`);
      z.push('Durchschnitt pro Spiel: ' + SPIEL_WERTE.map((w) => `${w.name} ${zahlMitKomma(sp.schnitt[w.id])}`).join(', '));
      z.push('');
    }

    // Tagesform
    const tf = tagesformVergleich(alle);
    if (tf.length) {
      z.push('TAGESFORM (1 = schlecht, 5 = top):');
      z.push(...tf);
      z.push('');
    }

    // Die letzten 5 Einträge mit Notizen
    z.push('LETZTE EINTRÄGE:');
    for (const e of alle.slice(-5).reverse()) {
      const s = summiereWuerfe(e.wuerfe);
      const arten = WURFARTEN.filter((a) => e.wuerfe[a.id] && e.wuerfe[a.id].versuche > 0)
        .map((a) => `${a.kurz} ${e.wuerfe[a.id].treffer}/${e.wuerfe[a.id].versuche}`).join(', ');
      let zeile = `- ${datumSchoen(e.datum)} ${e.typ === 'spiel' ? 'Spiel' : 'Training'}: ${prozentText(s.treffer, s.versuche)}${arten ? ' – ' + arten : ''}`;
      if (e.spiel && e.spiel.gegner) zeile += ` – gegen ${e.spiel.gegner}`;
      if (e.notiz) zeile += ` – Notiz: „${e.notiz.replace(/\s+/g, ' ')}“`;
      z.push(zeile);
    }
    z.push('');
  }

  // Ziele
  if (daten.ziele.length) {
    z.push('MEINE ZIELE:');
    for (const ziel of daten.ziele) {
      const aktuell = aktuelleQuoteFuerZiel(ziel, alle);
      z.push(`- ${ziel.ziel} % ${wurfartName(ziel.art)} bis ${datumSchoen(ziel.bis)} – aktuell ${aktuell === null ? '–' : Math.round(aktuell) + ' %'}`);
    }
    z.push('');
  }

  // Technik aus den Videos
  const videos = daten.videoAnalysen;
  if (videos.length) {
    z.push(`WURFTECHNIK (KI-Video-Analyse, ${videos.length} Würfe, Durchschnitt):`);
    for (const m of TECHNIK_WERTE) {
      const werte = videos.map((a) => a.werte[m.id]).filter((w) => w !== null && w !== undefined);
      if (!werte.length) continue;
      const schnitt = durchschnitt(werte);
      const s = streuung(werte);
      const zahl = m.einheit === '°' ? Math.round(schnitt) : Math.round(schnitt * 100) / 100;
      z.push(`- ${m.name}: ${technikWertText(zahl, m.einheit)} (Ideal ${m.ideal})${s !== null && m.einheit === '°' ? `, Schwankung ± ${Math.round(s)}°` : ''}`);
    }
    z.push('');
  }

  z.push('Bitte analysiere meine Werte: Wo sind meine größten Schwächen, was mache ich gut, und welche 2–3 konkreten Übungen soll ich als Nächstes machen, um meine Quote im Spiel zu verbessern?');
  return z.join('\n');
}

async function kopiereFuerClaude() {
  const text = textFuerClaude();
  try {
    await navigator.clipboard.writeText(text);
  } catch (fehler) {
    // Ersatzweg für ältere Browser: unsichtbares Textfeld markieren und kopieren
    const feld = document.createElement('textarea');
    feld.value = text;
    feld.setAttribute('readonly', '');
    feld.style.position = 'fixed';
    feld.style.opacity = '0';
    document.body.appendChild(feld);
    feld.select();
    document.execCommand('copy');
    feld.remove();
  }
  zeigeMeldung('Kopiert ✓ Jetzt in Claude einfügen');
}
