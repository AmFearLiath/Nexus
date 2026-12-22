# Architektur

Eine Instanz besteht aus einem lokalen Node-Prozess, SQLite, dem statischen Dashboard und kurzlebigen Kindprozessen. Die Ausführung eines Auftrags hängt nicht von einem offenen Browser ab.

```text
Browser ── HTTP / SSE ── API ── Core ─── Orchestrator ─── Auswahl ─── Adapter
                           │       │          │                           │
MCP ── stdio ── Brücke ────┘       │          ├── Dateiprüfung, Git, Tests │
                                   │          └── Aufgaben und Sitzungen  │
                                   └────── SQLite und Ereigniskette ─────┘
```

| Datei | Vertrag |
|---|---|
| `src/main.js`, `control.js` | Instanz öffnen, private Anmeldung vermitteln, Stoppsignal über die eigene API |
| `config.js` | Startkonfiguration, Pfadauflösung, globale Ausgangswerte |
| `api.js` | Host- und Originprüfung, Anmeldung, statische Positivliste, Ereignisstream und Export |
| `core.js` | Komposition, Projekte, Profile, Nachrichten, Wissen, Einstellungen, Laufzeitaktionen |
| `store.js` | Transaktionen, Objekte, Inventar, Sequenz und verkettete Ereignisse |
| `workflow.js` | Aufgabenschema, Modelleingabe und Antwortverträge |
| `agents.js` | Profilprüfung, Status, Verfügbarkeit, Auswahl und Reservierung |
| `adapters.js`, `ollama.js` | CLI-Erkennung, Abo-Prüfung, lokale Modellinformationen, Einzelplatz für Streaming |
| `orchestrator.js` | Warteschlange, Sitzungsfristen, Review, Nacharbeit, Freigaben und Wiederanlauf |
| `process.js` | Programmauflösung, reduzierte Umgebung, Deadline und Prozessabbruch |
| `security.js` | Eingabe- und Pfadprüfung, Geheimnisredaktion, Prüfsummen |
| `git.js`, `quality.js` | Status, isolierte Indexstände, Diff, Tests und lokale Integration |
| `migration.js` | Profile, Metadateninventar, Prüfsummen, fachlicher Kontext |
| `monitor.js` | Ressourcenstichproben und aufgabenbezogene Messwerte |
| `mcp.js`, `tools/mcp.js` | Validierte Werkzeuge und optionale lokale stdio-Brücke |
| `public/app.js` | Anmeldung, Navigation, SSE, Dialoge, Wiedergabe, Benachrichtigungen |
| `public/view.js`, `pages.js`, `forms.js`, `icons.js` | Renderer, Bedienelemente, sichere Textausgabe, lokal gezeichnetes Höhenfeld |
| `public/theme.js`, `effects.js` | Tokenprüfung, Vorschau, Speicherung und angepasste SysCore-Effekte |

## Zuständigkeiten

Die Leitung macht fachliche Vorschläge im vorgegebenen Antwortformat. Nur NEXUS wertet diese Daten aus und darf geschützte Übergänge auslösen. Projekte, Eingaben, Freigaben, Identitäten und Timer kommen vom Core. Die Ausgabe eines Agenten kann keine neue Werkzeugberechtigung anfordern und sich selbst erteilen.

Der SQLite-Speicher hält die Objekte pro Typ und ID. Ereignisse liegen separat. Das Inventar ist eine durchsuchbare Tabelle, die bei einer abgeschlossenen Inventur in einer Transaktion ersetzt wird. Der Bericht hält die Prüfsumme des erfassten Stands fest. Ein neues Inventar ist keine historische Vollkopie des vorigen Inventars. Vor einer fachlich wichtigen Änderung daher eine Sicherung oder einen Export erstellen.

## Dokumentationsindex

- [Installation](INSTALLATION.md), [Konfiguration](CONFIGURATION.md), [Projekte](PROJECTS.md), [Darstellung](THEME.md)
- [Agenten](AGENTS.md), [Modelle](MODELS.md), [Ollama](OLLAMA.md), [Orchestrierung](ORCHESTRATOR.md)
- [Aufgaben](TASKS.md), [Workflows](WORKFLOWS.md), [Sitzungen](SESSIONS.md), [Git](GIT.md)
- [Kommunikation](COMMUNICATION.md), [Ereignisse](EVENTS.md), [Protokolle](LOGGING.md), [Monitoring](MONITORING.md)
- [Sicherheit](SECURITY.md), [API](API.md), [SDK](SDK.md), [MCP](MCP.md)
- [Migrationen](MIGRATION.md), [Testverfahren](TESTING.md)
- [Status und Abnahme](STATUS.md), [Offene Arbeiten](TODO.md)
