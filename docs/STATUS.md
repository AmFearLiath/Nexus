# Entwicklungsstand 0.1

NEXUS läuft lokal unter Windows mit Node.js und SQLite. Ein echter Ollama-Lauf hat Planung, Bearbeitung, Ablehnung, Korrektur, unabhängige Prüfung und Integration in einem separaten Testrepository durchlaufen. Die produktive Nutzung sollte beaufsichtigt bleiben.

**Getestet** sind der lokale Start, das Dashboard in Edge, die Ereigniswiedergabe, Git-Isolation, Freigaben, Prozessabbrüche und die beiden freigegebenen Ollama-Modelle.

**Eingeschränkt** sind Abo-CLIs, GPU-Betrieb und unbeaufsichtigte Codeausführung. Die Installationserkennung führt keinen Modellauftrag aus. Ein verfügbarer CLI-Befehl allein belegt weder Anmeldung noch Kontingent. Es gibt keinen automatischen Push und kein Deployment.

Weitere Details stehen im [Testverfahren](TESTING.md) und in der [Arbeitsliste](TODO.md).
