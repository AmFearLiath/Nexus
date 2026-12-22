# Sicherheit und Vertrauensgrenzen

NEXUS ist eine Einzelbenutzeranwendung für vertrauenswürdige lokale Projekte. Der Zugriff auf den Windows-Account, die Installation und das Datenverzeichnis gehört zur Vertrauensgrenze.

## Durchgesetzte Kontrollen

- Nur numerisches Loopback. Prüfung von Host, Origin und Fetch-Kontext. Anmeldung über den privaten Startlink und HttpOnly-Cookie mit SameSite Strict. Schreibzugriffe benötigen eine gleichursprüngliche JSON-Anfrage mit zusätzlichem Header oder den privaten Laufzeitschlüssel.
- Der HTTP-Server liefert nur namentlich registrierte Frontend-Dateien. Keine statische Freigabe von Repositorys, SQLite, Startdaten oder Projektberichten. Modelltexte werden escaped ausgegeben. Theme-Importe werden auf bekannte Farben, Schriften, Zahlen und Schalter begrenzt.
- Modelle liefern Texte oder strukturierte Dateiangebote. NEXUS prüft erlaubte relative Pfade, Dateitypen, Größe, Links, geschützte Pfade, mögliche Geheimnisse, Rollen und Git-Stand. Ein Modell kann weder die Dateiliste erweitern noch eine Benutzerfreigabe erteilen.
- Die CLI-Prozesse starten ohne Shell und mit reduzierter Umgebung. Der Core übergibt keine API-Schlüssel. Externe Modellanfragen sind nur bei geeigneten offiziellen CLI-Anmeldungen und passenden Projekteinstellungen vorgesehen. Für lokale Sitzungen sind externe Adapter gesperrt.
- Der Ausführungsweg kennt keine Veröffentlichung. Ein separater, zuvor nicht ausgecheckter Integrationsbranch wird ausschließlich nach Prüfung und manueller Aktion aktualisiert. Ungeprüfte Änderungen bleiben erhalten.
- Der rote Not-Aus sperrt die Warteschlange dauerhaft, pausiert aktive Aufträge und bricht die eigenen Abläufe ab. **Strg+Alt+.** löst ihn innerhalb des Dashboards ebenfalls aus. Bei einem Speicherfehler wird die Arbeit angehalten. Beim Neustart erfolgt keine stille Wiederaufnahme.

## Grenzen

Arbeitsverzeichnisse und Git-Worktrees bilden keine Betriebssystem-Sandbox. Nur geprüfte eigene Repositorys registrieren. Die Git-Konfiguration selbst, Filterprogramme und die installierten Werkzeuge müssen vertrauenswürdig sein. Lokale Prozesse mit denselben Benutzerrechten könnten zwischen Prüfungen Dateien austauschen. NEXUS verteidigt sich nicht gegen einen fremden Administrator.

Automatisch laufen Datenvergleiche und Syntaxprüfungen. Für programmierte Tests ist ein separat bestätigter, geprüfter Dateistand erforderlich. Der Node-Testlauf beschränkt über das Berechtigungsmodell den Dateizugriff auf den Worktree und gestattet keine zusätzlichen Kindprozesse. **Netzwerkzugriff ist technisch möglich.** Keine unbekannten oder ungeprüften Tests bestätigen. Ein Drittanbieterprogramm kann trotz Anfrageabbruch weiterarbeiten. Laufende Dateioperationen und bereits abgeschlossene lokale Git-Transaktionen werden vom Not-Aus nicht rückgängig gemacht.

Zeitlimits gelten für Anfragen und eigene Prozesse. Eine Prozess-ID, die nach einem Absturz noch existiert, wird nur als Hinweis angezeigt. Eine inzwischen wiederverwendete PID ist keine sichere Identität. NEXUS beendet keine vorhandenen IDE-, Modellserver- oder sonstigen fremden Sitzungen.

Protokolle und Sicherungen liegen im Klartext auf dem lokalen Laufwerk. Beispielhafte Geheimnisfilter sind keine vollständige DLP-Lösung. Den privaten Startlink, die Datei `run.json`, Systeminformationen und Exporte schützen. Keine Freigabe im LAN, im Reverse Proxy oder auf öffentlichen Hostingdiensten. Der Zugangsschlüssel wird je Serverstart erneuert.
