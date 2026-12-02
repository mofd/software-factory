# Spezifikation: SoftwareFactory mit Claude Code und Matt Pocock

Stand: 2. Dezember 2026

## Aktueller Umfang

Die SoftwareFactory läuft mit direkter Claude-Code-CLI und vorhandener
Claude-Abo-Authentifizierung. OpenCode ist derzeit keine Option (Entscheidung vom
2. Dezember 2026). Umgesetzt sind die Modellwahl je Phase und Matt Pococks
Workflow als wählbarer Workflow.

- Harness ist Claude Code; Anmeldung wie im Original über `claude setup-token`
  und `CLAUDE_CODE_OAUTH_TOKEN` (alternativ `ANTHROPIC_API_KEY`).
- Optionales `models`-Objekt mit `check`, `build`, `accept` und `improve`;
  nicht konfigurierte Phasen verwenden das bestehende Feld `model`.
- Modellnamen in `model` und `models.*` werden beim Laden der Config formal
  geprüft (`sonnet`, `opus`, `haiku`, `opusplan`, `default` oder `claude-…`,
  optional `[1m]`). Ungültige Config startet keinen neuen Lauf. Ob ein Modell für
  den Zugang verfügbar ist, wird nicht geprüft.
- Keine automatische Eskalation. Konkrete Modellzuordnungen entscheidet der Nutzer.
- Workflow global wählbar über `workflow`: `starter-kit` (Standard in
  `factory.config.example.json`) oder `pocock`. Die Umstellung auf dem Server
  erfolgt nach `docs/pocock-workflow.md`, Abschnitt 3.
- Im Pocock-Bau ruft der Container nacheinander `/to-tickets` (nur ohne
  vorhandene Sub-Issues), `/implement-spec` und einen Abschluss-Schritt auf, bei
  Rückgabe, Änderungswunsch oder Antwort stattdessen `/implement`. Alle diese
  Schritte verwenden das Modell aus `models.build`. Sub-Issues (Feld `parent`)
  sind keine eigenen Factory-Aufträge.
- Lokale Vorbereitung im Pocock-Ablauf erfolgt mit Claude Code
  (`/setup-matt-pocock-skills`, `/grill-with-docs`, `/to-spec`).
- Budgetdurchsetzung und GitHub-Konfigurationsrepo sind zurückgestellt.
- Entwicklung und Tests erfolgen lokal in Containern; kein Deployment auf den
  Factory-Rechner vor einem getesteten Release.

## 1. Ziel und Betriebsmodell

Den bestehenden Fork `mofd/software-factory` so weiterentwickeln, dass eine Factory auf dem **dedizierten Ubuntu-Factory-Rechner** Softwareprojekte über GitHub-Issues bearbeitet, prüft und als Pull Requests zur menschlichen Abnahme bereitstellt.

Der **Mac ist zunächst ausschließlich Entwicklungs- und Vorbereitungsumgebung**: Codeanalyse, Implementierung, Konfigurationsvorbereitung und geeignete lokale Tests. Die lokale interaktive Arbeit mit Spezifikationen und Skills findet in Claude Code statt. Der dauerhafte Runner und die automatisierten Factory-Jobs gehören auf den Factory-Rechner. Dessen tatsächliche Hardware, Zugangsdaten und Installation sind vor dem Deployment zu prüfen.

Der Factory-Rechner bleibt bis zum ersten getesteten Release unverändert. Die spätere Bereitstellung umfasst eine Prüfung der Zielumgebung, Integrationstests, Ressourcenmessung und ein verifiziertes Rollback-Verfahren.

## 2. Bestätigte Entscheidungen

| Thema | Entscheidung |
| --- | --- |
| Agent-Harness | Claude Code; OpenCode ist derzeit keine Option |
| Modelle | Claude-Modelle, je Phase (`check`, `build`, `accept`, `improve`) konfigurierbar |
| Zugang | Claude-Abo über `CLAUDE_CODE_OAUTH_TOKEN`, alternativ `ANTHROPIC_API_KEY` |
| Ziel-Standardworkflow | Matt Pocock |
| Weiterer Workflow | Starter-Kit bleibt auswählbar |
| Auswahl des Workflows | Global für die gesamte Factory, nicht pro Projekt |
| Lokale interaktive Vorbereitung | Claude Code |
| Anfängliches Monatsbudget | 20 EUR für API-Nutzung; die Eingabe „20“ wurde im Gespräch als Euro festgehalten |
| Erstes Referenzprojekt | Angular-PWA mit Kotlin und Spring Boot |
| Weiterer Nachweis | Technologieunabhängigkeit, beispielsweise mit Arduino |
| Entwicklungsprinzipien | KISS, YAGNI, SOLID, DRY, Kosteneffizienz, Upstream-Kompatibilität |
| Review und Merge | Durch den Menschen, kein automatischer Merge in den Standardbranch |

Noch nicht beschlossen sind konkrete Modellzuordnungen je Phase, Budgetdurchsetzung und Parallelitätsgrenzen. Diese Punkte sind vor ihrer Implementierung zu konkretisieren.

## 3. Bestehende Architektur: geprüfter Ausgangspunkt

- `runner/main.ts`: TypeScript-Runner unter Bun; fragt GitHub-Issues ab, verwaltet Status/Board, startet und überwacht Docker-Container. Der Runner schreibt selbst keinen Projektcode.
- Phasen: `check` (Prüfung), `build` (Entwicklung), `accept` (unabhängige Abnahme). Jede Phase läuft in einem eigenen Container; Architektur, Umsetzung und QA sind innerhalb des Entwicklungslaufs Skills.
- Testszenarien liegen außerhalb des Projekt-Repositories. Die Prüfung schreibt sie, die Abnahme erhält sie lesend, der Entwicklungscontainer erhält diesen Mount nicht.
- `image/entrypoint.sh`: holt den Projektcode, bereitet Branch und Abhängigkeiten vor und startet Claude Code.
- `image/Dockerfile`: Playwright-Basis mit Node/Chromium, Git/GitHub CLI, Claude Code, uv für Python und Matts Skills am festen Commit. Andere Laufzeiten können über projektspezifische Images ergänzt werden.
- `playbooks/factory.md`: feste Regeln, Statusmeldungen, Rückfragen, Prüfungen und menschlicher Merge.
- `workflows/starter-kit/` und `workflows/pocock/`: die beiden global wählbaren Workflows.
- `.factory/setup.json` im jeweiligen Zielprojekt: Installation, Entwicklungsstart, Prüfkommandos und optionaler Vorschau-Start.
- `.factory/Dockerfile` im Zielprojekt: Erweiterung des Factory-Images. Der Runner baut mit einem Kontext, der nur dieses Dockerfile enthält; zusätzliche Projektdateien sind dort nicht automatisch verfügbar.
- Hilfswerkzeuge: `factory-report`, `factory-verify`, `factory-screenshot`.
- Betrieb: Ubuntu/systemd; PR-Vorschauen optional über Caddy. Der mitgelieferte systemd-Dienst verwendet root und Bun.
- Messung: `metrics.jsonl`, Laufzusammenfassungen und `factory-stats`. Kostenwerte stammen aus den Claude-Ergebnissen; sie sind keine Budgetkontrolle.
- Optionaler Verbesserungs-Lauf: schlägt Änderungen als PR vor.

### Aktuelle Grenzen

- Keine automatische Eskalation zwischen Modellen.
- Kein durchgesetztes monatliches API-Budget.
- Flexible Projektkommandos, aber weborientiertes Playbook/QA und Webvorschauen. Technologieunabhängigkeit ist noch nicht praktisch nachgewiesen.
- Kein eingecheckter CI-Workflow, kein Package-Manifest/Lockfile oder TypeScript-Projektsetup.
- Update-Skript: `git pull --ff-only`, Image neu bauen, Dienst neu starten. Kein ausgearbeiteter Release-/Rollback-Prozess; einige Installationen sind nicht auf feste Versionen begrenzt.

## 4. Anforderungen an den Ausbau

### Matt-Pocock-Workflow

- Lokale Vorbereitung in Claude Code: Projekt-/Skill-Einrichtung, Anforderungen klären (`grill-with-docs`), Spezifikation erstellen (`to-spec`), gegebenenfalls Retrospektive.
- Factory-Ablauf: Spezifikation prüfen, in abhängige Tickets zerlegen (`to-tickets`), umsetzen (`implement-spec`), TDD/Code-Review, Pflichtprüfungen, PR und unabhängige Abnahme.
- GitHub-Issue ist im Pocock-Ablauf die Spezifikation; Tickets werden Unteraufgaben. Starter-Kit behält seinen bisherigen dateibasierten Spezifikationsablauf.
- Unteraufgaben dürfen nicht zusätzlich als unabhängige Factory-Hauptaufträge gestartet werden.
- Wiederaufnahme nach Rückfrage, Fehler, Änderungswunsch oder Abnahmebefund muss denselben Auftrag und vorhandenen PR weiterführen und doppelte Tickets vermeiden.
- Integrationbranch `factory/<issue>` und menschlichen Merge erhalten. Interne Ticket-Branches/Worktrees sind vom Merge in den Standardbranch zu unterscheiden.
- Den festen Upstream-Skill-Stand samt Lizenz nachvollziehbar beziehen. Anpassungen für den unbeaufsichtigten Factory-Betrieb dokumentieren.
- Globale Umschaltung zwischen `pocock` und `starter-kit`. Ein Update darf keinen laufenden Auftrag überraschend umstellen.

### Zentrales Konfigurationsrepository (zurückgestellt)

- Das GitHub-Konfigurationsrepository heißt `sofware-factory-config`. Seine Adresse wird einmalig hinterlegt; auf der Factory wird anschließend der gewünschte Branch ausgewählt.
- Die Konfiguration enthält Modellzuordnungen für `default`, `check`, `build`, `accept` und `improve`.
- Vor jedem neuen Phasenlauf (`check`, `build`, `accept`, `improve`) holt der Runner den aktuellen Stand des ausgewählten Branches und validiert die Konfiguration. Ein Runner-Neustart ist dafür nicht erforderlich.
- Jeder Lauf verwendet einen unveränderlichen Konfigurationsstand; der zugehörige Commit und die verwendeten Modellzuordnungen werden protokolliert. Laufende Container werden durch spätere Änderungen nicht beeinflusst.
- Ist das Repository nicht erreichbar oder die Konfiguration ungültig, startet kein neuer Phasenlauf. Der Fehler wird gemeldet; es gibt keinen stillen Rückfall auf eine veraltete Konfiguration.
- Zugangsdaten bleiben separat in der Factory-Laufzeitumgebung und gehören nicht in das Konfigurationsrepository.
- Dateiformat, Validierung und Übergabe an die Container sind vor Implementierung zu konkretisieren.

### Modelle, Budget und Ressourcen

- Günstige Modelle anhand der tatsächlich benötigten Fähigkeiten und gemessener Qualität auswählen, nicht allein anhand des Tokenpreises.
- Ein Claude-Abo und ein Anthropic-API-Key sind unterschiedliche Zugangswege mit unterschiedlichen Kostenmodellen und dürfen nicht gleichgesetzt werden.
- 20 EUR Monatsbudget bei Planung und Betrieb berücksichtigen. Vor Implementierung definieren: Abrechnungszeitraum, Währungsumrechnung, Sicherheitsreserve, Verhalten laufender Jobs am Limit und Kosten von Unteragenten/Wiederholungen.
- Budgetkontrolle muss verhindern, dass die Factory unbegrenzt weitere kostenpflichtige Aufträge startet. Ein garantiertes externes Rechnungslimit darf nur behauptet werden, wenn auch die Anbietermechanismen dies sicherstellen.
- Parallelität innerhalb eines Pocock-Auftrags getrennt von gleichzeitig laufenden Factory-Containern begrenzen; das bestehende `maxParallel` deckt nicht automatisch Unteragenten ab.

### Projekte und Qualität

- Bestehende `.factory/setup.json` und Docker-Erweiterungspunkte weiterverwenden, soweit ausreichend.
- Angular/Kotlin/Spring-Boot-Toolchain für das Referenzprojekt vorbereiten; Backend-/Frontend-Tests, Playwright und visuelle Prüfung einplanen.
- Browserprüfung nur bei passenden Projekttypen voraussetzen. Für nicht webbasierte Projekte geeignete Build-/Test-/Abnahmekommandos vorsehen.
- Menschliche Spezifikationen erhalten, Prüfresultate dem final gepushten Commit zuordnen und erfolglose Abnahmen ehrlich kennzeichnen.

## 5. Pocock-Patch und Quellen

Der Patch `docs/pocock/umbau.patch` ist **angewendet** (Commit `e67ffe1`). Er ist identisch mit `docs/pocock/umbau.patch` im Original `AlexPEClub/software-factory` (`main`, Abruf am 1. Dezember 2026). Die beiden Konflikte in `runner/main.ts` sind so gelöst, dass die Modellwahl je Phase erhalten bleibt: Der Container erhält `MODEL=modelFor(cfg, phase)` und zusätzlich `MODE`. Ein lokaler Pocock-Durchlauf im Testrepo `mofd/sf-test-pocock` ist bestanden (siehe `PROGRESS.md`).

Der Patch installiert Skills aus `mattpocock/skills` am Commit `d65391149dbb5fe76478e76fa8d5122b2aa5a70e`, ergänzt einen eigenen Workflow und mehrere Claude-Aufrufe pro Auftrag, übergibt den Laufmodus an den Container, filtert Unteraufgaben und aggregiert Claude-Ergebnisse.

Bei der Analyse wurden folgende Primärquellen gelesen:

- [Pocock implement-spec am festen Commit](https://raw.githubusercontent.com/mattpocock/skills/d65391149dbb5fe76478e76fa8d5122b2aa5a70e/skills/engineering/implement-spec/SKILL.md): frischer Kontext, Ticketabhängigkeiten, eigene Worktrees und Integrationbranch.
- [Pocock to-tickets am festen Commit](https://raw.githubusercontent.com/mattpocock/skills/d65391149dbb5fe76478e76fa8d5122b2aa5a70e/skills/engineering/to-tickets/SKILL.md): Ticketzerlegung und Abhängigkeiten. Das Original fragt den Nutzer nach Bestätigung; der Factory-Patch ersetzt diesen interaktiven Schritt durch automatisierte Zerlegung mit Informationskommentar.

## 6. Noch zu klärende Implementierungsentscheidungen

1. Versionen und Installationsweg für das Linux-Job-Image; Kompatibilität mit Mac- und Factory-Rechner-Architektur.
2. Umgang mit Unteragenten und Worktrees der Pocock-Skills im unbeaufsichtigten Betrieb.
3. Zuverlässige Wiederaufnahme von Ticketzerlegung und Umsetzung; insbesondere noch offene Tickets, deren Änderungen bereits integriert wurden.
4. Konkrete Modellzuordnungen, Eskalation, Budgetdurchsetzung und Parallelitätsgrenzen.
5. Release-Artefakt, Zielrechner-Voraussetzungen, Deployment und Rollback.

## 7. Abnahmeziele

- Bestehende Regressionstests laufen erfolgreich; neue Tests decken die tatsächlich geänderten Abläufe ab.
- Beide Workflows sind global auswählbar; der vollständige Pocock-Ablauf läuft bis zur unabhängigen Abnahme und zum menschlichen Review.
- Fehler, Zeitlimits, Rückfragen, Wiederaufnahme und wiederholte Abnahme erzeugen keine falschen Erfolgsmeldungen oder doppelten Hauptaufträge/Tickets.
- Pflichtprüfungen gelten für den finalen gepushten Commit. Kein automatischer Merge in den Standardbranch.
- Kosten aller relevanten Teilschritte sind nachvollziehbar; das vereinbarte Budgetverhalten ist getestet.
- Factory-Betrieb ist auf dem dedizierten Rechner nachgewiesen. Mac-Tests allein gelten nicht als Deployment-Abnahme.
- Referenzprojekt und anschließender anderer Projekttyp belegen Qualität und Wiederverwendbarkeit; Ergebnisse und tatsächliche Kosten werden dokumentiert.
