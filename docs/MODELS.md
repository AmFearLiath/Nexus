# Modellkatalog und Intensität

Der Katalog entsteht aus den lokal gemeldeten Modellinformationen. Die Größe, Quantisierung, Parameterzahl, Kontextlänge, Fähigkeiten, Ladezustand und Prüfsumme kommen von Ollama, soweit vorhanden. Andere installierte Modelle bleiben sichtbar, wenn sie nicht freigegeben sind. Unbekannte CLI-Fähigkeiten werden nicht vorausgesetzt.

Die Auswahl berücksichtigt Rolle und manuelle Bindungen, Bereitschaft, lokale Einschränkungen, Priorität, passende Spezialisierung, bereits geladene Modelle und abgeschlossene Aufgaben. Die aktive Belegung wird bei der Reservierung geprüft. Der Reviewer darf weder dasselbe Profil noch dasselbe identifizierte Modell verwenden. Lokale Aliasnamen mit identischem Modell-Digest werden dabei erkannt.

Die Intensitätsvorgaben sind nach Tätigkeit einstellbar. Bei den erkannten Gemma-4-Modellen nutzt der Adapter bei hoher Intensität die boolesche Thinking-Option. Niedrig und Mittel laufen ohne diesen Schalter im aktiven Zustand. Die genaue Abbildung ist im Ereignis `EFFORT_SELECTED` zusammen mit dem fachlichen Wunsch zu sehen. Bei CLIs gilt der Anbieterstandard. Eine ausdrücklich verlangte, technisch unbestätigte Intensität führt zu keiner Zuweisung.

Die gemeldete maximale Kontextlänge ist keine Zusicherung über den aktuell verfügbaren Speicher. Das tatsächlich angeforderte Fenster ist zusätzlich begrenzt. Die Eingangsgrenze ist eine Zeichenschätzung. Modell- und Anbieterlimits können enger sein. Keine erfundenen Kosten- oder Tokenprognosen.
