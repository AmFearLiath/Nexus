# Konfiguration

## Startparameter

`config/defaults.json` enthält die Grundwerte. Individuelle Felder in `config/local.json` werden beim Start darübergelegt. Diese Datei bleibt lokal. Alle Pfade sind absolut oder relativ zum NEXUS-Ordner. Änderungen erfordern einen Neustart. Den aktuellen Server vor einer Änderung des Datenpfads beenden.

| Feld | Wirkung |
|---|---|
| `host`, `port` | Nur `127.0.0.1` oder `::1`, Port 0 für eine freie Testadresse |
| `openBrowser` | Browser beim Start per Doppelklick öffnen |
| `data` | SQLite, Sicherungen, Startzugang, CLI-Arbeitsordner und Worktrees |
| `workspace` | Über die Oberfläche erzeugte Projekte und Klone |
| `ollama` | HTTP an eine numerische Loopback-Adresse, keine Umleitungen |
| `allowedOllama` | Exakte freigegebene Modellnamen mit Tag |
| `maxLocalModelGB` | Obergrenze für die gemeldete Modelldatei in Dezimal-GB. Keine Messung des realen Arbeitsspeicherbedarfs |
| `ollamaGPU` | 0 erzwingt CPU-Modus. Bei einem anderen Wert übernimmt Ollama die Zuweisung |
| `allowSubscriptionCLI` | Unterstützte CLI-Anmeldungen für freigegebene Projekte zulassen. API-Schlüssel gibt der Runner nicht weiter |
| `readOnlyRoots` | Geschützte Quellen. Unter- und übergeordnete Projektpfade sind von Schreibaufträgen ausgeschlossen |
| `protectedBranches` | Zusätzlich gesperrte Branches. Die Integration benötigt stets einen lokalen Namen unter `nexus/` |
| `projects` | Konfigurationsdateien relativ zu `config`. Leere Liste für eine Installation ohne vorgegebenes Projekt |

## Laufzeit

**Einstellungen** speichert unter anderem Leitung, Vertretung, Parallelität, Standardbudget, Timeout, Höchstzahl der Korrekturen und Alternativen, RAM-Reserve, Kontextfenster, Temperatur und Ausgabegrenzen. Die Intensität kann nach Aufgabentyp gesetzt werden. Zulässige Bereiche werden serverseitig kontrolliert. Automatische Alternativen zählen pro Rollenaufruf. Die Korrekturgrenze gilt pro Aufgabe.

Das globale Profil liefert die Ausgangswerte. Projekt, Sitzung und Aufgabe verfeinern diese. Die Wahl der Leitung erfolgt für jede Sitzung explizit oder über die Projektvorgabe. Ein lokales Projekt kann in der Sitzung nicht für externe CLIs geöffnet werden. Manuelle Profilwahl, Modell und Intensität ersetzen die automatische Auswahl nur bei technischer Eignung. Änderungen an Parametern wirken bei der nächsten Auswahl. Bereits gestartete Modellanfragen werden dadurch nicht umgeschrieben.

Konfigurationen, lokal gespeicherte Nutzerangaben und Startdateien gehören in vertrauenswürdige Hände. Es gibt keine Benutzer- oder Mandantentrennung. Eine aktive Theme-Auswahl wird im jeweiligen Browser gespeichert.
