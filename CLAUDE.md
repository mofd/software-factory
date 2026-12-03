# Software Factory (Fork mofd/software-factory)

## Arbeitsweise

- Hauptbranch ist `with-multi-model`. Der Factory-Rechner folgt diesem Branch.
- Ein Ruleset auf GitHub erlaubt Änderungen an `with-multi-model` nur per PR. Direkte Pushes und Force-Pushes lehnt GitHub ab.
- Ablauf für jede Änderung:
  1. Leg einen eigenen Branch von `with-multi-model` an.
  2. Committe und pushe den Branch.
  3. Öffne einen PR gegen `with-multi-model`.
  4. Der Mensch mergt mit „Merge“ oder „Squash“. Merge selbst nie.
- Wenn ein PR gemergt ist, übernimmt der Factory-Rechner ihn innerhalb von 15 Minuten selbst (`autoUpdate`). Wenn der PR `setup.sh` ändert, muss auf dem Server zusätzlich einmal `./setup.sh` laufen.
- Pushe nie nach `AlexPEClub/software-factory`.
- Runner-Tests: `docker run --rm -v "$PWD:/src:ro" -w /src --entrypoint node software-factory-job:pocock-test --test runner/main.test.ts`
- Nach jedem abgeschlossenen Arbeitsschritt `spec/PROGRESS.md` pflegen (siehe Abschnitt „Fortschrittspflege“ dort).

## Schreibstil (verbindlich)

Gilt für Doku, Specs, Handoffs, Kommentare (`//`, `///`, `#`), Commit- und PR-Texte und alle Ergebnisse der Agenten.
Grundlage: Prinzipien aus ASD-STE100 (Simplified Technical English), übertragen auf Deutsch, und der tekom-Praxisleitfaden „Deutsch für die Technische Kommunikation“.
Englische Texte (zum Beispiel `docs/new-project-ste.md`) folgen ASD-STE100.

1. **Ein Gedanke pro Satz.** Anweisungen höchstens 20 Wörter, Beschreibungen höchstens 25 Wörter.
2. **Aktiv schreiben.** Den Handelnden nennen: „Der Runner setzt das Label.“ Nicht: „Das Label wird gesetzt.“
3. **Verben statt Nominalstil.** „prüft den Build“ statt „führt die Prüfung des Builds durch“.
4. **Ein Begriff pro Sache.** Einen Begriff einmal wählen und im ganzen Text beibehalten. Keine Synonyme zur Abwechslung.
5. **Anweisungen im Imperativ, eine Handlung pro Schritt.** Schritte nummerieren.
6. **Bedingung zuerst.** „Wenn der Token fehlt, nutzt der Runner seinen eigenen Login.“
7. **Keine Füllwörter und keine vagen Wörter** wie „eigentlich“, „ggf.“, „etwas“, „relativ“, „sollte eventuell“. Konkret sagen, was gilt.
8. **Listen und Tabellen statt Fließtext**, sobald es mehr als zwei gleichartige Punkte gibt.
9. **Negation vermeiden**, wenn es positiv geht. Doppelte Verneinung ist verboten.
10. **Code-Bezüge in Backticks** (`isExpired`).
11. **Kommentare erklären das Warum.** Was der Code tut, zeigt der Code.
12. **Fachbegriffe bleiben unverändert.** Befehle, Labels, Dateinamen, Produktnamen und Fachbegriffe wie „Pull Request“ nicht übersetzen oder umschreiben.
13. **Anrede in der Du-Form.**
