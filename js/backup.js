// =========================================================
// backup.js – Funktion 12: Daten als Datei sichern und laden
// =========================================================

function zeigeBackup() {
  const daten = Speicher.laden();
  const e = daten.eintraege.length;
  const z = daten.ziele.length;
  let text = `${e} ${e === 1 ? 'Eintrag' : 'Einträge'}, ${z} ${z === 1 ? 'Ziel' : 'Ziele'} gespeichert. `;
  if (daten.letztesBackup) {
    const tage = tagesNummer(heuteAlsText()) - tagesNummer(daten.letztesBackup);
    text += `Letztes Backup: ${datumSchoen(daten.letztesBackup)}`;
    if (tage >= 14) text += ' – Zeit für ein neues!';
  } else {
    text += 'Noch kein Backup gemacht.';
  }
  document.getElementById('backup-info').textContent = text;
}

async function exportiere() {
  const dateiname = `system-backup-${heuteAlsText()}.json`;
  const datei = new File([Speicher.alsText()], dateiname, { type: 'application/json' });

  // Auf dem iPhone: Teilen-Menü öffnen ("In Dateien sichern", AirDrop, Mail ...)
  const istHandy = window.matchMedia('(pointer: coarse)').matches;
  if (istHandy && navigator.canShare && navigator.canShare({ files: [datei] })) {
    try {
      await navigator.share({ files: [datei], title: 'System Backup' });
    } catch (fehler) {
      return; // Nutzer hat abgebrochen
    }
  } else {
    // Am Computer: ganz normal herunterladen
    const link = document.createElement('a');
    link.href = URL.createObjectURL(datei);
    link.download = dateiname;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  Speicher.aendern((d) => { d.letztesBackup = heuteAlsText(); });
  zeigeBackup();
  zeigeMeldung('Backup erstellt ✓');
}

async function importiere(ereignis) {
  const datei = ereignis.target.files[0];
  ereignis.target.value = ''; // damit dieselbe Datei nochmal gewählt werden kann
  if (!datei) return;

  const anzahlJetzt = Speicher.alleEintraege().length;
  if (!confirm(`Import ersetzt deine aktuellen Daten (${anzahlJetzt} Einträge). Fortfahren?`)) return;

  try {
    const anzahl = Speicher.importieren(await datei.text());
    zeigeBackup();
    zeigeMeldung(`${anzahl} Einträge importiert ✓`);
  } catch (fehler) {
    zeigeMeldung('Das ist keine gültige Backup-Datei');
  }
}

function starteBackup() {
  document.getElementById('knopf-export').addEventListener('click', exportiere);
  document.getElementById('datei-import').addEventListener('change', importiere);
}
