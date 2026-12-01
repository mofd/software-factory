# Fortschritt und Arbeitsreihenfolge

Stand: 1. Dezember 2026. `[x]` bedeutet tatsächlich durchgeführt; `[ ]` bedeutet offen. Statische Analyse, ausgeführte Tests und lediglich aus dem früheren Chat übernommene Angaben werden getrennt geführt.

## Bereits durchgeführt

### Neuester Beschluss: Original plus Modellwahl

- [x] Umfang reduziert: originale Claude-Code-Factory mit vorhandener Abo-Token-Anmeldung.
- [x] Optionale Modellzuordnung für `check`, `build`, `accept`, `improve` ergänzt; `model` bleibt der kompatible Standard.
- [x] Modell des gestarteten Jobs im Containerlabel gespeichert, damit spätere Konfigurationsänderungen dessen Metriken nicht verfälschen.
- [x] 21/21 Regressionstests mit `node --test runner/main.test.ts` im vorhandenen lokalen Image `software-factory-job:opencode-test` bestanden. Dabei wurde nur Node als Testlaufzeit genutzt, kein Modellaufruf durchgeführt.
- [x] Modellnamen in `model` und `models.*` werden beim Laden der Config formal geprüft (Kurznamen `sonnet`, `opus`, `haiku`, `opusplan`, `default` oder `claude-…`, optional `[1m]`). Ungültige Config verhindert neue Läufe statt im Container zu scheitern. 22/22 Regressionstests im selben Image bestanden; ob ein Modell für den Zugang verfügbar ist, wird nicht geprüft.
- [ ] Echter Durchlauf mit unterschiedlichen Modellen je Phase in einem Testrepository (Label `sf.model`, Container-Log, `metrics.jsonl` prüfen).

Die folgende OpenCode-/Pocock-/Konfigurationsrepo-Roadmap ist vorläufig
zurückgestellt und beschreibt nicht den aktuellen Implementierungsumfang.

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
- [x] 19 vorhandene Regressionstests in `runner/main.test.ts` gelesen. Sie behandeln u. a. Dateizugriffe, vertrauenswürdige Kommentare, Prüfergebnisse, Commit-Zuordnung, Fehler und Zeitüberschreitungen.
- [ ] Diese Regressionstests ausführen: `node` und `bun` waren in der verwendeten Shell nicht verfügbar; an zusätzlich untersuchten üblichen Installationspfaden wurde keine Runtime gefunden. Keine vollständige Suche über den Rechner erfolgt.
- [ ] Docker-Image bauen und Containerverhalten prüfen. Bisher nicht durchgeführt; lediglich die Docker-CLI wurde gefunden, kein funktionsfähiger Docker-Daemon nachgewiesen.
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
- [x] `git apply --check docs/pocock/umbau.patch`: bestanden. Patch nicht angewendet.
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

- [ ] Aktuellen Git-Zustand und verfügbare Werkzeuge erneut prüfen; fremde Änderungen erhalten.
- [ ] Geeignete lokale Node-/Bun-Runtime verfügbar machen bzw. vorhandene Installation verwenden.
- [ ] `node --test runner/main.test.ts` ausführen und Ergebnis dokumentieren; etwaige Fehler vor dem Umbau einordnen.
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
- [ ] Feste Skill-Version und Lizenzübernahme vorsehen; OpenCode-Kompatibilität praktisch nachweisen.
- [ ] Mehrstufigen Ablauf, Unteraufgaben, Integrationbranch, Worktrees und Wiederaufnahme konkretisieren.
- [ ] Vorhandenen Patch gezielt übernehmen/anpassen; nicht ungeprüft anwenden.
- [ ] Starter-Kit als alternative globale Auswahl und menschlichen Merge erhalten.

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

## Fortschrittspflege

Nach jedem abgeschlossenen Arbeitsschritt:

1. Tatsächlich erledigte Punkte markieren und Prüfkommando/Ergebnis sowie verbleibende Einschränkungen festhalten.
2. Geänderte Entscheidungen in `SPECIFICATION.md` aktualisieren.
3. Dem Nutzer unter dem Ergebnis die noch offenen Schritte auflisten.
4. Planung, Implementierung, lokale Tests und Deployment weiterhin klar unterscheiden.

Zum Zeitpunkt dieser Übergabe wurden außer `spec/` keine Implementierungsdateien geändert, der Pocock-Patch wurde nicht angewendet und kein Deployment durchgeführt. Diese Dokumentation wurde nicht automatisch committet oder gepusht.
