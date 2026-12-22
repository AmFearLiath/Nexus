# Agentenprofile

Die Startprofile werden einmalig aus `initialAgents` übernommen. Ändere sie in der Agentenverwaltung. Das Profil enthält Name, Beschreibung, Adapter, Modell, Rollen, Spezialisierungen, Rollenprompt, Priorität und Aktivierung. Eine Prüfung fragt Installation und Status ab. Sie sendet keinen fachlichen Modellauftrag.

| Profil | Rolle und Freigabe |
|---|---|
| Astra | Standardleitung über Codex. Voraussetzung ist eine bestätigte ChatGPT-Anmeldung. Der Adapter nutzt [Codex im nichtinteraktiven Modus](https://developers.openai.com/codex/noninteractive/) mit JSONL, temporärer Sitzung, deaktivierter Shell und schreibgeschütztem Arbeitsbereich. |
| Claude | Umsetzung und Review. Die erkannte CLI 1.0.51 erfüllt die erforderlichen Optionen zur Werkzeugbegrenzung nicht. Der Adapter sperrt die Ausführung. Für künftige kompatible Installationen gelten die Prüfungen im Adapter und die [CLI-Referenz](https://code.claude.com/docs/en/cli-reference). |
| Gemini | Das installierte Antigravity IDE 1.107.0 kann einen Chat öffnen. Ein verlässlich zurücklesbares Ergebnis und die erforderlichen Abo- und Werkzeuggrenzen sind hier nicht nachgewiesen. Der Gemini-Ausführungspfad bleibt gesperrt. |
| Lokale Leitung | Freigegebenes Gemma-Modell für Planung und mögliche Prüfung |
| Gemma 4 | Lokaler Worker über das freigegebene Gemma-Modell |
| Sara | Lokales, getrenntes Modell für Review, Ausführung oder Vertretung |

Die [Gemini-CLI-Dokumentation](https://geminicli.com/docs/cli/headless/) beschreibt einen separaten nichtinteraktiven Client. Eine installierte IDE allein bestätigt dessen Verfügbarkeit nicht. Keine Manipulation der GUI-Sitzung, keine externen Prozesse beenden.

`lead`, `worker` und `review` besitzen Ablaufbedeutung. Weitere Rollen dienen der Beschreibung. Fähigkeiten werden mit der Aufgabenart abgeglichen. Die Bewertung ist eine Auswahlhilfe und keine Qualitätsgarantie. Bei einem blockierten Profil unter **Agenten** die Diagnose öffnen. Anmeldungen im jeweiligen offiziellen Client vornehmen. Zugangsdaten gehören nie in den Rollenprompt.
