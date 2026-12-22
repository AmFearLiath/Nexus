# Tests

Aus dem NEXUS-Verzeichnis in PowerShell ausführen. Die Laufzeitanwendung benötigt keine npm-Pakete.

```powershell
node --experimental-sqlite --test tests/*.test.js
python -X utf8 tests/browser.py
```

Die zweite Prüfung benötigt Python, Playwright und Microsoft Edge. Die Tests legen getrennte Arbeitsstände unter `.run` an.

## Echte Modellläufe

Eine lokale Ollama-Installation mit `Gemma4-26B-MoE:latest` und `Sara:latest` wird vorausgesetzt. Nacheinander ausführen.

```powershell
node --experimental-sqlite tests/live.js
node --experimental-sqlite tests/interrupt.js
node --experimental-sqlite tests/code.js
```

Der erste Lauf prüft eine echte Korrekturschleife bis zur lokalen Integration. Der zweite unterbricht einen laufenden Modellauftrag. Der dritte hält zur Prüfung generierten Codes an. Erst nach manueller Prüfung des angezeigten Codes und der Tests den Prüfaufruf mit dem individuellen Verzeichnis und der Prüfsumme verwenden. Die Freigabe gilt ausschließlich für diesen Stand. Bei unerwarteten Zugriffen abbrechen.
