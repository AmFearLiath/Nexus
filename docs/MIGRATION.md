# Migration Manager

Neue Profile verbinden eine Quellwurzel, ein Zielprojekt, Ausschlussregeln und eine Strategie. Die allgemeine Metadateninventur erfasst reguläre Dateinamen und Endungen. Symlinks, versteckte Ordner, Paket- und Cacheverzeichnisse sowie ausgeschlossene Pfade bleiben außen vor. Ein unbekannter Eintrag beginnt gesperrt.

Das erweiterte Profil `audit-v1` verwendet eine vorhandene Semikolonmatrix, einen Importindex, Teilfreigaben, Medienbelege und Projektverträge. Die Konfiguration gibt die zulässigen Teilbäume vor. Nur explizit dokumentierte Kandidaten werden für einen Quellhash gelesen. Die übrigen Daten werden anhand der vorhandenen Auditinformationen, Metadaten und Pfade verglichen. Eine neue Inventur ersetzt den Stand erst nach vollständiger Verarbeitung.

| Status | Aussage |
|---|---|
| present | Beleg, Inventarhash, zugelassener Quellhash und Zielhash passen zusammen |
| partial | Teilregister und Quellhash passen, Ziel vorhanden. Der verbleibende Inhalt braucht eigene Prüfung |
| mixed | Gemischter Befund. Eindeutige Bestandteile und Eingaben isolieren |
| blocked | Herkunft, Änderung oder Nachweis ungeklärt |
| excluded | Ausschlusskennzeichen, private Inhalte oder gesperrter Bereich |
| missing | Historischer Pfad fehlt und hat keine vorrangige Ausschlussmarkierung |

Der Balken zeigt die Verteilung der erfassten Befunde. Er ist kein Fortschrittsversprechen. Der Inventarexport erfasst die Quellzeile samt Befunden und verfügbaren Abhängigkeiten. Die Suchfunktion berücksichtigt auch referenzierte Pfade in Abhängigkeiten. Die Prüfergebnisse einer Sitzung sind über Aufgaben und Kommunikationsereignisse verbunden. Für eine fachlich integrierte Einzelportierung werden separate Herkunfts- und Qualitätsentscheidungen benötigt.

**Analyse planen** öffnet einen begrenzten Sitzungsauftrag. Der NEXUS-Core stellt dem Modell eine Zusammenfassung des konkreten Inventarstands und die erfassten Ausnahmen zur Verfügung. Für neue, frei registrierte Quellen steht die Inventur ohne spezialisierten automatischen Übernahmepfad zur Verfügung. Die Plattform kopiert keine Sammelordner.
