# Neues Projekt anlegen und Aufgaben an die Factory geben

Diese Anleitung gilt für den Fork `mofd/software-factory`, Branch `with-multi-model`, mit dem Workflow **`pocock`**.
Die englische Fassung in ASD-STE100 (Simplified Technical English) steht in [new-project-ste.md](new-project-ste.md).

**So ist die Arbeit verteilt:**

| Wer | Aufgabe |
|---|---|
| **Mac** | Du legst Projekte an, klärst Features mit Claude Code und erzeugst daraus GitHub Issues. |
| **Factory-Rechner** | Er übernimmt jedes Issue mit dem Label `factory`. Er prüft es, zerlegt es in Tickets, entwickelt, nimmt ab und öffnet einen Pull Request (PR). |
| **Du** | Du prüfst den PR und mergst ihn. Die Factory mergt nie selbst. |

In den Befehlen steht `NAME` für den Namen deines neuen Projekts. Ersetze `NAME` jedes Mal.

---

## Teil A: Mac vorbereiten (einmalig)

### A1. Voraussetzungen prüfen

1. Prüf die GitHub-Anmeldung:
   ```bash
   gh auth status
   ```
   Erwartet: `Logged in to github.com account mofd`.
2. Prüf, ob der Factory-Rechner erreichbar ist:
   ```bash
   ssh factory 'systemctl is-active software-factory'
   ```
   Erwartet: `active`.
3. Starte Docker Desktop. Schritt A3 braucht es.
4. Nutze die Claude-Desktop-App (Tab „Code“) oder die Claude-Code-CLI.

### A2. Factory-Skills installieren

Die Factory-Skills stellen unter anderem `/init` bereit. Sie liegen im lokalen Klon der Factory.

```bash
cd ~/Documents/dev/poc/software-factory && ./scripts/install-local-skills.sh
```

Das Skript legt Verknüpfungen in `~/.claude/skills` an. Lass den Ordner `software-factory` deshalb an seinem Platz.

### A3. Matt Pococks Skills installieren

Nutze genau den Stand der Skills, den auch die Factory nutzt. Kopiere ihn dazu aus dem Job-Image:

```bash
mkdir -p ~/.claude/skills && docker run --rm --entrypoint tar software-factory-job:pocock-test -C /home/pwuser/.claude/skills -cf - . | tar -C ~/.claude/skills -xf -
```

Prüf das Ergebnis:

```bash
ls ~/.claude/skills | grep -E '^(setup-matt-pocock-skills|grill-with-docs|to-spec)$'
```

Erwartet: drei Zeilen.

Wenn das Image `software-factory-job:pocock-test` auf dem Mac fehlt, bau es zuerst im Factory-Klon:

```bash
docker build -t software-factory-job:pocock-test -f image/Dockerfile .
```

> Mit der Claude-Code-CLI geht auch: `claude plugin install mattpocock-skills@claude-plugins-official`. Nutze genau einen der beiden Wege. Wenn du beide nutzt, ist jeder Skill doppelt installiert.

Starte danach laufende Claude-Code-Sitzungen neu. Erst dann erkennen sie die Skills.

---

## Teil B: Neues Projekt anlegen (einmal pro Projekt)

### B1. Repo aus der Vorlage anlegen

1. Wechsle in den Ordner für deine Projekte:
   ```bash
   cd ~/Documents/dev
   ```
2. Leg das Repo privat aus der Vorlage an:
   ```bash
   gh repo create mofd/NAME --private --template AlexPEClub/factory-template
   ```
3. Warte 10 Sekunden. GitHub kopiert die Vorlage im Hintergrund.
4. Klone das Repo und wechsle hinein:
   ```bash
   gh repo clone mofd/NAME && cd NAME
   ```
5. Prüf, ob die Vorlage angekommen ist:
   ```bash
   ls docs .factory
   ```
   Erwartet: unter anderem `briefing.md`, `stack.md` und `setup.json`.
6. Wenn der Ordner leer ist, warte 10 Sekunden und führ `git pull` aus.

> Wenn du ein eigenes Template hast, ersetze in Schritt 2 `AlexPEClub/factory-template` durch dein Template. Wie du ein Template anlegst, steht in [Anleitungen, Abschnitt 2.1](anleitungen.md#21-eigenes-template-anlegen).

> `scripts/new-project.sh` erledigt B1 und B2 in einem Schritt. Auf diesem Factory-Rechner scheitert das Skript, weil `sudo` ein Passwort verlangt. Führ B1 und B2 deshalb einzeln aus.

### B2. Projekt an die Factory anbinden

```bash
ssh -t factory "sudo bash -c 'cd /opt/software-factory && ./scripts/add-repo.sh mofd/NAME'"
```

1. Gib das `sudo`-Passwort des Factory-Rechners ein.
2. Prüf die Ausgabe. Sie enthält:
   - die Status-Labels `factory` bis `factory:failed`, jeweils mit einem Häkchen
   - `In /etc/software-factory/config.json eingetragen.`
   - `Mit Board mofd/… verknüpft.`

Die Factory erkennt das neue Repo von selbst. Alle Projekte teilen sich das Board „Software Factory“.

### B2a. Repo im Job-Token freigeben

Die Agents pushen mit dem Fine-grained Token `factory-jobs` (`FACTORY_JOB_GH_TOKEN`). Der Token erreicht nur die Repos, die du freigibst.

1. Öffne https://github.com/settings/personal-access-tokens.
2. Klick auf `factory-jobs`.
3. Klick auf **Edit**.
4. Füg unter **Repository access** das Repo `mofd/NAME` hinzu.
5. Klick auf **Update**.

Der Wert des Tokens bleibt gleich. Auf dem Factory-Rechner änderst du nichts.

> **Achtung:** Gib `software-factory` nie im Job-Token frei. Genau diesen Zugriff soll der Token verhindern.

Optional prüfen:

```bash
ssh factory 'journalctl -u software-factory -n 20 --no-pager -o cat | grep token:warning'
```

- Wenn der Befehl nichts ausgibt, stimmt der Token.
- Wenn dort `darf in mofd/NAME nicht schreiben` steht, wiederhole die Schritte 2 bis 5.
- Wenn `secrets.env` keine Zeile `FACTORY_JOB_GH_TOKEN` enthält, entfällt B2a.

Mehr dazu steht im README, Abschnitt „Eigene GitHub-Tokens für die Container“.

### B3. Briefing schreiben

Öffne `docs/briefing.md` und beschreib in wenigen Sätzen:

- was entstehen soll,
- für wen,
- was besonders wichtig ist.

### B4. Projekt mit `/init` einrichten

1. Öffne den Projektordner in Claude Code.
2. Gib `/init` ein.
3. Beantworte die Fragen. Claude stellt immer nur eine Frage und schlägt eine Antwort vor.
4. Prüf, ob diese Dateien im Projekt liegen:
   - `docs/PRD.md`: Produktbeschreibung
   - `docs/stack.md`: Technik und Regeln
   - `docs/design-system.md`: Gestaltung
   - `features/INDEX.md`: Feature-Liste
   - `.factory/setup.json`: Befehle für Installation, Start, Vorschau und Checks
5. Prüf `.factory/setup.json` auf diese drei Punkte:

   | Feld | Bedingung | Warum |
   |---|---|---|
   | `checks` | enthält mindestens einen Befehl | Nur mit Checks nimmt die Factory ein Ergebnis an. |
   | `preview` | ist gesetzt, wenn dein Projekt kein `npm run build` und kein `npm run start` hat | Sonst stürzt die Vorschau ab. |
   | `install` | erzeugt nur Dateien, die Git schon verfolgt | Sonst blockiert `factory-verify`. Committe dazu eine Lockdatei wie `package-lock.json`. |

6. Wenn das Projekt eine Laufzeit braucht, die das Job-Image nicht hat (zum Beispiel Java), legt `/init` eine `.factory/Dockerfile` an. Prüf diese Datei.

### B5. Matt Pococks Skills im Projekt einrichten

1. Gib in Claude Code `/setup-matt-pocock-skills` ein.
2. Antworte so:

   | Frage | Antwort |
   |---|---|
   | Issue-Tracker | **GitHub** |
   | Triage-Labels | Standard behalten. Für `ready-for-agent` den Namen **`factory`** eintragen. |
   | Domänen-Doku | **Single-Context** |

3. Prüf das Ergebnis:
   - `docs/agents/issue-tracker.md`, `docs/agents/triage-labels.md` und `docs/agents/domain.md` sind da.
   - `CLAUDE.md` enthält den Abschnitt `## Agent skills`.
   - In `docs/agents/triage-labels.md` steht in der Zeile `ready-for-agent` das Label `factory`.

Mit diesem Eintrag setzt `/to-spec` das Label `factory` automatisch. Die Factory übernimmt nur Issues mit diesem Label.

### B6. Optional: Coding Standards

1. Leg im Projekt eine `CODING_STANDARDS.md` an. Die Factory nutzt sie im Code-Review (`/code-review`).
2. Ergänze nach jeder `/retro` die neuen Regeln.

### B7. Committen und pushen

```bash
git add -A && git commit -m "Projekt eingerichtet" && git push
```

Das Projekt ist bereit.

---

## Teil C: Aufgaben (Issues) an die Factory geben

### C1. Feature klären mit `/grill-with-docs`

1. Öffne den Projektordner in Claude Code.
2. Gib `/grill-with-docs` ein, gefolgt von ein, zwei Sätzen zum Feature **mit dem Warum**.
   Beispiel: `/grill-with-docs Ich möchte meine Einträge als CSV exportieren, weil ich sie in Excel auswerten will.`
3. Beantworte die Fragen, bis alles geklärt ist.
4. Wenn dabei `GLOSSARY.md` oder Entscheidungen unter `docs/adr/` entstehen, committe und pushe sie:
   ```bash
   git add -A && git commit -m "Glossar und Entscheidungen" && git push
   ```

### C2. Spec als Issue anlegen mit `/to-spec`

1. Gib **in derselben Sitzung** `/to-spec` ein.
   Die Spec entsteht aus dem Gespräch. Führ vorher deshalb kein `/clear` aus.
2. Claude legt ein GitHub Issue mit dem Label `factory` an. Es enthält die Abschnitte Problem Statement, Solution, User Stories, Implementation Decisions, Testing Decisions und Out of Scope.
3. Prüf das Issue:
   ```bash
   gh issue list -R mofd/NAME --label factory
   ```

**Die Spec ist der Vertrag.** Die Factory entwickelt genau, was im Issue steht, und ändert den Text nie. Wenn du etwas ändern willst, ändere das Issue vor der Prüfung.

### C3. Bug melden (ohne Spec)

Ein Bug braucht keine Spec. Leg das Issue direkt an:

```bash
gh issue create -R mofd/NAME --label factory --title "Bug: KURZE BESCHREIBUNG" --body "Was passiert: …
Was stattdessen passieren soll: …
So kann man es nachstellen: 1. … 2. …"
```

### C4. Kontrollieren, ob die Factory übernimmt

Innerhalb einer Minute bekommt das Issue das Label `factory:new`. Auf dem Board steht es dann in der Spalte „Neu“.

```bash
gh issue view NUMMER -R mofd/NAME --json labels --jq '[.labels[].name]|join(", ")'
```

Wenn nach zwei Minuten nichts passiert, lies Teil D.

### C5. Den Ablauf begleiten

| Status (Label) | Was passiert | Was du tust |
|---|---|---|
| `factory:new` / `checking` | Die Factory prüft die Spec (Modell aus `models.check`) und schreibt Testszenarien. | nichts |
| `factory:question` | Die Factory braucht eine Entscheidung von dir. | im Issue antworten |
| `factory:rejected` | Die Factory kann die Spec so nicht bauen. | Spec-Issue überarbeiten, dann im Issue kommentieren |
| `factory:approved` | Das Issue wartet auf einen freien Platz. | nichts |
| `factory:working` | `/to-tickets` legt Sub-Issues an. Dann setzt `/implement-spec` sie um und öffnet einen PR. | nichts |
| `factory:accepting` | Ein unabhängiger Agent testet im Browser. Bei Fehlern gibt er höchstens zweimal an die Entwicklung zurück. | nichts |
| `factory:review` | Der PR ist fertig. | PR prüfen, dann mergen oder Änderungen ins Issue schreiben |
| `factory:done` | Du hast den PR gemergt. | nichts |
| `factory:failed` | Ein technischer Fehler hat den Lauf gestoppt. | im Issue kommentieren, dann versucht es die Factory erneut |

Die Tickets (Sub-Issues) bekommen **kein** Label `factory`. Die Factory setzt sie zusammen mit ihrer Spec um. Der Merge schließt sie.

Den Überblick über alle Projekte zeigt das Dashboard: `http://192.168.178.167:4000`. Es ist nur im Heimnetz erreichbar. Der Login ist derselbe wie bei der Vorschau (siehe C6). Das Dashboard zeigt, welche Phase gerade läuft, alle offenen Aufgaben, die letzten Läufe und die Kennzahlen aus `factory-stats`.

### C6. PR prüfen und mergen

1. Öffne den Link aus dem Kommentar „Abnahme bestanden, bereit zum Review“.
2. Lies den PR-Text und den Abnahmebericht. Achte besonders auf den Abschnitt „Merge Danger“.
3. Öffne die Vorschau: `http://192.168.178.167:4001`. Sie ist nur im Heimnetz erreichbar.
4. Melde dich als `factory` an. Das Passwort zeigt dieser Befehl:
   ```bash
   ssh -t factory "sudo jq -r .preview.password /etc/software-factory/config.json"
   ```
5. Wenn etwas nicht passt, schreib es als Kommentar ins **Issue**. Die Factory arbeitet am selben PR weiter.
6. Wenn alles passt, merge den PR. Die Factory setzt das Issue danach auf `factory:done`.
7. Optional: Führ in Claude Code `/retro` aus und ergänze daraus `CODING_STANDARDS.md`.

---

## Teil D: Wenn etwas hakt

| Problem | Prüfen und beheben |
|---|---|
| Das Issue bekommt kein `factory:new`. | Hat das Issue das Label `factory`? Hast du das Repo angebunden (B2)? Log ansehen: `ssh factory 'journalctl -u software-factory -n 30 --no-pager -o cat'` |
| Die Agents können nicht pushen. | Gib das Repo im Job-Token frei (B2a). |
| Im Log steht `tick:error` mit „Modellname“. | `/etc/software-factory/config.json` enthält einen ungültigen Modellnamen. Erlaubt sind `sonnet`, `opus`, `haiku`, `opusplan`, `default` oder `claude-…`. |
| Im Log steht `issues:fallback`. | Die GitHub-API war gestört. Die Factory hat die Suche genutzt und arbeitet weiter. Wenn es sich wiederholt, prüf githubstatus.com. |
| Die Vorschau stürzt immer wieder ab (`preview:stopped … abgestürzt`). | `.factory/setup.json` braucht einen `preview`-Befehl, der auf `$PORT` und `0.0.0.0` startet. |
| Der Bau scheitert an `factory-verify`. | Prüf, ob `install` Dateien erzeugt, die Git nicht verfolgt (zum Beispiel eine Lockdatei). Committe diese Dateien. |
| Der PR fehlt in der Liste auf github.com. | Bei GitHub-Störungen hinkt die Suche hinterher. Der direkte Link aus dem Issue funktioniert. |

Den Workflow (`pocock` oder `starter-kit`) stellst du für die ganze Factory ein, nicht pro Projekt. Siehe [pocock-workflow.md](pocock-workflow.md).

---

## Teil E: Factory-Rechner sicher ausschalten

```bash
ssh -t factory "sudo factory-shutdown"
```

1. Gib das `sudo`-Passwort ein.
2. Schließ das Terminal, wenn du willst. Der Factory-Rechner wartet selbstständig weiter.

Danach passiert Folgendes:

1. Die Factory startet keine neuen Phasen mehr.
2. Laufende Phasen (Prüfung, Bau, Abnahme) laufen zu Ende. Die Factory wertet sie aus.
3. Der Runner stoppt, und der Rechner schaltet sich aus.

Das dauert höchstens `jobTimeoutMinutes` plus 15 Minuten.

| Befehl | Wirkung |
|---|---|
| `ssh -t factory "sudo factory-shutdown --status"` | zeigt, worauf der Rechner wartet |
| `ssh -t factory "sudo factory-shutdown --cancel"` | bricht ab, die Factory arbeitet normal weiter |
| `ssh -t factory "sudo factory-shutdown --no-poweroff"` | stoppt nur den Runner, der Rechner bleibt an (Wartung) |

Nach dem Einschalten startet die Factory von selbst. Sie macht jedes Issue an seinem Status weiter, zum Beispiel bei `factory:approved` oder `factory:accepting`.

> Wenn der Befehl `factory-shutdown` fehlt, ist der Factory-Rechner auf einem älteren Stand. Führ dann aus: `ssh -t factory "sudo bash -c 'cd /opt/software-factory && git pull --ff-only && ./setup.sh'"`
