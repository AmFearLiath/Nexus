# Protokollierung und Wiederherstellung

`.nexus/nexus.sqlite` enthält die Tabellen `events`, `objects` und `inventory`. SQLite verwendet WAL und FULL-Synchronisation. Objekte und das zugehörige Ereignis werden gemeinsam geschrieben. Die zusätzliche exklusive SQLite-Sperre verhindert doppelte Serverinstanzen im selben Datenordner.

Die Hashkette bildet SHA-256 über die JSON-Darstellung des Ereignisses vor Hinzufügen von `hash`. Die Vorgängerreferenz, die Sequenz und der getrennt gespeicherte Endstand werden beim Öffnen geprüft. Trigger sperren Updates und Löschungen der Ereignistabelle. Ein Angreifer mit Betriebssystem- und Datenbankzugriff könnte die Kette vollständig neu schreiben. Es gibt keine externe Signatur.

Die Protokollierung umfasst den gesendeten Auftrag, gewählte Parameter, zugängliche Antworten, Streamreihenfolge, Status, Befunde und Diffs. Bei Ollama liegen die öffentlich verwertbaren Fragmente und der zusammengesetzte Text im Werkzeugergebnis. Fragmentgrenzen mit möglichen Geheimnissen werden zugunsten der Redaktion verworfen. Laufende Meldungen enthalten zusätzlich Zähler. CLI-Ausgaben werden je Kanal gesammelt und mit Reihenfolgedaten beim Prozessende gesichert. Eine noch ungepufferte bzw. nicht abgeschlossene Ausgabe kann bei einem harten Systemabsturz fehlen. Interne Modellgedanken sind kein Bestandteil der Protokolle.

Die Redaktion filtert typische Anmeldedaten, Tokens, private Schlüssel und URL-Zugangsdaten. Das Feld `redacted` kennzeichnet erkannte Änderungen. Die Erkennung ist heuristisch und ersetzt keine Vertraulichkeitsprüfung. Vor dem Teilen selbst kontrollieren. Die Texte der lokalen Protokolle sind nicht verschlüsselt.

Unter **Ereignisprotokoll** das Archiv als JSON Lines exportieren. Das Migrationsinventar hat einen eigenen Export. Datenbanksicherungen werden explizit ausgelöst. Es gibt keine automatische Löschung. Bei einem Speicherfehler wird die Ausführung gesperrt und die eigenen Aufträge werden abgebrochen. Vor erneutem Start Speicherplatz und Datenbank prüfen.
