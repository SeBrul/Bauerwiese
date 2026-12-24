"""Holt die in recherche/querschnitte.json ausgewählten Schnittbilder von Wikimedia Commons nach quellen/querschnitte/ und legt sie verkleinert als app/bilder/<Baum>_q.jpg ab.
Aufruf: python werkzeuge/querschnitte_holen.py   Lädt einzeln mit 4 s Abstand und hält verlangte Pausen ein; über 60 s bricht es ab. Vorhandenes wird nicht noch einmal geladen."""
import json,time,urllib.error,urllib.request; from pathlib import Path; from PIL import Image,ImageOps
W=Path(__file__).resolve().parents[1]; L=json.load(open(W/"recherche/querschnitte.json")); roh=W/"quellen/querschnitte"; ziel=W/"app/bilder"; roh.mkdir(exist_ok=True); offen=[]; summe=0; halt=False
for i,x in L.items():
    if x.get("wie")=="bild": continue  # der Schnitt ist schon auf dem Fruchtbild zu sehen
    r=roh/f"{i}.jpg"
    if not r.exists():
        if halt: offen.append(i); continue
        u=x["original"]
        if x["breite"]>1920: a,b=u.split("/commons/"); u=f"{a.replace('upload.','thumb.')}/commons/thumb/{b}/1920px-{b.rsplit('/',1)[1]}"
        for versuch in range(4):
            try: r.write_bytes(urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":"fruit-variety-image-lookup/1.0 (python-urllib)"}),timeout=20).read()); print("geladen",i,flush=True); time.sleep(5); break
            except urllib.error.HTTPError as e:
                if e.code!=429: raise SystemExit(f"{u}: {e}")
                w=int(e.headers.get("Retry-After") or 60); print("gedrosselt, Pause verlangt:",w,"s",flush=True)
                if w>60: halt=True; break
                time.sleep(w+8*(versuch+1))
        if not r.exists(): halt=True; offen.append(i); continue
    im=ImageOps.exif_transpose(Image.open(r)).convert("RGB")
    if x.get("ausschnitte"):  # links, oben, breit, hoch als Anteil der Bildbreite, alle gleich hoch
        b=im.width; T=[im.crop((round(l*b),round(o*b),round(l*b)+round(w*b),round(o*b)+round(h*b))) for l,o,w,h in x["ausschnitte"]]; im=Image.new("RGB",(sum(t.width for t in T),T[0].height),"white"); s=0
        for t in T: im.paste(t,(s,0)); s+=t.width
    im.thumbnail((800,800),Image.LANCZOS); im.save(ziel/f"{i}_q.jpg",quality=80,optimize=True,progressive=True); summe+=(ziel/f"{i}_q.jpg").stat().st_size
print(sum("wie" not in x for x in L.values())-len(offen),"Bilder,",summe//1024,"KB, offen:",offen)
