// =========================================================
// app.js – verbindet alles: Navigation und Start.
//
// Jede Ansicht hat eine eigene Datei mit zwei Funktionen:
//   starteX() – einmal beim Öffnen der App (Knöpfe verbinden)
//   zeigeX()  – jedes Mal, wenn man zur Ansicht wechselt (neu zeichnen)
// =========================================================

const ANSICHTEN = {
  eintragen: { titel: 'Würfe eintragen',  zeigen: () => {} },
  statistik: { titel: 'Deine Statistik',  zeigen: zeigeStatistik },
  ziele:     { titel: 'Deine Ziele',      zeigen: zeigeZiele },
  plan:      { titel: 'Trainingsplan',    zeigen: zeigePlan },
  video:     { titel: 'Video-Analyse',    zeigen: zeigeVideo },
  mehr:      { titel: 'Backup & Infos',   zeigen: () => { zeigeBackup(); zeigeOffline(); } },
};

function wechsleAnsicht(name) {
  document.querySelectorAll('.ansicht').forEach((el) => {
    el.classList.toggle('aktiv', el.id === 'ansicht-' + name);
  });
  document.querySelectorAll('.nav-knopf').forEach((knopf) => {
    knopf.classList.toggle('aktiv', knopf.dataset.ansicht === name);
  });
  document.getElementById('untertitel').textContent = ANSICHTEN[name].titel;
  ANSICHTEN[name].zeigen();
  window.scrollTo(0, 0);
}

function starteApp() {
  starteEintragen();
  starteAuswertung();
  starteZiele();
  startePlan();
  starteBackup();
  starteVideo();
  starteOffline();

  document.querySelectorAll('.nav-knopf').forEach((knopf) => {
    knopf.addEventListener('click', () => wechsleAnsicht(knopf.dataset.ansicht));
  });
}

document.addEventListener('DOMContentLoaded', starteApp);
