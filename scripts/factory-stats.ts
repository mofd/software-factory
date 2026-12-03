// factory-stats: Auswertung aller Factory-Läufe aus /var/lib/software-factory/metrics.jsonl
// Weil jede Aufgabe denselben Ablauf durchläuft, lässt sich messen, ob eine Änderung
// (Playbook, Skills, Modell) etwas bringt.
//
//   factory-stats                 alle Läufe
//   factory-stats --tage 7        nur die letzten 7 Tage
//   factory-stats --repo name     nur ein Repo (Teil des Namens reicht)
//   factory-stats --seit 2026-11-12 [--bis 2026-11-19]   Zeitraum, z. B. vor/nach einer Playbook-Änderung
//   factory-stats --json          Rohdaten zusammengefasst als JSON

import { readRuns, summarize, type Run } from "../runner/stats.ts";

const file = process.env.FACTORY_METRICS ?? "/var/lib/software-factory/metrics.jsonl";
const arg = (name: string) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
const days = Number(arg("--tage") ?? 0);
const repoFilter = arg("--repo");
const since = arg("--seit"), until = arg("--bis");

let runs: Run[] = readRuns(file);
if (runs.length === 0) { console.log(`Noch keine Daten (${file} fehlt oder ist leer).`); process.exit(0); }
if (days > 0) runs = runs.filter((r) => Date.now() - Date.parse(r.t) <= days * 86400000);
if (repoFilter) runs = runs.filter((r) => r.repo.includes(repoFilter));
if (since) runs = runs.filter((r) => r.t >= since);
if (until) runs = runs.filter((r) => r.t < until);
if (runs.length === 0) { console.log("Keine Läufe im gewählten Zeitraum."); process.exit(0); }

const min = (sec: number) => `${(sec / 60).toFixed(1).replace(".", ",")} Min.`;
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)} %` : "–");
const usd = (x: number) => `${x.toFixed(2).replace(".", ",")} $`;

const summary = summarize(runs);
const checks = { length: summary.pruefung.laeufe }, builds = { length: summary.entwicklung.laeufe }, accepts = { length: summary.abnahme.laeufe };
const firstPass = summary.abnahme.beimErstenMalBestanden, firstAccept = { length: summary.abnahme.mitAbnahme };

if (process.argv.includes("--json")) { console.log(JSON.stringify(summary, null, 2)); process.exit(0); }

const zeitraum = since || until ? `${since ?? "Anfang"} bis ${until ?? "heute"}` : days > 0 ? `letzte ${days} Tage` : "gesamt";
console.log(`\nSoftware Factory · Auswertung (${zeitraum}${repoFilter ? `, Repo: ${repoFilter}` : ""})\n`);
console.log(`Läufe insgesamt              ${summary.laeufe}`);
console.log(`Aufgaben bis Review          ${summary.aufgabenBisReview}`);
console.log(`Laufzeit pro Aufgabe         Median ${min(summary.laufzeitProAufgabeMedianSek)} · Schnitt ${min(summary.laufzeitProAufgabeSchnittSek)}`);
console.log(`\nPrüfung                      ${checks.length} Läufe`);
console.log(`  freigegeben                ${summary.pruefung.freigegeben} (${pct(summary.pruefung.freigegeben, checks.length)})`);
console.log(`  Rückfrage                  ${summary.pruefung.rueckfrage} (${pct(summary.pruefung.rueckfrage, checks.length)})`);
console.log(`  abgelehnt                  ${summary.pruefung.abgelehnt} (${pct(summary.pruefung.abgelehnt, checks.length)})`);
console.log(`\nEntwicklung                  ${builds.length} Läufe · Schnitt ${min(summary.entwicklung.schnittSek)} · ${Math.round(summary.entwicklung.schnittSchritte)} Schritte`);
console.log(`  davon Änderungswünsche     ${summary.entwicklung.aenderungswuensche}`);
console.log(`  davon Rückgaben Abnahme    ${summary.entwicklung.rueckgabenAusAbnahme}`);
console.log(`\nAbnahme                      ${accepts.length} Läufe`);
console.log(`  beim ersten Mal bestanden  ${firstPass} von ${firstAccept.length} (${pct(firstPass, firstAccept.length)})`);
console.log(`  zurückgegeben              ${summary.abnahme.zurueckgegeben}`);
console.log(`  nicht bestanden (du entsch.) ${summary.abnahme.nichtBestandenMensch}`);
console.log(`\nFehlgeschlagen               ${summary.fehlgeschlagen}`);
console.log(`Kosten-Gegenwert (API-Preis) ${usd(summary.kostenGegenwertUsd)}  · läuft über dein Abo, zählt gegen dessen Limits\n`);
