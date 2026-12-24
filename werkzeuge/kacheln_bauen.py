"""Baut für die Geschmackstafel je Sorte eine Kachel app/bilder/<Baum>_t.jpg (2:1): links die Frucht, rechts der Anschnitt, sonst ein Ausschnitt des Fruchtbilds.
Aufruf: python werkzeuge/kacheln_bauen.py   (nach bilder_holen.py und querschnitte_holen.py, vor daten_bauen.py)"""
import json; from pathlib import Path; from PIL import Image,ImageOps
W=Path(__file__).resolve().parents[1]; B=W/"app/bilder"; Q=json.load(open(W/"recherche/querschnitte.json")); F=json.load(open(W/"recherche/fruchtbilder.json")); M=(264,132); n=0; summe=0
# Schnitt schon auf dem Fruchtbild: Mitte (x,y) und Kantenlänge als Anteil der Bildbreite, erst Frucht, dann Anschnitt
PAAR={"4-5":((.175,.165,.36),(.765,.52,.31)),"8-1":((.165,.17,.34),(.71,.475,.30)),"7-3":((.44,.30,.38),(.78,.165,.365)),"5-2":((.18,.172,.27),(.497,.47,.248)),"4-1":((.157,.152,.25),(.509,.458,.25))}
# Fruchtbild mit Schild oder viel Rand: linke obere Ecke und Breite als Anteil der Bildbreite; None = ganzes Bild auf Weiß
TEIL={"3-4":(.03,.02,.60),"8-4":(.02,.02,.56),"8-6":(0,.02,.55),"4-3":None}
for i in sorted(set(Q)|set(F)):
    if i in PAAR:
        im=Image.open(B/f"{i}.jpg").convert("RGB"); b,h=im.size; k=Image.new("RGB",M)
        for m,(x,y,a) in enumerate(PAAR[i]):
            s=min(a*b,h); l=min(max(x*b-s/2,0),b-s); o=min(max(y*b-s/2,0),h-s); k.paste(im.crop((round(l),round(o),round(l+s),round(o+s))).resize((M[1],M[1]),Image.LANCZOS),(m*M[1],0))
    elif Q.get(i,{}).get("ganz"): k=ImageOps.fit(Image.open(B/f"{i}_q.jpg").convert("RGB"),M,Image.LANCZOS)
    elif (B/f"{i}_q.jpg").exists(): im=Image.open(B/f"{i}_q.jpg").convert("RGB"); b,h=im.size; k=ImageOps.fit(im.crop((round(.335*b),0,b,round(.445*h))),M,Image.LANCZOS)
    elif i in F:
        im=Image.open(B/f"{i}.jpg").convert("RGB"); b,h=im.size
        if i in TEIL and TEIL[i] is None: k=ImageOps.pad(im,M,Image.LANCZOS,color="white")
        elif i in TEIL: x,y,a=TEIL[i]; k=im.crop((round(x*b),round(y*b),round((x+a)*b),round((y+a/2)*b))).resize(M,Image.LANCZOS)
        else: k=ImageOps.fit(im,M,Image.LANCZOS)
    else: continue
    k.save(B/f"{i}_t.jpg",quality=80,optimize=True); n+=1; summe+=(B/f"{i}_t.jpg").stat().st_size
print(n,"Kacheln,",summe//1024,"KB")
