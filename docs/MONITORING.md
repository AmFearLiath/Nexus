# Monitoring

Die Ressourcenansicht verwendet CPU-Zeitdifferenzen, freien und gesamten RAM, RSS des Node-Prozesses, Prozesslaufzeit und freien Speicher auf dem Datenlaufwerk. Ist `nvidia-smi` vorhanden, werden GPU-Last und VRAM der ersten gemeldeten NVIDIA-Karte ergänzt. Die Stichproben sind Systemwerte und keine modellbezogene Verbrauchsmessung.

Eine Agentenprüfung liest CLI-Version, verfügbare Optionen, Anmeldestatus soweit bestätigt und die lokale Ollama-Modellliste. **Bereit** bezeichnet eine erfüllte Vorprüfung. Die erfolgreiche Bearbeitung eines Auftrags ist separat im Protokoll nachzuweisen. Historische Agentenstatus beziehen sich auf den jeweiligen Prüfzeitpunkt. Für aktualisierte Daten den Status erneut prüfen.

Statistiken zählen tatsächliche Aufträge mit zugeordnetem Bearbeiter, abgeschlossene oder vorgeprüfte Ergebnisse, Blockaden, Korrekturen und vorhandene Tests. Eine vorgeprüfte Implementierung kann noch auf Integration warten. Kosten und exakte Abonnementkontingente werden nicht geschätzt. Die aktuelle Ressourcensteuerung besteht aus einer RAM-Mindestreserve vor der Auswahl, Größenlimit, einem lokalen Modellplatz, begrenzter Auftragsparallelität und Zeitbudgets. Es gibt keine Betriebssystemquoten für CPU, GPU oder VRAM.
