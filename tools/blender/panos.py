import sys; from kit import *
v=sys.argv[1]; W=int(sys.argv[2]); S=int(sys.argv[3]); only=sys.argv[4].split(',') if len(sys.argv)>4 and sys.argv[4]!='all' else None; dry=len(sys.argv)>5
import campus,deanery; mod={'campus':campus,'deanery':deanery}[v]; mod.build(); FH=mod.FH
R={r['id']:r for r in json.load(open(f'glb/{v}-reg.json'))}
L={'campus':['yard','out','lobby','c0','g-env','g-nab','g-c4','u-grad','u-17','c1','g-phy','g-laf','u-phd','g-maj'],'deanery':['street','out','g-lobby','g-cor','u-dean','u-council','u-hall','g-003','g-reg','u-sec','u-cor','u-acc','u-media']}[v]
FIX={'campus':{'yard':(0,-33.2,-.2,90),'out':(1.2,-12.5,-.2,90)},'deanery':{'street':(-3.5,-15.5,-.45,60),'out':(3.4,-9.4,-.45,90),'u-council':(5.3,25.95,3.8,90)}}[v]
f=f'out/{v}-pts.json'; pts=json.load(open(f)) if os.path.exists(f) else {}
for k in L:
    if only and k not in only: continue
    if k in FIX: x,y,gz,a=FIX[k]; m=9; a=math.radians(a); z=gz+1.6
    else:
        r=R[k]; z=r['lvl']*FH+1.6; q=best_point(r['x0']+.35,-r['z1']+.35,r['x1']-.35,-r['z0']-.35,z,((r['x0']+r['x1'])/2,-(r['z0']+r['z1'])/2))
        if not q: print('NO POINT',k); continue
        x,y,m,a=q
    pts[k]={'x':round(x,2),'y':round(y,2),'z':round(z,2),'a':round(math.degrees(a),1),'clear':round(m,2),'name':R.get(k,{}).get('name',''),'lvl':R.get(k,{}).get('lvl',0)}; print(k,pts[k],flush=True); json.dump(pts,open(f,'w'),ensure_ascii=False)
    fn=f'out/p{W}-{v}-{k}.jpg'
    if not dry and not os.path.exists(fn): pano(fn,x,y,z,W,S,.17 if k in('yard','out','street') else .25)
