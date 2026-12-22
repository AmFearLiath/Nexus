# Arbeiten an NEXUS

Lies [Stand](docs/STATUS.md), [Architektur](docs/ARCHITECTURE.md), [Schutzgrenzen](docs/SECURITY.md) und, sofern lokal vorhanden, die relevanten Anforderungen in `start.md`. Die überprüfbare Orchestrierung hat Vorrang.

- NEXUS ist ein eigenständiges Windows-Projekt. Änderungen an NEXUS gehören in diesen Ordner. Laufzeitdaten, Sicherungen und Test-Repositories nie veröffentlichen.
- Für Ollama-Tests sind ausschließlich `Gemma4-26B-MoE:latest` und `Sara:latest` freigegeben. Keine API-Schlüssel, neuen Dienste oder pauschalen Werkzeugrechte voraussetzen.
- Neue Adapter liefern Daten. Der Core kontrolliert Schreibrechte, Sitzungsbudget, Reviews, Abbruch und Freigabe. Geschützte Quellen niemals über Umwege in Kontexte laden.
- Quellprojekte bleiben unverändert. Ausgeschlossene Referenzpfade niemals öffnen. Für Portierungen zuerst die Projektregeln und Verträge der tatsächlichen Arbeitskopie beachten.
- Keine Ausführung generierter Programme ohne separate Prüfung und Autorisierung. Kein automatischer Push oder Deploy. Bei Änderungen am Prozessmodell die Abbruch- und Wiederanlauftests wiederholen.
- Nach Änderungen `node --experimental-sqlite --test tests/*.test.js` ausführen. Für die Oberfläche zusätzlich `python -X utf8 tests/browser.py` mit Edge und Playwright verwenden. Bei Änderungen am Orchestrator die echte Abnahme in [TESTING.md](docs/TESTING.md) beachten. Testergebnisse und Einschränkungen im Status ergänzen.
