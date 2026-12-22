# Git und Review

Die Konfiguration des ersten Projekts wird gegen beide vorgesehenen Verzeichnisnamen und die origin-URL geprüft. Eine pro Prozess begrenzte Eigentümerausnahme dient nur dem Lesen dieses explizit vorgegebenen Repositorys. Es gibt keine globale Git-Konfigurationsänderung.

1. Vor dem Schreiben prüft NEXUS das Stammverzeichnis, die geschützten Quellen, das Remote und den Arbeitsstatus. Bei lokalen Änderungen wird der Auftrag blockiert.
2. Das Git-Modul reserviert einen separaten Branch `nexus/task-<Aufgaben-ID>` und legt unter dem Datenverzeichnis einen Worktree an. Grundlage ist der vorhandene Integrationsbranch oder der erfasste HEAD. Eine Paketgrenze oberhalb der Worktrees verhindert, dass Projektdateien den Modultyp von NEXUS erben.
3. Nur freigegebene Dateien werden geschrieben und gezielt zum isolierten Index hinzugefügt. Unbekannte Änderungen sperren die weitere Verarbeitung. Das Protokoll hält Diff, Tree-ID und Hash fest. Tests und unabhängiger Review müssen erfolgreich sein.
4. Die Integration benötigt eine gesonderte manuelle Aktion. Falls Projektprüfungen konfiguriert sind, müssen sie am selben Stand bestanden sein. Ein nachträglich veränderter Ausgangszustand, Diff, Branch oder Arbeitsbaum führt zum Abbruch. Ein ausgecheckter Integrationsbranch wird abgewiesen.
5. Git erstellt mit `commit-tree` ein lokales Commitobjekt. `update-ref --stdin` bewegt Aufgaben- und Integrationsbranch in einer Transaktion mit erwarteten alten Objekt-IDs. Ein gleichzeitiger Fortschritt des Integrationsbranches führt zur Konfliktmeldung. Ein neuer Ausgangsstand braucht einen neuen Abgleich und Review. Es erfolgt kein automatischer Konfliktauflösungsversuch.

Es gibt keine Push-, Force-Push-, Deploy-, Reset- oder automatische Bereinigungsfunktion. Ein Worktree bleibt für die Nachprüfung erhalten. Vor manueller Bereinigung Branch, Integration und nicht versionierte Änderungen kontrollieren. Git-Worktrees isolieren den Arbeitsstand. Für die Betriebssystemsicherheit sind zusätzliche Grenzen nötig, siehe [Sicherheit](SECURITY.md).
