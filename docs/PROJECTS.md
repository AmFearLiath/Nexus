# Projektverwaltung

**Projekte → Projekt registrieren** bindet ein bestehendes Git-Stammverzeichnis mit mindestens einem Commit ein. NEXUS ermittelt HEAD, Branch, origin, Arbeitsstatus und Zeit der Prüfung. Die Registrierung führt keinen Checkout aus. Über **Git prüfen** lässt sich der Befund erneuern. Ein abweichendes bekanntes Remote blockiert die Ausführung.

**Neu oder klonen** legt unter dem konfigurierten Arbeitsordner genau einen neuen Unterordner an. Ein neues Projekt beginnt mit einem leeren lokalen Commit auf main. Ein Klon akzeptiert eine vorhandene lokale Git-Kopie oder eine einfache HTTPS-Repository-Adresse bei GitHub, ohne eingebettete Credentials und Submodule. Der HTTPS-Abruf setzt Git-Zugriff voraus. Fehlgeschlagene Zielordner werden zur Untersuchung erhalten. Klone starten schreibgeschützt.

Pro Projekt gibt es Leitung, Autonomiestufe, Schutzpfade, lokale Modellauswahl und Regeln. Tests lassen sich als Liste einzelner `tests/*.test.js`- oder `tests/*.test.mjs`-Pfade hinterlegen. Die Maske erwartet vollständige einzelne Pfade ohne Platzhalter.

Archivieren entfernt ein Projekt aus der aktiven Auswahl. Dateien und Nachweise bleiben erhalten. Am Dashboard kann zwischen aktiven Projekten gewechselt werden. Bei gleichzeitig laufenden Sitzungen werden die Aufträge anhand der Projekt-ID unterschieden. Verknüpfungen, Geheimnisse, reservierte Dateinamen und ausgeschlossene Quellen sind keine zulässigen Arbeitsziele.
