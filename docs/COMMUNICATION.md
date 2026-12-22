# Kommunikation und Wissen

**Kommunikation** filtert das gemeinsame Protokoll nach Nachrichten, Freigaben, Entscheidungen, Review und Korrekturen. Absender, Ziel, Projekt, Sitzung und Aufgabe sind im Ereignisdetail sichtbar, sofern vorhanden. Die Browseransicht öffnet Ereignisse einzeln. Eine spätere Anweisung ändert keine frühere Nachricht.

Benutzernachrichten können für ein Projekt, ein Profil, eine Aufgabe oder global gelten. Die nächste passende Modellanfrage enthält die letzten zwanzig zutreffenden Benutzernachrichten. Alle früheren Nachrichten verbleiben im Protokoll. Kein Einspeisen von Tastatureingaben in fremde Terminalfenster. Eine laufende Anfrage nimmt keinen nachträglichen Text entgegen.

**Projektgedächtnis** speichert Notizen mit Zeitpunkt und Projekt-HEAD. Angeheftete Einträge gehen in künftige Anfragen des Projekts ein. Nach einem HEAD-Wechsel zeigt die Oberfläche eine Abweichung. Nicht committete Änderungen sind damit nicht vollständig erkennbar. Sensible oder ausgeschlossene Inhalte gehören weder in Nachrichten noch in Notizen. Für die spätere semantische Suche ist die Prüfung der Embedding-Fähigkeit im Adapter vorhanden.

Die Oberfläche unterstützt lokale Browserbenachrichtigungen bei Abschluss und Blockaden. Der Browser muss die Berechtigung erteilen. Weitere Benachrichtigungskanäle lassen sich als getrennte Empfänger an den Ereignisbus anbinden. Externe Dienste sind nicht verbunden.
