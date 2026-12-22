# Lokaler Modellbetrieb

Die Startkonfiguration verweist auf `http://127.0.0.1:11434`. NEXUS unterstützt ausschließlich numerische Loopback-Adressen und folgt keinen HTTP-Umleitungen. Modellabfragen verwenden die [Ollama-Schnittstelle](https://docs.ollama.com/api/chat).

| Route | Verwendung |
|---|---|
| `/api/version`, `/api/tags`, `/api/ps` | Version, Katalog und laufende Modelle prüfen |
| `/api/show` | Fehlende Fähigkeiten eines zugelassenen Modells ergänzen |
| `/api/chat` | Rollenaufträge mit JSON-Schema und interaktive Chat-Anfragen |
| `/api/generate` | Texte, Laden und kontrolliertes Entladen |
| `/api/embed` | [Embeddings](https://docs.ollama.com/api/embed) nur bei ausdrücklicher Freigabe und passender Fähigkeit |

NEXUS sendet Test- und Arbeitsaufträge nur an `Gemma4-26B-MoE:latest` und `Sara:latest`, soweit nicht später die lokale Konfiguration verändert wird. Es werden keine Modelle heruntergeladen. Die auf dem System gemeldeten weiteren Varianten und das Embedding-Modell sind gesperrt. Eine semantische Suche wird vom aktuellen Profil nicht betrieben.

Der erste CUDA-Ladeversuch für Gemma scheiterte auf diesem Rechner. Deshalb erzwingt die beigefügte Konfiguration `num_gpu=0`. Das begrenzt den Grafikbedarf. Große Modelle benötigen auch so erheblichen RAM und Ladezeit. Der Standardwert für Keep-Alive ist 0, damit aufeinanderfolgende Rollen keine zwei großen Modelle dauerhaft im Speicher halten. Der lokale Slot serialisiert die Anfragen dieser Instanz.

Ein Not-Aus bricht die HTTP-Anfrage ab. Der fremde Ollama-Dienst wird weder beendet noch neu gestartet. Ob dessen interner Runner sofort Ressourcen freigibt, entscheidet Ollama. Die Generierung wird mit Temperatur, Kontextfenster und Ausgabelimit gesteuert. Werkzeugaufrufe und nachträglich geladene Plugin-Server stehen lokalen Modellen nicht offen.
