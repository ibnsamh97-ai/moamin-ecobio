"""يطابق تعريض السطح المخبوز مع صور بلندر في كل غرفة، من قياس اللقطات في work/cal"""
import glob,json,numpy as np,sys; from PIL import Image
def f(x):
    c=np.repeat(np.asarray(x,float)[:,None],3,1); A=np.array([[.6274,.3293,.0433],[.0691,.9195,.0113],[.0164,.0880,.8956]]); I=np.array([[.856627,.095121,.048252],[.137319,.761242,.101439],[.111898,.076799,.811302]]); O=np.array([[1.127101,-.110607,-.016494],[-.14133,1.157824,-.016494],[-.14133,-.110607,1.251936]]); Z=np.array([[1.6605,-.5876,-.0728],[-.1246,1.1329,-.0083],[-.0182,-.1006,1.1187]])
    c=(c@A.T)@I.T; c=np.clip((np.log2(np.maximum(c,1e-10))+12.47393)/16.5,0,1); a=c*c; b=a*a; c=15.5*b*a-40.14*b*c+31.96*b-6.868*a*c+.4298*a+.1191*c-.00232; l=c@np.array([.2126,.7152,.0722]); c=l[:,None]+(np.maximum(c,0)**1.22*1.09-l[:,None])*1.12; c=np.maximum(c@O.T,0)**2.2; c=np.clip(c@Z.T,0,1); m=c.mean(1); return np.where(m<=.0031308,m*12.92,1.055*np.maximum(m,1e-9)**(1/2.4)-.055)
xs=2.**np.linspace(-12,5,4000); ys=np.maximum.accumulate(f(xs)); inv=lambda y:np.interp(y,ys,xs)
F='/home/claude/moamin-ecobio/js/baked-data.js'; h,b=open(F).read().split('ECO.BAKED = '); D=json.loads(b.rstrip(';\n')); K={}
for p in sorted(glob.glob('/home/claude/work/cal/*-p.png')):
    v,k=p.split('/')[-1].split('-',1); k=k.rsplit('-',2)[0]; g=lambda q:np.asarray(Image.open(q).convert('RGB').crop((0,0,900,600)),float).mean(2)/255; a,c=g(p).ravel(),g(p.replace('-p.','-b.')).ravel(); m=(c>.12)&(c<.93)&(a>.1)&(a<.9); K.setdefault((v,k),[]).append(np.log2(inv(a[m])/inv(c[m])))
G={}
for (v,k),x in K.items(): G[v,k]=float(np.median(np.concatenate(x))); print(v,k,'%.2f'%G[v,k])
for v in D:
    if len(sys.argv)>1 and v not in sys.argv[1:]: continue
    ps={p['id']:p for p in D[v]['panos']}; ins=[G[a] for a in G if a[0]==v and a[1] not in('yard','out','street')]; md=float(np.median(ins)); out=[G[a] for a in G if a[0]==v and a[1] in('yard','out','street')]; D[v]['eo']=round(2**float(np.median(out)),3)
    for q in D[v]['exp']:
        hit=[G[v,k] for k,p in ps.items() if (v,k) in G and (p['p'][1]>D[v]['fh']+.4)==bool(q[0]) and q[1]<=p['p'][0]<=q[2] and q[3]<=p['p'][2]<=q[4]]; q[5]=round(q[5]*2**(hit[0] if hit else md),3)
    print(v,'median',md,'out',D[v]['eo'])
open(F,'w').write(h+'ECO.BAKED = '+json.dumps(D,ensure_ascii=False,separators=(',',':'))+';\n')
