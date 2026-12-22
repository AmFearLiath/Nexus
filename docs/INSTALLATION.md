# Installation und Betrieb

Getestet unter Windows mit Node.js 22.12.0 und Git 2.47.1.windows.1. Die Laufzeit nutzt native Module einschließlich `node:sqlite`. Auf diesem Node-Stand ist die Meldung über die experimentelle SQLite-Schnittstelle normal. Es gibt keine npm-Laufzeitpakete, Browser-CDNs oder Build-Schritte. Für Browserprüfungen sind Python, Playwright und Edge zusätzlich nötig.

## Start

```powershell
Set-Location F:\NEXUS
node --version
git --version
.\start.cmd
```

Der erste Start prüft Git und baut das konfigurierte Inventar auf. Der Leseumfang der Medien kann den Start verlängern. Bei einem zweiten Start erkennt der Launcher die bestehende Instanz über eine authentifizierte Statusanfrage. Ein zweiter Schreiber auf demselben Datenverzeichnis wird durch SQLite abgewiesen.

Der Startlink enthält ein zufälliges Fragment. Der Browser entfernt es vor dem ersten API-Zugriff aus der Adresse und bezieht ein HttpOnly-Cookie. Nach dem Neustart gilt ein neuer Zugang. Bei einer abgelaufenen Anmeldung erneut `start.cmd` starten. `node src/control.js link` zeigt den privaten Link im eigenen Terminal. `node src/control.js open` öffnet ihn. Zum Betrieb ohne Browser dient `node --experimental-sqlite src/main.js`.

Unter **Agenten → Status prüfen** den Stand kontrollieren. Für die lokale Variante muss Ollama laufen und wenigstens ein geeignetes, zugelassenes Modell vorhanden sein. Für den unabhängigen lokalen Review werden beide freigegebenen Modelle benötigt. Fehlende Modelle lädt NEXUS nie eigenständig aus dem Netz.

## Beenden und Wiederherstellen

1. Bei Gefahr zuerst Not-Aus auslösen. Über `stop.cmd` oder Strg+C kontrolliert beenden. Das Schließen des Browsertabs stoppt den Server nicht.
2. Unter Einstellungen eine SQLite-Sicherung erstellen. Sie liegt als `backup-….sqlite` im Datenverzeichnis. Auch Worktrees, zugehörige Git-Metadaten und lokale Konfiguration unabhängig sichern.
3. Für eine Wiederherstellung den Server beenden und zuerst den gesamten bisherigen Datenordner separat erhalten. Die geprüfte Sicherung unter `nexus.sqlite` in einem frischen Datenordner ablegen. Keine fremden WAL- oder SHM-Dateien dazu kopieren. Für bestehende Worktrees müssen die absoluten Pfade und das Git-Repository weiterhin passen.
4. Bei gestopptem Server `node --experimental-sqlite tools/verify.js` aufrufen. Erst danach starten, unterbrochene Arbeit und eventuell verbliebene Prozesse prüfen. Der Server beendet nach Neustart keine Prozesse nur anhand einer früheren PID.

Eine neue Installation startet ohne voreingetragene Projekte. Auf einem neuen System optional `projects` und `readOnlyRoots` in der Startkonfiguration setzen. Eine belegte Adresse lässt sich durch einen freien Port ersetzen. Weitere Details stehen in [Konfiguration](CONFIGURATION.md).
