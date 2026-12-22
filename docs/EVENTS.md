# Ereignisvertrag v1

Jedes Ereignis besitzt `id` als UUID, `version`, `seq` als streng aufsteigende SQLite-Sequenz, `time` als ISO-Zeit, `clock` als monotonen Nanosekundenwert des Prozesses, `type`, `severity`, `title`, `mime`, `payload`, `redacted`, `previous` und `hash`. Optionale Felder sind `project`, `session`, `task`, `agent`, `model`, `sender` und `recipient`. `correlation` verknüpft Auftrag oder Anfrage. `changes` nennt geänderte Objekte und ihre Hashes. Der monotone Wert gilt nur innerhalb der jeweiligen Prozesslaufzeit.

| Kategorie | Typische Ereignisse |
|---|---|
| Sitzung | SESSION_STARTED, SESSION_PAUSED, SESSION_RESUMED, SESSION_COMPLETED, SESSION_ABORTED |
| Entscheidung | PLAN_CREATED, DECISION, TASK_ASSIGNED, MODEL_SELECTED, EFFORT_SELECTED, FALLBACK_ACTIVATED |
| Kommunikation | USER_MESSAGE, AGENT_MESSAGE, AGENT_RESPONSE, MCP_REQUEST, MCP_RESPONSE |
| Ausführung | COMMAND_STARTED, COMMAND_PROGRESS, COMMAND_OUTPUT, COMMAND_COMPLETED, COMMAND_FAILED, TOOL_CALL, TOOL_RESULT |
| Git | WORKTREE_CREATED, FILE_CREATED, FILE_MODIFIED, DIFF_CREATED, COMMIT_CREATED, MERGE_COMPLETED, MERGE_CONFLICT |
| Qualität | TEST_STARTED, TEST_OUTPUT, TEST_FAILED, TEST_COMPLETED, REVIEW_REQUESTED, REVIEW_STARTED, REVIEW_RESULT, CORRECTION_REQUESTED |
| Schutz | PERMISSION_DENIED, EMERGENCY_STOP, PROCESS_WARNING, TASK_BLOCKED, QUOTA_REACHED |
| Migration | MIGRATION_REGISTERED, MIGRATION_INVENTORY_CREATED, PROJECT_ANALYZED |

Weitere Typen sind ohne Datenbankmigration möglich. Die Listenansicht sendet nur Metadaten und Payload-Größe. Über die Sequenz wird der vollständige zugängliche Datensatz geladen. Die Benutzersicht formatiert unter anderem Terminalausgaben, Testberichte und Diffs. Die technische Sicht zeigt die Nutzdaten. Die Originalansicht enthält das gesamte gespeicherte Ereignis nach Sicherheitsredaktion. Fremde Inhalte werden als Text ausgegeben.

`GET /api/stream?after=N` liefert SSE mit numerischer id. Bei automatischer Wiederverbindung hat `Last-Event-ID` Vorrang. Der Server liest die fehlenden Datensätze in aufsteigenden Portionen nach. Der Browser ignoriert doppelte Einträge und reagiert auf Lücken. Die historische Liste bleibt paginiert.
