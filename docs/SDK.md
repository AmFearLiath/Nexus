# Adaptervertrag

Das interne JavaScript-SDK besteht aus der Registry in `src/adapters.js` und der Auswahl in `src/agents.js`. Ein zusätzlicher Adapter wird als geprüfter lokaler Quellcode eingebunden. Die Oberfläche führt keine frei eingegebenen Startbefehle aus.

## Anbieter hinzufügen

1. Im Adaptermodul ein Objekt mit den asynchronen Methoden `detect()` und `invoke(request)` exportieren. Die Werkzeuge `run`, `executable` und `deadline` aus `src/process.js` verwenden, soweit ein Kindprozess nötig ist.
2. In `adapters(config)` unter einem eindeutigen Namen registrieren. Bei verfügbarem Modellkatalog pro Modell mindestens id, provider, allowed und capabilities angeben. Ohne Katalog die Verfügbarkeit auf Adapterebene belegen. Die aktuelle Profilauswahl erwartet für Textmodelle die Fähigkeit completion.
3. Bei Bedarf einen Eintrag in `initialAgents` ergänzen und den Adapter in der Auswahl unter `public/forms.js` anbieten. Bereits vorhandene Datenbanken besitzen ihre eigenen Profile.
4. Eine echte, begrenzte Abnahme durchführen. Statusabfragen dürfen weder Testinhalte erfinden noch ein kostenpflichtiges Modell aktivieren.

## Methoden

`detect()` liefert online, version, path, auth, reason und optional models. Bei Zweifeln online auf false setzen. Keine Zugangsdaten zurückgeben. Die Runtime ergänzt Latenz und Prüfzeit.

`invoke({model,prompt,settings,signal,log,schema,effort})` nimmt genau einen Auftrag an. Das Ergebnis ist der öffentlich sichtbare Antwortstring. Bei einem Fehler eine Exception werfen. Das übergebene AbortSignal muss laufende Arbeit unterbrechen. Vor externen Aktionen die Anbietergrenzen erneut prüfen. `log(type,title,payload)` reichert Vorgänge mit Agenten- und Auftragsbezug an.

Die Formate für Plan, Arbeitsbericht, Dateiangebot und Review sind in `workflow.schemas` hinterlegt. Niemals einen Modellstring als Systembefehl interpretieren. Die Schreibprüfung liegt ausschließlich im Git-Modul.

## Ereignisabnehmer

`core.db.on('event', handler)` empfängt nach Commit den Ereigniskopf. `core.db.event(seq)` liest den vollständigen redigierten Datensatz. Eigene Empfänger für Discord, Chilli oder E.M.I.L. müssen separat konfiguriert und autorisiert werden. Einen Fehler im Empfänger abfangen und Netzwerkoperationen aus der synchronen Commit-Schleife auslagern. Standardmäßig gibt es keine Weiterleitung an Dritte.

Neue Inventurverfahren liefern `{rows, ...summary}` an `inventory`. Jeder Datensatz benötigt einen eindeutigen Quellpfad und einen Status. Projektspezifische Vorgaben und Ausgangspfade gehören in das Profil. Der Bericht ist niemals eine automatische Dateifreigabe.
