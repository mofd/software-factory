# Neues Projekt anlegen und Aufgaben an die Factory geben

Schritt-für-Schritt-Anleitung für diesen Fork (`mofd/software-factory`, Branch `with-multi-model`) mit dem Workflow **`pocock`**.
Eine Fassung in ASD-STE100 (Simplified Technical English) steht in [new-project-ste.md](new-project-ste.md).

**So ist die Arbeit verteilt:**

- **Mac:** Hier legst du Projekte an, klärst Features mit Claude Code und erzeugst daraus GitHub Issues.
- **Factory-Rechner:** Er übernimmt jedes Issue mit dem Label `factory`. Er prüft, zerlegt in Tickets, entwickelt, nimmt ab und öffnet einen Pull Request.
- **Du:** Du prüfst den Pull Request und mergst ihn. Die Factory mergt nie selbst.

In den Befehlen steht `NAME` für den Namen deines neuen Projekts. Ersetze ihn jedes Mal.

---

## Teil A: Mac vorbereiten (einmalig)

### A1. Voraussetzungen prüfen

1. Prüf die GitHub-Anmeldung:
   ```bash
   gh auth status
   ```
   Erwartet: `Logged in to github.com account mofd`.
2. Prüf, dass der Factory-Rechner erreichbar ist:
   ```bash
   ssh factory 'systemctl is-active software-factory'
   ```
   Erwartet: `active`.
3. Starte Docker Desktop. Du brauchst es in Schritt A3.
4. Für die Arbeit mit Claude Code nutzt du die Claude-Desktop-App (Tab „Code“) oder die Claude-Code-CLI.

### A2. Factory-Skills installieren

Die Factory-Skills stellen unter anderem `/init` bereit. Sie liegen im lokalen Klon der Factory.

```bash
cd ~/Documents/dev/poc/software-factory && ./scripts/install-local-skills.sh
```

Das Skript legt Verknüpfungen in `~/.claude/skills` an. Verschieb den Ordner `software-factory` danach nicht mehr.

### A3. Matt Pococks Skills installieren

Am besten nutzt du **genau den Stand, den auch die Factory nutzt**. Du kopierst ihn deshalb aus dem Job-Image:

```bash
mkdir -p ~/.claude/skills && docker run --rm --entrypoint tar software-factory-job:pocock-test -C /home/pwuser/.claude/skills -cf - . | tar -C ~/.claude/skills -xf -
```

Prüf das Ergebnis:

```bash
ls ~/.claude/skills | grep -E '^(setup-matt-pocock-skills|grill-with-docs|to-spec)$'
```

Erwartet: drei Zeilen.

Fehlt das Image `software-factory-job:pocock-test` auf dem Mac, baust du es zuerst im Factory-Klon:
```bash
docker build -t software-factory-job:pocock-test -f image/Dockerfile .
```

> Alternative mit der Claude-Code-CLI: `claude plugin install mattpocock-skills@claude-plugins-official`. Nutze nur **einen** der beiden Wege, sonst hast du jeden Skill doppelt.

Starte danach eine laufende Claude-Code-Sitzung neu, damit sie die Skills erkennt.

---

## Teil B: Neues Projekt anlegen (einmal pro Projekt)

### B1. Repo aus der Vorlage anlegen

1. Wechsle in den Ordner für deine Projekte:
   ```bash
   cd ~/Documents/dev
   ```
2. Leg das Repo auf GitHub an, privat und aus der Vorlage:
   ```bash
   gh repo create mofd/NAME --private --template AlexPEClub/factory-template
   ```
3. Warte etwa zehn Sekunden. GitHub kopiert die Vorlage im Hintergrund.
4. Klone das Repo und wechsle hinein:
   ```bash
   gh repo clone mofd/NAME && cd NAME
   ```
5. Prüf, dass die Vorlage angekommen ist:
   ```bash
   ls docs .factory
   ```
   Erwartet: unter anderem `briefing.md`, `stack.md` und `setup.json`. Ist der Ordner leer, warte kurz und führ `git pull` aus.

> `scripts/new-project.sh` macht B1 und B2 in einem Schritt. Auf diesem Factory-Rechner funktioniert das nicht, weil `sudo` dort ein Passwort verlangt. Nimm deshalb die Schritte B1 und B2.

### B2. Projekt an die Factory anbinden

```bash
ssh -t factory "sudo bash -c 'cd /opt/software-factory && ./scripts/add-repo.sh mofd/NAME'"
```

1. Gib das `sudo`-Passwort des Factory-Rechners ein.
2. Prüf die Ausgabe:
   - die Status-Labels `factory` bis `factory:failed`, jeweils mit einem Häkchen
   - `In /etc/software-factory/config.json eingetragen.`
   - `Mit Board mofd/… verknüpft.`

Ein Neustart der Factory ist nicht nötig. Alle Projekte teilen sich das Board „Software Factory“.

### B2a. Repo im Job-Token freigeben

Die Agents pushen mit dem Fine-grained Token `factory-jobs` (`FACTORY_JOB_GH_TOKEN`). Er erreicht nur die Repos, die du freigibst.

1. Öffne https://github.com/settings/personal-access-tokens.
2. Klick auf `factory-jobs`, dann auf **Edit**.
3. Füg unter **Repository access** das Repo `mofd/NAME` hinzu.
4. Klick auf **Update**.

Der Wert des Tokens bleibt gleich. Auf dem Factory-Rechner änderst du nichts.

> **Achtung:** Gib `software-factory` nie im Job-Token frei. Genau das soll der Token verhindern.

Optional prüfen:

```bash
ssh factory 'journalctl -u software-factory -n 20 --no-pager -o cat | grep token:warning'
```

Keine Ausgabe heißt: alles in Ordnung. Steht dort `darf in mofd/NAME nicht schreiben`, wiederhole Schritt 3. Ohne Job-Token (keine Zeile `FACTORY_JOB_GH_TOKEN` in `secrets.env`) entfällt dieser Schritt. Mehr dazu: README, Abschnitt „Eigene GitHub-Tokens für die Container“.

### B3. Briefing schreiben

Öffne `docs/briefing.md` und beschreib in wenigen Sätzen:

- was entstehen soll,
- für wen,
- was besonders wichtig ist.

### B4. Projekt mit `/init` einrichten

1. Öffne den Projektordner in Claude Code.
2. Gib ein: `/init`
3. Beantworte die Fragen. Claude stellt immer nur eine Frage und schlägt eine Antwort vor.
4. Am Ende liegen diese Dateien im Projekt:
   - `docs/PRD.md`: Produktbeschreibung
   - `docs/stack.md`: Technik und Regeln
   - `docs/design-system.md`: Gestaltung
   - `features/INDEX.md`: Feature-Liste
   - `.factory/setup.json`: Befehle für Installation, Start, Vorschau und Prüfungen
5. Prüf `.factory/setup.json` auf diese drei Punkte:
   - **`checks`** enthält mindestens einen Befehl. Ohne Checks gilt nichts als geprüft.
   - **`preview`** ist gesetzt, wenn dein Projekt kein `npm run build` und kein `npm run start` hat. Sonst stürzt die Vorschau ab.
   - **`install`** erzeugt keine neuen, ungetrackten Dateien. Committe eine Lockdatei wie `package-lock.json` mit, sonst blockiert sie `factory-verify`.
6. Braucht das Projekt eine Laufzeit, die das Job-Image nicht hat, etwa Java, legt `/init` eine `.factory/Dockerfile` an. Prüf sie.

### B5. Matt Pococks Skills im Projekt einrichten

1. Gib in Claude Code ein: `/setup-matt-pocock-skills`
2. Antworte so:

   | Frage | Antwort |
   |---|---|
   | Issue-Tracker | **GitHub** |
   | Triage-Labels | Standard behalten, aber für `ready-for-agent` den Namen **`factory`** eintragen |
   | Domänen-Doku | **Single-Context** |

3. Prüf das Ergebnis:
   - `docs/agents/issue-tracker.md`, `docs/agents/triage-labels.md` und `docs/agents/domain.md` sind da.
   - In `CLAUDE.md` gibt es den Abschnitt `## Agent skills`.
   - In `docs/agents/triage-labels.md` steht in der Zeile `ready-for-agent` das Label `factory`.

Das Label `factory` ist wichtig. Nur damit setzt `/to-spec` es später automatisch, und nur dann übernimmt die Factory das Issue.

### B6. Optional: Coding Standards

Leg eine `CODING_STANDARDS.md` im Projekt an. Die Factory nutzt sie im Code-Review (`/code-review`). Nach jeder `/retro` kannst du neue Regeln ergänzen.

### B7. Committen und pushen

```bash
git add -A && git commit -m "Projekt eingerichtet" && git push
```

Das Projekt ist bereit.

---

## Teil C: Aufgaben (Issues) an die Factory geben

### C1. Feature klären mit `/grill-with-docs`

1. Öffne den Projektordner in Claude Code.
2. Gib ein: `/grill-with-docs` und beschreib das Feature in ein, zwei Sätzen, **mit dem Warum**.
   Beispiel: `/grill-with-docs Ich möchte meine Einträge als CSV exportieren, weil ich sie in Excel auswerten will.`
3. Beantworte die Fragen, bis alles geklärt ist.
4. Dabei entstehen eventuell `GLOSSARY.md` und Entscheidungen unter `docs/adr/`. Committe und pushe sie:
   ```bash
   git add -A && git commit -m "Glossar und Entscheidungen" && git push
   ```

### C2. Spec als Issue anlegen mit `/to-spec`

1. Gib **in derselben Sitzung** ein: `/to-spec`
   Führ vorher kein `/clear` aus, denn die Spec entsteht aus dem Gespräch.
2. Claude legt ein GitHub Issue an. Es enthält die Abschnitte Problem Statement, Solution, User Stories, Implementation Decisions, Testing Decisions und Out of Scope. Das Issue bekommt das Label `factory`.
3. Prüf das Issue:
   ```bash
   gh issue list -R mofd/NAME --label factory
   ```

**Die Spec ist der Vertrag.** Die Factory entwickelt genau das, was im Issue steht, und ändert den Text nie. Willst du etwas ändern, tust du das vor der Prüfung selbst.

### C3. Bug melden (ohne Spec)

Für einen Fehler brauchst du keine Spec. Leg das Issue direkt an:

```bash
gh issue create -R mofd/NAME --label factory --title "Bug: KURZE BESCHREIBUNG" --body "Was passiert: …
Was stattdessen passieren soll: …
So kann man es nachstellen: 1. … 2. …"
```

### C4. Kontrollieren, dass die Factory übernimmt

Innerhalb einer Minute bekommt das Issue das Label `factory:new` und steht auf dem Board in der Spalte „Neu“.

```bash
gh issue view NUMMER -R mofd/NAME --json labels --jq '[.labels[].name]|join(", ")'
```

Passiert nach zwei Minuten nichts, schau in Teil D nach.

### C5. Den Ablauf begleiten

| Status (Label) | Was passiert | Was du tust |
|---|---|---|
| `factory:new` / `checking` | Die Spec wird geprüft (Modell aus `models.check`), Testszenarien entstehen | nichts |
| `factory:question` | Etwas ist unklar | im Issue antworten |
| `factory:rejected` | So nicht baubar | Spec-Issue überarbeiten, dann im Issue kommentieren |
| `factory:approved` | wartet auf einen freien Platz | nichts |
| `factory:working` | `/to-tickets` legt Sub-Issues an, dann setzt `/implement-spec` sie um und öffnet einen PR | nichts |
| `factory:accepting` | Ein unabhängiger Agent testet im Browser. Bei Fehlern geht es zurück, höchstens zweimal | nichts |
| `factory:review` | Der PR ist fertig | prüfen, dann mergen oder Änderungen ins Issue schreiben |
| `factory:done` | Der PR ist gemergt | nichts |
| `factory:failed` | Technisch hängen geblieben | im Issue kommentieren, dann versucht es die Factory erneut |

Die Tickets (Sub-Issues) bekommen **kein** Label `factory`. Sie werden zusammen mit ihrer Spec umgesetzt und beim Merge geschlossen.

### C6. Pull Request prüfen und mergen

1. Öffne den Link aus dem Kommentar „Abnahme bestanden, bereit zum Review“.
2. Lies den PR-Text und den Abnahmebericht. Achte besonders auf den Abschnitt „Merge Danger“.
3. Sieh dir die Vorschau an: `http://192.168.178.167:4001`. Sie ist nur im Heimnetz erreichbar. Login ist `factory`, das Passwort holst du so:
   ```bash
   ssh -t factory "sudo jq -r .preview.password /etc/software-factory/config.json"
   ```
4. Passt etwas nicht? Schreib es als Kommentar ins **Issue**. Die Factory arbeitet am selben PR weiter.
5. Passt alles? Merge den PR. Die Factory setzt das Issue danach auf `factory:done`.
6. Optional: Führ in Claude Code `/retro` aus und ergänze daraus `CODING_STANDARDS.md`.

---

## Teil E: Factory-Rechner sicher ausschalten

```bash
ssh -t factory "sudo factory-shutdown"
```

1. Gib das `sudo`-Passwort ein.
2. Die Factory startet keine neuen Phasen mehr. Laufende Phasen (Prüfung, Bau, Abnahme) laufen zu Ende und werden ausgewertet. Danach stoppt der Runner und der Rechner schaltet sich aus. Das dauert höchstens `jobTimeoutMinutes` plus 15 Minuten.
3. Du kannst das Terminal sofort schließen. Das Warten läuft auf dem Rechner weiter.

| Befehl | Wirkung |
|---|---|
| `ssh -t factory "sudo factory-shutdown --status"` | zeigt, worauf gewartet wird |
| `ssh -t factory "sudo factory-shutdown --cancel"` | bricht ab, die Factory arbeitet normal weiter |
| `ssh -t factory "sudo factory-shutdown --no-poweroff"` | stoppt nur den Runner, der Rechner bleibt an (Wartung) |

Nach dem Einschalten startet die Factory von selbst. Issues, die zum Beispiel auf `factory:approved` oder `factory:accepting` stehen, macht sie dort weiter.

> Fehlt der Befehl `factory-shutdown`, ist der Factory-Rechner auf einem älteren Stand. Dann `ssh -t factory "sudo bash -c 'cd /opt/software-factory && git pull --ff-only && ./setup.sh'"` ausführen.

## Teil D: Wenn etwas hakt

| Problem | Prüfen / Lösung |
|---|---|
| Issue bekommt kein `factory:new` | Hat es das Label `factory`? Ist das Repo angebunden (B2)? Bei Push-Fehlern: Repo im Job-Token freigegeben (B2a)? Log ansehen: `ssh factory 'journalctl -u software-factory -n 30 --no-pager -o cat'` |
| Im Log steht `tick:error` mit „Modellname“ | In `/etc/software-factory/config.json` steht ein ungültiger Modellname. Erlaubt sind `sonnet`, `opus`, `haiku`, `opusplan`, `default` oder `claude-…` |
| Im Log steht `issues:fallback` | GitHubs API war kurz gestört. Die Factory hat die Suche genutzt und arbeitet weiter. Wiederholt es sich, prüf githubstatus.com |
| Vorschau stürzt immer wieder ab (`preview:stopped … abgestürzt`) | In `.factory/setup.json` fehlt `preview` oder der Befehl startet nicht auf `$PORT` und `0.0.0.0` |
| Bau scheitert an `factory-verify` | Prüf, ob `install` ungetrackte Dateien erzeugt (zum Beispiel eine Lockdatei). Committe sie |
| PR fehlt in der Liste auf github.com | Bei GitHub-Störungen hinkt die Suche hinterher. Der direkte Link aus dem Issue funktioniert trotzdem |

Den Workflow (`pocock` oder `starter-kit`) stellst du für die ganze Factory ein, nicht pro Projekt. Siehe [pocock-workflow.md](pocock-workflow.md).
