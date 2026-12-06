# eUpdate 2.0

| Adresse | HTML | Seitenspezifisches JavaScript |
| --- | --- | --- |
| `/` | `index.html` | `assets/eupdate-2.js` |
| `/Meta/` | `Meta/index.html` | AI-Meta und Empfehlungen |
| `/Comeback/` | `Comeback/index.html` | Zeit- und plattformbezogenes Briefing |
| `/Streamer/`, `/Profil/?slug=…` | `Streamer/index.html`, `Profil/index.html` | Creator-Profile, Social-Media-Kanäle und veröffentlichte Creator-Loadouts |
| `/Aktuell/` | `Aktuell/index.html` | Status, Ereignisse und Trends |
| `/Waffencheck/` | `Waffencheck/index.html` | `assets/schnellcheck.js` |
| `/Einstellungen/` | `Einstellungen/index.html` | `assets/app-einstellungen.js` |
| `/Studio/` | `Studio/index.html` | `assets/streamer-studio.js` |
| `/Baukasten/` | `Baukasten/index.html` | `assets/bauen.js` |
| `/Aktuell/Archiv/` | `Aktuell/Archiv/index.html` | `assets/news.js` |
| `eupdategaming.com/Aufsaetze` | `Aufsaetze/index.html` | `assets/aufsaetze.js` |
| `eupdategaming.com/Loadout?id=…` | `Loadout/index.html` | `assets/loadout.js` |
| `eupdategaming.com/eupdate-admin.html` | `eupdate-admin.html` | In der Admin-Datei |

Die feste Navigation verbindet Start, Meta, Waffencheck, Comeback, Streamer und Aktuelle Infos. Das Comeback-Briefing erscheint beim Öffnen der Seite und aktualisiert seine Inhalte bei Änderungen des Zeitraums, Spielmodus oder der Plattform. Im Waffencheck kannst du Waffen im Standarddesign und ihre Aufsätze suchen und auswählen. Unter **Meine Loadouts** kannst du lokale Setups öffnen, herunterladen und löschen. Die Streamer-Suche findet öffentliche Profile nach Name oder Handle. Veröffentlichungen im **Streamer-Studio** sind dem angemeldeten Creator-Code zugeordnet.

Die Sitemap enthält die sechs Bereiche der Hauptnavigation. Alte Links zu `/Bauen/` öffnen den Waffencheck. `/News/` führt zu den aktuellen Änderungen. App-Einstellungen und Archiv bleiben über die App zugänglich und liefern `noindex`. Das gelbe Original-Logo ist unter `/favicon-96.png` und `/favicon.ico` erreichbar.

Die Oberflächen teilen sich `assets/eupdate-2.css`, `assets/bubble.css` und `assets/bubble-elements.js`. Die 37 transparenten Waffenbilder in `assets/bilder/waffen-studio/` nutzen einen gemeinsamen Rahmen von 1600 × 900 Pixeln. Dieselbe Zuordnung gilt für den Waffencheck, die Meta-Empfehlungen, den Baukasten und die Bildexporte. `manifest.webmanifest` und `service-worker.js` dienen der Installation und dem lokalen Offline-Zugriff.

## Entwicklungsstand lokal öffnen

Die Website ist statisch. Starte im vollständigen Website-Ordner `python -m http.server 3000` und öffne `http://localhost:3000`. Für echte Serverdaten braucht der Test-Host einen passenden Test-Worker und eine erlaubte Origin. Verwende dafür getrennte Testdaten und die Freigabehinweise zum Paket.

Im Admin unter **Website → eUpdate 2.0** findest du die Meta-Recherche, die Kosten, Korrekturen und Sperren, aktuelle Hinweise, Comeback-Inhalte und Creator-Profile. Der Worker speichert diese Bereiche in zusätzlichen D1-Tabellen.

## Meta-Daten und Datenschutz

Die zentrale Recherche speichert belegte Empfehlungen und prüft Waffen je Spielmodus in mehreren Runden. Das Ranking wird beim Abruf aus den aktuellen Quellenbelegen berechnet und lässt sich nach Waffenklasse, Distanz und Season filtern. Für Klassen ohne belegtes Setup zeigt die aktuelle Meta einen Einstieg zum Waffencheck mit einer Katalogwaffe. Die Meta-Karten im Admin können einzeln bearbeitet, ausgeblendet und saisonbezogen archiviert werden.

Die freigestellten Studio-Grafiken zur JAK 12 und zum ZLR Talonhawk basieren auf den Motiven der offiziellen Vorschau zu Season 1 Reloaded. Die Apex-Aufsätze und Waffenfreischaltungen sind dort dokumentiert. [Offizielle Vorschau zu Season 1 Reloaded](https://www.callofduty.com/blog/2026/12/call-of-duty-modern-warfare-4-warzone-season-1-reloaded-announcement)

Vor der Freigabe sind für das konkrete OpenAI-Konto der Vertragspartner, die Auftragsverarbeitung, die Verarbeitungsregion und gegebenenfalls Garantien für Drittlandübermittlungen zu prüfen. Für öffentliche Personenangaben in der Recherche sind außerdem Rechtsgrundlage und Löschfrist zu klären. [OpenAI-Datenkontrollen](https://developers.openai.com/api/docs/guides/your-data) · [OpenAI-Vereinbarung zur Datenverarbeitung](https://openai.com/policies/data-processing-addendum/)
