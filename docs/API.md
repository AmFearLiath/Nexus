# Lokale HTTP-API

Die API gehört zum lokalen Dashboard. Das Protokoll des Zugangs steht unter [Sicherheit](SECURITY.md). Der private Startlink wird im Browser über `POST /api/login` mit dem Feld `key` in ein Sitzungscookie umgewandelt. Weitere Browser-POSTs senden `Content-Type: application/json` und `X-Nexus: 1`. Die lokale Steuerung verwendet den privaten Header `X-Nexus-Key`. Diesen Wert nicht in Befehlszeilen, Protokolle oder Drittprogramme übernehmen.

## Lesen

| GET unter /api/ | Ergebnis |
|---|---|
| `state` | Einstellungen, Projekte, Profile, Modelle, Sitzungen, Aufgaben, Statistik und jüngste Ereignisköpfe |
| `events` | Ereignisse nach `project`, `session`, `task`, `agent`, `type`, `severity`, `q`, `group`, `before`, `after` und `limit` bis 200. `asc=1` für aufsteigende Reihenfolge |
| `event?seq=17` | Ein vollständiges gespeichertes Ereignis |
| `stream?after=17` | SSE mit Wiederaufnahme ab Sequenz 18 |
| `inventory?id=bestand` | `count` und maximal 80 `rows`. Suche per `q` und `status`, Fortsetzung per `offset` |
| `export` | Ereignisse als JSONL. Mit `migration=ID` stattdessen das vollständige Inventar |

## Aktionen

Die folgenden Routen sind POSTs unter `/api/`. Anfragen bestehen aus einem JSON-Objekt von höchstens 256 KiB. Antworten sind JSON-Objekte, Listen oder skalare Ergebnisse. Eine verweigerte Aktion liefert einen Fehlertext im Feld `error`. HTTP 401 und 403 betreffen den Zugang, 400 kann auch eine fachlich gesperrte Aktion bezeichnen.

| Route | Eingabe und Nebenwirkung |
|---|---|
| `refresh` | Leeres Objekt prüft Schnittstellen |
| `agent` | Profil mit name, adapter, roles, model, priority, enabled. Mit id einen Bestand ändern |
| `project` | root und name registrieren eine Arbeitskopie. Mit id prüfen oder bearbeiten |
| `provision` | name, slug und mode new oder clone. Bei clone zusätzlich source |
| `archive`, `project-stop`, `agent-stop` | id für Statuswechsel oder Pause |
| `remove` | kind und id für entbehrliche Profile, Projekte, Vorlagen oder Themes. Verknüpfungen schützen Bestände |
| `session` | project, goal, minutes, autonomy, optional lead, agent, reviewer, effort, localOnly, kind, files, checks, migration. Startet Planung |
| `session-control` | id und action pause, resume oder cancel. Optional lead und neues Minutenbudget minutes bei resume |
| `task`, `edit` | Entwurf mit project und goal, optional Kriterien, Art, Rollen, Pfade und Prüfregeln. Zum Bearbeiten id |
| `queue`, `pause`, `cancel` | id der Aufgabe |
| `reject` | id und text mit Korrekturauftrag |
| `run-tests` | id und digest des geprüften Diffs. Nur nach bewusster Vertrauensentscheidung |
| `integrate` | id eines überprüften und zur Integration freigegebenen Stands |
| `message`, `memory`, `pin` | Nachricht oder Notiz mit text und Projektbezug. pin schaltet die Notiz per id um |
| `migration`, `inventory` | name, project, source und strategy für das Profil. Mit id neu inventarisieren |
| `workflow`, `theme`, `settings` | Arbeitsvorlage, Gestaltung oder erlaubte Laufzeitwerte speichern |
| `ollama` | model, mode und ggf. prompt. Freigabe und Fähigkeiten werden geprüft |
| `verify`, `backup` | Kette kontrollieren oder SQLite-Sicherung erstellen |
| `emergency`, `unlock` | Global sperren oder kontrolliert entriegeln |
| `mcp`, `stop` | Nur für die lokale Schlüsselsteuerung. Werkzeugaufruf oder Serverstopp |

Beispiel eines reinen Analyseentwurfs im bereits angemeldeten Browser auf der NEXUS-Seite.

```js
await fetch('/api/task', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'X-Nexus': '1' },
  body: JSON.stringify({
    project: 'sample',
    goal: 'Vergleiche die freigegebenen Hinweise und benenne offene Prüfungen.',
    kind: 'analysis',
    agent: 'local-worker',
    reviewer: 'sara'
  })
})
```

Der Entwurf allein startet keine Arbeit. Der API-Vertrag wird zusätzlich durch [Integrationstests](../tests/platform.test.js) beschrieben.
