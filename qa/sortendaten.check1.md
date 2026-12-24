VERDICT: CHECKED
(Stichprobe: in den 16 IDs kein Fehler gefunden, der die Aussage kippt: keine falsche Sorte, kein Monat > 3 Wochen daneben, keine erfundene oder unpassende Quelle. Nur kleinere Befunde. Gilt nicht für die übrigen 25 Einträge, siehe NOT CHECKED.)

MODEL: Claude Sonnet 5.6 (claude-sonnet-5-6), 2026-12-24

EXECUTED:
- Alle 31 URLs der 16 IDs per curl geladen (31/31 HTTP 200); Text/PDF gegen die Einträge verglichen (überwiegend über Stichwort-Auszüge). [verified]
- Zusätzlich für die Allergie-Aussagen: BUND-Meldeliste (bund-lemgo.de/download/012_Apfelallergie_Sortenliste_2025-09.pdf, 032_Gesamtliste_2024_Apfelallergie_neu.pdf), Wikipedia Cox_Orange/Berlepsch/Elstar, NaturaDB Danziger Kantapfel und Minister von Hammerstein. [verified]
- Skript check1/mech.py (Scratchpad) über alle 41 Einträge: Zeitcode neben Text, Allergie-Stichwörter, wörtliche Folgen >= 6 Wörter. [verified]

FINDINGS (nach Schwere)

1. 4-2 besonderheiten (auch 2-3, 3-2, 3-3): Allergie-Aussage ohne "keine Garantie". Dort steht "Wird als für Apfelallergiker verträglich genannt."; bei 4-2 gibt es auch unter unsicher keinen Vorbehalt. BUND nennt Berlepsch (91 verträglich / 05 unverträglich): belegt, aber Meldestatistik, keine Zusage. https://www.bund-lemgo.de/apfelallergie.html. 6-1, 7-1, 7-4, 7-6 haben den Vorbehalt. ändert Ergebnis: nein (als Meldung formuliert), sollte vor Aushang einheitlich werden.

2. 7-4 und 2-3, 3-3 besonderheiten: dünne Datenbasis nicht erkennbar. Meldungen verträglich/unverträglich: Oberländer Himbeerapfel 04/00, Roter Eiserapfel 05/01, Minister von Hammerstein 07/00 (BUND Gesamtliste, Stand 09-2024, https://www.bund-lemgo.de/download/032_Gesamtliste_2024_Apfelallergie_neu.pdf). NaturaDB spricht beim Oberländer Himbeerapfel von "ersten" Rückmeldungen (https://www.naturadb.de/pflanzen/malus-oberlaender-himbeerapfel/); das Wort fehlt im Eintrag. ändert Ergebnis: nein.

3. 3-2 besonderheiten: "... sonst robust". Kühkopf sagt "Anfällig für Schorf und Stippe" (https://schatzinsel-kuehkopf.hessen.de/sites/schatzinsel-kuehkopf.hessen.de/files/2022-11/apfelsorten_des_naturschutzgebietes.pdf); Wikipedia sagt wenig Schorf (https://de.wikipedia.org/wiki/Kaiser_Wilhelm_(Apfel)). Widerspruch steht nicht in unsicher. ändert Ergebnis: nein.

4. 5-5 besonderheiten: "Anfällig für Krankheiten"; LWG sagt "stark anfällig". Abgeschwächt. https://lwg.bayern.de/mam/cms06/landespflege/dateien/250901_a6_apfel_sortenschildchen_bf.pdf. ändert Ergebnis: nein.

5. Wortnähe (kurze Wendungen, keine ganzen Sätze): 2-3 geschmack nahe an Wikipedia "Roter Eiserapfel"; 7-4 besonderheiten "karmin- bis purpurrot, violett bereift" wie Walldorf-PDF; 3-1 besonderheiten nahe an Wikipedia "Cox Orange". Skript (>= 6 Wörter): nur 8-1 "schorfresistent (Vf), mittel anfällig für Mehltau" und 8-2 "wenig anfällig für Schorf und Mehltau" (Fachfloskeln). ändert Ergebnis: nein.

6. Zeitcode-Skriptlauf (41 Einträge, Sichtprüfung der Ausgabe): einzige Abweichung 8-4 pflueckreife Text "Mitte Oktober", Code 10-2..10-3. 7-4 genussreife von = null (in unsicher erklärt). Alle übrigen passen. ändert Ergebnis: nein.

ALLERGIE/VERTRÄGLICHKEIT/GESUNDHEIT, Wortlaut (alle 41, ohne Quellenzeilen)
- 2-3 "Soll für Apfelallergiker relativ gut verträglich sein (hoher Polyphenolgehalt)." | unsicher: "Allergieverträglichkeit ist individuell und wissenschaftlich kaum abgesichert." | belegt (Wikipedia, BUND)
- 3-1 "Gilt als stark allergen – für Apfelallergiker nicht geeignet." | belegt (Wikipedia Cox Orange; BUND 20/26)
- 3-2 "Wird beim BUND Lemgo unter den für Allergiker verträglichen Sorten geführt." | unsicher: "Allergieverträglichkeit beruht auf Erfahrungsberichten." | belegt
- 3-3 "Wird als für Apfelallergiker gut verträglich genannt." | unsicher: "Allergieverträglichkeit beruht auf Recherche/Erfahrungen (BUND)." | belegt (BUND-Seite, NaturaDB "eher gut")
- 4-2 "Sehr viel Vitamin C." (Wikipedia belegt) | "Wird als für Apfelallergiker verträglich genannt." (belegt)
- 6-1 "Laut Rückmeldungen häufig auch bei Apfelallergie verträglich (keine Garantie)." | belegt (NaturaDB)
- 6-3 "Viel Vitamin C." | LWG-PDF enthält "hoher Vitamin-C-Gehalt" (Zuordnung zu Ontario nicht geprüft)
- 7-1 "... laut Rückmeldungen bei Apfelallergie eher gut verträglich (keine Garantie)." | belegt (NaturaDB; BUND 61/16)
- 7-4 "Laut Rückmeldungen bei Apfelallergie eher gut verträglich (keine Garantie)." | belegt (NaturaDB; siehe 2)
- 7-6 "Für manche Apfelallergiker verträglich (keine Garantie)." | BUND 142/10
- 8-5 "Löst bei Apfelallergie oft Beschwerden aus." | belegt (Wikipedia Elstar; BUND 22/77)

NOT CHECKED
- Sorte, Reife, Geschmack der 25 IDs außerhalb der Stichprobe (dort nur die Skriptprüfungen und die Allergie-Belege).
- Nicht jeder Satz gegen jede angegebene Quelle; die feldgenaue Zuordnung in quellen[].felder wurde nicht systematisch geprüft.
- Wörtlichkeitsprüfung nur gegen die für die 16 IDs geladenen Seiten; Buchquellen keine.
- Ob die Bäume auf der Wiese tatsächlich diese Sorten sind; die Transkription gegen das Foto der Liste (nur Namen gegen liste_transkription.json).
- Kalenderumrechnung der Kirschwochen nur aus Modellwissen (1. KW ab 1. Mai, je ca. 15 Tage) [assumed].
- Ob die App das Feld unsicher den Besuchern anzeigt (relevant für Befund 1).
- Aktualität/fachliche Richtigkeit der Quellen selbst.
