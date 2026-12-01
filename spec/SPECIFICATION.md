# Spezifikation: SoftwareFactory mit OpenCode und Matt Pocock

Stand: 30. November 2026

## 1. Ziel und Betriebsmodell

Den bestehenden Fork `mofd/software-factory` so weiterentwickeln, dass eine Factory auf dem **dedizierten Ubuntu-Factory-Rechner** Softwareprojekte über GitHub-Issues bearbeitet, prüft und als Pull Requests zur menschlichen Abnahme bereitstellt.

Der **Mac ist zunächst ausschließlich Entwicklungs- und Vorbereitungsumgebung**: Codeanalyse, Implementierung, Konfigurationsvorbereitung und geeignete lokale Tests. Die lokale interaktive Arbeit mit Spezifikationen und Skills soll in OpenCode stattfinden. Der dauerhafte Runner und die automatisierten Factory-Jobs gehören auf den Factory-Rechner. Dessen tatsächliche Hardware, Zugangsdaten und Installation sind in dieser Analyse nicht geprüft worden.

Der Factory-Rechner bleibt bis zum ersten getesteten Release unverändert. Die spätere Bereitstellung umfasst eine Prüfung der Zielumgebung, Integrationstests, Ressourcenmessung und ein verifiziertes Rollback-Verfahren.

## 2. Bestätigte Entscheidungen

| Thema | Entscheidung |
| --- | --- |
| Erste Ziel-Runtime | OpenCode |
| Alternative | Claude Code bleibt auswählbar |
| Ziel-Standardworkflow | Matt Pocock |
| Weiterer Workflow | Starter-Kit bleibt auswählbar |
| Auswahl des Workflows | Global für die gesamte Factory, nicht pro Projekt |
| Lokale interaktive Vorbereitung | Nur OpenCode |
| Modellzugang | Die in OpenCode eingerichteten Anbieter und Modellzugänge nutzen |
| Vercel AI Gateway | Keine Voraussetzung der ersten Version; gegebenenfalls später evaluieren |
| Anfängliches Monatsbudget | 20 EUR für API-Nutzung; die Eingabe „20“ wurde im Gespräch als Euro festgehalten |
| Erstes Referenzprojekt | Angular-PWA mit Kotlin und Spring Boot |
| Weiterer Nachweis | Technologieunabhängigkeit, beispielsweise mit Arduino |
| Entwicklungsprinzipien | KISS, YAGNI, SOLID, DRY, Kosteneffizienz, Upstream-Kompatibilität |
| Review und Merge | Durch den Menschen, kein automatischer Merge in den Standardbranch |

Noch nicht beschlossen sind konkrete Anbieter und Modelle, Modell-Routing, Budgetdurchsetzung, Parallelitätsgrenzen, genaue OpenCode-Version sowie die endgültige Adapter-Schnittstelle. Diese Punkte sind vor ihrer Implementierung zu konkretisieren.

## 3. Bestehende Architektur: geprüfter Ausgangspunkt

- `runner/main.ts`: TypeScript-Runner unter Bun; fragt GitHub-Issues ab, verwaltet Status/Board, startet und überwacht Docker-Container. Der Runner schreibt selbst keinen Projektcode.
- Phasen: `check` (Prüfung), `build` (Entwicklung), `accept` (unabhängige Abnahme). Jede Phase läuft in einem eigenen Container; Architektur, Umsetzung und QA sind innerhalb des Entwicklungslaufs Skills.
- Testszenarien liegen außerhalb des Projekt-Repositories. Die Prüfung schreibt sie, die Abnahme erhält sie lesend, der Entwicklungscontainer erhält diesen Mount nicht.
- `image/entrypoint.sh`: holt den Projektcode, bereitet Branch und Abhängigkeiten vor und startet derzeit direkt Claude Code.
- `image/Dockerfile`: Playwright-Basis mit Node/Chromium, Git/GitHub CLI, Claude Code und uv für Python. Andere Laufzeiten können über projektspezifische Images ergänzt werden.
- `playbooks/factory.md`: feste Regeln, Statusmeldungen, Rückfragen, Prüfungen und menschlicher Merge.
- `workflows/starter-kit/`: derzeit der tatsächlich integrierte Workflow; Skills für Architektur, Build und QA, Stack-Packs für Next.js und Supabase.
- `.factory/setup.json` im jeweiligen Zielprojekt: Installation, Entwicklungsstart, Prüfkommandos und optionaler Vorschau-Start.
- `.factory/Dockerfile` im Zielprojekt: Erweiterung des Factory-Images. Der Runner baut derzeit mit einem Kontext, der nur dieses Dockerfile enthält; zusätzliche Projektdateien sind dort nicht automatisch verfügbar.
- Hilfswerkzeuge: `factory-report`, `factory-verify`, `factory-screenshot`.
- Betrieb: Ubuntu/systemd; PR-Vorschauen optional über Caddy. Der mitgelieferte systemd-Dienst verwendet root und Bun.
- Messung: `metrics.jsonl`, Laufzusammenfassungen und `factory-stats`. Kostenwerte stammen derzeit aus Claude-Ergebnissen; sie sind keine anbieterübergreifende Budgetkontrolle.
- Optionaler Verbesserungs-Lauf: schlägt Änderungen als PR vor; auch dieser startet derzeit Claude direkt.

### Aktuelle Grenzen

- Claude-Bindung in Installation, Authentifizierung, Skill-Pfaden, CLI-Aufrufen, Logdateien und Ergebnisfeldern, sowohl für reguläre Jobs als auch Verbesserungs-Läufe.
- Ein globales Modell, keine aufgabenspezifische Auswahl oder automatische Eskalation.
- Kein durchgesetztes monatliches API-Budget.
- Flexible Projektkommandos, aber weborientiertes Playbook/QA und Webvorschauen. Technologieunabhängigkeit ist noch nicht praktisch nachgewiesen.
- Kein eingecheckter CI-Workflow, kein Package-Manifest/Lockfile oder TypeScript-Projektsetup im untersuchten Stand.
- Update-Skript: `git pull --ff-only`, Image neu bauen, Dienst neu starten. Kein ausgearbeiteter Release-/Rollback-Prozess; einige Installationen sind nicht auf feste Versionen begrenzt.

## 4. Anforderungen an den Ausbau

### Agentenanbindung

- Bestehenden Runner und Phasenablauf möglichst erhalten.
- Aufruf, Authentifizierung, Skill-Bereitstellung und Ergebnisaufbereitung austauschbar machen; OpenCode zuerst implementieren, Claude als Alternative erhalten.
- Workflow-Ablauf von den konkreten CLI-Details trennen. Keine große Plugin-Plattform ohne konkreten Bedarf bauen.
- Laufresultate, Fehler, Dauer, Modell und Kosten so aufbereiten, dass der Runner beide Runtimes auswerten kann. Fehlende Kosteninformationen dürfen nicht stillschweigend als kostenlose Nutzung gelten.
- Einzelne Schritte eines Auftrags und gegebenenfalls Unteragenten bei Fehlerbehandlung und Kosten berücksichtigen.
- Den Verbesserungs-Lauf bei der Umstellung ausdrücklich berücksichtigen; eine verbleibende Claude-Pflicht darf nicht versehentlich den OpenCode-Betrieb blockieren.

### Matt-Pocock-Workflow

- Lokale Vorbereitung in OpenCode: Projekt-/Skill-Einrichtung, Anforderungen klären (`grill-with-docs`), Spezifikation erstellen (`to-spec`), gegebenenfalls Retrospektive.
- Factory-Ablauf: Spezifikation prüfen, in abhängige Tickets zerlegen (`to-tickets`), umsetzen (`implement-spec`), TDD/Code-Review, Pflichtprüfungen, PR und unabhängige Abnahme.
- GitHub-Issue ist im Pocock-Ablauf die Spezifikation; Tickets werden Unteraufgaben. Starter-Kit behält seinen bisherigen dateibasierten Spezifikationsablauf.
- Unteraufgaben dürfen nicht zusätzlich als unabhängige Factory-Hauptaufträge gestartet werden.
- Wiederaufnahme nach Rückfrage, Fehler, Änderungswunsch oder Abnahmebefund muss denselben Auftrag und vorhandenen PR weiterführen und doppelte Tickets vermeiden.
- Integrationbranch `factory/<issue>` und menschlichen Merge erhalten. Interne Ticket-Branches/Worktrees sind vom Merge in den Standardbranch zu unterscheiden.
- Den festen Upstream-Skill-Stand samt Lizenz nachvollziehbar beziehen. Anpassungen für OpenCode und unbeaufsichtigten Factory-Betrieb dokumentieren.
- Globale Umschaltung zwischen `pocock` und `starter-kit`; Zielkonfiguration verwendet Pocock. Umgang mit bestehenden Konfigurationen vor Umsetzung festlegen, damit ein Update keinen laufenden Auftrag überraschend umstellt.

### Modelle, Budget und Ressourcen

- Günstige Modelle anhand der tatsächlich benötigten Fähigkeiten und gemessener Qualität auswählen, nicht allein anhand des Tokenpreises.
- Die Factory nutzt die in OpenCode eingerichteten Anbieter und Modellzugänge. Die Anbieteranbindung und Authentifizierung übernimmt OpenCode; die Factory benötigt dafür keine eigene anbieterspezifische Anbindungslogik. Noch kein Anbieter festgelegt.
- 20 EUR Monatsbudget bei Planung und Betrieb berücksichtigen. Vor Implementierung definieren: Abrechnungszeitraum, Währungsumrechnung, Sicherheitsreserve, Verhalten laufender Jobs am Limit und Kosten von Unteragenten/Wiederholungen.
- Budgetkontrolle muss verhindern, dass die Factory unbegrenzt weitere kostenpflichtige Aufträge startet. Ein garantiertes externes Rechnungslimit darf nur behauptet werden, wenn auch die Anbietermechanismen dies sicherstellen.
- Parallelität innerhalb eines Pocock-Auftrags getrennt von gleichzeitig laufenden Factory-Containern begrenzen; das bestehende `maxParallel` deckt nicht automatisch Unteragenten ab.

### Projekte und Qualität

- Bestehende `.factory/setup.json` und Docker-Erweiterungspunkte weiterverwenden, soweit ausreichend.
- Angular/Kotlin/Spring-Boot-Toolchain für das Referenzprojekt vorbereiten; Backend-/Frontend-Tests, Playwright und visuelle Prüfung einplanen.
- Browserprüfung nur bei passenden Projekttypen voraussetzen. Für nicht webbasierte Projekte geeignete Build-/Test-/Abnahmekommandos vorsehen.
- Menschliche Spezifikationen erhalten, Prüfresultate dem final gepushten Commit zuordnen und erfolglose Abnahmen ehrlich kennzeichnen.

## 5. Pocock-Patch und Quellen

Der vorhandene Patch `docs/pocock/umbau.patch` ist **noch nicht angewendet**. `git apply --check` war auf dem untersuchten Stand erfolgreich. Das belegt nur die Anwendbarkeit des Patches, nicht seine Funktionsfähigkeit.

Der Patch installiert Skills aus `mattpocock/skills` am Commit `d65391149dbb5fe76478e76fa8d5122b2aa5a70e`, ergänzt einen eigenen Workflow und mehrere Claude-Aufrufe pro Auftrag, übergibt den Laufmodus an den Container, filtert Unteraufgaben und aggregiert Claude-Ergebnisse. Er ist Grundlage für die Integration, keine bereits fertige OpenCode-Lösung.

Bei der Analyse wurden folgende Primärquellen gelesen:

- [OpenCode CLI](https://opencode.ai/docs/cli/): nichtinteraktive Ausführung mit `opencode run`.
- [OpenCode Skills](https://opencode.ai/docs/skills/): eigene Skill-Verzeichnisse sowie Claude-kompatible Suchpfade. Auffindbarkeit allein belegt keine vollständige semantische Kompatibilität der Skills.
- [OpenCode Agents](https://opencode.ai/docs/agents/): Agenten-/Unteragentenkonfiguration.
- [Pocock implement-spec am festen Commit](https://raw.githubusercontent.com/mattpocock/skills/d65391149dbb5fe76478e76fa8d5122b2aa5a70e/skills/engineering/implement-spec/SKILL.md): frischer Kontext, Ticketabhängigkeiten, eigene Worktrees und Integrationbranch.
- [Pocock to-tickets am festen Commit](https://raw.githubusercontent.com/mattpocock/skills/d65391149dbb5fe76478e76fa8d5122b2aa5a70e/skills/engineering/to-tickets/SKILL.md): Ticketzerlegung und Abhängigkeiten. Das Original fragt den Nutzer nach Bestätigung; der vorhandene Factory-Patch ersetzt diesen interaktiven Schritt durch automatisierte Zerlegung mit Informationskommentar.

Vor Implementierung die Dokumentation mit der konkret gewählten OpenCode-/GitHub-CLI-Version abgleichen. CLI-Flags, Ereignisformate, Berechtigungen, Skill-Aufruf und Unteragentenverhalten sind noch nicht praktisch getestet.

## 6. Noch zu klärende Implementierungsentscheidungen

1. Versionen und Installationsweg für lokale Tests sowie das Linux-Job-Image; Kompatibilität mit Mac- und Factory-Rechner-Architektur.
2. OpenCode-Aufruf, unbeaufsichtigte Berechtigungen, Systemanweisungen, zuverlässiger Abschluss/Fehlernachweis und normalisiertes Ergebnisformat.
3. Expliziter Aufruf von Pocock-Skills, Umgang mit deren Metadaten, Unteragenten und Worktrees.
4. Zuverlässige Wiederaufnahme von Ticketzerlegung und Umsetzung; insbesondere noch offene Tickets, deren Änderungen bereits integriert wurden.
5. Anbieter, Modelle, Modellwahl je Phase, Eskalation, Budgetdurchsetzung und Parallelitätsgrenzen.
6. Konfigurationsmigration: bestehende Claude-/Starter-Kit-Installation gegenüber gewünschter OpenCode-/Pocock-Zielkonfiguration.
7. Release-Artefakt, Zielrechner-Voraussetzungen, Deployment und Rollback.

## 7. Abnahmeziele

- Bestehende Regressionstests laufen erfolgreich; neue Tests decken die tatsächlich geänderten Abläufe ab.
- Beide Workflows sind global auswählbar; OpenCode bearbeitet den vollständigen Pocock-Ablauf bis zur unabhängigen Abnahme und zum menschlichen Review.
- Claude bleibt auswählbar, ohne dass seine Zugangsdaten für OpenCode erforderlich sind.
- Fehler, Zeitlimits, Rückfragen, Wiederaufnahme und wiederholte Abnahme erzeugen keine falschen Erfolgsmeldungen oder doppelten Hauptaufträge/Tickets.
- Pflichtprüfungen gelten für den finalen gepushten Commit. Kein automatischer Merge in den Standardbranch.
- Kosten aller relevanten Teilschritte sind nachvollziehbar; das vereinbarte Budgetverhalten ist getestet.
- Factory-Betrieb ist auf dem dedizierten Rechner nachgewiesen. Mac-Tests allein gelten nicht als Deployment-Abnahme.
- Referenzprojekt und anschließender anderer Projekttyp belegen Qualität und Wiederverwendbarkeit; Ergebnisse und tatsächliche Kosten werden dokumentiert.
