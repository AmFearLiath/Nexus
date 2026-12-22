# NEXUS

Lokale Entwicklungszentrale für KI-gestützte Softwareentwicklung. NEXUS zerlegt einen Auftrag in Aufgaben, wählt Agenten, prüft Antworten und hält Änderungen bis zur Freigabe in separaten Git-Worktrees. Oberfläche und API laufen auf demselben Rechner.

## In einer Minute starten

1. Im Projektordner auf **start.cmd** doppelklicken. Das Konsolenfenster geöffnet lassen. Node.js ab 22.12 und Git müssen verfügbar sein. Keine Paketinstallation nötig.
2. Der Browser öffnet den privaten Startlink. Bei einer neuen Sitzung diesen Link verwenden. Ein erneuter Doppelklick öffnet dieselbe laufende Instanz. Der voreingestellte lokale Port ist `4780`.
3. Unter **Projekte** eine vertrauenswürdige lokale Git-Kopie registrieren oder ein neues Projekt anlegen. Unter **Sitzungen** stehen das Budget, die Arbeitspakete und die Wiedergabe. Bereits konfigurierte Bestände findest du unter **Migrationen**.
4. Zum Anhalten **Not-Aus** wählen oder im Dashboard **Strg+Alt+.** drücken. Entriegeln startet keine Arbeit. **stop.cmd** fährt den Server herunter.

## Was bereits läuft

Der lokale Abnahmelauf hat mit `Gemma4-26B-MoE:latest` eine Änderung geplant und geschrieben. `Sara:latest` hat die fehlerhafte Fassung abgelehnt und die korrigierte Fassung nach einem echten Test akzeptiert. Der Test hat den lokalen Integrationsbranch separat geprüft.

| Einstieg | Inhalt |
|---|---|
| [Status und Abnahme](docs/STATUS.md) | Was getestet ist, was fehlt, welche Grenzen gelten |
| [Migrationen](docs/MIGRATION.md) | Inventar, Belege und offene Prüffälle |
| [Installation](docs/INSTALLATION.md) | Voraussetzungen, Start, Sicherung und Wiederanlauf |
| [Konfiguration](docs/CONFIGURATION.md) | Port, Freigaben, Budgets, Profile |
| [Beispielauftrag](docs/TASKS.md) | Vom Entwurf bis zur Integration |
| [Sicherheit](docs/SECURITY.md) | Vertrauensgrenzen und Schutzmaßnahmen |
| [Architektur](docs/ARCHITECTURE.md) | Module, Erweiterungen und Dokumentationsindex |
| [Tests](docs/TESTING.md) | Automatisierte und reale Abnahme |

**Lokale Profile.** Dieses Repository enthält die allgemeinen Vorgaben. Persönliche Einstellungen in `config/local.json` überschreiben sie auf deinem Rechner. Projektprofile, Datenbanken, Arbeitskopien und konkrete Migrationsberichte bleiben lokal.

**Datenschutz.** Der SQLite-Speicher enthält Prompts, Antworten und Diffs. Nur für den lokalen Benutzer aufbewahren. Den privaten Startlink, das Datenverzeichnis und Exporte nicht veröffentlichen. Die beiden freigegebenen Ollama-Modelle laufen standardmäßig auf der CPU. Abo-CLIs können ausgewählten Kontext an den jeweiligen Anbieter übermitteln. Für reine Lokalverarbeitung im Projekt die entsprechende Option aktivieren.
