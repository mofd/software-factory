# Übergabe und Arbeitsstand

Stand: 2. Dezember 2026. Diese Dokumentation hält den bisherigen Gesprächs- und Analysestand fest. Sie unterscheidet bestätigte Entscheidungen, geprüfte Repository-Fakten und noch offene Arbeiten.

## Zuerst lesen

1. [Spezifikation](SPECIFICATION.md): Ziel, Anforderungen, Architekturgrundlage, Entscheidungen und offene Fragen.
2. [Fortschritt und nächste Schritte](PROGRESS.md): bereits erledigte Prüfungen, Einschränkungen und verbleibende Arbeit.

## Wichtig: Mac und Factory-Rechner

**Die Factory wird auf dem dedizierten Factory-Rechner mit Ubuntu betrieben. Der Mac ist zunächst die Entwicklungs- und Vorbereitungsumgebung.**

Auf dem Mac werden der Fork bearbeitet, die Integration vorbereitet und geeignete lokale Tests ausgeführt. Lokale Testcontainer sind kein produktiver Factory-Betrieb. Der Factory-Rechner bleibt bis zum ersten getesteten Release unverändert. Serverzugang, tatsächlicher Installationsstand und Hardware sind vor dem Deployment zu verifizieren.

## Aktueller Beschluss

Die Factory läuft mit Claude Code als Harness; OpenCode ist derzeit keine Option
(Entscheidung vom 2. Dezember 2026). Umgesetzt sind die Modellwahl je Phase (mit
Prüfung der Modellnamen) und Matt Pococks Workflow als global wählbarer Workflow
`pocock` (Patch `docs/pocock/umbau.patch`, Commit `e67ffe1`). `starter-kit`
bleibt Standard in `factory.config.example.json`. Das GitHub-Konfigurationsrepo
ist zurückgestellt.

Arbeitsweise: KISS, YAGNI, SOLID und DRY; den Fork möglichst upstream-kompatibel
halten; lokale Änderungen erhalten; nur tatsächlich geprüfte Ergebnisse als
bestanden melden; Spezifikation und Fortschritt bei neuen Entscheidungen und
abgeschlossenen Arbeiten aktuell halten.

## Bekannter Repository-Stand

- Lokaler Klon: `/Users/mofd/Documents/dev/poc/software-factory`
- Projekt-/Chat-Ordner: `/Users/mofd/Documents/ChatGPT/SoftwareFactory` (nicht der untersuchte Git-Klon)
- Branch: `with-multi-model` (Tracking von `origin/with-multi-model`; am 1. Dezember 2026 von `opencode` umbenannt)
- Origin: `git@github.com:mofd/software-factory.git`
- Ursprünglich analysierter Commit: `65d11b6` – `Anleitung: optionaler Umbau auf Matt Pococks Workflow`
- Seitdem auf `with-multi-model`: Modellwahl je Phase (`7fe25b4`), Prüfung der Modellnamen (`71c676e`), Pocock-Workflow (`e67ffe1`). Alle drei sind nach `origin/with-multi-model` gepusht, aber nicht in `main` gemergt.
- Kein `upstream`-Remote eingerichtet. Das im README genannte Original ist `AlexPEClub/software-factory`.

Git-Zustand und Werkzeuge können sich seit der Analyse geändert haben; vor der Weiterarbeit erneut prüfen. Diese Übergabe ist kein Nachweis eines laufenden Factory-Systems und kein vollständiges Transkript des früheren Chats.
