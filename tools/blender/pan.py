import json,os,sys; from PIL import Image
F='/home/claude/moamin-ecobio/js/baked-data.js'; O='/home/claude/moamin-ecobio/assets/real'; h,b=open(F).read().split('ECO.BAKED = '); D=json.loads(b.rstrip(';\n'))
for v in D:
    P=json.load(open(f'out/{v}-pts.json')); L=[]
    for k,p in P.items():
        f=f'out/p3072-{v}-{k}.jpg'
        if not os.path.exists(f): continue
        n=f'{v}-p-{k}'; d=f'{O}/{n}.webp'
        if not os.path.exists(d) or os.path.getmtime(d)<os.path.getmtime(f): im=Image.open(f); im.save(d,quality=84,method=5); im.resize((2048,1024),Image.LANCZOS).save(f'{O}/{n}-s.webp',quality=84,method=5)
        L.append({'id':k,'img':n,'p':[p['x'],p['z'],-p['y']]})
    D[v]['panos']=L; print(v,len(L))
open(F,'w').write(h+'ECO.BAKED = '+json.dumps(D,ensure_ascii=False,separators=(',',':'))+';\n')
