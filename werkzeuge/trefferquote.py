"""Simulation: Wie oft trifft GPS allein den richtigen Baum? Nutzer steht 1,5 m vor dem Stamm. Seed fest = 1."""
import json, numpy as np, pathlib
d=json.load(open(pathlib.Path(__file__).parent.parent/"app/daten/baeume.json")); pts=np.array([b["px"] for b in d["baeume"]])*d["karte"]["m_pro_px"]
rng=np.random.default_rng(1)
for s in (1.5,2.5,4,6):
    t1=t3=n=0
    for k in range(len(pts)):
        th=rng.uniform(0,2*np.pi,400); u=pts[k]+1.5*np.c_[np.cos(th),np.sin(th)]+rng.normal(0,s,(400,2))
        o=np.argsort(np.linalg.norm(u[:,None]-pts[None],axis=2),axis=1); t1+=(o[:,0]==k).sum(); t3+=(o[:,:3]==k).any(1).sum(); n+=400
    print(f"GPS-Sigma je Achse {s} m: Top1 {t1/n:.0%}  Top3 {t3/n:.0%}")
