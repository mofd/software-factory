# Spezifikation: SoftwareFactory mit OpenCode und Matt Pocock

Stand: 1. Dezember 2026

## Aktueller Umfang – ersetzt vorläufig die nachfolgende Ausbauplanung

Neueste Nutzerentscheidung: Die SoftwareFactory läuft weiter mit direkter
Claude-Code-CLI und vorhandener Claude-Abo-Authentifizierung. Aktuell umgesetzt
sind die Modellwahl je Phase und Matt Pococks Workflow als wählbarer Workflow.

- Harness bleibt vorerst Claude Code; Anmeldung wie im Original über
  `claude setup-token` und `CLAUDE_CODE_OAUTH_TOKEN`.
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
- `pocock` läuft mit Claude Code, nicht mit OpenCode. Im Bau ruft der Container
  nacheinander `/to-tickets` (nur ohne vorhandene Sub-Issues), `/implement-spec`
  und einen Abschluss-Schritt auf, bei Rückgabe, Änderungswunsch oder Antwort
  stattdessen `/implement`. Alle diese Schritte verwenden das Modell aus
  `models.build`. Sub-Issues (Feld `parent`) sind keine eigenen Factory-Aufträge.
- Lokale Vorbereitung im Pocock-Ablauf erfolgt derzeit mit Claude Code
  (`/setup-matt-pocock-skills`, `/grill-with-docs`, `/to-spec`), nicht mit OpenCode.
- OpenCode-Umbau, Providerwechsel, Budgetdurchsetzung und GitHub-Konfigurationsrepo
  sind zurückgestellt. Die nachfolgenden Abschnitte dokumentieren die frühere
  Ausbauplanung und sind kein Auftrag für die aktuelle Implementierung. Wo sie
  OpenCode für Pocock voraussetzen, gilt der aktuelle Umfang oben.
- Entwicklung und Tests erfolgen lokal in Containern; kein Deployment auf den
  Factory-Rechner vor einem getesteten Release.

## 1. Ziel und Betriebsmodell

Den bestehenden Fork `mofd/software-factory` so weiterentwickeln, dass eine Factory auf dem **dedizierten Ubuntu-Factory-Rechner** Softwareprojekte über GitHub-Issues bearbeitet, prüft und als Pull Requests zur menschlichen Abnahme bereitstellt.

Der **Mac ist zunächst ausschließlich Entwicklungs- und Vorbereitungsumgebung**: Codeanalyse, Implementierung, Konfigurationsvorbereitung und geeignete lokale Tests. Die lokale interaktive Arbeit mit Spezifikationen und Skills soll in OpenCode stattfinden. Der dauerhafte Runner und die automatisierten Factory-Jobs gehören auf den Factory-Rechner. Dessen tatsächliche Hardware, Zugangsdaten und Installation sind in dieser Analyse nicht geprüft worden.

Der Factory-Rechner bleibt bis zum ersten getesteten Release unverändert. Die spätere Bereitstellung umfasst eine Prüfung der Zielumgebung, Integrationstests, Ressourcenmessung und ein verifiziertes Rollback-Verfahren.

## 2. Bestätigte Entscheidungen

| Thema | Entscheidung |
| --- | --- |
| Agent-Harness | OpenCode ist die einzige und durchgängige Harness-/Orchestrierungsschicht |
| Provider und Modelle | Über OpenCode frei und unabhängig auswählbar; die Factory ist nicht an einen Anbieter gebunden |
| Claude | Claude ist eine Provideroption innerhalb von OpenCode, keine alternative Factory-Runtime |
| Providerzugänge | Providerspezifisch und nur bei Auswahl des jeweiligen Providers erforderlich; es gibt keinen universellen OpenCode-Schlüssel |
| Ziel-Standardworkflow | Matt Pocock |
| Weiterer Workflow | Starter-Kit bleibt auswählbar |
| Auswahl des Workflows | Global für die gesamte Factory, nicht pro Projekt |
| Lokale interaktive Vorbereitung | Nur OpenCode |
| Modellzugang | Die in OpenCode eingerichteten Anbieter und Modellzugänge nutzen; beispielsweise Claude Agent mit Claude-Abo oder direkte Anbieter-APIs |
| Vercel AI Gateway | Keine Voraussetzung der ersten Version; gegebenenfalls später evaluieren |
| Anfängliches Monatsbudget | 20 EUR für API-Nutzung; die Eingabe „20“ wurde im Gespräch als Euro festgehalten |
| Erstes Referenzprojekt | Angular-PWA mit Kotlin und Spring Boot |
| Weiterer Nachweis | Technologieunabhängigkeit, beispielsweise mit Arduino |
| Entwicklungsprinzipien | KISS, YAGNI, SOLID, DRY, Kosteneffizienz, Upstream-Kompatibilität |
| Review und Merge | Durch den Menschen, kein automatischer Merge in den Standardbranch |

Noch nicht beschlossen sind konkrete Anbieter und Modelle, Modell-Routing, Budgetdurchsetzung, Parallelitätsgrenzen, genaue OpenCode-Version sowie die endgültige Harness-Schnittstelle. Diese Punkte sind vor ihrer Implementierung zu konkretisieren.

### Verbindliche Abgrenzung von Harness und Provider

OpenCode ist bei lokaler Vorbereitung, regulären Factory-Jobs, Abnahme und Verbesserungs-Läufen immer das Harness. Es steuert Agenten, Werkzeuge, Berechtigungen, Skills, Sitzungen und das Ergebnisformat. Ein Providerwechsel darf diesen Ablauf nicht durch einen zweiten Harness-Pfad ersetzen.

Provider und Modell werden unabhängig davon über OpenCode ausgewählt. Mögliche Zugangswege sind unter anderem:

- `claude-agent/...`: OpenCode verwendet Claude Code als Modellzugang mit einer dafür geeigneten Claude-Anmeldung, beispielsweise einem Claude-Abo.
- ein direkter Anthropic-Provider in OpenCode mit dessen eigener Authentifizierung;
- weitere von OpenCode unterstützte Provider mit deren jeweils eigener Authentifizierung;
- OpenCode Models nur dann, wenn dieser Provider ausdrücklich gewählt und dafür ein OpenCode-Console-Zugang eingerichtet wurde.

Ein `OPENCODE_API_KEY` ist daher **keine allgemeine Voraussetzung für OpenCode** und kann insbesondere keine Claude-Anmeldung ersetzen. Umgekehrt darf die Factory keine Claude-Anmeldung verlangen, wenn ein anderer Provider ausgewählt ist. Provider-Anmeldungen müssen in der Umgebung verfügbar sein, in der OpenCode läuft; bei containerisierten Jobs ist dafür eine sichere und ausdrücklich definierte Übergabe oder persistente Anmeldung nötig.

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
- Alle Agentenläufe über OpenCode ausführen; keinen separaten Claude-Harness oder allgemeinen Runtime-Umschalter einführen.
- Provider- und Modellwahl von Workflow und Harness trennen. Ein Anbieterwechsel darf keinen eigenen Ablauf im Runner erfordern.
- Providerspezifische Authentifizierung sicher an OpenCode anbinden, ohne einen bestimmten Provider oder `OPENCODE_API_KEY` generell vorauszusetzen. Nicht ausgewählte Provider dürfen keine Zugangsdaten verlangen.
- Workflow-Ablauf von konkreten Provider- und Modell-Details trennen. Keine große Plugin-Plattform ohne konkreten Bedarf bauen.
- Laufresultate, Fehler, Dauer, Modell, Provider und Kosten aus der OpenCode-Ausgabe providerunabhängig aufbereiten. Fehlende Kosteninformationen dürfen nicht stillschweigend als kostenlose Nutzung gelten.
- Einzelne Schritte eines Auftrags und gegebenenfalls Unteragenten bei Fehlerbehandlung und Kosten berücksichtigen.
- Den Verbesserungs-Lauf bei der Umstellung ausdrücklich berücksichtigen; auch er muss OpenCode verwenden und darf keine versteckte Claude-Pflicht behalten.

### Matt-Pocock-Workflow

- Lokale Vorbereitung in OpenCode: Projekt-/Skill-Einrichtung, Anforderungen klären (`grill-with-docs`), Spezifikation erstellen (`to-spec`), gegebenenfalls Retrospektive.
- Factory-Ablauf: Spezifikation prüfen, in abhängige Tickets zerlegen (`to-tickets`), umsetzen (`implement-spec`), TDD/Code-Review, Pflichtprüfungen, PR und unabhängige Abnahme.
- GitHub-Issue ist im Pocock-Ablauf die Spezifikation; Tickets werden Unteraufgaben. Starter-Kit behält seinen bisherigen dateibasierten Spezifikationsablauf.
- Unteraufgaben dürfen nicht zusätzlich als unabhängige Factory-Hauptaufträge gestartet werden.
- Wiederaufnahme nach Rückfrage, Fehler, Änderungswunsch oder Abnahmebefund muss denselben Auftrag und vorhandenen PR weiterführen und doppelte Tickets vermeiden.
- Integrationbranch `factory/<issue>` und menschlichen Merge erhalten. Interne Ticket-Branches/Worktrees sind vom Merge in den Standardbranch zu unterscheiden.
- Den festen Upstream-Skill-Stand samt Lizenz nachvollziehbar beziehen. Anpassungen für OpenCode und unbeaufsichtigten Factory-Betrieb dokumentieren.
- Globale Umschaltung zwischen `pocock` und `starter-kit`; Zielkonfiguration verwendet Pocock. Umgang mit bestehenden Konfigurationen vor Umsetzung festlegen, damit ein Update keinen laufenden Auftrag überraschend umstellt.

### Zentrales Konfigurationsrepository

- Das GitHub-Konfigurationsrepository heißt `sofware-factory-config`. Seine Adresse wird einmalig hinterlegt; auf der Factory wird anschließend der gewünschte Branch ausgewählt.
- Die Konfiguration enthält Modellzuordnungen für `default`, `check`, `build`, `accept` und `improve`. Diese können unterschiedliche Provider verwenden. Weitere Zuordnungen für Unteragenten sind bei Bedarf ausdrücklich festzulegen.
- Vor jedem neuen Phasenlauf (`check`, `build`, `accept`, `improve`) holt der Runner den aktuellen Stand des ausgewählten Branches und validiert die Konfiguration. Ein Runner-Neustart ist dafür nicht erforderlich.
- Jeder Lauf verwendet einen unveränderlichen Konfigurationsstand; der zugehörige Commit und die verwendeten Modellzuordnungen werden protokolliert. Laufende Container werden durch spätere Änderungen nicht beeinflusst.
- Ist das Repository nicht erreichbar oder die Konfiguration ungültig, startet kein neuer Phasenlauf. Der Fehler wird gemeldet; es gibt keinen stillen Rückfall auf eine veraltete Konfiguration.
- Provider-Zugangsdaten bleiben separat in der Factory-Laufzeitumgebung und gehören nicht in das Konfigurationsrepository.
- Dateiformat, Validierung und Übergabe an Container und OpenCode-Unteragenten sind vor Implementierung zu konkretisieren.

### Modelle, Budget und Ressourcen

- Günstige Modelle anhand der tatsächlich benötigten Fähigkeiten und gemessener Qualität auswählen, nicht allein anhand des Tokenpreises.
- Die Factory nutzt die in OpenCode eingerichteten Anbieter und Modellzugänge. OpenCode bleibt unabhängig vom gewählten Provider das Harness; die Factory soll keine parallelen Provider-CLI-Abläufe implementieren. Noch kein Anbieter festgelegt.
- Zugangsdaten und Kostenmodelle bleiben providerspezifisch. Ein Claude-Abo, ein Anthropic-API-Key und ein OpenCode-Console-Key sind unterschiedliche Zugangswege und dürfen weder gleichgesetzt noch ohne ausdrückliche Entscheidung gegeneinander ausgetauscht werden.
- 20 EUR Monatsbudget bei Planung und Betrieb berücksichtigen. Vor Implementierung definieren: Abrechnungszeitraum, Währungsumrechnung, Sicherheitsreserve, Verhalten laufender Jobs am Limit und Kosten von Unteragenten/Wiederholungen.
- Budgetkontrolle muss verhindern, dass die Factory unbegrenzt weitere kostenpflichtige Aufträge startet. Ein garantiertes externes Rechnungslimit darf nur behauptet werden, wenn auch die Anbietermechanismen dies sicherstellen.
- Parallelität innerhalb eines Pocock-Auftrags getrennt von gleichzeitig laufenden Factory-Containern begrenzen; das bestehende `maxParallel` deckt nicht automatisch Unteragenten ab.

### Projekte und Qualität

- Bestehende `.factory/setup.json` und Docker-Erweiterungspunkte weiterverwenden, soweit ausreichend.
- Angular/Kotlin/Spring-Boot-Toolchain für das Referenzprojekt vorbereiten; Backend-/Frontend-Tests, Playwright und visuelle Prüfung einplanen.
- Browserprüfung nur bei passenden Projekttypen voraussetzen. Für nicht webbasierte Projekte geeignete Build-/Test-/Abnahmekommandos vorsehen.
- Menschliche Spezifikationen erhalten, Prüfresultate dem final gepushten Commit zuordnen und erfolglose Abnahmen ehrlich kennzeichnen.

## 5. Pocock-Patch und Quellen

Der Patch `docs/pocock/umbau.patch` ist **angewendet** (Commit `e67ffe1`). Er ist identisch mit `docs/pocock/umbau.patch` im Original `AlexPEClub/software-factory` (`main`, Abruf am 1. Dezember 2026). Die beiden Konflikte in `runner/main.ts` sind so gelöst, dass die Modellwahl je Phase erhalten bleibt: Der Container erhält `MODEL=modelFor(cfg, phase)` und zusätzlich `MODE`. Geprüft sind nur `bash -n` und die Regressionstests. Das Image mit Matts Skills ist nicht gebaut, und ein Pocock-Durchlauf ist nicht getestet.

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
2. Einheitlicher OpenCode-Aufruf, unbeaufsichtigte Berechtigungen, Systemanweisungen, zuverlässiger Abschluss/Fehlernachweis und normalisiertes providerunabhängiges Ergebnisformat.
3. Expliziter Aufruf von Pocock-Skills, Umgang mit deren Metadaten, Unteragenten und Worktrees.
4. Zuverlässige Wiederaufnahme von Ticketzerlegung und Umsetzung; insbesondere noch offene Tickets, deren Änderungen bereits integriert wurden.
5. Anbieter, Modelle, Modellwahl je Phase, Eskalation, Budgetdurchsetzung und Parallelitätsgrenzen.
6. Konfigurationsmigration: bestehende direkte Claude-Aufrufe auf das durchgängige OpenCode-Harness umstellen; Starter-Kit und Pocock unabhängig davon auswählbar halten.
7. Release-Artefakt, Zielrechner-Voraussetzungen, Deployment und Rollback.

## 7. Abnahmeziele

- Bestehende Regressionstests laufen erfolgreich; neue Tests decken die tatsächlich geänderten Abläufe ab.
- Beide Workflows sind global auswählbar; OpenCode bearbeitet den vollständigen Pocock-Ablauf bis zur unabhängigen Abnahme und zum menschlichen Review.
- Provider und Modell sind ohne Wechsel des Harness auswählbar. Claude bleibt eine mögliche Provideroption; seine Zugangsdaten sind ausschließlich bei seiner Auswahl erforderlich.
- Ein nicht ausgewählter Provider und insbesondere OpenCode Models dürfen weder Schlüssel noch Abonnement voraussetzen.
- Fehler, Zeitlimits, Rückfragen, Wiederaufnahme und wiederholte Abnahme erzeugen keine falschen Erfolgsmeldungen oder doppelten Hauptaufträge/Tickets.
- Pflichtprüfungen gelten für den finalen gepushten Commit. Kein automatischer Merge in den Standardbranch.
- Kosten aller relevanten Teilschritte sind nachvollziehbar; das vereinbarte Budgetverhalten ist getestet.
- Factory-Betrieb ist auf dem dedizierten Rechner nachgewiesen. Mac-Tests allein gelten nicht als Deployment-Abnahme.
- Referenzprojekt und anschließender anderer Projekttyp belegen Qualität und Wiederverwendbarkeit; Ergebnisse und tatsächliche Kosten werden dokumentiert.
