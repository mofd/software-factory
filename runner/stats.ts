// Auswertung der Factory-Läufe aus metrics.jsonl. Gemeinsam genutzt von factory-stats und vom Dashboard,
// damit beide dieselben Zahlen zeigen.

import { existsSync, readFileSync } from "node:fs";

export type Run = {
  t: string; repo: string; issue: number; phase: "check" | "build" | "accept"; mode?: string;
  status: string; seconds: number | null; turns: number | null; costUsd: number | null; model?: string | null;
};

export function readRuns(file: string): Run[] {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8").split("\n").filter(Boolean).flatMap((l) => {
    try { return [JSON.parse(l) as Run]; } catch { return []; }
  });
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const avg = (xs: number[]) => (xs.length ? sum(xs) / xs.length : 0);
const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export type Summary = ReturnType<typeof summarize>;

export function summarize(runs: Run[]) {
  const byPhase = (p: Run["phase"]) => runs.filter((r) => r.phase === p);
  const checks = byPhase("check"), builds = byPhase("build"), accepts = byPhase("accept");

  // Pro Aufgabe (Repo + Issue): reine Laufzeit aller Läufe, bis Review erreicht wurde (mit oder ohne bestandene Abnahme)
  const tasks = new Map<string, Run[]>();
  for (const r of runs) tasks.set(`${r.repo}#${r.issue}`, [...(tasks.get(`${r.repo}#${r.issue}`) ?? []), r]);
  const finished = [...tasks.values()].filter((rs) => rs.some((r) => r.status === "review" || r.status === "unresolved"));
  const taskSeconds = finished.map((rs) => sum(rs.map((r) => r.seconds ?? 0)));

  // Abnahme: beim ersten Versuch bestanden?
  const firstAccept = [...tasks.values()].map((rs) => rs.find((r) => r.phase === "accept")).filter(Boolean) as Run[];
  const firstPass = firstAccept.filter((r) => r.status === "review").length;

  return {
    laeufe: runs.length,
    aufgabenBisReview: finished.length,
    laufzeitProAufgabeMedianSek: median(taskSeconds),
    laufzeitProAufgabeSchnittSek: avg(taskSeconds),
    pruefung: { laeufe: checks.length, freigegeben: checks.filter((r) => r.status === "approved").length, rueckfrage: checks.filter((r) => r.status === "question").length, abgelehnt: checks.filter((r) => r.status === "rejected").length },
    entwicklung: { laeufe: builds.length, schnittSek: avg(builds.map((r) => r.seconds ?? 0)), schnittSchritte: avg(builds.map((r) => r.turns ?? 0)), aenderungswuensche: builds.filter((r) => r.mode === "change-request").length, rueckgabenAusAbnahme: builds.filter((r) => r.mode === "rework").length },
    abnahme: { laeufe: accepts.length, bestanden: accepts.filter((r) => r.status === "review").length, zurueckgegeben: accepts.filter((r) => r.status === "working").length, nichtBestandenMensch: accepts.filter((r) => r.status === "unresolved").length, beimErstenMalBestanden: firstPass, mitAbnahme: firstAccept.length },
    fehlgeschlagen: runs.filter((r) => r.status === "failed").length,
    kostenGegenwertUsd: sum(runs.map((r) => r.costUsd ?? 0)),
  };
}
