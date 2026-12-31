"""يضغط صور النقاط ويكتب مواقعها وتعريض كل غرفة في بيانات الجولة"""
import json,os,glob; from PIL import Image
F='/home/claude/moamin-ecobio/js/baked-data.js'; O='/home/claude/moamin-ecobio/assets/real'; h,b=open(F).read().split('ECO.BAKED = '); D=json.loads(b.rstrip(';\n')); LP=1.651; EL=.45; EO=-1.62
GR={'campus':{'A':['lobby','c0','s0','land'],'B':['c1','s1'],'C':['adm']},'deanery':{'A':['g-lobby','g-cor','g-stair'],'B':['u-hall','u-cor','u-stair']}}
for v in D:
    if not os.path.exists(f'out/{v}-pn.json') or not os.path.exists(f'out/new-{v}'): print(v,'قديم'); continue
    P=json.load(open(f'out/{v}-pn.json')); L=[]; ev={}
    for k,p in P.items():
        f=f'out/pn-{v}-{k}.jpg'; n=f'{v}-q-{k}'; d=f'{O}/{n}.webp'
        if not os.path.exists(f): continue
        if not os.path.exists(d) or os.path.getmtime(d)<os.path.getmtime(f): im=Image.open(f); im.save(d,quality=82,method=5); im.resize((2048,1024),Image.LANCZOS).save(f'{O}/{n}-s.webp',quality=82,method=5)
        L.append({'id':k,'img':n,'p':[p['x'],p['z'],-p['y']]}); 
        if p['g']=='O': ev.setdefault('O',[]).append(p['ev'])
        else:
          for r in GR[v].get(p['g'],[p['g']]): ev[r]=p['ev']
    R=[r for r in json.load(open(f'glb/{v}-reg.json'))]; known=[e for k,e in ev.items() if k!='O']; md=sorted(known)[len(known)//2] if known else 1
    D[v]['exp']=[[r['lvl'],round(r['x0'],2),round(r['x1'],2),round(r['z0'],2),round(r['z1'],2),round(2**(ev.get(r['id'],md)-LP-EL),3)] for r in R]; D[v]['eo']=round(2**(sorted(ev['O'])[len(ev['O'])//2]-LP-EO),3) if 'O' in ev else .5; D[v]['panos']=L
    for g in glob.glob(f'{O}/{v}-p-*'): os.remove(g)
    print(v,len(L),D[v]['eo'])
open(F,'w').write(h+'ECO.BAKED = '+json.dumps(D,ensure_ascii=False,separators=(',',':'))+';\n')
