# Software Factory

### Modelle je Aufgabe

Die originale Claude-Code-Anbindung unterstützt optional Modellzuordnungen in
`/etc/software-factory/config.json`:

```json
{
  "model": "sonnet",
  "models": {
    "check": "haiku",
    "build": "sonnet",
    "accept": "opus",
    "improve": "sonnet"
  }
}
```

Diese Auswahl ist ein Beispiel, keine Qualitätsgarantie. Ohne Zuordnung für eine
Phase gilt weiterhin `model`; bestehende Konfigurationen bleiben kompatibel.
Erlaubt sind die Kurznamen `sonnet`, `opus`, `haiku`, `opusplan`, `default`
oder volle Modell-IDs (`claude-…`), jeweils optional mit `[1m]`. Ein anderer Name
(z. B. ein Tippfehler) wird beim Laden abgewiesen: Es startet dann kein neuer Lauf,
und der Fehler steht im Log. Ob ein formal gültiger Name auch für deinen Zugang
verfügbar ist, zeigt sich erst beim Lauf.
Der Runner lädt die lokale Konfiguration in jeder Abfragerunde neu. Bereits
laufende Container behalten ihr Modell. Architektur, Umsetzung und Tests innerhalb
einer Build-Phase verwenden deren Modell; es gibt keine automatische Eskalation.

Eine Software Factory mit Claude Code, die rund um die Uhr auf deinem eigenen Server läuft.

Optional: Matt Pococks Workflow, siehe [docs/pocock-workflow.md](docs/pocock-workflow.md) (Umbau aktiv in diesem Fork).
Neues Projekt anlegen und Issues erzeugen: [docs/neues-projekt.md](docs/neues-projekt.md) (in ASD-STE100: [docs/new-project-ste.md](docs/new-project-ste.md)).

> 🖥️ **Server:** Die Factory läuft auf einem Linux-VPS. Getestet ist sie auf dem **Hostinger KVM 2** (2 CPU-Kerne, 8 GB RAM) mit der Vorlage „Ubuntu 24.04 mit Claude Code“.
> Server holen: **[hostinger.com/alexclaude](https://hostinger.com/alexclaude)**. Mit dem Code **`ALEXCLAUDE`** sparst du zusätzlich 10 %.
> Einrichtung Schritt für Schritt: **[docs/hostinger-vps-setup.md](docs/hostinger-vps-setup.md)**
>
> _Affiliate-Link: Wenn du darüber kaufst, bekomme ich eine Provision. Für dich ändert sich am Preis nichts, mit dem Code wird es günstiger._

**Du entscheidest, was gebaut wird. Die Factory baut es.**

1. Du schreibst lokal mit Claude Code die Spec (`/write-spec`), prüfst sie und pushst sie.
2. Du übergibst sie mit `/to-factory` an die Factory. Das legt ein GitHub Issue mit Label `factory` an, das auf die Spec zeigt.
3. Ein Agent auf deinem Server prüft die Spec und schreibt Testszenarien. Ein zweiter Agent entwickelt: Architektur, Umsetzung, Tests, Pull Request mit Belegen (Checks, Screenshots, getroffene Annahmen). Ein dritter, unabhängiger Agent nimmt das Ergebnis mit den Testszenarien ab, die der Entwickler nie gesehen hat. Ist etwas unklar, fragt die Factory im Issue nach und macht weiter, sobald du antwortest.
4. Du prüfst den Pull Request und mergst. **Gemergt wird immer von dir.**

Bugs gehen auch ohne Spec: Issue mit Label `factory` anlegen und beschreiben, was falsch ist und was du erwartest.

**Status auf dem Board:** Neu → In Prüfung → Rückfrage / Abgelehnt → Freigegeben → In Arbeit (Architektur · Umsetzung · Tests) → Abnahme → Review → Fertig, bei technischen Fehlern Fehlgeschlagen. Prüfung, Entwicklung und Abnahme sind getrennte Läufe in eigenen Containern: Neue Issues werden sofort geprüft, entwickelt wird, sobald ein Platz frei ist.

> 🚧 Erste Version, in aktiver Entwicklung.

> 🧩 **Optional: Matt Pococks Workflow.** Die Factory lässt sich mit einem Prompt auf den Entwicklungsworkflow und die Skills von [Matt Pocock](https://github.com/mattpocock/skills) umbauen (`/grill-with-docs` → `/to-spec` lokal, Tickets, Umsetzung und Review auf dem Server). Anleitung: **[docs/pocock-workflow.md](docs/pocock-workflow.md)**

## So funktioniert es

```
GitHub Issue (Label "factory")
        │
        ▼
Runner auf deinem Server ── prüft jede Minute die Issues
        │
        ▼
Eigener Docker-Container pro Issue
  └─ Claude Code + Playbook + Workflow-Skills
       Triage → Analyse → Umsetzung → Prüfung → Pull Request
        │
        ├─ unklar?  → Frage als Kommentar im Issue, wartet auf dich
        └─ fertig?  → Pull Request mit Checks + Screenshots
                          │
                          ▼
                    Du reviewst und mergst
```

- **Runner** (`runner/`): kleiner Dienst auf dem Server. Holt Issues, startet Container, setzt Labels und Board-Status. Schreibt selbst keinen Code.
- **Job-Image** (`image/`): Claude Code, GitHub CLI, git, Node und Chromium (für Tests und Screenshots).
- **Playbook** (`playbooks/factory.md`): die festen Regeln für jeden Lauf. Stages melden, bei Unklarheit fragen statt raten, Pflicht-Checks, nie selbst mergen.
- **Workflow** (`workflows/starter-kit/`): wie entwickelt wird. Standard ist der Workflow aus dem [AI Coding Starter Kit](https://github.com/AlexPEClub/ai-coding-starter-kit): `architecture → build → qa` auf Basis deiner Spec, mit getrennten Dateien pro Feature (`spec.md`, `design.md`, `qa-report.md`). Austauschbar, siehe [workflow.md](workflows/starter-kit/workflow.md).
- **Stack-Packs** (`workflows/starter-kit/stacks/`): Regeln für einen bestimmten Stack (z. B. `nextjs`, `supabase`). Welche gelten, steht in `docs/stack.md` des Projekts. Die Factory ist stack-unabhängig.
- **Lokale Skills** (`local-skills/`): `init` (Projekt aufsetzen inkl. Stack), `write-spec` (Spec im Interview erarbeiten), `to-factory` (an die Factory übergeben). Einmal pro Rechner installieren: `./scripts/install-local-skills.sh`.
- **Projekt-Vorlage**: [factory-template](https://github.com/AlexPEClub/factory-template), stack-unabhängig. Neues Projekt: `./scripts/new-project.sh mein-projekt`.

## Voraussetzungen

- Ein Linux-Server mit Ubuntu 24.04, mindestens 2 vCPU und 8 GB RAM
- Ein Claude-Abo (Pro, Max, Team oder Enterprise) **oder** ein Anthropic-API-Key
- Ein GitHub-Account

## Schnellstart

```bash
git clone https://github.com/AlexPEClub/software-factory.git /opt/software-factory
cd /opt/software-factory
./setup.sh
```

Danach:
1. **Claude-Login:** auf deinem Rechner `claude setup-token` ausführen und den Token als `CLAUDE_CODE_OAUTH_TOKEN=...` in `/etc/software-factory/secrets.env` eintragen
2. **GitHub-Login** auf dem Server: `gh auth login -s project`
3. **Factory starten:** `systemctl restart software-factory`
4. **Auf deinem Rechner:** `./scripts/install-local-skills.sh`, dann `FACTORY_SERVER=root@DEINE-IP ./scripts/new-project.sh mein-projekt`. Legt das Repo aus der Vorlage an und bindet es samt Labels und Kanban-Board an die Factory an. Ein bestehendes Repo bindest du stattdessen auf dem Server mit `./scripts/add-repo.sh dein-name/dein-repo` an.
5. Im Projekt: Briefing in `docs/briefing.md` → `/init` → pro Feature `/write-spec` → `/to-factory`

Die ausführliche Schritt-für-Schritt-Anleitung (inkl. Server bei Hostinger): [docs/hostinger-vps-setup.md](docs/hostinger-vps-setup.md).

## Messen und verbessern

Jeder Lauf wird mit Dauer, Schritten und Ergebnis in `/var/lib/software-factory/metrics.jsonl` festgehalten. Auswertung auf dem Server:

```bash
factory-stats            # alles
factory-stats --tage 7   # letzte Woche
```

Weil jede Aufgabe denselben Ablauf durchläuft, siehst du so, ob eine Änderung am Playbook, an den Skills oder am Modell etwas bringt: Laufzeit pro Aufgabe, Anteil Rückfragen, wie oft die Abnahme beim ersten Mal besteht.

## Dashboard

Die Factory zeigt ihren Zustand im Browser: `http://<preview.host>:4000`, Login `factory` mit dem Passwort aus `preview.password`. Mit `preview.domain` läuft es über HTTPS.

| Bereich | Inhalt |
|---|---|
| Gerade in Arbeit | laufende Phasen mit Issue, Phase, Schritt (Architektur, Umsetzung, Tests), Modell, Laufzeit und Zeitlimit; belegte Plätze |
| Aufgaben | offene Issues mit Label `factory` und ihrem Status |
| Kennzahlen | dieselben Zahlen wie `factory-stats`, für 7 Tage oder gesamt |
| Letzte Läufe | die 25 neuesten Läufe mit Ergebnis, Dauer, Modell und Kosten |
| Vorschauen | Links auf die laufenden Vorschauen |
| System | Version, Workflow, Modelle, Selbst-Update, GitHub-Zugang, Batterie (bei einem Laptop), Token- und Akku-Warnungen; Hinweis beim Auslaufen (Shutdown, Update) |

Der Link **Anleitungen** oben im Dashboard öffnet alle Anleitungen zur Nutzung als Hilfeseite: Übersicht ([docs/anleitungen.md](docs/anleitungen.md)), neues Projekt, Pocock-Workflow und die englische STE-Fassung. Der Runner rendert dafür nur die Dateien aus der Liste `GUIDES` in `runner/main.ts`. Links auf andere Dateien im Repo führen auf GitHub. Das Suchfeld oben durchsucht alle Anleitungen. Den Suchindex liefert der Runner unter `/anleitungen/suche.json`, gesucht wird im Browser.

Der Button „Jetzt nach Updates suchen“ unter System startet die Update-Prüfung sofort, ohne die 15 Minuten abzuwarten:

- Es gelten dieselben Regeln wie beim Selbst-Update. Der Runner übernimmt nur den verifizierten Merge-Commit eines gemergten PRs.
- Laufende Phasen enden zuerst. Der Button erzwingt kein Update.
- Das Dashboard zeigt das Ergebnis: aktuell, Update ausstehend (mit PR) oder nicht übernommen (mit Grund).
- Der Runner nimmt den Aufruf nur mit dem Header `X-Factory-Action` an. Wenn der Browser `Origin` oder `Sec-Fetch-Site` mitschickt, müssen beide auf die eigene Seite zeigen. So kann eine fremde Seite den Button nicht über deinen angemeldeten Browser auslösen. Abgelehnte Aufrufe stehen als `dashboard:rejected` im Log.
- Die Seite ruft `GET /api/update-check` auf. Safari schickt den Caddy-Login bei einem POST per fetch nicht mit. Caddy würde dann mit 401 antworten.
- Wenn `autoUpdate` in der Config fehlt, ist der Button gesperrt.

Der rote Button **Factory herunterfahren** unter System startet denselben Ablauf wie `factory-shutdown`. Vorher fragt die Seite nach. Laufende Phasen enden zuerst, dann schaltet sich der Rechner aus. Solange er noch wartet, heißt der Button **Herunterfahren abbrechen**. Darunter zeigt das Dashboard die offenen Phasen, die Zeitgrenze und die letzten Zeilen aus `/var/log/factory-shutdown.log`. Antwortet der Runner danach nicht mehr, zeigt die Kopfzeile „Factory heruntergefahren“ statt „Runner nicht erreichbar“. Der Runner startet `scripts/factory-shutdown.sh --foreground` per `systemd-run` als eigene Einheit `factory-shutdown`, weil das Skript den Runner-Dienst stoppt. Es gilt derselbe Schutz wie beim Update-Button.

Die Seite aktualisiert sich alle 10 Sekunden. Der Runner liefert sie nur auf `127.0.0.1:5000` aus. Von außen erreichbar ist sie nur über Caddy mit Passwort. Ohne `preview`-Konfiguration erreichst du sie per SSH-Tunnel: `ssh -L 5000:127.0.0.1:5000 factory`, dann `http://localhost:5000`. Abschalten: `"dashboard": false`.

## Sicher herunterfahren

```bash
factory-shutdown                 # laufende Phasen fertig auswerten, dann Runner stoppen und ausschalten
factory-shutdown --no-poweroff   # nur auslaufen lassen und Runner stoppen (Wartung)
factory-shutdown --status        # worauf gewartet wird
factory-shutdown --cancel        # abbrechen, Factory arbeitet weiter
factory-shutdown --foreground    # wie ohne Option, wartet im eigenen Prozess (für systemd-run, nutzt das Dashboard)
factory-shutdown --now           # ohne Warten stoppen und ausschalten, laufende Phasen brechen ab (Akku-Schutz)
```

Die Factory startet keine neuen Phasen mehr, bringt die laufenden zu Ende und schaltet dann ab (spätestens nach `jobTimeoutMinutes` plus 15 Minuten). Nach dem Hochfahren macht sie bei den Issues dort weiter, wo sie stehen. Das Warten läuft vom Terminal gelöst, ein SSH-Abbruch stört es nicht. Verlauf: `/var/log/factory-shutdown.log`.

### Akku-Schutz

Läuft der Factory-Rechner ohne Netzteil, fährt der Runner ihn rechtzeitig herunter. Er prüft den Akku alle 30 Sekunden und handelt nach zwei Messungen in Folge.

| Ladestand ohne Netzteil | Aktion |
|---|---|
| unter 10 % | `factory-shutdown`: Laufende Phasen enden zuerst, dann schaltet sich der Rechner aus. |
| unter 5 % | `factory-shutdown --now`: Der Rechner schaltet sofort aus. Laufende Phasen brechen ab. |

- Die Schwelle steht in `/etc/software-factory/config.json` als `"batteryShutdownPercent"` (Standard 10, erlaubt 0 bis 50, `0` = aus). Die zweite Stufe liegt bei der halben Schwelle.
- Wenn du das Herunterfahren abbrichst, startet die erste Stufe erst nach dem nächsten Laden wieder. Die zweite Stufe bleibt aktiv.
- Der Schutz arbeitet nur, solange der Runner läuft.
- Im Log stehen `battery:shutdown` und `battery:poweroff`.

## Selbst-Update (optional)

Mit `"autoUpdate": { "everyMinutes": 15 }` in `/etc/software-factory/config.json` schaut der Runner alle 15 Minuten, ob es auf dem Branch, den der Server geklont hat, einen neuen Stand gibt. Ist das so, startet er keine neuen Phasen mehr, lässt die laufenden fertig werden und führt dann `scripts/self-update.sh` aus. Das Skript übernimmt den Stand per Fast-Forward, baut das Job-Image, lässt die Runner-Tests laufen und startet die Factory neu. Schlägt ein Schritt fehl, läuft die alte Version weiter, und dieser Stand wird nicht noch einmal versucht. Log: `/var/log/factory-update.log`.

**Übernommen wird nur der Merge-Commit eines gemergten Pull Requests auf genau diesem Branch**, und nur wenn GitHub ihn als verifiziert führt (Merge oder Squash über github.com). Direkte Pushes übernimmt die Factory nie, auch deine eigenen nicht. Für die gilt weiter `factory-rollout`. Der Grund: Der Runner läuft als root, und die Agents arbeiten mit deinem GitHub-Login. Ein Agent, der direkt auf den Branch pusht, darf so nicht zu Code auf dem Server werden. Änderungen an `setup.sh` (neue Befehle, systemd-Dienst) übernimmt das Update nicht. Dafür `./setup.sh` erneut ausführen.

## Das Ziel-Repo

Die Factory liest `.factory/setup.json` im Ziel-Repo:

```json
{
  "install": "npm ci",
  "dev": "npm run dev -- -p $PORT",
  "checks": {
    "lint": "npm run lint",
    "typecheck": "npx tsc --noEmit",
    "test": "npm test",
    "build": "npm run build"
  }
}
```

`/init` legt sie passend zum Stack an. Braucht dein Stack eine andere Laufzeit als Node oder Python, ergänzt `/init` eine `.factory/Dockerfile`, die auf dem Factory-Image aufbaut.

## Claude-Abo: was ist erlaubt?

Die Factory startet die **unveränderte, offizielle Claude Code CLI** auf deinem eigenen Server. Angemeldet wird mit deinem eigenen Abo über `claude setup-token`, den Weg, den Anthropic für Skripte und CI dokumentiert ([Authentication](https://code.claude.com/docs/en/authentication)). Das Repo speichert oder teilt keine fremden Logins.

- Abo-Limits gelten für die Factory und deine normale Claude-Nutzung zusammen. Starte mit `maxParallel: 1–2`.
- Für Teams oder wenn du die Factory als Dienst für andere betreibst: `ANTHROPIC_API_KEY` verwenden ([Legal and Compliance](https://code.claude.com/docs/en/legal-and-compliance)).
- Stand: November 2026. Anthropic kann die Regeln ändern, prüf die verlinkte Doku.

## Sicherheit und Grenzen (Version 0.1)

- Jeder Lauf hat einen eigenen Container mit Speicher- und Prozesslimit. Standard: zwei Agent-Läufe gleichzeitig (`maxParallel: 2`), passend zu 8 GB RAM.
- Antworten und Änderungswünsche nimmt die Factory nur von dir an (plus `allowedUsers`). Fremde Kommentare sieht der Agent nicht.
- Ein Bau zählt nur, wenn `factory-verify` auf genau dem gepushten Commit grün ist und die Spec unverändert bleibt. Besteht die Abnahme nach zwei Runden nicht, landet der PR mit „Abnahme nicht bestanden“ bei dir, nie als bestanden.
- Vorschauen laufen ohne Zugangsdaten, mit Passwort und mit Domain über HTTPS.
- Ohne weitere Einstellung arbeiten die Agents mit deinem GitHub-Login. Besser: eigene Fine-grained Tokens für die Container, siehe unten.

### Eigene GitHub-Tokens für die Container

Der Runner selbst (Labels, Board, Kommentare, Prüfung der Builds) bleibt bei `gh auth login`. Die Agent-Container bekommen eigene, eingeschränkte Tokens, wenn sie in `/etc/software-factory/secrets.env` stehen:

| Variable | Für | Repository access | Repository permissions |
|---|---|---|---|
| `FACTORY_JOB_GH_TOKEN` | Prüfung, Bau, Abnahme, Vorschau | nur die Projekt-Repos, **nicht** das Factory-Repo | Contents, Issues, Pull requests: Read and write (Metadata: Read kommt automatisch). Ändern Agents `.github/workflows`, zusätzlich Workflows: Read and write |
| `FACTORY_IMPROVE_GH_TOKEN` | Verbesserungs-Lauf | Factory-Repo und Projekt-Repos | Contents, Issues, Pull requests: Read and write |

Anlegen: github.com → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token, Resource owner dein Konto, „Only select repositories“. Ablaufdatum notieren, danach brauchst du einen neuen Token.

Eintragen auf dem Server (Werte nie in Chats oder Issues kopieren), dann `systemctl restart software-factory`:

```
FACTORY_JOB_GH_TOKEN=github_pat_...
FACTORY_IMPROVE_GH_TOKEN=github_pat_...
```

Beim Start zeigt `runner:started` mit `jobToken`/`improveToken`, welcher Token gilt. Fehlt einem Token ein Projekt-Repo oder darf der Job-Token ins Factory-Repo schreiben, steht `token:warning` im Log. Neue Repos (`add-repo.sh`) musst du im Job-Token zusätzlich freigeben. Ohne eigene Tokens bleibt alles wie bisher.

**Grenze:** Ein Token, der einen Branch pushen darf, darf bei GitHub auch mergen. Der Verbesserungs-Lauf könnte also im Factory-Repo einen PR mergen. Das Playbook verbietet es, und das Selbst-Update übernimmt nur Merges auf dem Branch, den der Server geklont hat. Der Verbesserungs-Lauf öffnet seine PRs gegen den Standard-Branch des Factory-Repos. Ist das nicht der Branch des Servers, erreicht ein solcher Merge den Server nicht. Die Job-Agents dagegen kommen mit `FACTORY_JOB_GH_TOKEN` gar nicht an das Factory-Repo.
- Getestet: Ubuntu 24.04 auf Hostinger KVM 2, Next.js-Projekte. Weitere Stacks sind vorgesehen, aber noch nicht erprobt.

Tests für den Runner: `node --test runner/main.test.ts` (Node 22.6+, ohne GitHub und Docker).

## Lizenz

MIT
