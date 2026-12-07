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
- [x] Sub-Issue-Filter auf dem Factory-Rechner geprüft: Sub-Issue #5 unter Spec #1 mit Label `factory` wurde vom Runner nicht übernommen.
- [x] Issue-Abfrage des Runners ohne Suchindex (2. Dezember 2026): Während einer GitHub-Störung (Issues/PRs „degraded“, Hintergrundarbeit pausiert) fand `gh issue list --label` ein neues Issue über 8 Minuten nicht. `listIssues()` fragt offene Aufträge und geschlossene Reviews jetzt direkt per GraphQL ab (`repository.issues(labels, states)`, inkl. `parent`) und fällt nur bei einem Fehler auf die Suche zurück (Log `issues:fallback`). 25/25 Regressionstests bestanden; live gegen `mofd/sf-test-pocock` geprüft (Labels, Kommentare, `parent` korrekt). Noch nicht auf den Factory-Rechner ausgerollt.
- [x] Statuswechsel nach Merge auf dem Factory-Rechner bestätigt: Nach dem Merge von PR #9 setzte der Runner Spec #6 auf `factory:done`.
- [x] Web-Dashboard (3. Dezember 2026): Der Runner baut nach jeder Abfragerunde einen Schnappschuss (laufende Phasen mit Schritt aus `status.json`, offene Issues, Vorschauen, letzte 25 Läufe, Kennzahlen 7 Tage/gesamt, Version, Auslauf- und Update-Zustand, Token-Quelle und -Warnungen) und liefert ihn mit `runner/dashboard.html` auf `127.0.0.1:5000` aus (`/` und `/api/status`). Caddy veröffentlicht ihn auf Port 4000 mit dem Vorschau-Passwort. Die Auswertung von `factory-stats` liegt jetzt in `runner/stats.ts` und wird von beiden genutzt (Ausgabe vor/nach dem Umbau identisch geprüft). Config `dashboard: false` schaltet ab. 34/34 Regressionstests; Seite im Browser mit Beispieldaten geprüft (Darstellung, Umschalten der Kennzahlen, Issue-Titel mit HTML wird als Text gezeigt, keine Konsolenfehler). Am 3. Dezember 2026 auf dem Factory-Rechner ausgerollt (`643fd6b`): Der Runner meldet `dashboard:started`, `/api/status` liefert Daten, Port 4000 antwortet ohne Login mit 401, der Login mit `factory` und dem Vorschau-Passwort funktioniert im Browser.
- [x] Update-Button im Dashboard (3. Dezember 2026, PR #2, `e3f5f9e`): Der Button „Jetzt nach Updates suchen“ ruft `POST /api/update-check` auf. Der Runner prüft dann sofort mit `checkForUpdate`, also mit denselben Regeln wie das Selbst-Update. Eine Sperre verhindert zwei gleichzeitige Prüfungen. Das Ergebnis (aktuell, ausstehend, übersprungen, Fehler) steht im Schnappschuss unter `runner.updateCheck`. Schutz: nur POST mit Header `X-Factory-Action`, eine mitgeschickte `Origin` muss zum Host passen. 36/36 Regressionstests; Button im Browser mit einem Mock-Server geprüft (Zustand „Prüft …“, Ergebnis aktuell, Ergebnis ausstehend mit PR). Gemergt am 3. Dezember 2026.
- [x] Anleitungen im Dashboard (3. Dezember 2026, PR #3, `faa5432`): Neue Übersicht `docs/anleitungen.md` mit Schritt-für-Schritt-Anleitungen (Dashboard, neues Projekt, Aufgaben, Rückfragen, PR prüfen, Tokens anlegen und erneuern mit GitHub-Links, Factory aktualisieren, Kennzahlen, Verbesserungs-Lauf, Ausschalten, Fehlersuche). Der Runner rendert die Dateien aus `GUIDES` mit `runner/markdown.ts` unter `/anleitungen` und `/anleitungen/<name>`. Links zwischen den Anleitungen bleiben auf der Hilfeseite, andere Repo-Dateien verlinkt er auf GitHub. 40/40 Regressionstests, darunter ein Test, der jeden Anker zwischen den Anleitungen prüft. Seiten im Browser mit einem Node-Server geprüft (Darstellung, Inhaltsverzeichnis, Kopier-Knopf, Link aus dem Dashboard, keine Konsolenfehler). Am 3. Dezember 2026 per Selbst-Update auf dem Factory-Rechner übernommen: `/anleitungen` liefert 200, über Port 4000 nur mit Login.
- [x] Anleitung „Eigenes Template anlegen“ (3. Dezember 2026, PR #4, `97594bb`): Abschnitte 2.1 und 2.2 in `docs/anleitungen.md` beschreiben, wie du eine eigene Projekt-Vorlage anlegst, als Template markierst und nutzt. Hinweise in B1 von `neues-projekt.md` und `new-project-ste.md`. 40/40 Regressionstests (Anker-Test deckt die neuen Links ab). Am 3. Dezember 2026 per Selbst-Update übernommen.
- [x] Volltextsuche in den Anleitungen (3. Dezember 2026, PR #5, `63814b0`): Der Runner liefert unter `/anleitungen/suche.json` alle Abschnitte aller Anleitungen (`guideSections`). Das Suchfeld auf der Hilfeseite sucht im Browser: alle Wörter müssen vorkommen, Groß- und Kleinschreibung und Akzente zählen nicht, Titel-Treffer stehen oben. Trefferliste mit markierten Ausschnitten, Pfeiltasten und Enter, `/` fokussiert die Suche. Die Zielseite markiert alle Fundstellen (`?q=`). 41/41 Regressionstests; im Browser geprüft (Suche „token ablauf“, Enter öffnet 7. Token erneuern mit Markierungen, „ruckfrage“ findet „Rückfrage“, keine Konsolenfehler). Gemergt am 3. Dezember 2026.
- [x] Fix Update-Button (3. Dezember 2026, PR #6, `8c4c3c4`): Im Browser des Nutzers meldete der Button „Fehler: HTTP 401“. Der Browser schickte den Caddy-Login beim POST per fetch nicht mit, der Runner sah den Aufruf nie. Der Button nutzt jetzt GET. Der Schutz bleibt: Header `X-Factory-Action` ist Pflicht, `Origin` und `Sec-Fetch-Site` müssen auf die eigene Seite zeigen. Abgelehnte Aufrufe loggt der Runner als `dashboard:rejected`. 41/41 Regressionstests. Am 3. Dezember 2026 übernommen. Der Nutzer hat im Browser „aktuell“ bekommen, seine Klicks stehen als `update:check-requested` im Log.
- [x] Roter Button „Factory herunterfahren“ im Dashboard (3. Dezember 2026, PR #7, `c818702`): Der Button fragt nach und ruft `GET /api/shutdown` auf. Der Runner startet `scripts/factory-shutdown.sh --foreground` per `systemd-run --unit factory-shutdown` als eigene Einheit, weil das Skript den Runner-Dienst stoppt. Während des Auslaufens heißt der Button „Herunterfahren abbrechen“ (`/api/shutdown-cancel` → `factory-shutdown.sh --cancel`). Schutz wie beim Update-Button. Neue Skript-Option `--foreground`: wartet im eigenen Prozess statt per `setsid`. 42/42 Regressionstests; Skript im Container mit Attrappen für `docker` und `systemctl` geprüft (wartet, stoppt den Runner, schaltet aus); Button im Browser mit Mock-Server geprüft (Rückfrage, Zustand, Abbrechen). Ergänzt: Das Dashboard zeigt während des Herunterfahrens Start, Zeitgrenze und die letzten Zeilen aus `factory-shutdown.log` (`runner.shutdown`, `shutdownInfo`). Antwortet der Runner danach nicht mehr, zeigt die Kopfzeile „Factory heruntergefahren“. Behoben: „Runner nicht erreichbar“ wurde nach einer Sekunde vom alten Zustand überschrieben. 43/43 Regressionstests; im Browser mit Mock-Server geprüft (Log, Zeitgrenze, Endmeldung nach 502). Am 3. Dezember 2026 per Selbst-Update übernommen (`c818702`, 43/43 Tests beim Update). Den Button selbst hat noch niemand auf dem Factory-Rechner ausgelöst.
- [x] Erster Durchlauf mit dem Plugin „Skills For Real Engineers“ auf dem Mac (4. Dezember 2026): Der Nutzer nutzt das Plugin statt der Kopien in `~/.claude/skills`. In `mofd/sf-test-pocock` entstand die Spec „Snake-Seite“ (#15) mit Tickets; die Factory prüfte, baute und nahm ab, PR #20 ist gemergt, #15 steht auf `factory:done`.
- [x] Batterie im Dashboard (5. Dezember 2026, PR #9, `b44459d`): Der Factory-Rechner ist ein MacBookPro9,2. `readBattery` liest `/sys/class/power_supply` (Ladung in µAh oder Energie in µWh), der Schnappschuss enthält `runner.battery` (Ladestand, Status, Netzteil, Restzeit, Akku-Kapazität, Ladezyklen). Unter System steht die Zeile „Batterie“; ohne Netzteil erscheint ein gelber Hinweis. Ohne Akku (Server) bleibt die Zeile weg. 44/44 Regressionstests mit den echten Werten des Rechners; im Browser mit Mock-Server geprüft. Beim Prüfen am 5. Dezember lief der Rechner ohne Netzteil (63 %, laut upower noch etwa 4 Stunden). Am 5. Dezember 2026 übernommen; der Runner meldet echte Werte (58 %, ohne Netzteil, ca. 3 Std.).
- [x] Dashboard-Layout (5. Dezember 2026, PR #10, `bc6494c`): System steht oben neben „Gerade in Arbeit“ (3:2), unter 900 px untereinander. Vorschauen stehen jetzt allein unten. Im Browser bei 1400 px und 375 px geprüft. Am 5. Dezember 2026 übernommen.
- [x] Dashboard-Layout überarbeitet und Akku-Badge (5. Dezember 2026, Branch `feat/dashboard-layout-akku-badge`): oben „Gerade in Arbeit“ links und „Aufgaben“ rechts, beide höchstens 320 px hoch mit Scrollen; darunter System links und Kennzahlen rechts. Die Kopfzeile zeigt neben dem Zustand ein Akku-Badge (🔌/🔋 mit Prozent, grün am Netzteil, gelb ohne, rot ab 20 %, Details als Tooltip). Ein Klick auf das Badge springt zum Bereich System und hebt ihn kurz hervor. Im Browser mit Mock-Server geprüft. Als PR #11 gemergt und ausgerollt (`201ec8f`).
- [x] Akku-Schutz (5. Dezember 2026, Branch `feat/akku-schutz`): Ohne Netzteil startet der Runner unter 10 % `factory-shutdown`, unter 5 % `factory-shutdown --now` (neu, ohne Warten). Schwelle: `batteryShutdownPercent` (0 = aus). Runner-Tests 46/46, `--now` mit Attrappen für `systemctl` geprüft. Auf dem Factory-Rechner noch nicht mit echtem Akku geprüft. Als PR #12 gemergt und ausgerollt (`0226d2b`).
- [x] Dashboard bei schmaler Breite repariert (5. Dezember 2026, Branch `fix/dashboard-schmale-breite`): Die Tabelle „Letzte Läufe“ zog die ganze Seite auf 770 px auf. Jetzt scrollt jede breite Tabelle in ihrem Bereich. Mit echtem Schnappschuss des Servers bei 375, 768 und 1280 px geprüft. Als PR #13 gemergt und ausgerollt (`3f538d3`).
- [x] Anleitungsseite auf dem Handy benutzbar (5. Dezember 2026, Branch `fix/anleitungen-handy`): Das angeheftete Menü verdeckte den Text, und die Seite war 1032 px breit. Unter 800 px ist das Menü jetzt zugeklappt, scrollt mit und schließt sich nach der Auswahl. Code-Blöcke scrollen in sich. Im Browser bei 375 und 1280 px geprüft, noch nicht auf einem echten Handy. Als PR #14 gemergt und ausgerollt (`0f3b962`).
- [x] Anleitung: Platte mit USB-Stick entsperren (7. Dezember 2026, Branch `docs/stick-entsperren`): Neuer Abschnitt 13 in `docs/anleitungen.md` mit Einrichten, Test, Wartezeit von 90 Sekunden, Rückweg, Passphrase ändern. Der Ablauf läuft so auf dem Factory-Rechner (Start mit und ohne Stick getestet). Die Schritte 1 bis 15 und 21 bis 25 sind dort in dieser Form gelaufen, die Abschnitte 13.3 bis 13.5 sind nicht erprobt. Noch nicht gemergt.
- [x] Schreibstil festgelegt (3. Dezember 2026): Regelwerk „Schreibstil (verbindlich)“ (ASD-STE100-Prinzipien auf Deutsch, tekom-Leitfaden, ergänzt um unveränderte Fachbegriffe und Du-Form) in neuer `CLAUDE.md` und als Abschnitt in `playbooks/factory.md`, `workflows/pocock/playbook.md` und `playbooks/improve.md`. Für Agents gilt es nur bei deutschen Texten, englische Texte folgen ASD-STE100. `docs/neues-projekt.md` danach überarbeitet. Wirkt auf dem Server erst nach `factory-rollout` (Playbooks liegen im Job-Image).
- [x] Eigene GitHub-Tokens für Container (3. Dezember 2026): `FACTORY_JOB_GH_TOKEN` (Prüfung, Bau, Abnahme, Vorschau-Klon) und `FACTORY_IMPROVE_GH_TOKEN` (Verbesserungs-Lauf) aus `secrets.env`, ohne sie wie bisher der Login des Runners. Der Runner selbst bleibt beim `gh`-Login. Beim Start und bei geänderten Repos prüft er per Push-Probe (`info/refs?service=git-receive-pack`, 200/403/401, ohne zu pushen), ob der Job-Token alle Projekt-Repos beschreiben kann und das Factory-Repo nicht, und ob der Improve-Token das Factory-Repo beschreiben kann (Log `token:warning`). `add-repo.sh` erinnert an die Freigabe im Token. Grenze: Push-Recht schließt bei GitHub das Merge-Recht ein, der Improve-Token kann also im Factory-Repo mergen. 32/32 Regressionstests. Tokens noch nicht angelegt, nicht ausgerollt.
- [x] Selbst-Update (3. Dezember 2026, Config `autoUpdate: { everyMinutes }`, Standard aus): Der Runner holt `origin/<Branch>` und übernimmt nur einen Commit, der per Fast-Forward erreichbar ist, von GitHub als verifiziert gilt und `merge_commit_sha` eines gemergten PRs auf genau diesem Branch ist. Direkte Pushes werden ignoriert, weil die Agents mit demselben GitHub-Login arbeiten und der Runner als root läuft. Danach Auslaufen über `<dataDir>/update-pending`, dann `systemd-run … scripts/self-update.sh`: Fast-Forward, Image unter `:candidate` bauen, Runner-Tests im neuen Image, erst dann Image taggen und Dienst neu starten. Bei Fehlern Rücksetzen auf den alten Commit, Vermerk in `update-failed`, kein erneuter Versuch für diesen Commit. Hängende Updates gibt der Runner nach `jobTimeoutMinutes` + 60 min auf. 29/29 Regressionstests; `self-update.sh` mit echtem Git-Repo und nachgebauten docker/systemctl geprüft (Erfolg und rote Tests); API-Felder an PR #9 in `mofd/sf-test-pocock` bestätigt (Merge-Commit verifiziert und mit PR verknüpft, Agent-Commit im PR nicht verifiziert). Auf dem Factory-Rechner noch nicht ausgerollt und nicht live geprüft.
- [x] Sicheres Herunterfahren (3. Dezember 2026): `scripts/factory-shutdown.sh` (zuerst `shutdown-safe.sh`, umbenannt passend zum Befehl), von `setup.sh` als `factory-shutdown` installiert. Legt `<dataDir>/drain` an; der Runner startet dann keine neuen Phasen und keine Verbesserungs-Läufe mehr, wertet laufende Phasen aber weiter aus und setzt das Zeitlimit durch (Log `runner:draining`/`runner:resumed`). Das Skript wartet vom Terminal gelöst, bis kein Job-Container mehr existiert (Zeitgrenze `jobTimeoutMinutes` + 15 min), stoppt dann den Dienst und schaltet aus. Optionen `--no-poweroff`, `--status`, `--cancel`. 26/26 Regressionstests bestanden (neuer Test für die Sperre), `bash -n` ok. Am 3. Dezember auf dem Factory-Rechner ausgerollt (`setup.sh`); das Ausschalten selbst ist nicht live geprüft. Nach der Umbenennung muss `setup.sh` einmal laufen, weil `factory-rollout` den Befehl nicht neu anlegt.
- [ ] Gesamtzeile in `claude.jsonl` direkt nach einem Bau-Lauf kontrollieren. Bisher nicht möglich, weil der folgende Abnahme-Lauf das Job-Verzeichnis überschreibt.
- [x] GitHub CLI auf dem Factory-Rechner: 2.106.0, kennt `parent` und `subIssues`.
- [x] Entschieden: Der Factory-Rechner wird frisch eingerichtet und klont direkt den Branch `with-multi-model` (umbenannt aus `opencode`), kein Merge nach `main`.
- [x] Factory-Rechner eingerichtet (2. Dezember 2026): Ubuntu 24.04.5, x86_64, 4 CPUs, 7,7 GB RAM. Klon von `with-multi-model` (`2588c64`) nach `/opt/software-factory`, `setup.sh` ohne Fehler (Docker, gh 2.106.0, Bun, Job-Image 4,44 GB für x86_64, systemd-Dienst). Claude-Token per `setup-token` im Job-Image erzeugt (108 Zeichen, Haiku-Test ok), `gh` als root mit Scope `project`. Config: `workflow: pocock`, `check: haiku`, `build: sonnet`, `accept: sonnet`, `jobTimeoutMinutes: 120`, `maxParallel: 2`, Vorschau auf LAN-IP 192.168.178.167. `add-repo.sh mofd/sf-test-pocock` legte Board „Software Factory“ an.
- [x] Erster Lauf auf dem Factory-Rechner mit Spec #6 („Helle und dunkle Darstellung“): Prüfung (haiku) → `/to-tickets` mit Sub-Issues #7, #8 → PR #9 → Abnahme bestanden → `factory:review`, Vorschau gestartet. Dauer etwa 5 Minuten, Kosten laut Log 0,46 USD (check 0,01, build 0,31, accept 0,14). Kein `tick:error`.
- Befunde auf dem Server: `sudo` verlangt ein Passwort, Root-Schritte liefen deshalb über Terminal-Sitzungen des Nutzers. GitHubs Suchindex hat #6 über 8 Minuten nicht unter `--label factory` geführt; erst Entfernen und erneutes Setzen des Labels half. Die Vorschau stürzte für PR #4 im Minutentakt ab, weil das Testprojekt keinen `preview`-Befehl hatte (im Testrepo behoben, PR #4 geschlossen).

- [x] Entschieden am 2. Dezember 2026: OpenCode ist derzeit keine Option. Die Factory bleibt bei Claude Code als Harness; die OpenCode-Planung (Harness, Providerwechsel, `OPENCODE_API_KEY`) ist aus `spec/` entfernt.

Die folgenden Abschnitte dokumentieren die frühere Analyse. Pocock-Punkte darin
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

- [x] Matt Pocock als globalen Ziel-Standardworkflow festgelegt; Starter-Kit bleibt auswählbar.
- [x] Anfangsbudget von 20 EUR/Monat festgehalten.
- [x] Pocock-Anleitung und mitgelieferten Patch untersucht.
- [x] `git apply --check docs/pocock/umbau.patch`: bestanden (damals noch nicht angewendet; inzwischen angewendet, siehe oben).
- [x] Die Original-Skills `implement-spec`/`to-tickets` am im Patch festgelegten Commit gelesen.
- [x] Notwendigkeit von Skill-Kompatibilitätsprüfung, wiederaufnehmbarer Ticketverarbeitung und Begrenzung der Unteragenten festgestellt.
- [x] Betriebsmodell ausdrücklich klargestellt: Factory-Rechner als Laufzeitumgebung; Mac zunächst nur Vorbereitung und Entwicklung.
- [x] Übergabedokumentation unter `spec/` erstellt.

## Nur aus dem früheren Chat übernommen, nicht verifiziert

Der frühere Plan bezeichnete Ubuntu-Einrichtung, SSH-Absicherung, Headless-Betrieb, Codex-CLI-Installation und GitHub-Fork als bereits erledigt. In dieser Arbeit wurde der Factory-Rechner nicht kontaktiert. Diese Angaben ersetzen keine Bestandsaufnahme vor einem Deployment.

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

- [ ] Globale Workflow-Umschaltung und Umgang mit bestehenden Konfigurationen festlegen.
- [ ] Branchbasierte Konfigurationsübernahme aus `sofware-factory-config` implementieren: vor jedem Phasenlauf aktualisieren und validieren, Commit festhalten, bei Abruf-/Validierungsfehler keinen neuen Lauf starten.
- [ ] Projekt-/Runtime-Erweiterungen und nicht webbasierte Abnahme berücksichtigen.
- [ ] Entscheidungen in `spec/` festhalten; nur wesentliche Nutzerpräferenzen erneut klären, bereits getroffene Entscheidungen erhalten.

### 3. Modell-, Kosten- und Ressourcenstrategie

- [ ] Konkrete Claude-Modelle je Phase anhand gemessener Qualität und Kosten festlegen (Modellwahl je Phase ist implementiert, die Zuordnung entscheidet der Nutzer).
- [ ] Durchsetzung des 20-EUR-Monatsbudgets einschließlich laufender Jobs, Wiederholungen, Unteragenten, unbekannter Kosten und Währungsumrechnung spezifizieren.
- [ ] Containerparallelität und Unteragentenparallelität getrennt begrenzen; Zielhardware vor endgültiger Dimensionierung verifizieren.

### 4. Pocock-Integration konkret planen

- [ ] Benötigte lokale und serverseitige Skills sowie deren Abhängigkeiten vollständig erfassen.
- [x] Feste Skill-Version und Lizenzübernahme vorsehen (im Patch: Commit `d6539114…`, Lizenzdatei wird mitkopiert).
- [ ] Mehrstufigen Ablauf, Unteraufgaben, Integrationbranch, Worktrees und Wiederaufnahme konkretisieren.
- [x] Vorhandenen Patch gelesen und angewendet (Commit `e67ffe1`); Konflikte zugunsten der Modellwahl gelöst. Funktion noch nicht praktisch getestet.
- [x] Starter-Kit als alternative globale Auswahl und menschlichen Merge erhalten (statisch geprüft, `starter-kit` bleibt Standard).

### 5. Lokal implementieren und testen

- [ ] Relevante Regressionstests ergänzen: beide Workflows, Fehler, Wiederaufnahme, Budget, Ticket-Duplikate und Unteraufgabenfilter.
- [ ] Images reproduzierbar bauen; benötigte Tool-Versionen festlegen.
- [ ] Kontrollierten Integrationstest in einem Testrepository durchführen; produktive Projekte nicht als unbeabsichtigte Testumgebung verwenden.
- [ ] Änderungen prüfen und für ein getestetes Release vorbereiten; Git-Commits/Pushes nachvollziehbar dokumentieren.

### 6. Auf dem Factory-Rechner bereitstellen

- [ ] Erst nach bestandenem lokalen Teststand: tatsächliches Ubuntu-System, Hardware, Docker, Zugänge und bestehende Installation prüfen.
- [ ] Konfiguration und Daten sichern; konkreten Release- und Rollback-Ablauf festlegen.
- [ ] Getestetes Release auf dem **Factory-Rechner** bereitstellen und Dienst starten.
- [ ] Pocock-Durchlauf dort prüfen, Ressourcen und Kosten messen.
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
