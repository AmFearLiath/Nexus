# Optionale MCP-Brücke

Die lokale stdio-Brücke braucht eine laufende NEXUS-Instanz und genau eine Projekt-ID. Ein Client startet beispielsweise `node F:\NEXUS\tools\mcp.js sample`. Der Prozess liest den Zugang aus dem lokalen Laufzeitverzeichnis. Es wird keine globale MCP-Konfiguration geändert und kein externer Dienst eingerichtet.

Der Client muss auf demselben Gerät vertrauenswürdig sein. Die feste Projekt-ID bindet diese Brückeninstanz. Sie begrenzt nicht die Rechte eines Betriebssystembenutzers, der selbst neue lokale Prozesse starten und das Datenverzeichnis lesen kann. Zum Start eines externen Clients können Projektinformationen nach dessen eigenen Regeln weitergegeben werden.

Die Implementierung nutzt den [Initialisierungsablauf der MCP-Fassung 2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle), [stdio-Transport](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) und [Werkzeugverträge](https://modelcontextprotocol.io/specification/2025-11-25/server/tools). Jede JSON-RPC-Nachricht belegt eine Zeile. Nach initialize und notifications/initialized stehen ping, tools/list und tools/call zur Verfügung. Die Maske **Werkzeuge & MCP** und tools/list liefern die genauen JSON-Schemata aus `src/mcp.js`.

| Werkzeug | Argumente | Rückgabe im Feld data |
|---|---|---|
| get_agents | leeres Objekt | gefilterte Profile und Bereitschaft |
| get_agent_status | agent | ein Profil |
| get_models | leeres Objekt | freigegebene lokale Modelle |
| get_project_context | leeres Objekt | Projektname, Git-Stand und angeheftete Notizen |
| get_project_rules | leeres Objekt | Regeln, Schutzpfade und Testvorgaben |
| get_next_task | leeres Objekt | nächster Entwurf oder null. Keine Reservierung |
| get_messages | leeres Objekt | letzte 50 direkte Projektnachrichten |
| get_migration_status | leeres Objekt | Profile und Bestandszahlen |
| create_task | title, goal und optional criteria | id und Status eines neuen Analyseentwurfs |

Ungültige Werkzeugnamen und zusätzliche Felder werden vor der Aktion abgelehnt. Aufrufe, Ergebnisse und Fehler erscheinen im Audit. Die Ausgabe enthält JSON als Text und structuredContent. Fachfehler verwenden isError. Keine Fernfreigabe, keine Dateipfade für Änderungen, keine Prozesssteuerung. Weitere Werkzeuge aus dem Lastenheft sind nicht freigeschaltet.
