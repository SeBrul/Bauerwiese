# Bauerwiese: Welcher Baum ist das?

Handy-Webseite für die Obstwiese: Standort → drei Vorschläge → Sorteninfos, Fotos, Notizen. Läuft nach dem ersten Öffnen ohne Netz.

## Ansehen
```bash
python3 -m http.server 8765 --bind 127.0.0.1 --directory app
```
Dann http://localhost:8765 öffnen, unter „Mehr“ den Demo-Standort einschalten.

## Online stellen
Schritt für Schritt in [docs/VEROEFFENTLICHEN.md](docs/VEROEFFENTLICHEN.md) (GitHub Pages, kostenlos). Browser geben den Standort nur über **https** frei, deshalb geht GPS erst dort. Die Lage der Wiese ist damit für jeden mit der Adresse sichtbar; Suchmaschinen sind per `noindex` gebeten, sie nicht aufzunehmen.

## So hängt es zusammen
Alle lesen `gemeinsam/stand.json` und `gemeinsam/fotos/` neben der Seite. Geräte mit Schlüssel schreiben Fotos, Notizen, Korrekturen, neue und entfernte Bäume als Commit dorthin (`app/js/abgleich.js`). Ohne Netz wartet alles auf dem Gerät. Bei zwei Änderungen am selben Baum gewinnt die neuere, und zwar für den ganzen Baum.

## Warum so?
| Weg | Urteil |
|---|---|
| GPS allein | 83 % Treffer bei gutem, 61 % bei mäßigem Empfang; unter den ersten drei 99 % bzw. 93 % (Simulation, `werkzeuge/trefferquote.py`, σ 2,5 / 4 m je Achse). Deshalb immer drei Vorschläge. |
| GPS-Abgleich | An einem bekannten Baum „Ich stehe hier“ tippen: zieht den gemeinsamen Fehler 20 Minuten lang ab. |
| Kompass | Eingebaut: sucht 2,5 m in Blickrichtung. Hilft zwischen zwei Bäumen. |
| IMU (Schritte zählen) | Nicht eingebaut: Der Fehler wächst mit jedem Schritt, im Browser zu ungenau. |
| QR-Schild am Baum | Am sichersten. Druckvorlage unter „Mehr“. |

## Aufbau
- `app/` die Webseite · `app/daten/baeume.json` alle Bäume · `app/js/speicher.js` Fotos und Änderungen auf dem Gerät · `app/js/abgleich.js` gemeinsamer Stand · `app/bilder/` Fruchtbilder
- `recherche/` Sortendaten mit Quellen · `qa/` Prüfbericht · `docs/ZUORDNUNG.md` wie Liste und Luftbild zusammenpassen
- `werkzeuge/daten_bauen.py` baut `app/daten/` neu · `werkzeuge/bilder_holen.py` lädt die Fruchtbilder aus `recherche/fruchtbilder.json` · `werkzeuge/querschnitte_holen.py` lädt die Schnittbilder aus `recherche/querschnitte.json` · `werkzeuge/kacheln_bauen.py` schneidet daraus die Kacheln der Geschmackstafel · `werkzeuge/veroeffentlichen.sh` stellt online (setzt die Versionsnummer selbst)
- Tests: `node werkzeuge/test.mjs` (Rechnen, Daten, Abgleich) · `test_app.mjs` (Bedienung) · `test_teilen.mjs` (zwei Geräte gegen nachgebaute GitHub-Schnittstelle) · `test_offline.mjs` (Server aus). Die letzten drei brauchen Chromium (`CHROME=` für einen anderen Pfad).

## Bildrechte
Karte: Geobasisdaten © Hessische Verwaltung für Bodenmanagement und Geoinformation, frei nutzbar. Die Google- und Apple-Bilder in `quellen/` dienten nur zum Messen und gehören nicht auf die Webseite.
Fruchtbilder: Wikimedia Commons, Urheber und Lizenz stehen unter jedem Bild und in `recherche/fruchtbilder.json`. Fotos in `quellen/fruchtbilder/` sind die unbearbeiteten Fassungen.
