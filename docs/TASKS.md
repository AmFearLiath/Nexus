# Aufgaben vom Entwurf bis zur Integration

## Beispiel für eine überprüfbare Änderung

1. Unter **Projekte → Neu oder klonen** ein neues Projekt mit eigenem Namen und unbenutztem Ordner anlegen.
2. **Neue Aufgabe** wählen und dieses Projekt einstellen. Als Auftrag `Erzeuge in data.json genau das JSON-Objekt {"version":2}. Keine weiteren Felder.` eintragen. Aufgabenart **Implementierung** wählen und als einzigen Zielpfad `data.json` eintragen.
3. In das Feld für Prüfregeln den folgenden JSON-Wert übernehmen.

```json
[{"path":"data.json","type":"json","expected":{"version":2}}]
```

4. Unter **Zuweisung und Kontext** optional Gemma 4 zur Umsetzung und Sara zum Review festlegen. Entwurf speichern. In der Arbeitsliste die Aufgabe öffnen und freigeben. Den vollständigen Auftrag und die Auswahl im Protokoll prüfen.
5. Bei Erfolg den Diff über die Aufgabenereignisse öffnen, nach `DIFF_CREATED` suchen und Ergebnis sowie Review lesen. Für konfigurierte Projekttests den geprüften Stand ausdrücklich bestätigen. Anschließend bei Bedarf lokal integrieren. Das Ergebnis liegt im Branch `nexus/integration`. Der ursprüngliche Branch bleibt unverändert.

## Regeln und Zustände

Der Entwurf ist bereits persistent. Die Freigabe stellt ihn in die Warteschlange. Freie Kapazität, Abhängigkeiten und Schreibreservierungen bestimmen den Start. Für die Ablaufsteuerung gelten `planned`, `queued`, `running`, `review`, `correcting`, `reviewed`, `testing`, `integrating`, `integrated`, `completed`, `paused`, `blocked` und `cancelled`. Eine fertige Analyse benötigt keine Integration.

`json` vergleicht den geparsten Wert, `equals` vergleicht den getrimmten Dateitext und `contains` prüft enthaltenen Text. Generierte JavaScript-Dateien werden syntaktisch überprüft. Bei neuen Dateien wird der vollständige Inhalt erwartet. Der Worker darf nur ausdrücklich freigegebene, kleine UTF-8-Textdateien ändern. Binärdateien, Löschungen und Umbenennungen sind vom automatischen Schreibweg ausgeschlossen.

Für Kontext und Ziele jeweils relative Pfade mit `/` angeben. Pro Auftrag sind maximal zwölf Ziele, zwanzig Kontextdateien und 120.000 Bytes je Datei vorgesehen. Das tatsächliche Kontextfenster kann enger sein. Bei einer Überschreitung das Paket verkleinern. Zusätzliche Anweisungen fließen in spätere Anfragen ein.

Pausieren bricht die aktuelle Anfrage ab. Vor einer Änderung an einer laufenden Aufgabe zuerst pausieren. Nach manueller Bearbeitung erneut freigeben. Änderungen eines begonnenen Reviews können eine erneute Bearbeitung erfordern. Ungeprüfte Änderungen bleiben im isolierten Arbeitsbereich.
