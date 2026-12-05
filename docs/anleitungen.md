# Die Software Factory nutzen

Diese Seite sammelt alle Anleitungen für die tägliche Arbeit mit der Factory.
Sie gilt für den Fork `mofd/software-factory`, Branch `with-multi-model`, Factory-Rechner `factory` (192.168.178.167).
Das Dashboard zeigt diese Seite unter **Anleitungen**. Die Quelle ist `docs/anleitungen.md` im Repo.

**Suchen:** Gib oben im Suchfeld ein oder mehrere Wörter ein. Die Taste `/` springt ins Suchfeld.
Die Suche durchsucht alle Anleitungen. Ein Treffer enthält alle Wörter. Groß- und Kleinschreibung und Umlaute zählen nicht: „ruckfrage“ findet „Rückfrage“.
Mit den Pfeiltasten wählst du einen Treffer, mit `Enter` öffnest du ihn. Die Seite markiert dann alle Fundstellen. `Esc` leert das Suchfeld.

**So ist die Arbeit verteilt:**

| Wer | Aufgabe |
|---|---|
| **Du am Mac** | Du legst Projekte an, klärst Features mit Claude Code und erzeugst daraus GitHub Issues. |
| **Factory-Rechner** | Er übernimmt jedes Issue mit dem Label `factory`. Er prüft es, entwickelt, nimmt ab und öffnet einen Pull Request (PR). |
| **Du auf GitHub** | Du beantwortest Rückfragen, prüfst den PR und mergst ihn. Die Factory mergt nie selbst. |

**Welche Anleitung brauchst du?**

| Du willst … | Abschnitt |
|---|---|
| sehen, was die Factory gerade tut | [1. Dashboard öffnen und lesen](#1-dashboard-öffnen-und-lesen) |
| ein neues Projekt anlegen | [2. Neues Projekt anlegen](#2-neues-projekt-anlegen) |
| eine eigene Projekt-Vorlage anlegen | [2.1 Eigenes Template anlegen](#21-eigenes-template-anlegen) |
| der Factory eine Aufgabe geben | [3. Aufgabe an die Factory geben](#3-aufgabe-an-die-factory-geben) |
| eine Rückfrage beantworten | [4. Rückfrage beantworten](#4-rückfrage-beantworten) |
| einen fertigen PR prüfen | [5. PR prüfen, ändern lassen oder mergen](#5-pr-prüfen-ändern-lassen-oder-mergen) |
| die GitHub-Tokens anlegen | [6. GitHub-Tokens für die Container anlegen](#6-github-tokens-für-die-container-anlegen) |
| einen ablaufenden Token erneuern | [7. Token erneuern](#7-token-erneuern) |
| die Factory auf einen neuen Stand bringen | [8. Factory aktualisieren](#8-factory-aktualisieren) |
| Laufzeiten und Erfolgsquoten sehen | [9. Kennzahlen ansehen](#9-kennzahlen-ansehen) |
| Playbook und Skills verbessern lassen | [10. Verbesserungs-Lauf starten](#10-verbesserungs-lauf-starten) |
| den Factory-Rechner ausschalten | [11. Factory-Rechner ausschalten](#11-factory-rechner-ausschalten) |
| einen Fehler finden | [12. Wenn etwas hakt](#12-wenn-etwas-hakt) |

---

## 1. Dashboard öffnen und lesen

1. Öffne http://192.168.178.167:4000 im Browser. Das Dashboard ist nur im Heimnetz erreichbar.
2. Melde dich mit dem Benutzer `factory` an.
3. Gib das Vorschau-Passwort ein. Wenn du es nicht kennst, zeig es dir im Terminal an:
   ```bash
   ssh -t factory "sudo jq -r .preview.password /etc/software-factory/config.json"
   ```
4. Gib das `sudo`-Passwort des Factory-Rechners ein, wenn das Terminal danach fragt.

Das Dashboard aktualisiert sich alle 10 Sekunden. Es zeigt diese Bereiche:

| Bereich | Inhalt |
|---|---|
| Kopfzeile | Version und Zustand der Factory: „läuft“, „Update … ausstehend“ oder „fährt herunter: keine neuen Phasen“ |
| Gerade in Arbeit | laufende Phasen mit Issue, Phase, Schritt, Modell, Laufzeit und Zeitlimit |
| Aufgaben | alle offenen Issues mit Label `factory` und ihr Status |
| Kennzahlen | Laufzeiten, Rückfragen und Abnahmequote für 7 Tage oder gesamt |
| Letzte Läufe | die 25 neuesten Läufe mit Ergebnis, Dauer, Modell und Kosten |
| Vorschauen | Links auf die laufenden Vorschauen der PRs |
| System | Version, Modelle, Selbst-Update, GitHub-Zugang, Batterie und Warnungen |

Die Zeile **Batterie** zeigt Ladestand, Netzteil, Restzeit und den Zustand des Akkus. Der Factory-Rechner ist ein Laptop. Wenn er ohne Netzteil läuft, steht unter **System** ein gelber Hinweis. Schließ dann das Netzteil an. Sonst fährt der Akku-Schutz die Factory herunter (siehe [Abschnitt 11](#11-factory-rechner-ausschalten)).

Wenn unter **System** ein anderer gelber Kasten steht, gibt es ein Problem mit einem Token. Lies dann [6. GitHub-Tokens für die Container anlegen](#6-github-tokens-für-die-container-anlegen).

---

## 2. Neues Projekt anlegen

Die vollständige Anleitung steht in [Neues Projekt anlegen](neues-projekt.md). Sie hat diese Teile:

1. [Teil A: Mac vorbereiten](neues-projekt.md#teil-a-mac-vorbereiten-einmalig). Das machst du einmal pro Mac.
2. [Teil B: Neues Projekt anlegen](neues-projekt.md#teil-b-neues-projekt-anlegen-einmal-pro-projekt). Das machst du einmal pro Projekt.
3. [B2a: Repo im Job-Token freigeben](neues-projekt.md#b2a-repo-im-job-token-freigeben). Vergiss diesen Schritt nicht. Sonst können die Agents nicht pushen.

Kurzfassung:

1. Leg das Repo aus der Vorlage an:
   ```bash
   gh repo create mofd/NAME --private --template AlexPEClub/factory-template
   ```
2. Binde das Repo an die Factory an:
   ```bash
   ssh -t factory "sudo bash -c 'cd /opt/software-factory && ./scripts/add-repo.sh mofd/NAME'"
   ```
3. Gib das Repo im Job-Token frei: https://github.com/settings/personal-access-tokens → `factory-jobs` → **Edit** → **Repository access** → Repo hinzufügen → **Update**.
4. Klone das Repo, schreib `docs/briefing.md` und führ in Claude Code `/init` und `/setup-matt-pocock-skills` aus.
5. Committe und pushe.


### 2.1 Eigenes Template anlegen

Ein Template ist ein GitHub-Repo mit der Einstellung „Template repository“. `AlexPEClub/factory-template` ist so ein Repo.
Mit einem eigenen Template legst du die festen Vorgaben für deinen Stack einmal fest. Jedes neue Projekt startet dann mit diesen Vorgaben.
Auf dem Factory-Rechner änderst du dafür nichts.

1. Leg eine Kopie der Standard-Vorlage an. Ersetze `VORLAGE` durch einen Namen, zum Beispiel `factory-template-nextjs`:
   ```bash
   gh repo create mofd/VORLAGE --private --template AlexPEClub/factory-template --clone
   ```
2. Wechsle in den Ordner:
   ```bash
   cd VORLAGE
   ```
3. Trag die festen Vorgaben ein. Die Tabelle unten zeigt, welche Dateien sich lohnen.
4. Committe und pushe:
   ```bash
   git add -A && git commit -m "Vorgaben für das Template" && git push
   ```
5. Markiere das Repo als Template:
   ```bash
   gh repo edit mofd/VORLAGE --template
   ```
6. Prüf das Ergebnis:
   ```bash
   gh repo view mofd/VORLAGE --json isTemplate --jq .isTemplate
   ```
   Erwartet: `true`.

Statt Schritt 5 geht auch die Weboberfläche: Öffne `https://github.com/mofd/VORLAGE/settings` und setz unter **General** den Haken bei **Template repository**.

Du kannst auch ein fertig eingerichtetes Projekt als Ausgangspunkt nehmen. Leg dann eine Kopie an, entferne alles Projektspezifische und führ Schritt 5 aus.

**Diese Dateien lohnen sich im Template:**

| Datei | Inhalt | Spart |
|---|---|---|
| `.factory/setup.json` | `install`, `preview` und `checks` für deinen Stack | die Prüfung in [B4](neues-projekt.md#b4-projekt-mit-init-einrichten) |
| Lockdatei, zum Beispiel `package-lock.json` | feste Versionen der Abhängigkeiten | Fehler in `factory-verify` |
| `.factory/Dockerfile` | Laufzeit, die das Job-Image nicht hat, zum Beispiel Java | die Einrichtung in B4 |
| `docs/stack.md`, `docs/design-system.md` | deine festen Regeln für Technik und Gestaltung | Fragen bei `/init` |
| `docs/agents/*` und der Abschnitt `## Agent skills` in `CLAUDE.md` | Einstellungen der Pocock-Skills mit `factory` als `ready-for-agent` | [B5](neues-projekt.md#b5-matt-pococks-skills-im-projekt-einrichten) |
| `CODING_STANDARDS.md` | Regeln für das Code-Review | [B6](neues-projekt.md#b6-optional-coding-standards) |

**Diese Dateien bleiben im Template leer:** `docs/briefing.md`, `docs/PRD.md` und `features/INDEX.md`. Sie beschreiben das einzelne Projekt. `/init` füllt sie für jedes Projekt neu.

### 2.2 Projekt aus dem eigenen Template anlegen

1. Leg das Repo aus deinem Template an:
   ```bash
   gh repo create mofd/NAME --private --template mofd/VORLAGE
   ```
2. Mach weiter mit [B1, Schritt 3](neues-projekt.md#b1-repo-aus-der-vorlage-anlegen) der Projekt-Anleitung.
3. Führ `/init` wie gewohnt aus. Prüf danach, ob deine Vorgaben aus dem Template noch stimmen.
4. Wenn das Template schon `docs/agents/*` enthält, prüf in B5 nur das Ergebnis.

Ein privates Template funktioniert für dein eigenes Konto ohne weitere Einstellung.

---

## 3. Aufgabe an die Factory geben

Die Details stehen in [Teil C der Projekt-Anleitung](neues-projekt.md#teil-c-aufgaben-issues-an-die-factory-geben).

**Für ein Feature:**

1. Öffne den Projektordner in Claude Code.
2. Gib `/grill-with-docs` ein, gefolgt von ein, zwei Sätzen zum Feature mit dem Warum.
3. Beantworte die Fragen, bis alles geklärt ist.
4. Gib in derselben Sitzung `/to-spec` ein. Claude legt das Issue mit dem Label `factory` an.
5. Öffne das Dashboard. Nach höchstens einer Minute steht das Issue unter **Aufgaben** mit dem Status „Neu“ oder „In Prüfung“.

**Für einen Bug:**

1. Leg das Issue direkt an:
   ```bash
   gh issue create -R mofd/NAME --label factory --title "Bug: KURZE BESCHREIBUNG" --body "Was passiert: …
   Was stattdessen passieren soll: …
   So kann man es nachstellen: 1. … 2. …"
   ```
2. Prüf im Dashboard, ob die Factory das Issue übernimmt.

**Die Spec ist der Vertrag.** Die Factory baut genau, was im Issue steht. Wenn du etwas ändern willst, ändere das Issue, bevor die Prüfung beginnt.

Die Factory setzt diese Status-Labels:

| Label | Bedeutung | Was du tust |
|---|---|---|
| `factory:new`, `factory:checking` | Die Factory prüft die Spec. | nichts |
| `factory:question` | Die Factory braucht eine Entscheidung. | [Rückfrage beantworten](#4-rückfrage-beantworten) |
| `factory:rejected` | Die Factory kann die Spec so nicht bauen. | Issue überarbeiten, dann im Issue kommentieren |
| `factory:approved` | Das Issue wartet auf einen freien Platz. | nichts |
| `factory:working` | Die Factory entwickelt. | nichts |
| `factory:accepting` | Ein unabhängiger Agent testet im Browser. | nichts |
| `factory:review` | Der PR ist fertig. | [PR prüfen](#5-pr-prüfen-ändern-lassen-oder-mergen) |
| `factory:done` | Du hast den PR gemergt. | nichts |
| `factory:failed` | Ein technischer Fehler hat den Lauf gestoppt. | im Issue kommentieren, dann versucht es die Factory erneut |

---

## 4. Rückfrage beantworten

Wenn das Issue das Label `factory:question` hat, wartet die Factory auf dich.

1. Öffne das Issue auf GitHub. Im Dashboard führt der Link unter **Aufgaben** direkt dorthin.
2. Lies den letzten Kommentar der Factory. Er enthält die Frage und meist einen Vorschlag.
3. Schreib deine Antwort als neuen Kommentar ins Issue.
4. Warte eine Minute. Die Factory liest die Antwort und prüft weiter.

Die Factory nimmt Antworten nur von dir an und von Personen in `allowedUsers`. Kommentare anderer Personen sieht der Agent nicht.

---

## 5. PR prüfen, ändern lassen oder mergen

Wenn das Issue das Label `factory:review` hat, ist der PR fertig.

1. Öffne im Issue den Link aus dem Kommentar „Abnahme bestanden, bereit zum Review“.
2. Lies den PR-Text und den Abnahmebericht. Achte besonders auf den Abschnitt „Merge Danger“.
3. Öffne die Vorschau. Den Link findest du im Dashboard unter **Vorschauen**, zum Beispiel http://192.168.178.167:4001.
4. Melde dich als `factory` mit dem Vorschau-Passwort an.
5. Entscheide:
   - Wenn etwas nicht passt, schreib es als Kommentar ins **Issue**, nicht in den PR. Die Factory arbeitet am selben PR weiter.
   - Wenn alles passt, klick im PR auf **Merge pull request**. Die Factory setzt das Issue danach auf `factory:done`.
6. Optional: Führ in Claude Code `/retro` aus und ergänze daraus `CODING_STANDARDS.md`.

Wenn der PR „Abnahme nicht bestanden“ meldet, hat die Abnahme zweimal Fehler gefunden. Lies den Abnahmebericht und entscheide selbst: Änderungswunsch ins Issue schreiben oder den PR schließen.

---

## 6. GitHub-Tokens für die Container anlegen

Die Agents in den Containern arbeiten mit eigenen, eingeschränkten Tokens. Der Runner selbst bleibt bei deinem `gh auth login`.

| Token-Name | Variable | Für | Repository access |
|---|---|---|---|
| `factory-jobs` | `FACTORY_JOB_GH_TOKEN` | Prüfung, Bau, Abnahme, Vorschau | nur die Projekt-Repos, **nie** `software-factory` |
| `factory-improve` | `FACTORY_IMPROVE_GH_TOKEN` | Verbesserungs-Lauf | `software-factory` und die Projekt-Repos |

### 6.1 Token auf GitHub erzeugen

Wiederhole diese Schritte für jeden der beiden Tokens.

1. Öffne https://github.com/settings/personal-access-tokens/new.
2. Trag unter **Token name** den Namen ein: `factory-jobs` oder `factory-improve`.
3. Wähl unter **Resource owner** dein Konto `mofd`.
4. Wähl unter **Expiration** ein Ablaufdatum. Notier dir das Datum.
5. Wähl unter **Repository access** die Option **Only select repositories**.
6. Wähl die Repos aus der Tabelle oben aus.
7. Setz unter **Permissions** → **Repository permissions** diese Rechte auf **Read and write**:
   - **Contents**
   - **Issues**
   - **Pull requests**
8. Wenn die Agents Dateien unter `.github/workflows` ändern sollen, setz zusätzlich **Workflows** auf **Read and write**.
9. Klick auf **Generate token**.
10. Kopier den Wert. Er beginnt mit `github_pat_`. GitHub zeigt ihn nur einmal.

> **Achtung:** Kopier den Token-Wert nie in einen Chat, ein Issue oder eine Datei im Repo.

### 6.2 Token auf dem Factory-Rechner eintragen

1. Öffne die Datei mit den Zugangsdaten:
   ```bash
   ssh -t factory "sudo nano /etc/software-factory/secrets.env"
   ```
2. Gib das `sudo`-Passwort ein.
3. Füg am Ende eine Zeile pro Token ein:
   ```
   FACTORY_JOB_GH_TOKEN=github_pat_...
   FACTORY_IMPROVE_GH_TOKEN=github_pat_...
   ```
4. Wenn die Zeile schon existiert, ersetze nur den Wert hinter `=`.
5. Speichere mit `Ctrl+O` und `Enter`.
6. Schließ den Editor mit `Ctrl+X`.

### 6.3 Factory neu starten und prüfen

1. Öffne das Dashboard. Warte, bis unter **Gerade in Arbeit** keine Phase mehr läuft.
2. Starte die Factory neu:
   ```bash
   ssh -t factory "sudo systemctl restart software-factory"
   ```
3. Lade das Dashboard nach 30 Sekunden neu.
4. Prüf unter **System** die Zeile **GitHub-Zugang**. Erwartet: `Jobs: eigener Token · Verbesserung: eigener Token`.
5. Prüf, ob unter **System** ein gelber Kasten steht:
   - Wenn kein Kasten da ist, stimmen die Tokens.
   - Wenn „darf in mofd/NAME nicht schreiben“ dort steht, gib das Repo im Token frei (siehe 6.1, Schritt 6).
   - Wenn „darf im Factory-Repo … schreiben“ dort steht, entferne `software-factory` aus dem Token `factory-jobs`.
   - Wenn „ungültig oder abgelaufen“ dort steht, prüf den Wert in `secrets.env` oder [erneuere den Token](#7-token-erneuern).

Neue Projekte gibst du später nur im Token frei, siehe [B2a](neues-projekt.md#b2a-repo-im-job-token-freigeben). Der Token-Wert bleibt dabei gleich.

---

## 7. Token erneuern

GitHub schickt dir einige Tage vor dem Ablauf eine E-Mail. Wenn ein Token abgelaufen ist, können die Agents nicht mehr pushen.

1. Öffne https://github.com/settings/personal-access-tokens.
2. Klick auf den Token, zum Beispiel `factory-jobs`.
3. Klick auf **Regenerate token**.
4. Wähl ein neues Ablaufdatum.
5. Klick auf **Regenerate token**.
6. Kopier den neuen Wert.
7. Trag den neuen Wert auf dem Factory-Rechner ein, wie in [6.2](#62-token-auf-dem-factory-rechner-eintragen) beschrieben.
8. Starte die Factory neu und prüf das Ergebnis, wie in [6.3](#63-factory-neu-starten-und-prüfen) beschrieben.

Die Repo-Freigaben und Rechte bleiben beim Erneuern erhalten.

---

## 8. Factory aktualisieren

Der Factory-Rechner aktualisiert sich selbst. Er übernimmt nur Änderungen, die per PR in `with-multi-model` gemergt sind.

### 8.1 Änderung über einen PR einbringen

1. Leg einen eigenen Branch von `with-multi-model` an.
2. Committe und pushe den Branch.
3. Öffne einen PR gegen `with-multi-model`.
4. Merge den PR auf GitHub mit **Merge** oder **Squash**.

Direkte Pushes auf `with-multi-model` lehnt GitHub ab. GitHub löscht den Branch nach dem Merge automatisch.

### 8.2 Update abwarten oder sofort anstoßen

Der Factory-Rechner prüft alle 15 Minuten auf einen neuen Stand. Wenn du nicht warten willst:

1. Öffne das Dashboard.
2. Klick unter **System** auf **Jetzt nach Updates suchen**.
3. Lies das Ergebnis unter dem Button:
   - „aktuell“: Der Factory-Rechner hat schon den neuesten Stand.
   - „Update auf … ausstehend“: Der Factory-Rechner startet keine neuen Phasen mehr. Er lässt die laufenden fertig werden und aktualisiert sich dann.
   - „nicht übernommen“: Der Grund steht dahinter. Meist ist der Commit kein Merge-Commit eines PRs.

Das Update baut das Job-Image neu, lässt die Tests laufen und startet die Factory neu. Danach zeigt die Kopfzeile des Dashboards die neue Version.

### 8.3 Wenn der PR `setup.sh` ändert

Änderungen an `setup.sh` übernimmt das Selbst-Update nicht. Führ das Skript nach dem Update einmal von Hand aus:

```bash
ssh -t factory "sudo bash -c 'cd /opt/software-factory && ./setup.sh'"
```

### 8.4 Wenn ein Update fehlschlägt

Der Factory-Rechner arbeitet dann mit der alten Version weiter. Er versucht denselben Stand nicht noch einmal.

1. Lies das Update-Log:
   ```bash
   ssh factory 'tail -30 /var/log/factory-update.log'
   ```
2. Behebe den Fehler in einem neuen PR.
3. Merge den PR. Der Factory-Rechner versucht dann den neuen Stand.

---

## 9. Kennzahlen ansehen

Das Dashboard zeigt die Kennzahlen im Bereich **Kennzahlen**. Mit den Knöpfen **7 Tage** und **gesamt** wechselst du den Zeitraum.

Dieselben Zahlen zeigt der Befehl `factory-stats` im Terminal:

```bash
ssh -t factory "sudo factory-stats --tage 7"
```

So liest du die wichtigsten Zahlen:

| Kennzahl | Bedeutung |
|---|---|
| Laufzeit pro Aufgabe | reine Rechenzeit aller Läufe vom Issue bis zum fertigen PR (Median) |
| Prüfung freigegeben | Anteil der Specs, die die Prüfung ohne Rückfrage freigibt |
| Abnahme beim 1. Mal | Anteil der PRs, die ohne Nacharbeit durch die Abnahme kommen |
| Fehlgeschlagen | Läufe mit technischem Fehler |
| Kosten-Gegenwert | Preis der Läufe über die API. Mit dem Abo zahlst du ihn nicht extra. |

---

## 10. Verbesserungs-Lauf starten

Der Verbesserungs-Lauf wertet alle bisherigen Läufe aus. Er schlägt Änderungen an Playbook und Skills als PR im Repo `software-factory` vor.

1. Starte den Lauf:
   ```bash
   ssh -t factory "sudo factory-improve"
   ```
2. Warte. Der Runner startet den Lauf innerhalb einer Minute, sobald ein Platz frei ist.
3. Prüf den PR mit dem Titel „Verbesserung: …“ im Repo `software-factory`.
4. Prüf das Ziel des PRs. Der Verbesserungs-Lauf öffnet ihn gegen den Standard-Branch `main`.
5. Übernimm gute Änderungen über einen eigenen PR nach `with-multi-model`. Nur dieser Branch erreicht den Factory-Rechner.

---

## 11. Factory-Rechner ausschalten

**Im Dashboard:**

1. Öffne das Dashboard.
2. Klick unter **System** auf den roten Button **Factory herunterfahren**.
3. Bestätige die Rückfrage mit **OK**.
4. Verfolge den Ablauf unter dem Button:
   - wie viele laufende Phasen noch zu Ende laufen,
   - wann das Herunterfahren begann und um wie viel Uhr der Rechner spätestens ausschaltet,
   - die letzten Zeilen aus `/var/log/factory-shutdown.log`.
5. Warte auf die Meldung „Factory heruntergefahren“ in der Kopfzeile. Dann ist der Runner gestoppt, und der Rechner schaltet sich aus.

Bis der Rechner ausgeschaltet ist, kannst du mit **Herunterfahren abbrechen** abbrechen. Die Factory arbeitet dann normal weiter.

**Im Terminal:**

1. Starte das sichere Herunterfahren:
   ```bash
   ssh -t factory "sudo factory-shutdown"
   ```
2. Gib das `sudo`-Passwort ein.
3. Schließ das Terminal, wenn du willst. Der Factory-Rechner wartet selbstständig weiter.

Die Factory startet keine neuen Phasen mehr. Sie lässt die laufenden Phasen fertig werden und schaltet den Rechner dann aus. Das Dashboard zeigt in dieser Zeit „fährt herunter: keine neuen Phasen“.

| Befehl | Wirkung |
|---|---|
| `ssh -t factory "sudo factory-shutdown --status"` | zeigt, worauf der Rechner wartet |
| `ssh -t factory "sudo factory-shutdown --cancel"` | bricht ab, die Factory arbeitet normal weiter |
| `ssh -t factory "sudo factory-shutdown --no-poweroff"` | stoppt nur den Runner, der Rechner bleibt an |

**Automatisch bei leerem Akku:** Ohne Netzteil schützt sich der Factory-Rechner selbst.

| Ladestand | Was passiert |
|---|---|
| unter 10 % | Die Factory fährt herunter wie beim roten Button. |
| unter 5 % | Der Rechner schaltet sofort aus. Laufende Phasen brechen ab. |

Schließ das Netzteil an, bevor du den Rechner wieder einschaltest. Sonst schaltet er sich nach etwa einer Minute erneut aus.

Nach dem Einschalten startet die Factory von selbst. Sie macht jedes Issue an seinem Status weiter. Mehr dazu steht in [Teil E der Projekt-Anleitung](neues-projekt.md#teil-e-factory-rechner-sicher-ausschalten).

---

## 12. Wenn etwas hakt

1. Öffne das Dashboard und prüf **System** und **Letzte Läufe**.
2. Lies die letzten Zeilen des Factory-Logs:
   ```bash
   ssh factory 'journalctl -u software-factory -n 30 --no-pager -o cat'
   ```
3. Such das Problem in der Tabelle in [Teil D der Projekt-Anleitung](neues-projekt.md#teil-d-wenn-etwas-hakt).

Häufige Fälle:

| Problem | Lösung |
|---|---|
| Das Issue erscheint nicht im Dashboard. | Prüf das Label `factory`. Prüf, ob das Repo angebunden ist ([B2](neues-projekt.md#b2-projekt-an-die-factory-anbinden)). |
| Die Agents können nicht pushen. | Gib das Repo im Job-Token frei ([B2a](neues-projekt.md#b2a-repo-im-job-token-freigeben)). Prüf das Ablaufdatum des Tokens ([7. Token erneuern](#7-token-erneuern)). |
| Ein Lauf steht auf `factory:failed`. | Lies den Fehlerkommentar im Issue. Schreib dann einen Kommentar ins Issue. Die Factory versucht es erneut. |
| Das Dashboard zeigt „Runner nicht erreichbar“. | Prüf den Dienst: `ssh factory 'systemctl is-active software-factory'`. Erwartet: `active`. |
| Das Dashboard lädt gar nicht. | Prüf, ob der Factory-Rechner läuft: `ssh factory uptime`. |
