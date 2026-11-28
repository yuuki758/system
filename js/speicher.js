// =========================================================
// speicher.js – alles, was mit dem Speichern zu tun hat.
//
// Nur diese Datei redet mit localStorage. Der Rest der App
// fragt immer "Speicher" nach Daten. Kommt später z. B. die
// Video-Auswertung dazu, ändern wir nur hier den Aufbau.
// =========================================================

const Speicher = {
  SCHLUESSEL: 'system-daten',
  ALTER_SCHLUESSEL: 'korbjaeger-daten', // so hieß die App vorher – Daten werden übernommen

  // Version 1: nur Würfe. Version 2: + Wurfkarte, Spiel, Tagesform, Notiz, Ziele, Plan.
  // Version 3: + Video-Analysen und Wurfhand.
  VERSION: 3,

  leererStand() {
    return {
      version: this.VERSION,
      eintraege: [],   // Trainings und Spiele
      ziele: [],       // z. B. "70 % Freiwürfe bis März"
      plan: null,      // Trainingsplan (null = Standardplan benutzen)
      erledigt: {},    // abgehakte Übungen pro Datum
      letztesBackup: null,
      videoAnalysen: [], // Technik-Messungen aus Videos (nur Zahlen, kein Video)
      wurfhand: 'rechts',
    };
  },

  // Liest alle Daten. Gibt immer ein gültiges, aktuelles Objekt zurück.
  laden() {
    try {
      let text = localStorage.getItem(this.SCHLUESSEL);
      if (!text) text = localStorage.getItem(this.ALTER_SCHLUESSEL);
      if (!text) return this.leererStand();
      return this.aufNeuenStand(JSON.parse(text));
    } catch (fehler) {
      console.warn('Daten konnten nicht gelesen werden:', fehler);
      return this.leererStand();
    }
  },

  speichern(daten) {
    localStorage.setItem(this.SCHLUESSEL, JSON.stringify(daten));
  },

  // Bringt Daten aus einer älteren Version auf den neuesten Aufbau.
  // Fehlende Felder bekommen einen Standardwert.
  aufNeuenStand(daten) {
    const stand = this.leererStand();
    if (!daten || !Array.isArray(daten.eintraege)) return stand;

    stand.eintraege = daten.eintraege.map((e) => ({
      wurfkarte: [],
      spiel: null,
      tagesform: null,
      notiz: '',
      quelle: 'manuell',
      ...e, // "..." kopiert alle vorhandenen Felder darüber
    }));
    if (Array.isArray(daten.ziele)) stand.ziele = daten.ziele;
    if (daten.plan) stand.plan = daten.plan;
    if (daten.erledigt) stand.erledigt = daten.erledigt;
    if (daten.letztesBackup) stand.letztesBackup = daten.letztesBackup;
    if (Array.isArray(daten.videoAnalysen)) stand.videoAnalysen = daten.videoAnalysen;
    if (daten.wurfhand) stand.wurfhand = daten.wurfhand;
    return stand;
  },

  // Laden → ändern → speichern in einem Schritt.
  // Beispiel: Speicher.aendern((daten) => daten.ziele.push(neuesZiel));
  aendern(aenderung) {
    const daten = this.laden();
    aenderung(daten);
    this.speichern(daten);
  },

  // ----- Bequeme Abkürzungen -----
  alleEintraege() { return this.laden().eintraege; },

  eintragHinzufuegen(eintrag) {
    this.aendern((d) => d.eintraege.push(eintrag));
  },

  eintragLoeschen(id) {
    this.aendern((d) => { d.eintraege = d.eintraege.filter((e) => e.id !== id); });
  },

  neueId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  },

  // ----- Funktion 12: Backup -----
  alsText() {
    return JSON.stringify(this.laden(), null, 2);
  },

  // Gibt die Anzahl importierter Einträge zurück oder wirft einen Fehler
  importieren(text) {
    const daten = JSON.parse(text);
    if (!daten || !Array.isArray(daten.eintraege)) {
      throw new Error('Kein gültiges Backup');
    }
    const stand = this.aufNeuenStand(daten);
    this.speichern(stand);
    return stand.eintraege.length;
  },
};
