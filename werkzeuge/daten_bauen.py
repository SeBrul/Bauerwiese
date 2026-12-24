"""Baut app/daten/baeume.json und app/daten/luftbild.jpg aus Verortung + Recherche. Aufruf: python werkzeuge/daten_bauen.py"""
import json, pathlib, re, sys, numpy as np
from PIL import Image
sys.path.insert(0,str(pathlib.Path(__file__).parent)); import verorten as v
R=pathlib.Path(__file__).parent.parent; A=R/"app/daten"
# Kartenausschnitt in DOP-lokalen px (0,2 m): x0,y0,x1,y1; Ausgabe mit doppelter Pixelzahl
X0,Y0,X1,Y1=-60,-60,460,540; F=2
src=Image.open(R/"quellen/dop20_ausschnitt.png")  # Ursprung = (X0,Y0)
assert src.size==(X1-X0,Y1-Y0)
src.resize((src.width*F,src.height*F),Image.LANCZOS).save(A/"luftbild.jpg",quality=84,optimize=True,progressive=True)
H=v.main(); pos=v.positionen(H)
liste=json.load(open(R/"recherche/liste_transkription.json"))["reihen"]
rech={}
for f in sorted((R/"recherche").glob("sorten_*.json")):
    for s in json.load(open(f)): rech[s["id"]]=s
UNSICHER={"1-3":"steht direkt an der Hütte, leicht abseits der Reihe","2-1":"junger Baum, in einem Luftbild nicht zu sehen","3-4":"sehr kleiner Baum, evtl. Nachpflanzung",
"4-1":"sehr kleiner Baum, evtl. Nachpflanzung","5-2":"sehr kleiner Baum, evtl. Nachpflanzung","6-4":"sehr kleiner Baum, evtl. Nachpflanzung",
"7-6":"steht am Heckenrand, Krone verdeckt","8-1":"steht am Weg, Krone verdeckt"}
FELD=("sorte","obstart","synonyme","herkunft","pflueckreife","genussreife","geschmack","verwendung","besonderheiten","quellen","unsicher")
def zeit(z):
    if not z: return None
    for k in ("von","bis"):
        if z.get(k) and not re.fullmatch(r"(0[1-9]|1[0-2])-[123]",z[k]): raise SystemExit(f"Zeitcode falsch: {z}")
    return z
# Korrekturen nach unabhaengiger Pruefung (qa/sortendaten.check1.md). Zahlen: Rueckmeldungen laut BUND-Gesamtliste 09-2024.
ALL="Laut Erfahrungsberichten bei Apfelallergie eher gut verträglich (keine Garantie{})."
ALLERGIE={"2-3":ALL.format(", nur 6 Meldungen"),"3-2":ALL.format(""),"3-3":ALL.format(", nur 7 Meldungen"),"4-2":ALL.format(""),"7-4":ALL.format(", nur 4 Meldungen")}
def korrigiere(i,q):
    if i in ALLERGIE:
        n=[k for k,s in enumerate(q["besonderheiten"]) if "llerg" in s]; assert len(n)==1,i
        q["besonderheiten"][n[0]]=ALLERGIE[i]
    if i=="3-2": q["besonderheiten"]=[s.replace("für Krebs, sonst robust","für Krebs") for s in q["besonderheiten"]]
    if i=="5-5": q["besonderheiten"]=[s.replace("Anfällig für Krankheiten","Stark anfällig für Krankheiten") for s in q["besonderheiten"]]
    if i=="8-4": q["pflueckreife"]["bis"]="10-2"
    if i=="1-2": q["unsicher"]=[s.replace("; welcher auf der Wiese steht","; verbreitet ist der Typ Diemitz, welcher auf der Wiese steht") for s in q["unsicher"]]
def namen(i,q):
    """Andere Namen, Mehrdeutigkeiten und ihre Belege aus recherche/namen.json"""
    n=NAMEN.get(i,{}); q["synonyme"]=n.get("synonyme",q["synonyme"]); q["quellen"]=[dict(x,felder=list(x["felder"])) for x in q["quellen"]]
    if n.get("mehrdeutig"): q["mehrdeutig"]=n["mehrdeutig"]
    for feld,teile in (("synonyme",n.get("belegt",[])),("mehrdeutig",n.get("auchMehrdeutig",[]))):
        for t in teile:
            z=[x for x in q["quellen"] if t in x["url"]]; assert z,(i,t)
            for x in z: x["felder"]+=[feld] if feld not in x["felder"] else []
    for x in n.get("quellen",[]):
        assert x["url"] not in [y["url"] for y in q["quellen"]],(i,x["url"]); q["quellen"].append(x)
    if not q["synonyme"]:
        for x in q["quellen"]: x["felder"]=[f for f in x["felder"] if f!="synonyme"]
def tafel(i,q):
    """Platz auf der Geschmackstafel und die Quellen dafür aus recherche/geschmack.json"""
    g=GESCHMACK[i]; q["tafel"]={k:g[k] for k in ("s","s_wort","f","f_wort","hinweis") if g.get(k) is not None}
    for x in g.get("quellen",[]):
        if x["url"] not in [y["url"] for y in q["quellen"]]: q["quellen"].append(dict(x,felder=[]))
    for _,t in g["beleg"]:
        for x in q["quellen"]:
            if t.lower() in x["url"].lower() and "tafel" not in x["felder"] and x["felder"]!=["mehrdeutig"]: x["felder"].append("tafel"); break
    assert any("tafel" in x["felder"] for x in q["quellen"]),i
QUER=json.load(open(R/"recherche/querschnitte.json"))
GESCHMACK=json.load(open(R/"recherche/geschmack.json"))
NAMEN=json.load(open(R/"recherche/namen.json"))
FRUCHT=json.load(open(R/"recherche/fruchtbilder.json"))
def gruppen(i,q):
    """Filter Most, Lagerapfel, Frühe Äpfel aus Verwendung und Genussreife"""
    g=[]; z=q.get("genussreife") or {}; ab=lambda c:((int(c[:2])-1)*3+int(c[3])-1+21)%36  # Monatsdrittel ab Juni
    if any(re.search(r"\bmost\b|apfelwein",v,re.I) for v in q.get("verwendung") or []): g.append("most")
    if q["obstart"]=="Apfel":
        if z.get("bis") and (ab(z["bis"])>=24 or ab(z["bis"])<3 or i in LAGER): g.append("lager")  # bis Februar oder länger
        elif z.get("von") and ab(z["von"])<=11: g.append("frueh")  # spätestens Ende September essreif
    return g
LAGER={"8-6"}  # Luna: Genussreife bis Januar, im Kühllager bis März, laut Quelle gut lagerfähig
baeume=[]
for i,p in pos.items():
    q=dict(id=i,lat=p["lat"],lon=p["lon"],px=[round((p["px"][0]-X0)*F,1),round((p["px"][1]-Y0)*F,1)],bilder=p["bilder"])
    if i[0]=="X": q.update(gelistet=False,obstart="unbekannt",zuordnung="offen")
    else:
        r,s=map(int,i.split("-")); q.update(gelistet=True,reihe=r,platz=s,listenname=liste[str(r)][s-1],zuordnung="unsicher" if i in UNSICHER else "wahrscheinlich")
        if i in UNSICHER: q["zuordnung_grund"]=UNSICHER[i]
        x=rech.get(i,{}); 
        if x and x["listenname"].lower().replace(" ","")!=q["listenname"].lower().replace(" ",""): print("Listenname weicht ab:",i,x["listenname"],"|",q["listenname"])
        for k in FELD: q[k]=zeit(x.get(k)) if k.endswith("reife") else x.get(k)
        if x: korrigiere(i,q); namen(i,q); tafel(i,q)
        if i=="2-5": q["sorte"]="Winterrambur"  # Gleichheit mit 6-4 nur vermutet, steht bei Besonderheiten
        q["sorte"]=q["sorte"] or q["listenname"]; q["obstart"]=q["obstart"] or "unbekannt"; q["gruppen"]=gruppen(i,q)
    if i in FRUCHT:
        x=FRUCHT[i]; assert (A.parent/f"bilder/{i}.jpg").exists() and (A.parent/f"bilder/{i}_k.jpg").exists(),i
        b,h=Image.open(A.parent/f"bilder/{i}.jpg").size
        q["bild"]=dict(datei=f"bilder/{i}.jpg",b=b,h=h,bearbeitet="zugeschnitten" if x.get("schnitt") else "verkleinert",**{k:x[k] for k in ("urheber","lizenz","lizenzUrl","seite","hinweis","gemalt") if x.get(k)})
    if (A.parent/f"bilder/{i}_t.jpg").exists(): q["kachel"]=f"bilder/{i}_t.jpg"
    if QUER.get(i,{}).get("wie")=="bild": q["quer"]=dict({k:v for k,v in q["bild"].items() if k not in ("hinweis",)},ganz=True,**{k:v for k,v in QUER[i].items() if k=="schnitt"})
    elif i in QUER and not (A.parent/f"bilder/{i}_q.jpg").exists(): print("Querschnitt fehlt noch:",i)
    elif i in QUER:
        x=QUER[i]; b,h=Image.open(A.parent/f"bilder/{i}_q.jpg").size
        q["quer"]=dict(datei=f"bilder/{i}_q.jpg",b=b,h=h,**{k:x[k] for k in ("urheber","lizenz","lizenzUrl","seite","hinweis","bearbeitet","massstab","ganz","schnitt") if x.get(k)})
    baeume.append(q)
# affine Abbildung lon/lat -> Kartenpixel
T=v.Transformer.from_crs(4326,25832,always_xy=True); I=v.Transformer.from_crs(25832,4326,always_xy=True)
g=[(x,y) for x in (0,1040) for y in (0,1200)]; g+=[(520,600)]
ll=np.array([I.transform(v.OX+(x/F+X0)*.2,v.OY-(y/F+Y0)*.2) for x,y in g]); o=ll[-1]
M=np.linalg.lstsq(np.c_[ll-o,np.ones(len(ll))],np.array(g,float),rcond=None)[0]
err=np.abs(np.c_[ll-o,np.ones(len(ll))]@M-np.array(g)).max(); assert err<.05,err
karte=dict(bild="daten/luftbild.jpg",breite=(X1-X0)*F,hoehe=(Y1-Y0)*F,m_pro_px=.2/F,lon0=float(o[0]),lat0=float(o[1]),
  ax=M[:,0].round(6).tolist(),ay=M[:,1].round(6).tolist(),quelle="Geobasisdaten © Hessische Verwaltung für Bodenmanagement und Geoinformation, DOP20 (Ausschnitt, skaliert)")
json.dump(dict(name="Bauerwiese",stand="2026-12-24",karte=karte,baeume=baeume),open(A/"baeume.json","w"),ensure_ascii=False,indent=1)
print(len(baeume),"Bäume,",sum(1 for b in baeume if b.get("quellen")),"mit Recherche, Kartenfehler px",round(float(err),4),"Bild",(A/"luftbild.jpg").stat().st_size//1024,"KB")
