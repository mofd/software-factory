# Übergabe an OpenCode

Stand: 1. Dezember 2026. Diese Dokumentation hält den bisherigen Gesprächs- und Analysestand fest. Sie unterscheidet bestätigte Entscheidungen, geprüfte Repository-Fakten und noch offene Arbeiten.

## Zuerst lesen

1. [Spezifikation](SPECIFICATION.md): Ziel, Anforderungen, Architekturgrundlage, Entscheidungen und offene Fragen.
2. [Fortschritt und nächste Schritte](PROGRESS.md): bereits erledigte Prüfungen, Einschränkungen und verbleibende Arbeit.

## Wichtig: Mac und Factory-Rechner

**Die Factory wird auf dem dedizierten Factory-Rechner mit Ubuntu betrieben. Der Mac ist zunächst die Entwicklungs- und Vorbereitungsumgebung.**

Auf dem Mac werden der Fork bearbeitet, die Integration vorbereitet und geeignete lokale Tests ausgeführt. Lokale Testcontainer sind kein produktiver Factory-Betrieb. Der Factory-Rechner bleibt bis zum ersten getesteten Release unverändert. Ein Deployment wurde in dieser Arbeit nicht durchgeführt. Serverzugang, tatsächlicher Installationsstand und Hardware sind vor dem späteren Deployment zu verifizieren.

## Einstiegsprompt für OpenCode

**Aktueller Beschluss hat Vorrang:** Die Factory läuft weiter mit Claude Code als
Harness. Umgesetzt sind die Modellwahl je Phase (mit Prüfung der Modellnamen) und
Matt Pococks Workflow als global wählbarer Workflow `pocock` (Patch
`docs/pocock/umbau.patch`, Commit `e67ffe1`). `starter-kit` bleibt Standard in
`factory.config.example.json`. OpenCode-Harness und das GitHub-Konfigurationsrepo
sind weiterhin zurückgestellt. Der folgende frühere Einstiegsprompt gilt erst
wieder nach einer ausdrücklichen Entscheidung zum Ausbau.

```text
Lies spec/README.md, spec/SPECIFICATION.md und spec/PROGRESS.md sowie alle
anwendbaren Repository-Anweisungen. Übernimm diesen Stand als Arbeitsgrundlage.

Wir entwickeln den Fork mofd/software-factory auf dem Branch opencode.
Die Factory soll auf dem dedizierten Ubuntu-Factory-Rechner laufen.
Dieser Mac dient zunächst nur der Vorbereitung, Entwicklung und lokalen Prüfung.
Verändere oder deploye den Factory-Rechner in dieser Vorbereitungsphase nicht.

Beginne mit einer Prüfung des aktuellen Git- und Werkzeugstands. Hole die
ausstehenden Regressionstests nach, sofern eine geeignete Runtime verfügbar ist.
Konkretisiere danach die noch offenen Integrationsentscheidungen für OpenCode
und Matt Pococks Workflow auf Grundlage des tatsächlichen Codes und der
offiziellen Dokumentation. Übernimm den vorhandenen Patch nicht ungeprüft.

Bestätigte Vorgaben: OpenCode ist immer das Agent-Harness. Provider und Modell
sind davon unabhängig über OpenCode auswählbar. Claude ist eine Provideroption,
keine alternative Factory-Runtime; seine Anmeldung wird nur benötigt, wenn ein
Claude-Zugangsweg ausgewählt ist. Ein OPENCODE_API_KEY ist keine allgemeine
Voraussetzung. Matt Pocock ist der global aktive Ziel-Workflow, Starter-Kit
bleibt auswählbar, lokale Vorbereitung erfolgt ausschließlich mit OpenCode,
das anfängliche monatliche API-Budget beträgt 20 EUR.

Arbeite nach KISS, YAGNI, SOLID und DRY und halte den Fork möglichst
upstream-kompatibel. Erhalte lokale Änderungen. Halte diese Spezifikation und
den Fortschritt bei neuen Entscheidungen und abgeschlossenen Arbeiten aktuell.
Melde nur tatsächlich geprüfte Ergebnisse als bestanden. Liste am Ende jedes
abgeschlossenen Arbeitsschritts die noch offenen Schritte für den Nutzer auf.
```

## Bekannter Repository-Stand

- Lokaler Klon: `/Users/mofd/Documents/dev/poc/software-factory`
- Projekt-/Chat-Ordner: `/Users/mofd/Documents/ChatGPT/SoftwareFactory` (nicht der untersuchte Git-Klon)
- Branch: `with-multi-model` (Tracking von `origin/with-multi-model`; am 1. Dezember 2026 von `opencode` umbenannt)
- Origin: `git@github.com:mofd/software-factory.git`
- Ursprünglich analysierter Commit: `65d11b6` – `Anleitung: optionaler Umbau auf Matt Pococks Workflow`
- Seitdem auf `with-multi-model`: Modellwahl je Phase (`7fe25b4`), Prüfung der Modellnamen (`71c676e`), Pocock-Workflow (`e67ffe1`). Alle drei sind nach `origin/with-multi-model` gepusht, aber nicht in `main` gemergt.
- Kein `upstream`-Remote eingerichtet. Das im README genannte Original ist `AlexPEClub/software-factory`.

Git-Zustand und Werkzeuge können sich seit der Analyse geändert haben; vor der Weiterarbeit erneut prüfen. Diese Übergabe ist kein Nachweis eines laufenden Factory-Systems und kein vollständiges Transkript des früheren Chats.
