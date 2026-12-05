# eUpdate 2.0

| Adresse | HTML | Seitenspezifisches JavaScript |
| --- | --- | --- |
| `/` | `index.html` | `assets/eupdate-2.js` |
| `/Meta/` | `Meta/index.html` | AI-Meta und Empfehlungen |
| `/Comeback/` | `Comeback/index.html` | Zeit- und plattformbezogenes Briefing |
| `/Streamer/`, `/Profil/?slug=…` | `Streamer/index.html`, `Profil/index.html` | Creator, Pro-Loadouts und Profile |
| `/Aktuell/` | `Aktuell/index.html` | Status, Ereignisse und Trends |
| `/Bauen/` | `Bauen/index.html` | `assets/schnellcheck.js` |
| `/Einstellungen/` | `Einstellungen/index.html` | `assets/app-einstellungen.js` |
| `/Studio/` | `Studio/index.html` | `assets/streamer-studio.js` |
| `/Baukasten/` | `Baukasten/index.html` | `assets/bauen.js` |
| `eupdategaming.com/News` | `News/index.html` | `assets/news.js` |
| `eupdategaming.com/Aufsaetze` | `Aufsaetze/index.html` | `assets/aufsaetze.js` |
| `eupdategaming.com/Loadout?id=…` | `Loadout/index.html` | `assets/loadout.js` |
| `eupdategaming.com/eupdate-admin.html` | `eupdate-admin.html` | In der Admin-Datei |

Die feste Navigation verbindet Start, Waffencheck, Comeback und Streamer. Meta und Aktuelle Infos haben eine Zurück-Funktion. Im Waffencheck lassen sich Aufsätze direkt nach Kategorie auswählen. **Meine Loadouts** öffnet die lokal gespeicherten Setups. Die Suche im Streamerbereich filtert die Creator-Liste. Für eigene Veröffentlichungen führt **Streamer-Studio** zur Anmeldung mit Creator-Code.

Die Oberflächen teilen sich `assets/eupdate-2.css`, `assets/bubble.css` und `assets/bubble-elements.js`. Die 35 transparenten Waffenbilder in `assets/bilder/waffen-studio/` nutzen einen gemeinsamen Rahmen von 1600 × 900 Pixeln. Dieselbe Zuordnung gilt für den Waffencheck, die Meta-Empfehlungen, den Baukasten und die Bildexporte. `manifest.webmanifest` und `service-worker.js` dienen der Installation und dem lokalen Offline-Zugriff.

## Entwicklungsstand lokal öffnen

Die Website ist statisch. Starte im vollständigen Website-Ordner `python -m http.server 3000` und öffne `http://localhost:3000`. Für echte Serverdaten braucht der Test-Host einen passenden Test-Worker und eine erlaubte Origin. Verwende dafür getrennte Testdaten und die Freigabehinweise zum Paket.

Im Admin unter **Website → eUpdate 2.0** findest du die Meta-Recherche, die Kosten, Korrekturen und Sperren, aktuelle Hinweise, Comeback-Inhalte und Creator-Profile. Der Worker speichert diese Bereiche in zusätzlichen D1-Tabellen.
