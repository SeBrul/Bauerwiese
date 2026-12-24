"""Verortet die Baeume: Kronenmitten im amtlichen DOP20 (EPSG:25832) + Stammfusspunkte in den Google-/Apple-Bildern.
Messpunkte von Hand abgelesen. DOP lokal: 1 px = 0,2 m, Ursprung = OX,OY (UTM32). Aufruf: python werkzeuge/verorten.py"""
import json, numpy as np
from pyproj import Transformer
OX, OY = 525000 + (1896 + 320) * .2, 5575000 - (2239 + 290) * .2
# id: (DOP Kronenmitte, Google Stammfuss, Apple Stammfuss)
P = {
"1-1":((115,38),(432,100),(318,142)), "1-2":((178,75),(560,188),(412,208)), "1-3":((227,47),None,(501,159)), "1-4":((272,75),(761,186),(562,212)),
"2-1":((106,92),(407,215),None), "2-2":((157,133),(518,298),(381,299)), "2-3":((218,102),(650,240),(483,253)), "2-4":((265,135),(747,310),(553,309)), "2-5":((308,88),(834,213),(620,240)),
"3-1":((87,163),(368,356),(273,342)), "3-2":((150,180),(500,419),(367,385)), "3-3":((214,163),(638,372),(472,350)), "3-4":((262,178),(740,415),(542,376)), "3-5":((309,145),(834,331),(615,325)),
"4-1":((71,233),None,None), "4-2":((141,222),(478,487),(355,427)), "4-3":((207,222),(621,498),(456,446)), "4-4":((252,228),(716,506),(531,451)), "4-5":((308,195),(830,440),(611,405)),
"5-1":((62,285),(320,636),None), "5-2":((137,257),(478,566),(351,498)), "5-3":((200,278),(605,615),(446,536)), "5-4":((252,270),(717,597),(524,522)), "5-5":((305,253),(825,554),(606,490)),
"6-1":((63,345),(314,765),None), "6-2":((134,310),(466,672),(346,581)), "6-3":((190,340),(596,757),(438,631)), "6-4":((251,315),(712,687),(521,586)), "6-5":((298,315),(822,690),(603,583)),
"7-1":((70,405),(341,896),None), "7-2":((130,375),(461,817),(337,679)), "7-3":((187,408),(584,890),(427,732)), "7-4":((245,375),(703,824),(517,679)), "7-5":((302,372),(815,818),(595,679)), "7-6":((340,352),(918,795),(666,655)),
"8-1":((80,455),None,None), "8-2":((125,428),(455,940),(334,768)), "8-3":((183,448),None,(424,794)), "8-4":((240,430),(698,949),(509,771)), "8-5":((299,437),(812,947),(595,771)), "8-6":((350,418),(925,916),(674,747)),
}
# Angabe vom Besitzer (24.12.2026): 1-2 und 1-4 stehen weiter noerdlich, die ganze Spalte rueckt dadurch einen Platz auf.
# Neue Stelle der beiden oberen Baeume: vom Besitzer in der App eingetragen, aus quellen/kirschen_positionen_nutzer.webp ausgemessen
# (affin ueber 10 bekannte Baeume, Rest max 0,04 m; Werte vor der Bodenkorrektur). Der unterste Baum der Spalte bleibt ohne Listeneintrag.
for s,oben,rest in ((2,(168.6,26.4),"X16"),(4,(276.1,43.6),"X17")):
    alt=[P.pop(f"{r}-{s}") for r in range(1,9)]; P[rest]=alt.pop(); P.update({f"{r}-{s}":p for r,p in zip(range(1,9),[(oben,None,None)]+alt)})
P=dict(sorted(P.items(),key=lambda x:(x[0][0]=="X",x[0])))
# Bodenkorrektur (DOP-px): Kronen im DOP sind durch Schatten nach Norden verzogen. Gemessen als Versatz bodennaher
# Objekte zwischen DOP und entzerrten Bildern: Suedzaun dy 5,5..10,5 (Google+Apple, x=200..373), Huettendach dy 6,5 (Apple),
# Zaunecke dx 1..2. Angesetzt: Mittelwert.
KORR = (1.5, 7.5)
# Nicht gelistete Baeume: Fusspunkt im entzerrten Raster (vor Korrektur) + Bilder, in denen sie zu sehen sind.
X = {"X1":((36,200),"DOP Google"),"X2":((36,257),"DOP Google"),"X3":((189,378),"DOP Google Apple"),"X4":((303,283),"DOP Apple"),
"X5":((300,341),"DOP Apple"),"X6":((128,339),"DOP Apple"),"X7":((265,444),"DOP Apple"),"X8":((339,302),"Google Apple"),
"X9":((218,448),"DOP Apple"),"X10":((329,441),"DOP Apple"),"X11":((195,315),"Apple"),"X12":((335,276),"DOP Apple"),
"X13":((75,200),"DOP Apple"),"X14":((148,454),"DOP Apple"),"X15":((37,164),"DOP Apple")}
def positionen(H):
    """id -> (DOP-px korrigiert, lat, lon, Streuung m, n Bilder)"""
    T=Transformer.from_crs(25832,4326,always_xy=True); out={}
    for i,(c,g,a) in P.items():
        q=[app(H[n],[p])[0] for n,p in (("google",g),("apple",a)) if p]
        q=np.array(q) if q else np.array([c],float)
        m=q.mean(0)+KORR; s=float(np.linalg.norm(q-q.mean(0),axis=1).max()*.2)
        out[i]=(m,s,1+len([p for p in (g,a) if p]))
    for i,(p,b) in X.items(): out[i]=(np.array(p,float)+KORR,0.,len(b.split()))
    r={}
    for i,(m,s,n) in sorted(out.items(),key=lambda x:(x[0][0]=="X",int(x[0][1:]) if x[0][0]=="X" else 0,x[0])):
        lon,lat=T.transform(*utm(m)[0]); r[i]=dict(px=[round(float(m[0]),1),round(float(m[1]),1)],lat=round(lat,7),lon=round(lon,7),streuung_m=round(s,2),bilder=n)
    return r
def fit(src,dst,it=25):
    """Homographie (DLT, normalisiert) mit Huber-Gewichten"""
    s,d=np.array(src,float),np.array(dst,float); w=np.ones(len(s))
    def nrm(p): m=p.mean(0); k=1.4/p.std(); return np.array([[k,0,-k*m[0]],[0,k,-k*m[1]],[0,0,1]])
    Ts,Td=nrm(s),nrm(d); sh=np.c_[s,np.ones(len(s))]@Ts.T; dh=np.c_[d,np.ones(len(d))]@Td.T
    for _ in range(it):
        A=[]
        for (x,y,_1),(u,v,_2),q in zip(sh,dh,np.sqrt(w)):
            A+= [q*np.array([x,y,1,0,0,0,-u*x,-u*y,-u]), q*np.array([0,0,0,x,y,1,-v*x,-v*y,-v])]
        H=np.linalg.inv(Td)@np.linalg.svd(np.array(A))[2][-1].reshape(3,3)@Ts
        r=np.linalg.norm(app(H,s)-d,axis=1); k=1.5*np.median(r)+1e-6; w=np.where(r<k,1,k/np.maximum(r,1e-9))
    return H,r
def app(H,p): q=np.c_[np.atleast_2d(np.array(p,float)),np.ones(len(np.atleast_2d(p)))]@H.T; return q[:,:2]/q[:,2:]
def utm(p): p=np.atleast_2d(p); return np.c_[OX+p[:,0]*.2, OY-p[:,1]*.2]
def main():
    ids=list(P)
    H={}
    for n,k in (("google",1),("apple",2)):
        use=[i for i in ids if P[i][k]]
        H[n],r=fit([P[i][k] for i in use],[P[i][0] for i in use])
        r*=.2; print(f"{n}: n={len(use)} Median {np.median(r):.2f} m, 90% {np.percentile(r,90):.2f} m, max {r.max():.2f} m bei {use[int(r.argmax())]}")
    both=[i for i in ids if P[i][1] and P[i][2]]
    g,a=app(H["google"],[P[i][1] for i in both]),app(H["apple"],[P[i][2] for i in both])
    e=np.linalg.norm(g-a,axis=1)*.2; print(f"google-apple Stammfuss: n={len(both)} Median {np.median(e):.2f} m, max {e.max():.2f} m bei {both[int(e.argmax())]}")
    # Passpunkt am Boden (nicht im Fit): Zaunecke Suedost
    for n,p in (("google",(970,995)),("apple",(700,801))): print("Zaunecke SO",n,app(H[n],[p])[0].round(1),"DOP (375,460)")
    return H
if __name__=="__main__": main()
