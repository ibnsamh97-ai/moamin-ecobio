"""خبز ضوء بلندر على هندسة الجولة: كل وجه مستطيل بمكانه في أطلس الضوء. الناتج ملف هندسة مضغوط وصور ضوء"""
import sys,gzip,time; from kit import *; import numpy as np
v=sys.argv[1]; SZ=int(sys.argv[2]); S=int(sys.argv[3]); ONLY=sys.argv[4].split(',') if len(sys.argv)>4 else None
import campus,deanery; mod={'campus':campus,'deanery':deanery}[v]; mod.build(); FH=mod.FH
KEEP={m.name.split('@')[0] for m in bpy.data.materials if m.node_tree and any(n.type in('EMISSION','BSDF_TRANSPARENT') for n in m.node_tree.nodes)}
SKIPN={'tree','bush','grass','palm','far','posy'}
def inside(p):
    x,y,z=p[:,0],p[:,1],p[:,2]
    if v=='deanery': return (x>-6.05)&(x<10.05)&(y>-.05)&(y<34.05)&(z<7.4)
    a=(np.abs(x)<22.05)&(y>1.3)&(y<7.7); b=(np.abs(x)<16.2)&(y<=1.3)&(y>=-1.3)|((x<22.05)&(x>0)&(np.abs(y)<1.3)&(z>FH)); c=(np.abs(x)<16.2)&(y<-1.3)&(y>-7.7)&~((np.abs(x)<3.02)&(y<-5.42)); return (a|b|c)&(z<7.2)
MATS=[];MI={};R={k:[] for k in('L0','L1','OUT')}
OUTM={'ext','maroon','extSide','parapet','flute','roof','floorPav','floorGrass','grass','soil','stoneT','plinth','hexPav','mosaic','asphalt','concrete','gravel','campus','roofRed','roofRedD','roofUnder','truss','iron','pinkStone','blueglass','slat','kioskRoof','whiteRoof'}
t0=time.time(); src=[]
for o in list(bpy.data.objects):
    if o.type!='MESH' or o.name.split('.')[0] in SKIPN: continue
    me=o.data; n=len(me.loops); np_=len(me.polygons)
    if not np_: continue
    lay=o.name.split('|')[0] if '|' in o.name else ''; M=np.array(o.matrix_world); N3=np.linalg.inv(M[:3,:3]).T
    co=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)@M[:3,:3].T+M[:3,3]
    li=np.empty(n,int); me.loops.foreach_get('vertex_index',li); nr=np.empty(n*3); me.corner_normals.foreach_get('vector',nr); nr=nr.reshape(-1,3)@N3.T; nr/=np.linalg.norm(nr,axis=1,keepdims=True)+1e-9
    uv=np.zeros(n*2); 
    if me.uv_layers: me.uv_layers[0].data.foreach_get('uv',uv)
    uv=uv.reshape(-1,2); ls=np.empty(np_,int); lt=np.empty(np_,int); mi=np.empty(np_,int); me.polygons.foreach_get('loop_start',ls); me.polygons.foreach_get('loop_total',lt); me.polygons.foreach_get('material_index',mi)
    P=co[li]; mats=[s.material for s in o.material_slots]; i=0
    def emit(ix):
        m=mats[min(mi[pi],len(mats)-1)]; src.append((P[ix],nr[ix],uv[ix],m.name,lay))
    pi=0
    while pi<np_:
        a=list(range(ls[pi],ls[pi]+lt[pi]))
        if lt[pi]==4: emit(a); pi+=1; continue
        if lt[pi]==3 and pi+1<np_ and lt[pi+1]==3 and mi[pi]==mi[pi+1]:
            b=list(range(ls[pi+1],ls[pi+1]+3)); sh=[(p,q) for p in a for q in b if np.abs(P[p]-P[q]).max()<2e-3 and np.abs(uv[p]-uv[q]).max()<1e-3 and nr[p]@nr[q]>.9]
            if len(sh)==2:
                x=[p for p in a if p not in(sh[0][0],sh[1][0])][0]; y=[q for q in b if q not in(sh[0][1],sh[1][1])][0]; k=a.index(x); emit([x,a[(k+1)%3],y,a[(k+2)%3]]); pi+=2; continue
        if lt[pi]==3: emit(a)
        else:
            for k in range(1,lt[pi]-1): emit([a[0],a[k],a[k+1]])
        pi+=1
print('faces',len(src),'%.0fs'%(time.time()-t0),flush=True)
# تقسيم الوجوه الكبيرة حتى يأخذ القريب منها دقة أعلى
faces=[]
for p,nn,u,m,l in src:
    if len(p)==4:
        e1=np.linalg.norm(p[1]-p[0]); e2=np.linalg.norm(p[3]-p[0]); a=max(1,int(np.ceil(e1/7))); b=max(1,int(np.ceil(e2/7)))
        if a*b>1:
            L=lambda q,s,t:(q[0]*(1-s)+q[1]*s)*(1-t)+(q[3]*(1-s)+q[2]*s)*t
            for i in range(a):
                for j in range(b):
                    st=[(i/a,j/b),((i+1)/a,j/b),((i+1)/a,(j+1)/b),(i/a,(j+1)/b)]; faces.append((np.array([L(p,*x) for x in st]),np.array([L(nn,*x) for x in st]),np.array([L(u,*x) for x in st]),m,l))
            continue
    faces.append((p,nn,u,m,l))
C=np.array([f[0].mean(0) for f in faces]); FN=np.array([np.cross(f[0][1]-f[0][0],f[0][-1]-f[0][0]) for f in faces]); AR=np.linalg.norm(FN,axis=1); FNn=FN/(AR[:,None]+1e-12)
ins=inside(C+FNn*.06); 
bad=AR<1e-7
grp=[]
for i,f in enumerate(faces):
    k=f[3].split('@')[0].split('.')[0]; g='OUT' if (not ins[i] or k in OUTM) else ('L1' if (C[i][2]+FNn[i][2]*.06)>FH-.02 else 'L0')
    if f[4]=='s0' and g=='L1': g='L0'
    grp.append(g)
def pack(idx,size,dens):
    W=[];
    for i in idx:
        p=faces[i][0]; ex=p[1]-p[0]; w=np.linalg.norm(ex); ux=ex/(w+1e-9); uy=np.cross(FNn[i],ux); q=(p-p[0])@np.stack([ux,uy],1); mn=q.min(0); q=q-mn; s=q.max(0); d=dens*(.62 if s[0]*s[1]<.03 else 1)
        if grp[i]=='OUT':
            r=max(0,np.hypot(max(0,abs(C[i][0]-(0 if v=='campus' else 2))-17),max(0,abs(C[i][1]-(-14 if v=='campus' else 6))-24))); d=dens/(1+r*.35)
        W.append((q,s,d))
    pw=np.array([max(2,np.ceil(s[0]*d)) for q,s,d in W])+3; ph=np.array([max(2,np.ceil(s[1]*d)) for q,s,d in W])+3; rot=ph>pw; a=np.where(rot,ph,pw); b=np.where(rot,pw,ph)
    if a.max()>size: return None
    od=np.lexsort((-a,-b)); X=np.zeros(len(a));Y=np.zeros(len(a)); x=y=h=0
    for k in od:
        if x+a[k]>size: y+=h; x=0; h=0
        if h==0: h=b[k]
        if y+b[k]>size: return None
        X[k]=x;Y[k]=y;x+=a[k]
    out=[]
    for k,(q,s,d) in enumerate(W):
        cw=pw[k]-3; ch=ph[k]-3; r=np.stack([q[:,0]/(s[0]+1e-9)*cw,q[:,1]/(s[1]+1e-9)*ch],1)
        if rot[k]: r=r[:,::-1]
        out.append((r+[X[k]+1.0,Y[k]+1.0])/size)
    return out
# وجوه مدفونة: معظم أشعتها تصطدم بظهر سطح قريب أو بسطح ملاصق
from mathutils.bvhtree import BVHTree
if os.environ.get('SCAN'):
    V=np.concatenate([f[0] for f in faces]).tolist(); st=np.concatenate([[0],np.cumsum([len(f[0]) for f in faces])[:-1]]); F=[tuple(range(s,s+len(f[0]))) for s,f in zip(st,faces)]; T=BVHTree.FromPolygons(V,F); K=16; dirs=[]
    for k in range(K): r=math.sqrt((k+.5)/K); a=k*2.399; dirs.append((r*math.cos(a),r*math.sin(a),math.sqrt(max(.02,1-r*r))))
    KEEP2={m.name for m in bpy.data.materials if m.node_tree and any(n.type in('EMISSION','BSDF_TRANSPARENT') for n in m.node_tree.nodes)}; CUL=[]
    for i,f in enumerate(faces):
        if bad[i] or f[3] in KEEP2: continue
        n=Vector(FNn[i]); u=n.orthogonal().normalized(); w=n.cross(u); hid=0; c_=f[0]; m_=int(min(12,max(1,math.ceil(math.sqrt(AR[i])/.12)))) if AR[i]>.0015 else 1; q_=c_[3] if len(c_)==4 else c_[2]; pts=[c_[0]+(c_[1]-c_[0])*((a_+.5)/m_)+(q_-c_[0])*((b_+.5)/m_) for a_ in range(m_) for b_ in range(m_) if len(c_)==4 or a_+b_<m_] or [c_.mean(0)]; N=0
        for pt in pts:
            o=Vector(pt)+n*.0022
            for d in dirs:
                N+=1; loc,nn,ix,ds=T.ray_cast(o,u*d[0]+w*d[1]+n*d[2])
                if loc is not None and (ds<.012 or (ds<1.2 and FNn[ix]@np.array(u*d[0]+w*d[1]+n*d[2])>0 and grp[ix]!='x')): hid+=1
        if hid>=N*.985: CUL.append(i)
    np.save(f'out/{v}-cull{os.environ.get("CTAG","")}.npy',np.array(CUL)); print('cull',len(CUL),'of',len(faces),flush=True); sys.exit()

CF=f'out/{v}-cull.npy'; cull=set(np.load(CF).tolist()) if os.path.exists(CF) and not os.environ.get('NOCULL') else set()
for i in cull: bad[i]=True
print('culled',len(cull),flush=True)
names=sorted({f[3] for f in faces}); OBJ={}; IDX={}; LMU={}; CUL=[]; META={'mats':names,'parts':[]}; blob=b''
for g in('L0','L1','OUT'):
    idx=[i for i in range(len(faces)) if grp[i]==g and not bad[i]]; lo,hi=1,400
    for _ in range(16):
        m=(lo+hi)/2; r=pack(idx,SZ,m); lo,hi=(m,hi) if r else (lo,m)
    lm=pack(idx,SZ,lo); IDX[g]=idx; LMU[g]=lm;
    if os.environ.get('EXTRA'): # وجوه حُذفت خطأً: ترجع بضوء أقرب وجه يشبهها
        from mathutils.kdtree import KDTree
        ex=[i for i in cull-set(np.load(f'out/{v}-cullB.npy').tolist()) if grp[i]==g]; T2=KDTree(len(idx)); [T2.insert(Vector(C[q]),j) for j,q in enumerate(idx)]; T2.balance(); add=[]
        for i in ex:
            best=None
            for co_,j,ds in T2.find_n(Vector(C[i]),24):
                sc_=ds+(0 if faces[idx[j]][3]==faces[i][3] else .25)+(1-float(FNn[idx[j]]@FNn[i]))*.4
                if best is None or sc_<best[0]: best=(sc_,j)
            add.append(np.repeat(lm[best[1]].mean(0)[None],len(faces[i][0]),0))
        idx=idx+ex; lm=lm+add; print('extra',g,len(ex))
    print(g,len(idx),'px/m %.1f'%lo,flush=True)
    # شبكة بلندر
    V=np.concatenate([faces[i][0] for i in idx]); cnt=[len(faces[i][0]) for i in idx]; st=np.concatenate([[0],np.cumsum(cnt)[:-1]]); F=[tuple(range(s,s+c)) for s,c in zip(st,cnt)]
    me=bpy.data.meshes.new(g); me.from_pydata(V.tolist(),[],F); U=me.uv_layers.new(name='UVMap'); U.data.foreach_set('uv',np.concatenate([faces[i][2] for i in idx]).ravel()); L=me.uv_layers.new(name='lm'); L.data.foreach_set('uv',np.concatenate(lm).ravel().astype(float))
    used=sorted({faces[i][3] for i in idx}); [me.materials.append(bpy.data.materials[n]) for n in used]; me.polygons.foreach_set('material_index',[used.index(faces[i][3]) for i in idx]); me.normals_split_custom_set(np.concatenate([faces[i][1] for i in idx]).tolist()); me.update()
    U.active_render=True; me.uv_layers.active=L; o=bpy.data.objects.new('BAKE_'+g,me); OBJ[g]=o
    # ملف الويب: أجزاء حسب الطبقة والخامة
    keys={}
    for j,i in enumerate(idx): keys.setdefault((faces[i][4],faces[i][3]),[]).append(j)
    for (l,m),js in sorted(keys.items()):
        P=np.concatenate([faces[idx[j]][0] for j in js]); Nn=np.concatenate([faces[idx[j]][1] for j in js]); U0=np.concatenate([faces[idx[j]][2] for j in js]); U1=np.concatenate([lm[j] for j in js]); ix=[]; b0=0
        for j in js:
            c=cnt[j]; ix+=[b0,b0+1,b0+2]+([b0,b0+2,b0+3] if c==4 else []); b0+=c
        P=np.stack([P[:,0],P[:,2],-P[:,1]],1); Nn=np.stack([Nn[:,0],Nn[:,2],-Nn[:,1]],1); mn=P.min(0); sc=np.maximum(P.max(0)-mn,1e-4); U0=np.nan_to_num(U0); un=U0.min(0); us=np.maximum(U0.max(0)-un,1e-4)
        big=len(P)>65535; arr=[((P-mn)/sc*65535).round().astype('<u2'),(np.clip(Nn,-1,1)*127).round().astype('i1'),((U0-un)/us*65535).round().astype('<u2'),(np.clip(U1,0,1)*65535).round().astype('<u2'),np.array(ix,dtype='<u4' if big else '<u2')]
        off=[]
        for a in arr:
            blob+=b'\0'*(-len(blob)%4); off.append(len(blob)); blob+=a.tobytes()
        META['parts'].append({'g':g,'l':l,'m':names.index(m),'n':len(P),'i':len(ix),'o':off,'mn':mn.round(4).tolist(),'sc':sc.round(5).tolist(),'un':un.round(5).tolist(),'us':us.round(5).tolist(),'b':int(big)})
# مواضع العشب، ومعها هل هي في الشمس
_e,_z=(33,222) if v=='campus' else (36,205); _d=Vector((math.sin(math.radians(_z))*math.cos(math.radians(_e)),math.cos(math.radians(_z))*math.cos(math.radians(_e)),math.sin(math.radians(_e)))); _dg=bpy.context.evaluated_depsgraph_get(); META['grass']=[]
for o in bpy.data.objects:
    if o.name.split('.')[0]=='grass':
        q=o.location+Vector((.25,.25,.12)); hit=bpy.context.scene.ray_cast(_dg,q,_d)[0]; META['grass'].append([round(o.location.x,2),round(o.location.z,3),round(-o.location.y,2),0 if hit else 1])
print('grass',len(META['grass']),sum(g[3] for g in META['grass']))
# النبات: شبكات قليلة ونسخ متكررة
TR={}; META['trees']=[]
for o in bpy.data.objects:
    if o.type=='MESH' and o.name.split('.')[0] in('tree','bush','palm','far','posy'): TR.setdefault(o.data.name,[]).append(o)
for n,os_ in TR.items():
    me=bpy.data.meshes[n]; P=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',P); P=P.reshape(-1,3); ix=[];mt=[]
    for p in me.polygons:
        q=list(p.vertices)
        for k in range(1,len(q)-1): ix+=[q[0],q[k],q[k+1]]
        for z in q: mt.append((z,p.material_index))
    lf=np.zeros(len(P),bool); 
    for z,m in mt: lf[z]=m==1
    R=np.random.RandomState(1); base=np.array(lin('#6f5c48')); col=np.tile(base,(len(P),1)); 
    if lf.any():
        L=P[lf]; c0=L.mean(0); r=np.linalg.norm((L-c0)/(L.std(0)*2+1e-6),axis=1); up=(L[:,2]-L[:,2].min())/(np.ptp(L[:,2])+1e-6); g=R.rand(len(L)//(3 if len(L)%4 and len(L)%3==0 else 4)+1).repeat(4)[:len(L)]
        a,b_={'c':('#2f5524','#5b7f35'),'p':('#4b6b2c','#8b9a4c')}.get('c' if n.startswith('cone') else 'p' if n.startswith('palm') else '',('#4d7a2b','#86a63d') if not n.startswith('posy') or n=='posyg' else ('#c9647f','#f0c2cd'))
        col[lf]=(np.array(lin(a))*(1-g[:,None])+np.array(lin(b_))*g[:,None])*(.30+.55*np.clip(r,0,1.1)*.6+.75*up)[:,None]
    bk=~lf; col[bk]*=.75
    P2=np.stack([P[:,0],P[:,2],-P[:,1]],1); mn=P2.min(0); sc=np.ptp(P2,axis=0)+1e-6; arr=[((P2-mn)/sc*65535).round().astype('<u2'),(np.clip(col,0,1)**.4545*255).round().astype('u1'),np.array(ix,dtype='<u4')]; off=[]
    for a in arr: blob+=b'\0'*(-len(blob)%4); off.append(len(blob)); blob+=a.tobytes()
    META['trees'].append({'k':n,'n':len(P),'i':len(ix),'o':off,'mn':mn.round(4).tolist(),'sc':sc.round(5).tolist(),'t':[[round(x,3) for x in(o.location.x,o.location.z,-o.location.y,o.rotation_euler[2],o.scale.x)] for o in os_]}); print('tree',n,len(ix)//3,'x',len(os_))
head=json.dumps(META,separators=(',',':')).encode(); head+=b' '*(-len(head)%4); raw=len(head).to_bytes(4,'little')+head+blob; open(f'out/{v}.mesh','wb').write(gzip.compress(raw,9)); print('mesh raw %.1fMB gz %.1fMB'%(len(raw)/1e6,os.path.getsize(f'out/{v}.mesh')/1e6),flush=True)
if os.environ.get('EXTRA'): sys.exit()
for o in list(bpy.data.objects):
    if o.type=='MESH' and o.name.split('.')[0] not in SKIPN and not o.name.startswith('BAKE_'): bpy.data.objects.remove(o)
sc=bpy.context.scene
for o in OBJ.values(): sc.collection.objects.link(o)

for m in bpy.data.materials:
    if m.node_tree:
        for n in m.node_tree.nodes:
            if n.type=='BSDF_PRINCIPLED':
                for q,d in(('Metallic',0.),('Transmission Weight',0.),('Alpha',None)):
                    if d is None: continue
                    for l in list(n.inputs[q].links): m.node_tree.links.remove(l)
                    n.inputs[q].default_value=d
            if n.type=='EMISSION' and m.node_tree: pass
setup(S,5); sc.cycles.use_denoising=False; sc.cycles.use_adaptive_sampling=False; sc.cycles.sample_clamp_indirect=4; sc.render.bake.margin=0 if SZ<=2048 else 3; sc.render.bake.margin_type='EXTEND'; sc.render.bake.use_clear=True; sc.render.bake.use_pass_color=False
for g,o in OBJ.items():
    if ONLY and g not in ONLY: continue
    t0=time.time(); im=bpy.data.images.new('LM_'+g,SZ,SZ,float_buffer=True,alpha=False)
    for m in {s.material for s in o.material_slots}:
        nt=m.node_tree
        for q in [q for q in nt.nodes if q.name=='BK']: nt.nodes.remove(q)
        q=nt.nodes.new('ShaderNodeTexImage'); q.name='BK'; q.image=im
        for z in nt.nodes: z.select=(z.name=='BK')
        nt.nodes.active=q; m.update_tag()
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},margin=0 if SZ<=2048 else 3)
    a=np.empty(SZ*SZ*4,np.float32); im.pixels.foreach_get(a); np.save(f'out/lm-{v}-{g}-{SZ}.npy',a.reshape(SZ,SZ,4)[...,:3].astype(np.float16)); print('BAKED',g,SZ,'%.0fs'%(time.time()-t0),flush=True)
    if SZ<=2048:
        idx=IDX[g]; z=a.reshape(SZ,SZ,4)[...,:3].max(-1); 
        for j,i in enumerate(idx):
            u=LMU[g][j]*SZ; x0,y0=np.round(u.min(0)).astype(int); x1,y1=np.round(u.max(0)).astype(int); 
            r=z[y0:max(y1,y0+1),x0:max(x1,x0+1)]; f_=(r>1e-4).mean(); ml=faces[i][3].split('@')[0]
            if ml in KEEP: continue
            if f_<(.02 if AR[i]>.4 else .12): CUL.append(i)
if 0: np.save(CF,np.array(CUL)); print('cull',len(CUL))
print('BAKEDONE')
