"""تنقية صور الضوء وضغطها، وصور الانعكاس والسماء، وملف بيانات الجولة"""
import sys,json,os,shutil,time,math; import bpy, numpy as np; from PIL import Image
O='/home/claude/moamin-ecobio/assets/real'; SZ=int(sys.argv[2]) if len(sys.argv)>2 else 4096; EV={'L0':.45,'L1':.45,'OUT':-1.62}
def oidn(a):
    """منقّي OIDN عبر مُركِّب بلندر"""
    H,W,_=a.shape; im=bpy.data.images.new('n',W,H,float_buffer=True,alpha=False); im.colorspace_settings.name='Non-Color'; im.pixels.foreach_set(np.dstack([a,np.ones((H,W),np.float32)]).astype(np.float32).ravel()); im.update(); p='/tmp/n.exr'; sc=bpy.context.scene; im.filepath_raw=p; im.file_format='OPEN_EXR'; im.save()
    t=bpy.data.node_groups.new('cg','CompositorNodeTree'); sc.compositing_node_group=t; t.interface.new_socket('Image',in_out='OUTPUT',socket_type='NodeSocketColor'); i=t.nodes.new('CompositorNodeImage'); i.image=bpy.data.images.load(p); i.image.colorspace_settings.name='Non-Color'; d=t.nodes.new('CompositorNodeDenoise'); o=t.nodes.new('NodeGroupOutput'); t.links.new(i.outputs[0],d.inputs[0]); t.links.new(d.outputs[0],o.inputs[0])
    if not sc.camera: c=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(c); sc.camera=c
    sc.render.engine='BLENDER_WORKBENCH'; sc.render.resolution_x=W; sc.render.resolution_y=H; sc.render.resolution_percentage=100; sc.render.use_compositing=True; sc.render.image_settings.file_format='OPEN_EXR'; sc.render.image_settings.color_depth='16'; sc.render.filepath='/tmp/d.exr'; bpy.ops.render.render(write_still=True)
    r=bpy.data.images.load('/tmp/d.exr'); r.colorspace_settings.name='Non-Color'; b=np.empty(W*H*4,np.float32); r.pixels.foreach_get(b); [bpy.data.images.remove(x) for x in list(bpy.data.images)]; sc.compositing_node_group=None; bpy.data.node_groups.remove(t); return b.reshape(H,W,4)[...,:3]
def dilate(a,m,n=4):
    for _ in range(n):
        s=np.zeros_like(a); w=np.zeros(m.shape,np.float32)
        for dx,dy in((1,0),(-1,0),(0,1),(0,-1)): s+=np.roll(a*m[...,None],(dy,dx),(0,1)); w+=np.roll(m,(dy,dx),(0,1))
        n_=(~m)&(w>0); a[n_]=(s[n_]/w[n_][:,None]); m=m|n_
    return a
import gzip
def curved(v,meshf):
    raw=gzip.decompress(open(meshf,'rb').read()); hl=int.from_bytes(raw[:4],'little'); H=json.loads(raw[4:4+hl]); B=4+hl; out={}
    for p in H['parts']:
        n=p['n']; P=np.frombuffer(raw,'<u2',n*3,B+p['o'][0]).reshape(-1,3)/65535*np.array(p['sc'])+np.array(p['mn']); N=np.frombuffer(raw,'i1',n*3,B+p['o'][1]).reshape(-1,3)/127; U=np.frombuffer(raw,'<u2',n*2,B+p['o'][3]).reshape(-1,2)/65535; I=np.frombuffer(raw,'<u4' if p['b'] else '<u2',p['i'],B+p['o'][4])
        i=0
        while i<len(I):
            a=int(I[i]); q=i+3<len(I) and int(I[i+3])==a and int(I[i+4])==a+2 and int(I[i+5])==a+3; k=4 if q else 3; i+=6 if q else 3; vs=slice(a,a+k); nn=N[vs]
            if k==3 or (nn@nn[0]).min()<.9995 or np.linalg.norm(np.cross(P[a+1]-P[a],P[a+k-1]-P[a]))<.012: out.setdefault(p['g'],[]).append((P[vs],nn,U[vs]))
    return out
def faces_of(v):
    raw=gzip.decompress(open(f'out/{v}.mesh','rb').read()); hl=int.from_bytes(raw[:4],'little'); return raw,json.loads(raw[4:4+hl]),4+hl
MT=json.load(open(f'out/{sys.argv[1]}-mats.json'))
def tidy(v,A):
    """حذف الوجوه المدفونة تحت غيرها، وتنعيم الشرائط الضيقة"""
    raw,H,B=faces_of(v); blob=bytearray(raw[B:]); drop=tot=0
    for p in H['parts']:
        mt=H['mats'][p['m']]; em=MT.get(mt,{}); kp='e' in em or 'g' in em; a=A[p['g']]; S=a.shape[0]; U=np.frombuffer(raw,'<u2',p['n']*2,B+p['o'][3]).reshape(-1,2)/65535*S; dt='<u4' if p['b'] else '<u2'; I=np.frombuffer(raw,dt,p['i'],B+p['o'][4]); P=np.frombuffer(raw,'<u2',p['n']*3,B+p['o'][0]).reshape(-1,3)/65535*np.array(p['sc']); keep=[]; i=0; last=np.array([.12,.11,.1],np.float32)
        while i<len(I):
            z=int(I[i]); q=i+3<len(I) and int(I[i+3])==z and int(I[i+4])==z+2 and int(I[i+5])==z+3; k=4 if q else 3; st=6 if q else 3; u=U[z:z+k]; x0,y0=np.round(u.min(0)).astype(int); x1,y1=np.maximum(np.round(u.max(0)).astype(int),[x0+1,y0+1]); r=a[y0:y1,x0:x1]; lit=r.max(-1)>2e-4; f=lit.mean() if q else min(1,lit.mean()*2); ar=np.linalg.norm(np.cross(P[z+1]-P[z],P[z+k-1]-P[z])); tot+=1
            if f==0:  # وجه لم تصله عيّنة: يأخذ ضوء الوجه المجاور له في القطعة نفسها
                if ar>.012: r[:]=last*.8
                drop+=1; keep.append(I[i:i+st]); i+=st; continue
            last=r[lit].mean(0)
            keep.append(I[i:i+st]); i+=st; h,w=r.shape[:2]
            if q and p['g']!='OUT' and ar<1.3 and min(h,w)>9:
                sg=min(5.5,min(h,w)/5); kr=int(sg*2.2); K=np.exp(-.5*(np.arange(-kr,kr+1)/sg)**2); m=lit.astype(np.float32); bl=lambda x,ax:np.apply_along_axis(lambda y:np.convolve(np.pad(y,kr,'edge'),K,'valid'),ax,x)
                d=np.maximum(bl(bl(m,0),1),1e-4); r[:]=np.stack([bl(bl(r[...,c]*m,0),1)/d for c in range(3)],-1)
            if q and min(h,w)<=9:
                m=lit[...,None].astype(np.float32); 
                if max(h,w)<=12: r[:]=(r*m).sum((0,1))/m.sum()
                else:
                    ax=0 if h<w else 1; s_=(r*m).sum(ax); n_=m.sum(ax); K=np.ones(11); s2=np.stack([np.convolve(s_[:,c],K,'same') for c in range(3)],1); n2=np.convolve(n_[:,0],K,'same')[:,None]; l=s2/np.maximum(n2,1e-3); r[:]=l[None] if ax==0 else l[:,None]
        J=np.concatenate(keep).astype(dt) if keep else np.zeros(0,dt); blob[p['o'][4]:p['o'][4]+J.nbytes]=J.tobytes(); p['i']=len(J)
    H['parts']=[p for p in H['parts'] if p['i']]; h=json.dumps(H,separators=(',',':')).encode(); h+=b' '*(-len(h)%4); open(f'{O}/{v}.mesh.bin','wb').write(gzip.compress(len(h).to_bytes(4,'little')+h+bytes(blob),9)); print('tidy drop',drop,'of',tot,flush=True)
def smooth(a,F,S):
    if not F: return a
    acc={}; keys=[]; me=[]
    for P,N,U in F:
        x0,y0=np.floor(U.min(0)*S).astype(int); x1,y1=np.ceil(U.max(0)*S).astype(int); r=a[y0:y1,x0:x1].reshape(-1,3); r=r[r.max(1)>0]; m=r.mean(0) if len(r) else None; ks=[tuple(np.round(p*250).astype(int))+tuple(np.round(n*4).astype(int)) for p,n in zip(P,N)]; keys.append(ks)
        if m is None: continue
        for k in ks: q=acc.setdefault(k,[np.zeros(3),0]); q[0]+=m; q[1]+=1
    for (P,N,U),ks in zip(F,keys):
        C=[acc[k][0]/acc[k][1] if k in acc else None for k in ks]; g_=[c for c in C if c is not None]; g_=np.mean(g_,0) if g_ else np.array([.1,.095,.09]); C=np.array([g_ if c is None else c for c in C]); x0,y0=(U.min(0)*S); x1,y1=(U.max(0)*S); X=np.arange(int(x0)-1,int(x1)+2); Y=np.arange(int(y0)-1,int(y1)+2); X=X[(X>=0)&(X<S)]; Y=Y[(Y>=0)&(Y<S)]; gx,gy=np.meshgrid(X+.5,Y+.5); A=np.c_[U*S,np.ones(len(U))]
        if len(U)==4: # ثنائي الخطية على حواف الوجه
            o=U[0]*S; e1=U[1]*S-o; e2=U[3]*S-o; s=np.clip(((gx-o[0])*e1[0]+(gy-o[1])*e1[1])/(e1@e1+1e-9),0,1)[...,None]; t=np.clip(((gx-o[0])*e2[0]+(gy-o[1])*e2[1])/(e2@e2+1e-9),0,1)[...,None]; val=(C[0]*(1-s)+C[1]*s)*(1-t)+(C[3]*(1-s)+C[2]*s)*t
        else: val=np.broadcast_to(C.mean(0),gx.shape+(3,))
        a[Y[0]:Y[-1]+1,X[0]:X[-1]+1]=val
    return a
v=sys.argv[1]; lm={}; CV=curved(v,f'out/{v}.mesh'); print({k:len(x) for k,x in CV.items()},flush=True)
A={}
for g in('L0','L1','OUT'):
    f=f'out/dn-{v}-{g}.npy'; src=f'out/lm-{v}-{g}-{SZ}.npy'
    if not os.path.exists(f) or os.path.getmtime(f)<os.path.getmtime(src):
        a=np.load(src).astype(np.float32); b=np.empty_like(a); m=a.max(-1)>0
        for ty in range(0,SZ,1024):
            for tx in range(0,SZ,1024): b[ty:ty+1024,tx:tx+1024]=oidn(np.ascontiguousarray(a[ty:ty+1024,tx:tx+1024]))
        np.save(f,np.where(m[...,None],np.maximum(b,0),0).astype(np.float16))
    A[g]=np.load(f).astype(np.float32)
tidy(v,A)
def regions(v):
    """تعريض كل غرفة من متوسط ضوئها، مثل عين تتكيّف"""
    raw,H,B=faces_of(v); R=[r for r in json.load(open(f'glb/{v}-reg.json'))]; FH=3.7 if v=='campus' else 3.8; acc=[[] for _ in R]
    for p in H['parts']:
        if p['g']=='OUT': continue
        a=A[p['g']]; S=a.shape[0]; U=np.frombuffer(raw,'<u2',p['n']*2,B+p['o'][3]).reshape(-1,2)/65535*S; P=np.frombuffer(raw,'<u2',p['n']*3,B+p['o'][0]).reshape(-1,3)/65535*np.array(p['sc'])+np.array(p['mn']); I=np.frombuffer(raw,'<u4' if p['b'] else '<u2',p['i'],B+p['o'][4]).reshape(-1,3)
        T=P[I]; ar=np.linalg.norm(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]),axis=1); k=ar>.05; c=T[k].mean(1); u=np.clip(U[I[k]].mean(1).astype(int),0,S-1); l=a[u[:,1],u[:,0]].mean(-1); w=ar[k]; ok=l>1e-3
        for i,r in enumerate(R):
            q=ok&(c[:,0]>r['x0']-.12)&(c[:,0]<r['x1']+.12)&(c[:,2]>r['z0']-.12)&(c[:,2]<r['z1']+.12)&(c[:,1]>r['lvl']*FH+.02)&(c[:,1]<r['lvl']*FH+3.6)
            if q.any(): acc[i].append((np.log2(np.minimum(l[q],2)),w[q]))
    out=[]
    for r,x in zip(R,acc):
        if not x: continue
        l=np.concatenate([q[0] for q in x]); w=np.concatenate([q[1] for q in x]); m=float((l*w).sum()/w.sum()); e=2**float(np.clip((-2.15-m)*.75,-1.6,1.7)); out.append([r['lvl'],round(r['x0'],2),round(r['x1'],2),round(r['z0'],2),round(r['z1'],2),round(e,3)]); print(r['id'],'%.2f %.2f'%(m,e))
    return out
RG=regions(v)
for g in('L0','L1','OUT'):
    b=A.pop(g); m=b.max(-1)>2e-4; b[~m]=0; b=dilate(b,m,5); b=smooth(b,CV.get(g,[]),SZ); M=float(np.percentile(b[::3,::3].max(-1)[m[::3,::3]],99.6)); M=min(M,3.4 if g!='OUT' else 9); x=np.clip(b/M,0,1); del b; x=np.where(x<=.0031308,x*12.92,1.055*x**(1/2.4)-.055)[::-1]; im=Image.fromarray((x*255+.5).astype('uint8')); del x; n=f'{v}-{g.lower()}'
    im.save(f'{O}/{n}.webp',quality=93,method=4); im.resize((SZ//2,SZ//2),Image.BOX).save(f'{O}/{n}-s.webp',quality=90,method=4); lm[g]={'img':n,'k':round(M*2**EV[g],3)}; print(g,'M %.2f'%M,os.path.getsize(f'{O}/{n}.webp')//1024,'KB',flush=True)
P={'campus':('p3072-campus-lobby','p3072-campus-yard'),'deanery':('p3072-deanery-g-cor','p3072-deanery-street')}[v]
for s,n in zip(P,('in','out')): Image.open(f'out/{s}.jpg').resize((1024,512),Image.LANCZOS).save(f'{O}/{v}-env-{n}.webp',quality=82)
F='/home/claude/moamin-ecobio/js/baked-data.js'; D={}
if os.path.exists(F): D=json.loads(open(F).read().split('ECO.BAKED = ')[1].rstrip(';\n'))
D[v]={'v':int(time.time())%10**7,'fh':3.7 if v=='campus' else 3.8,'mesh':f'{v}.mesh.bin','lm':lm,'envIn':f'{v}-env-in.webp','envOut':f'{v}-env-out.webp','sky':f'{v}-sky.webp','leaf':1.35,'exp':RG,'mats':json.load(open(f'out/{v}-mats.json'))}
open(F,'w').write('/* مولّد من tools/blender/fin.py: خامات الجولة الواقعية وصور ضوئها. لا يُعدَّل يدوياً */\nwindow.ECO.BAKED = '+json.dumps(D,ensure_ascii=False,separators=(',',':'))+';\n'); print('FIN')
