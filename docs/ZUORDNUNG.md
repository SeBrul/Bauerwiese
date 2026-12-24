# Welcher Baum steht wo? Herleitung und Sicherheit

Status: **unchecked** (abgeleitet; Spalten 2 und 4 am 24.12.2026 nach Angabe des Besitzers korrigiert). Stand 24.12.2026.

## Positionen
- Bezug: amtliches Luftbild Hessen DOP20 (20 cm, EPSG:25832), `quellen/dop20_ausschnitt.png`. Google- und Apple-Bild wurden darauf entzerrt (`werkzeuge/verorten.py`).
- verified: Restfehler Google Median 0,55 m (n=37), Apple 0,54 m (n=35), Stammfußpunkte Google gegen Apple 0,44 m (n=33, max 1,32 m).
- inferred: Kronen sind im DOP durch Schatten nach Norden verzogen. Am Südzaun (1,1 bis 2,1 m) und am Hüttendach (1,3 m) gemessen, einheitlich mit 1,5 m korrigiert. Absolute Genauigkeit damit etwa 1 m (geschätzt, nicht eingemessen).

## Liste zu Position
Arbeitshypothese: Die Tabelle ist ein Lageplan, Norden oben, Reihe 1 an der Hütte, Platz 1 im Westen. **Likely (70–95 %).**

| Hypothese | Spaltenlängen erwartet (West → Ost) | Luftbild 8, 8, 8, 8, 7, 2 |
|---|---|---|
| H1 Norden oben, Westen links | 8, 8, 8, 8, 7, 2; Lücke im Nordosten; 6. Platz nur in den zwei südlichen Reihen | passt in allen drei Punkten |
| H2 gespiegelt (Westen rechts) | 2, 7, 8, 8, 8, 8 | widerspricht |
| H3 um 180° gedreht | 2, 7, 8, 8, 8, 8; 6. Platz im Norden | widerspricht |
| H4 richtige Richtung, aber einzelne Bäume um eine Reihe verrutscht | wie H1 | **trifft für die Spalten 2 und 4 zu** (Angabe des Besitzers, siehe unten); für Spalte 1 nicht ausgeschlossen |
| H5 Liste veraltet, Bäume seither ersetzt | – | nicht geprüft |

Schwachpunkt: Welche kleinen Bäume zur Liste zählen und welche nicht, habe ich mit Kenntnis der Liste ausgewählt. Die Übereinstimmung 41 = 41 ist deshalb kein unabhängiger Beweis. Unabhängig davon stützen H1 die zwei Bäume am Südostrand und die Lücke im Nordosten.

## Korrektur der Spalten 2 und 4 (24.12.2026)
- Angabe des Besitzers: Die Große Schwarze Knorpelkirsche (1-2) und Morellenfeuer (1-4) stehen weiter nördlich als bisher eingezeichnet, dadurch rücken alle anderen Bäume der Spalte einen Platz auf.
- Umgesetzt in `werkzeuge/verorten.py`: 2-2 bis 8-2 und 2-4 bis 8-4 stehen jetzt auf der alten Stelle des Baums darüber.
- Die neuen Stellen von 1-2 (links neben der Hütte) und 1-4 (nördlich der alten Stelle) hat der Besitzer in der App eingetragen. Ausgemessen aus seinem Bildschirmfoto `quellen/kirschen_positionen_nutzer.webp`, verified: Restfehler an 10 bekannten Bäumen höchstens 0,04 m. Wie genau er sie gesetzt hat, ist unknown.
- Folge: Die alten Stellen von 8-2 und 8-4 haben keinen Listeneintrag mehr. Dort steht im Luftbild je ein Baum, er heißt jetzt X16 und X17.
- Die Spaltenlängen im Luftbild sind damit 8, 9, 8, 9, 7, 2. Der Abgleich „Länge passt genau“ trägt H1 nicht mehr allein, die zwei Bäume am Südostrand und die Lücke im Nordosten schon.

Besonders unsicher: 1-3, 2-1, 3-4, 4-1, 5-2, 6-4, 7-6, 8-1 (Grund steht in der App beim Baum).

## Billigster Test vor Ort (5 Minuten)
Sieben Bäume sind keine Äpfel und an Rinde und Wuchs auch ohne Laub erkennbar:
Kirschen **1-2, 1-4** · Birnen **2-1, 7-3, 8-3** · Pflaumen **4-1, 5-2**.
Stehen sie dort, wo die Karte sie zeigt, ist H1 bestätigt und H4 weitgehend erledigt. Steht eine davon eine Reihe daneben, ist es H4.

## Nicht gelistete Bäume
17 weitere: X16 und X17 aus der Korrektur oben, dazu X1 bis X15, 14 davon in mindestens zwei Bildern zu sehen, X11 nur bei Apple. Vier helle Flecken im Apple-Bild ohne Stammschatten habe ich weggelassen (vermutlich Schafe).
