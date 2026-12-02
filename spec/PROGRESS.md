# Fortschritt und Arbeitsreihenfolge

Stand: 1. Dezember 2026. `[x]` bedeutet tatsächlich durchgeführt; `[ ]` bedeutet offen. Statische Analyse, ausgeführte Tests und lediglich aus dem früheren Chat übernommene Angaben werden getrennt geführt.

## Bereits durchgeführt

### Neuester Beschluss: Original plus Modellwahl und Pocock-Workflow

- [x] Umfang reduziert: originale Claude-Code-Factory mit vorhandener Abo-Token-Anmeldung.
- [x] Optionale Modellzuordnung für `check`, `build`, `accept`, `improve` ergänzt; `model` bleibt der kompatible Standard.
- [x] Modell des gestarteten Jobs im Containerlabel gespeichert, damit spätere Konfigurationsänderungen dessen Metriken nicht verfälschen.
- [x] 21/21 Regressionstests mit `node --test runner/main.test.ts` im vorhandenen lokalen Image `software-factory-job:opencode-test` bestanden. Dabei wurde nur Node als Testlaufzeit genutzt, kein Modellaufruf durchgeführt.
- [x] Modellnamen in `model` und `models.*` werden beim Laden der Config formal geprüft (Kurznamen `sonnet`, `opus`, `haiku`, `opusplan`, `default` oder `claude-…`, optional `[1m]`). Ungültige Config verhindert neue Läufe statt im Container zu scheitern. 22/22 Regressionstests im selben Image bestanden; ob ein Modell für den Zugang verfügbar ist, wird nicht geprüft.
- [x] Pocock-Patch aus `AlexPEClub/software-factory` geladen; identisch mit `docs/pocock/umbau.patch`. Vor dem Anwenden gelesen.
- [x] Patch mit `git apply --3way` angewendet. Zwei Konflikte in `runner/main.ts` (Typen `Issue`/`Container`, `MODEL` beim Containerstart) zugunsten der Modellwahl je Phase gelöst; `parent` und `MODE` übernommen.
- [x] `bash -n image/entrypoint.sh` bestanden; 22/22 Regressionstests im Image `software-factory-job:opencode-test` bestanden.
- [x] `factory.config.example.json` unverändert (`starter-kit` bleibt Standard). README um Hinweis auf `docs/pocock-workflow.md` ergänzt.
- [x] Commit `e67ffe1` „Workflow pocock: Matt Pococks Skills in der Factory“ nach `origin/opencode` gepusht (zusammen mit `71c676e`). Nicht in `main` gemergt.
- [x] Echter Durchlauf mit unterschiedlichen Modellen je Phase im privaten Testrepository `mofd/sf-test-pocock` (1. Dezember 2026, Runner als Container auf dem Mac, Datenordner in der Docker-VM): `check` mit `haiku` (aufgelöst zu `claude-haiku-5-5`), `build` und `accept` mit `sonnet`; Log `job:started` und `metrics.jsonl` zeigen je Phase das richtige Modell.
- [x] Job-Image mit Matts Skills lokal gebaut (`docker build -t software-factory-job:pocock-test -f image/Dockerfile .`, aarch64 auf dem Mac). Alle benötigten Skills samt Lizenzdatei unter `/home/pwuser/.claude/skills`, `workflows/pocock/` unter `/factory/workflows/`. Claude Code 2.1.333, gh 2.106.0 (kennt `parent` und `subIssues`), Node 26.13.1. Kostenaggregation per `jq` mit Testdaten geprüft. 22/22 Regressionstests im neuen Image bestanden. Kein Modellaufruf; Build für x86_64 auf dem Factory-Rechner nicht geprüft.
- [x] Pocock-Durchlauf mit Spec-Issue #1 (4 User Stories): Prüfung freigegeben → `/to-tickets` legte #2 und #3 als Sub-Issues ohne Label mit Abhängigkeit an und kommentierte die Zerlegung → `/implement-spec` und Abschluss: PR #4 auf `factory/1`, ein Commit je Ticket, `factory-verify` grün → Abnahme Runde 1 `rework` (Layoutfehler bei großen Zahlen auf 375 px, per Playwright gefunden) → Bau im Modus `rework` → Abnahme Runde 2 bestanden → `factory:review`. Kein Merge durch die Factory. Dauer etwa 6 Minuten, Kosten laut `metrics.jsonl` zusammen 0,67 USD (check 0,01, build 0,30 + 0,16, accept 0,12 + 0,09).
- Befunde aus dem Testlauf: Das Testrepo brauchte die Status-Labels aus `scripts/add-repo.sh` (sonst `repo:error`). `npm install` erzeugte eine ungetrackte `package-lock.json`, die `factory-verify` blockierte; der Agent hat sie committet. Der Filter für Sub-Issues (`parent`) wurde nicht wirksam geprüft, weil die Tickets ohnehin kein Label `factory` tragen. Die Gesamtzeile für Kosten in `claude.jsonl` ist nicht direkt belegt, weil das Job-Verzeichnis vom nächsten Lauf überschrieben wurde; die Werte in `metrics.jsonl` passen aber zu mehreren Aufrufen.
- [ ] Sub-Issue-Filter gezielt prüfen (Ticket mit Label `factory` unter einer Spec) und die Gesamtzeile in `claude.jsonl` direkt nach einem Bau-Lauf kontrollieren.
- [ ] Prüfen, ob die GitHub CLI auf dem Factory-Rechner das Feld `parent` kennt (ab 2.94). Im lokalen Runner-Container (gh 2.106.0) ist das erfüllt.
- [x] Entschieden: Der Factory-Rechner wird frisch eingerichtet und klont direkt den Branch `with-multi-model` (umbenannt aus `opencode`), kein Merge nach `main`.
- [ ] Factory-Rechner mit `setup.sh` vom Branch `with-multi-model` einrichten, Config auf `pocock` stellen, Test-Repo anbinden und ersten Lauf prüfen.

Die folgende OpenCode-/Konfigurationsrepo-Roadmap ist vorläufig zurückgestellt
und beschreibt nicht den aktuellen Implementierungsumfang. Pocock-Punkte darin
sind durch den Abschnitt oben teilweise überholt.

### Kontext und Repository

- [x] Verfügbaren letzten Abschnitt des Chats „MacBook als Softwarefabrik Server“ übernommen. Der Abruf enthielt fünf Gesprächsschritte samt früherer Roadmap, nicht den vollständigen historischen Verlauf.
- [x] Lokalen Git-Klon `/Users/mofd/Documents/dev/poc/software-factory` identifiziert und gelesen.
- [x] Branch `opencode`, Origin `git@github.com:mofd/software-factory.git` und Commit `65d11b6` festgestellt.
- [x] Nach dem vom Nutzer vorgenommenen Push lokales Tracking von `origin/opencode` bestätigt. Kein unabhängiger Remote-Abgleich per Fetch/ls-remote durchgeführt.
- [x] Sauberen Arbeitsstand vor Erstellung von `spec/` bestätigt; keine Unterschiede zwischen lokalem `main` und `opencode`.
- [x] Festgestellt: kein `upstream`-Remote und keine anwendbare `AGENTS.md` in den untersuchten Repository-/Elternpfaden gefunden.

### Statische Ist-Analyse

- [x] README, Beispielkonfiguration, Runner, Containerstart und Job-Image untersucht.
- [x] Drei Phasen, Statusführung, Rückfragen, Wiederaufnahme, Containerlimits und getrennte Testszenarien untersucht.
- [x] Playbook, Starter-Kit-Skills, lokale Skills und Projektkonfiguration untersucht.
- [x] Prüf-/Melde-/Screenshot-Helfer, Vorschauen, Metriken und Verbesserungs-Lauf untersucht.
- [x] Setup, systemd-Dienst und Update-Skript untersucht.
- [x] Claude-spezifische Bindungen sowie fehlendes Routing/Budgetlimit identifiziert.
- [x] Weborientierte Annahmen trotz flexibler Projektkommandos identifiziert.
- [x] Keine eingecheckte CI-Pipeline, kein Package-Manifest/Lockfile oder TypeScript-Projektsetup im untersuchten Stand gefunden.

### Durchgeführte Prüfungen und Einschränkungen

- [x] Shell-Syntaxprüfung mit `bash -n` für `setup.sh`, `scripts/*.sh`, `image/*.sh` und `image/bin/*`: bestanden.
- [x] 19 ursprünglich vorhandene Regressionstests in `runner/main.test.ts` gelesen. Sie behandeln u. a. Dateizugriffe, vertrauenswürdige Kommentare, Prüfergebnisse, Commit-Zuordnung, Fehler und Zeitüberschreitungen. Mit der Modellwahl sind es inzwischen 22.
- [x] Regressionstests ausgeführt: Auf dem Mac gibt es weiterhin kein lokales `node`/`bun`, die Tests laufen aber mit Node im lokalen Image `software-factory-job:opencode-test` (aktuell 22/22 bestanden).
- [ ] Containerverhalten prüfen. Docker-Daemon läuft und lokale Job-Images existieren; ein Image mit dem aktuellen Stand (Pocock-Skills) ist noch nicht gebaut, Containerverhalten nicht geprüft.
- [ ] Vollständigen GitHub-/Factory-Durchlauf prüfen. Bisher nicht durchgeführt.

### Zielrichtung und Pocock

- [x] Architektur klargestellt: OpenCode ist immer das Harness; Provider und Modell sind unabhängig über OpenCode auswählbar.
- [x] Claude als Provideroption statt als alternative Factory-Runtime eingeordnet. Claude-Zugänge und OpenCode-Console-Zugänge dürfen nicht gleichgesetzt werden.
- [x] Festgelegt, dass kein universeller `OPENCODE_API_KEY` vorausgesetzt wird und nur der jeweils ausgewählte Provider seine Authentifizierung verlangen darf.
- [x] Matt Pocock als globalen Ziel-Standardworkflow festgelegt; Starter-Kit bleibt auswählbar.
- [x] Ausschließlich OpenCode für die lokale Vorbereitung festgelegt.
- [x] Direkte Anbieter-APIs als erste Anbindung festgelegt; noch kein Anbieter/Modell ausgewählt.
- [x] Anfangsbudget von 20 EUR/Monat festgehalten.
- [x] Pocock-Anleitung und mitgelieferten Patch untersucht.
- [x] `git apply --check docs/pocock/umbau.patch`: bestanden (damals noch nicht angewendet; inzwischen angewendet, siehe oben).
- [x] Offizielle OpenCode-Dokumentation und die Original-Skills `implement-spec`/`to-tickets` am im Patch festgelegten Commit gelesen.
- [x] Notwendigkeit von Skill-Kompatibilitätsprüfung, wiederaufnehmbarer Ticketverarbeitung und Begrenzung der Unteragenten festgestellt.
- [x] Betriebsmodell ausdrücklich klargestellt: Factory-Rechner als Laufzeitumgebung; Mac zunächst nur Vorbereitung und Entwicklung.
- [x] Übergabedokumentation unter `spec/` erstellt.

## Nur aus dem früheren Chat übernommen, nicht verifiziert

Der frühere Plan bezeichnete Ubuntu-Einrichtung, SSH-Absicherung, Headless-Betrieb, Codex-CLI-Installation und GitHub-Fork als bereits erledigt. In dieser Arbeit wurde der Factory-Rechner nicht kontaktiert. Diese Angaben ersetzen keine Bestandsaufnahme vor einem Deployment. Die Nutzung von OpenCode auf dem Factory-Rechner ist noch nicht eingerichtet oder nachgewiesen.

## Noch zu erledigen – in Arbeitsreihenfolge

Bestätigte Ergänzung: Das zentrale GitHub-Konfigurationsrepository heißt
`sofware-factory-config`. Die Factory verwendet den ausgewählten Branch und
lädt dessen Konfiguration vor jedem Phasenlauf neu. Modelle sind je Phase
zuordenbar; Zugangsdaten bleiben separat. Diese Funktion ist noch nicht implementiert.

### 1. Lokale Prüfgrundlage vervollständigen

- [x] Aktuellen Git-Zustand und verfügbare Werkzeuge erneut prüfen; fremde Änderungen erhalten.
- [x] Geeignete Node-Runtime verwenden: Node im lokalen Job-Image (kein lokales `node`/`bun` auf dem Mac).
- [x] `node --test runner/main.test.ts` ausführen und Ergebnis dokumentieren: 22/22 bestanden.
- [ ] Lokale Testmöglichkeiten für Docker und Linux/CPU-Architektur klären. Keine produktive Factory auf dem Mac einrichten.

### 2. Zielarchitektur und Schnittstellen konkretisieren

- [ ] OpenCode-Version, einheitlichen Aufruf, Skill-Bereitstellung, providerspezifische Authentifizierung und providerunabhängiges Ergebnisformat konkret verifizieren.
- [ ] Kleine durchgängige OpenCode-Harness-Anbindung einschließlich Verbesserungs-Lauf definieren; keinen zweiten Claude-Harness einführen.
- [ ] Globale Workflow-Umschaltung und Umgang mit bestehenden Konfigurationen festlegen.
- [ ] Branchbasierte Konfigurationsübernahme aus `sofware-factory-config` implementieren: vor jedem Phasenlauf aktualisieren und validieren, Commit festhalten, bei Abruf-/Validierungsfehler keinen neuen Lauf starten.
- [ ] Projekt-/Runtime-Erweiterungen und nicht webbasierte Abnahme berücksichtigen.
- [ ] Entscheidungen in `spec/` festhalten; nur wesentliche Nutzerpräferenzen erneut klären, bereits getroffene Entscheidungen erhalten.

### 3. Modell-, Kosten- und Ressourcenstrategie

- [ ] Über OpenCode nutzbare Provider, Zugangswege und konkrete Modelle anhand aktueller Primärquellen und benötigter Fähigkeiten vergleichen.
- [ ] Modellwahl je Aufgabe/Phase und gegebenenfalls Eskalation festlegen.
- [ ] Durchsetzung des 20-EUR-Monatsbudgets einschließlich laufender Jobs, Wiederholungen, Unteragenten, unbekannter Kosten und Währungsumrechnung spezifizieren.
- [ ] Containerparallelität und Unteragentenparallelität getrennt begrenzen; Zielhardware vor endgültiger Dimensionierung verifizieren.

### 4. Pocock-Integration konkret planen

- [ ] Benötigte lokale und serverseitige Skills sowie deren Abhängigkeiten vollständig erfassen.
- [x] Feste Skill-Version und Lizenzübernahme vorsehen (im Patch: Commit `d6539114…`, Lizenzdatei wird mitkopiert).
- [ ] OpenCode-Kompatibilität praktisch nachweisen (zurückgestellt, Pocock läuft derzeit mit Claude Code).
- [ ] Mehrstufigen Ablauf, Unteraufgaben, Integrationbranch, Worktrees und Wiederaufnahme konkretisieren.
- [x] Vorhandenen Patch gelesen und angewendet (Commit `e67ffe1`); Konflikte zugunsten der Modellwahl gelöst. Funktion noch nicht praktisch getestet.
- [x] Starter-Kit als alternative globale Auswahl und menschlichen Merge erhalten (statisch geprüft, `starter-kit` bleibt Standard).

### 5. Lokal implementieren und testen

- [ ] Einheitliche OpenCode-Anbindung, unabhängige Provider-/Modellkonfiguration und Ergebnis-/Kostenaufbereitung implementieren.
- [ ] Pocock-Workflow und lokale OpenCode-Skills integrieren.
- [ ] Relevante Regressionstests ergänzen: Providerwechsel bei unverändertem OpenCode-Harness, beide Workflows, Fehler, Wiederaufnahme, Budget, Ticket-Duplikate und Unteraufgabenfilter.
- [ ] Images reproduzierbar bauen; benötigte Tool-Versionen festlegen.
- [ ] Kontrollierten Integrationstest in einem Testrepository durchführen; produktive Projekte nicht als unbeabsichtigte Testumgebung verwenden.
- [ ] Änderungen prüfen und für ein getestetes Release vorbereiten; Git-Commits/Pushes nachvollziehbar dokumentieren.

### 6. Auf dem Factory-Rechner bereitstellen

- [ ] Erst nach bestandenem lokalen Teststand: tatsächliches Ubuntu-System, Hardware, Docker, Zugänge und bestehende Installation prüfen.
- [ ] Konfiguration und Daten sichern; konkreten Release- und Rollback-Ablauf festlegen.
- [ ] Getestetes Release auf dem **Factory-Rechner** bereitstellen und Dienst starten.
- [ ] OpenCode-/Pocock-Durchlauf dort prüfen, Ressourcen und Kosten messen.
- [ ] Wiederanlauf und Rollback verifizieren; Betriebsanleitung aktualisieren.

### 7. Erstes Referenzprojekt

- [ ] Fachlichen Umfang der Angular-PWA mit Kotlin/Spring Boot festlegen; bisher nur Technologieauswahl, keine Produktspezifikation.
- [ ] Passende Projektumgebung und Prüfkommandos bereitstellen.
- [ ] Frontend-/Backend-Tests, Playwright und visuelle Qualitätssicherung durchführen.
- [ ] Qualität, Zuverlässigkeit und tatsächliche API-Kosten messen und Factory anhand der Ergebnisse verbessern.

### 8. Technologieunabhängigkeit nachweisen

- [ ] Konkretes weiteres Projekt bestimmen, beispielsweise Arduino.
- [ ] Passende Build-/Test-/Abnahmestrategie festlegen, gegebenenfalls Hardwareprüfung getrennt behandeln.
- [ ] Projekt integrieren und Wiederverwendbarkeit der Factory nachweisen.

## Vorgemerkt: Lokale Factory im Docker-Container

Idee vom 2. Dezember 2026, noch nicht umgesetzt. Umsetzung später in einem eigenen Branch, der von `with-multi-model` abzweigt.

**Ziel:** Neben der Factory auf dem Factory-Rechner soll eine zweite (oder weitere) Factory lokal laufen können, komplett in Docker. Für den Pocock-Testlauf am 1. Dezember wurde das schon von Hand gemacht: Runner-Image `sf-runner:test` (Job-Image plus `bun` und Docker-CLI, Runner steuert die Jobs über den gemounteten Docker-Socket), Config unter `~/.config/sf-test/`, Daten unter `/var/lib/sf-test` in der Docker-VM (gleicher Pfad im Runner-Container und auf dem Docker-Host, weil Job-Ordner per Pfad gemountet werden; auf dem Mac nicht in einem Mac-Ordner, weil Docker Desktop dort kein `chown` erlaubt). Dafür liegt bisher nichts im Repo.

**Was heute einer zweiten Factory auf demselben Docker-Host im Weg steht:**

- `runner/main.ts` übernimmt alle Container mit dem Label `software-factory=1`, also auch die Jobs einer anderen Factory.
- Feste Namen und Pfade: `sf-caddy`, `sf-improve`, `sf-preview-…`, `/etc/software-factory/Caddyfile`, Vorschau-Ports ab 4001.
- GitHub: Beide Factories kommentieren unter demselben Login. Jede Factory braucht daher eigene Repos.

**Geplante Umsetzung:**

- [ ] Optionales Config-Feld `instance` (z. B. `"local"`): Label `sf.instance=<name>`, Präfix für alle Container-Namen, eigener Caddy-Container und Caddyfile-Pfad, einstellbarer Start-Port der Vorschau (`preview.basePort`). Der Runner sieht nur Container der eigenen Instanz. Ohne `instance` bleibt alles wie heute (Server unverändert). Tests in `runner/main.test.ts`.
- [ ] `runner/Dockerfile` ins Repo (nur das Rezept, kein Image): baut auf dem Job-Image auf und ergänzt `bun`, Docker-CLI und Runner-Code.
- [ ] `local/compose.yml` und `scripts/local.sh` mit `up`, `down`, `logs`, `status`, `rollout`: baut Job- und Runner-Image lokal, legt Config und Secrets unter `~/.config/software-factory-<instanz>/` an, Daten unter `/var/lib/software-factory-<instanz>` (Docker-VM), startet den Runner mit `restart: unless-stopped`, prüft, dass kein Repo schon einer anderen Instanz gehört.
- [ ] Doku `docs/local-factory.md`, Eintrag in `SPECIFICATION.md`.
- [ ] Bisherigen Testaufbau `sf-test` auf das neue Schema umziehen.

## Fortschrittspflege

Nach jedem abgeschlossenen Arbeitsschritt:

1. Tatsächlich erledigte Punkte markieren und Prüfkommando/Ergebnis sowie verbleibende Einschränkungen festhalten.
2. Geänderte Entscheidungen in `SPECIFICATION.md` aktualisieren.
3. Dem Nutzer unter dem Ergebnis die noch offenen Schritte auflisten.
4. Planung, Implementierung, lokale Tests und Deployment weiterhin klar unterscheiden.

Stand 1. Dezember 2026: Implementiert sind Modellwahl je Phase (`7fe25b4`), Prüfung der Modellnamen (`71c676e`) und der Pocock-Workflow (`e67ffe1`), alle auf `origin/with-multi-model` (früher `opencode`). Kein Deployment auf den Factory-Rechner durchgeführt, kein echter Factory-Durchlauf getestet.
