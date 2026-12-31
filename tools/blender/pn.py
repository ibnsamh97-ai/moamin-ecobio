"""نقاط الرندر: نقطة أو نقطتان لكل غرفة، ونقطة كل 4 أمتار ونصف في الممرات والخارج"""
import sys; from kit import *
v=sys.argv[1]; pri=int(sys.argv[2]); W=3072; S=7
import campus,deanery; mod={'campus':campus,'deanery':deanery}[v]; mod.build(); FH=mod.FH
R={r['id']:r for r in json.load(open(f'glb/{v}-reg.json'))}; F=f'out/{v}-pn.json'; P=json.load(open(F)) if os.path.exists(F) else {}
X={'campus':{1:[('yard',0,-33.2,-.15,'O'),('y2',.4,-23,-.15,'O'),('out',1.2,-13.2,-.15,'O'),('porch',0,-7.7,0,'O'),('lobby',-.45,-2.6,0,'A'),('c0',.15,-.1,0,'A'),('c0w',-5,0,0,'A'),('c0w2',-9.7,0,0,'A'),('c0w3',-14.3,0,0,'A'),('c0e',5,0,0,'A'),('c0e2',9.7,0,0,'A'),('c0e3',14.3,0,0,'A')],2:[('c1',-1.2,0,FH,'B'),('c1w',-5.7,0,FH,'B'),('c1w2',-10.2,0,FH,'B'),('c1w3',-14.6,0,FH,'B'),('ad1',5,0,FH,'C'),('ad2',9.6,0,FH,'C'),('ad3',14.2,0,FH,'C'),('ad4',19,0,FH,'C'),('yw',-12,-14,-.15,'O'),('ye',12,-14,-.15,'O')]},
'deanery':{1:[('street',-3.5,-15.5,-.45,'O'),('st2',3.4,-14.2,-.45,'O'),('out',3.4,-9.4,-.45,'O'),('o2',3.4,-4.6,-.45,'O'),('g-lobby',3.09,1.85,0,'A'),('gc1',3.3,7,0,'A'),('gc2',3.3,12,0,'A'),('gc3',3.3,17,0,'A'),('gc4',3.3,22,0,'A'),('u-hall',3.6,4.4,FH,'B'),('uh2',.6,4.6,FH,'B'),('uc1',4.4,8.6,FH,'B'),('uc2',4.4,13.2,FH,'B'),('uc3',4.4,17.8,FH,'B'),('uc4',4.4,22.4,FH,'B')],2:[]}}[v]
RM={'campus':{1:['g-env','g-nab','g-c4','u-grad','u-17'],2:['g-laf','g-phy','g-maj','g-c3','g-dok','u-phd','u-27','u-26','u-25','u-24','u-31','u-30','u-20','u-18','u-16']},'deanery':{1:['u-dean','u-council','u-sec','u-dstaff','g-reg','g-003'],2:['u-acc','u-media','u-hrm','u-hrs','u-legal','u-qa','u-aud','u-plan','g-001','g-002','g-008','g-009','g-010','u-sw','u-prom','u-amin','g-v001','u-hrb','g-011']}}[v]
TWO={'g-env','g-nab','g-laf','g-phy','u-grad','u-phd','u-dean','u-council','g-reg','u-acc'}
def go(k,x,y,z,g):
    fn=f'out/pn-{v}-{k}.jpg'
    if os.path.exists(fn) and k in P: return
    ev=next((q['ev'] for q in P.values() if q['g']==g and q.get('ev') is not None),None); 
    e=pano(fn,x,y,z,W,S,.17 if g=='O' else .25,ev); P[k]={'x':round(x,2),'y':round(y,2),'z':round(z,2),'g':g,'ev':round(e,3)}; json.dump(P,open(F,'w'))
for k,x,y,gz,g in X[pri]: go(k,x,y,gz+1.6,g)
for k in RM[pri]:
    r=R[k]; x0,x1,y0,y1=r['x0']+.4,r['x1']-.4,-r['z1']+.4,-r['z0']-.4; z=r['lvl']*FH+1.6; H=[(x0,y0,x1,y1)]
    if k in TWO: H=[(x0,y0,(x0+x1)/2,y1),((x0+x1)/2,y0,x1,y1)] if x1-x0>y1-y0 else [(x0,y0,x1,(y0+y1)/2),(x0,(y0+y1)/2,x1,y1)]
    for i,h in enumerate(H):
        q=best_point(*h,z,((h[0]+h[2])/2,(h[1]+h[3])/2))
        if k=='u-council' and i==0: q=(5.3,26.1)
        if q: go(k+('' if i==0 else '-2'),q[0],q[1],z,k)
print('PNDONE',v,pri)
