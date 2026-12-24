"""Holt die in recherche/fruchtbilder.json ausgewählten freien Bilder von Wikimedia Commons nach app/bilder/ (einzeln und langsam, sonst HTTP 429).
Aufruf: python werkzeuge/bilder_holen.py   Vorhandene Rohbilder in quellen/fruchtbilder/ werden nicht noch einmal geladen."""
import io,json,time,urllib.error,urllib.request; from pathlib import Path; from PIL import Image,ImageOps
W=Path(__file__).resolve().parents[1]; L=json.load(open(W/"recherche/fruchtbilder.json")); roh=W/"quellen/fruchtbilder"; ziel=W/"app/bilder"; roh.mkdir(exist_ok=True); ziel.mkdir(exist_ok=True); offen=0; summe=0
def lade(u):
    for n in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":"fruit-variety-image-lookup/1.0 (python-urllib)"}),timeout=20).read()
        except (urllib.error.URLError,TimeoutError) as e:
            if getattr(e,"code",429) not in (429,500,502,503,504): raise SystemExit(f"{u}: {e}")
            w=int((getattr(e,"headers",None) or {}).get("Retry-After") or 5); print("  warte",w,e,flush=True); time.sleep(min(w,30)+1)
for i,x in L.items():
    r=roh/f"{i}.jpg"
    if not r.exists():
        breit=1920 if x.get("schnitt") and x["breite"]>1920 and x["schnitt"][2]-x["schnitt"][0]<.5 else 960; u=x["original"]
        if x["breite"]>breit: a,b=u.split("/commons/"); u=f"{a.replace('upload.','thumb.')}/commons/thumb/{b}/{breit}px-{b.rsplit('/',1)[1]}"
        d=lade(u)
        if not d: offen+=1; continue
        r.write_bytes(d); time.sleep(.5)
    im=ImageOps.exif_transpose(Image.open(r)).convert("RGB")
    if x.get("schnitt"): b,h=im.size; s=x["schnitt"]; im=im.crop((round(s[0]*b),round(s[1]*h),round(s[2]*b),round(s[3]*h)))
    im.thumbnail((800,800),Image.LANCZOS); im.save(ziel/f"{i}.jpg",quality=78,optimize=True,progressive=True)
    k=ImageOps.fit(im,(138,138),Image.LANCZOS); k.save(ziel/f"{i}_k.jpg",quality=78,optimize=True); summe+=(ziel/f"{i}.jpg").stat().st_size+(ziel/f"{i}_k.jpg").stat().st_size
print(len(L)-offen,"Bilder,",offen,"offen,",summe//1024,"KB")
