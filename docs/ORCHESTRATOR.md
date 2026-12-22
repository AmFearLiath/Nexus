# Ablaufsteuerung

## Entscheidung

Der Sitzungsstart erzeugt einen Planungsauftrag. Der ausgewählte Leiter erhält Ziel, Regeln, geeignete Projektinformationen, angewählte Dateien, Aufgabenhinweise und bei Migrationen den erfassten Inventarstand. Der Plan ist auf fünf Pakete begrenzt. Für Implementierungen ist ein zusammenhängendes Paket je ausdrücklich festgelegter Dateiliste erforderlich. Die technische Validierung verwirft ungeeignete Pläne. Bei assistierten oder beaufsichtigten Sitzungen bleiben neue Pakete bis zur Freigabe liegen.

Der Dispatcher berücksichtigt Priorität, Abhängigkeiten, freie Plätze, reservierte Dateinamen und Fristen. Die Profilauswahl protokolliert die konkreten Alternativen und Beiträge zur Wertung. Die statischen Prioritäten sind Annahmen. Erfolgreich bearbeitete Aufgaben können einen kleinen gemessenen Beitrag liefern. Bei einem Ausfall ist eine begrenzte alternative Zuweisung möglich. Bindende manuelle Zuweisungen bleiben bindend. Wiederholungen und die maximale Zahl der Korrekturen sind getrennt geregelt.

## Umsetzung und Prüfung

1. Git-Status lesen, bei Schreibaufträgen einen Worktree bereitstellen.
2. Rollenauftrag mit ausgewählten Daten erzeugen und protokollieren.
3. Antwort gegen den erwarteten Vertrag auswerten. Nur zugelassene Änderungen in den Worktree übernehmen.
4. Diff, Datenregeln und Syntax prüfen. Bei Berichten gibt es keinen künstlichen Dateitest.
5. Ein unabhängiger Reviewer erhält den tatsächlichen Stand und die Testbefunde. Seine Entscheidung kann einen gescheiterten Test nicht überstimmen.
6. Bei Fehlern den Befund an den Worker übergeben. Erneut prüfen oder an der konfigurierten Grenze blockieren.
7. Einen akzeptierten Bericht abschließen. Für Code den geprüften Zustand zur getrennten manuellen Test- und Integrationsfreigabe erhalten.

Der Zustand `reviewed` bezeichnet die abgeschlossene Vorprüfung. Ein konfigurierter Projektlauf kann weiterhin ausstehen. Ein Sitzungsabschluss kann vor der lokalen Integration liegen. Eine zurückgegebene Lösung öffnet die Sitzung pausiert zur weiteren Bearbeitung. Ein unterbrochener Review lässt sich am gesicherten Stand wiederholen. Keine Garantie für die bitgenaue Fortsetzung einer Modellgenerierung.
