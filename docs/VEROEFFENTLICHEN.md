# Seite auf GitHub Pages stellen

Kostenlos, https ist dabei (nötig für GPS). **Öffentlich:** Seite, Lage der Wiese, Fotos und Notizen kann jeder sehen, der die Adresse kennt. Kostenloses GitHub Pages geht nur mit öffentlichem Repository.

Repository: https://github.com/SeBrul/Bauerwiese · Seite: https://sebrul.github.io/Bauerwiese/

## Einmalig
1. Repository anlegen: **erledigt.**
2. Vorschau, was hochgeladen würde:
   ```bash
   werkzeuge/veroeffentlichen.sh git@github.com:SeBrul/Bauerwiese.git
   ```
3. Hochladen (über den SSH-Schlüssel des Macs), **erstes Mal erledigt am 24.12.2026:**
   ```bash
   werkzeuge/veroeffentlichen.sh git@github.com:SeBrul/Bauerwiese.git --los
   ```
4. https://github.com/SeBrul/Bauerwiese/settings/pages → „Deploy from a branch“ → `main`, `/ (root)` → Save (**erledigt**). Die Seite läuft unter https://sebrul.github.io/Bauerwiese/.
5. Auf dem Handy die Seite öffnen → „Mehr“ → „Fotos für alle“ → „Schlüssel bei GitHub anlegen“. Der Link füllt alles vor, nur das Repository musst du auswählen. Schlüssel einfügen, fertig. Er gilt höchstens ein Jahr.

Wer nur schaut, braucht nichts davon. Wer hochladen soll, braucht keinen GitHub-Account: Lege für jede Person einen eigenen Schlüssel an (z. B. „Papa“) und trage ihn auf dem Handy ein. So lässt sich bei einem verlorenen Handy genau dieser eine löschen. Wer einen Schlüssel hat, kann alles in diesem Repository ändern, auch die Seite. Eine Einladung als „Collaborator“ reicht nicht, solche Schlüssel funktionieren laut GitHub-Dokumentation nur für eigene Repositories.

## Später
Änderungen an `app/` mit demselben Befehl hochladen. Der Ordner `gemeinsam/` mit den Fotos bleibt unangetastet.

## Grenzen (GitHub-Dokumentation, gelesen am 24.12.2026)
Seite bis 1 GB, 100 GB Abruf im Monat, etwa 10 Aktualisierungen pro Stunde (beides weiche Grenzen), nicht für Geschäfte. 56 Bäume × 3 Fotos sind geschätzt 60 MB. Die Seite sammelt Fotos und lädt höchstens alle 7 Minuten hoch; für andere sichtbar nach einigen Minuten. Gelöschte Fotos verschwinden von der Seite, bleiben aber in der Git-Historie.

## Warum nicht woanders?
| Dienst | Kostenlos? | Haken |
|---|---|---|
| **GitHub Pages** | ja | öffentlich, wenige Minuten Verzögerung |
| Cloudflare Workers + D1 | ja (100.000 Aufrufe/Tag, 5 GB) | eigener Servercode nötig; gute Ausweichmöglichkeit, falls Hochladen ohne Schlüssel gewünscht ist |
| Supabase | ja | pausiert nach einer Woche ohne Nutzung, im Winter also ständig |
| Firebase Storage | nein | verlangt den nutzungsabhängigen Tarif „Blaze“ |
