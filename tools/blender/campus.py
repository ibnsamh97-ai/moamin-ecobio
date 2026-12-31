from kit import *
FH=3.7
ROOMS=[(-21.98,-12.64,6.2,'N','lab',0),(-12.44,-3.1,5.7,'N','lab',0),(3.1,12.44,5.7,'N','lab',0),(12.64,21.98,6.2,'N','lab',0),(-16.12,-10.35,6.2,'S','class',0),(-10.15,-3.1,5.7,'S','class',0),(3.1,10.15,5.7,'S','class',0),(10.35,16.12,6.2,'S','class',0),
(-21.98,-12.64,6.2,'N','lab',1),(-12.44,-3.1,5.7,'N','lab',1),(3.1,7.56,5.7,'N','o',1),(7.76,12.44,5.7,'N','o',1),(12.64,17.11,6.2,'N','o',1),(17.31,21.98,6.2,'N','o',1),(-16.12,-10.35,6.2,'S','o',1),(-10.15,-3.1,5.7,'S','o',1),(3.1,5.3,5.7,'S','o',1),(5.5,10.15,5.7,'S','o',1),(10.35,16.12,6.2,'S','o',1)]
def windows():
    fr=([],[]);gl=([],[]);gr=([],[]);bl=([],[]);sill=([],[])
    def win(ax,p,a,b,z0,z1,s,blind,grille=True):
        # ax='x' الجدار على امتداد x، p موضعه، s جهة الخارج
        def B(acc,u0,u1,d0,d1,h0,h1):
            d0,d1=sorted((p+s*d0,p+s*d1)); box(*((u0,d0,h0,u1,d1,h1) if ax=='x' else (d0,u0,h0,d1,u1,h1)),acc)
        m=(a+b)/2; f=.05
        for u0,u1,h0,h1 in((a,a+f,z0,z1),(b-f,b,z0,z1),(a,b,z0,z0+f),(a,b,z1-f,z1),(m-.03,m+.03,z0,z1)): B(fr,u0,u1,-.03,.04,h0,h1)
        for u0,u1 in((a+f,m-.03),(m+.03,b-f)):
            for q in((u0,u0+.035,z0+f,z1-f),(u1-.035,u1,z0+f,z1-f),(u0,u1,z0+f,z0+f+.035),(u0,u1,z1-f-.035,z1-f)): B(fr,q[0],q[1],-.015,.025,q[2],q[3])
        B(gl,a,b,.004,.009,z0,z1); B(sill,a-.05,b+.05,.1,.24,z0-.05,z0)
        if grille:
            n=int((b-a)/.13)
            for i in range(n+1): u=a+.01+i*(b-a-.02)/n; B(gr,u-.006,u+.006,.13,.142,z0,z1)
            for h in(z0+.12,(z0+z1)/2,z1-.12): B(gr,a,b,.127,.145,h-.01,h+.01)
        if blind:
            B(sill,a-.05,b+.05,-.3,-.2,z1+.02,z1+.14); nb=9; H=(z1-z0)*blind/nb
            for i in range(nb): B(bl,a-.02,b+.02,-.25,-.247,z1+.05-(i+.62)*H*1.05,z1+.05-i*H*1.05)
    R=random.Random(3)
    for x0,x1,d,row,ty,l in ROOMS:
        W=x1-x0; n=max(1,round(W/3.2)); w=1.45 if ty=='lab' else 1.3; s=1 if row=='N' else -1; p=s*(1.45+d+.15) 
        for i in range(n):
            c=x0+W*(i+.5)/n; win('x',p,c-w/2,c+w/2,l*FH+(1.35 if ty=='class' else 1.1),l*FH+2.5,s,R.choice((.25,.45,.6)))
        if x0<-21.9 or (x1>21.9): win('y',-22.13 if x0<0 else 22.13,3.9,5.2,l*FH+1.1,l*FH+2.5,-1 if x0<0 else 1,.3)
        if row=='S' and (x0<-16 or x1>16): win('y',-16.27 if x0<0 else 16.27,-5.2,-3.9,l*FH+(1.35 if l==0 else 1.1),l*FH+2.5,-1 if x0<0 else 1,.3)
    for o in [o for o in bpy.data.objects if re.match(r'all\|\|(blinds)',o.name)]: bpy.data.objects.remove(o)
    newmat('zebra',lambda m:plain(m,'#8a7459',.85,Transmission_Weight=0)); newmat('iron2',lambda m:plain(m,'#e3dccb',.5))
    for n_,a_,m_ in(('wf',fr,'aluFrame'),('wg',gl,'glass'),('wgr',gr,'iron2'),('wb',bl,'zebra'),('ws',sill,'ext')): mk(n_,a_,m_)
def build():
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath='glb/campus.glb'); capture()
    M={}; IM={}; COL={}
    for m in list(bpy.data.materials):
        k=m.name; b=[n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED']; im=[n.image for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image]; M[k]=m; IM[k]=im[0] if im else None
    J={r[0]:r for r in json.load(open('glb/campus.json'))['mats']}
    for n,f in {'bark':(bark,),'leafA':(leafmat,),'leafC':(leafmat,'#2f5524','#5b7f35'),'leafP':(leafmat,'#4b6b2c','#8b9a4c'),'blade':(leafmat,'#4a6b26','#9aa850')}.items(): newmat(n,*f)
    P={ 'floorTerr':lambda m:terrazzo(m),'floorPorch':lambda m:terrazzo(m,'#cdb7a0','#a08468',.6,.4,45),'floorPav':pavers,'floorGrass':grassbase,'soil':lambda m:ground(m,'#6b5136','#8b7252',25),
     'marble':lambda m:terrazzo(m,'#b1a490','#5d5143',5,.2,70),'ceilG':lambda m:ceilgrid(m,None),'ceilU':lambda m:picture(m,IM['ceilU'],.8,.004),'ceilPlain':lambda m:plaster(m,'#f0eee8'),
     'wall':lambda m:plaster(m,'#f3efe5','#e6dcc8',1.2,FH),'wallW':lambda m:plaster(m,'#f2efe8'),'core':lambda m:plaster(m,'#f2efe8'),'ext':lambda m:stucco(m,'#dccaa2'),'maroon':lambda m:stucco(m,'#74282a',30,.005,.3),
     'alu':lambda m:picture(m,IM['alu'],.28,.0025,coat=.2),'woodPanel':lambda m:imgwood(m,IM['woodPanel']),'woodDesk':lambda m:imgwood(m,IM['woodDesk']),
     'roof':lambda m:ground(m,'#a9a295','#8f8879',20),'slab':lambda m:stucco(m,'#cfc7b6'),'stone':lambda m:stucco(m,'#cbbfa8',20,.004),'top':lambda m:plain(m,'#f4f2ee',.16,var=.015,Coat_Weight=.4,Coat_Roughness=.05),
     'doorBrown':lambda m:wood(m,'#6a4630','#3f281b'),'doorDark':lambda m:wood(m,'#4a3122','#2b1b12'),'frameDark':lambda m:wood(m,'#4a3122','#2b1b12'),'wood':lambda m:wood(m,'#b07f4e','#7f5430'),'woodDark':lambda m:wood(m,'#5f402e','#38251a'),
     'gold':lambda m:plain(m,'#d0a748',.25,1),'chrome':lambda m:plain(m,'#d6dade',.12,1,var=.02),'metal':lambda m:plain(m,'#a5adb2',.32,1),'steel':lambda m:plain(m,'#cdd2d6',.25,1),'handle':lambda m:plain(m,'#c8cdd1',.22,1),'aluFrame':lambda m:plain(m,'#e4e5e5',.35),
     'light':lambda m:emis(m,(1,.97,.92),11,3),'lightWarm':lambda m:emis(m,(1,.86,.66),14,4),
     'glass':lambda m:glass(m,(.86,.93,.93)),'glassDark':lambda m:glass(m,(.7,.77,.77)),'glassCab':lambda m:glass(m,(.45,.47,.48)),'devGlass':lambda m:glass(m,(.85,.95,.96)),'jarLiquid':lambda m:plain(m,'#c9b45c',.08,0,Transmission_Weight=.8),'water':lambda m:plain(m,'#a98a52',.05,0,Transmission_Weight=.7),
     'leafGreen':0,'whiteRoof':lambda m:plain(m,'#eeeeea',.45),'kioskRoof':lambda m:plain(m,'#9c3a2a',.7),'red':lambda m:plain(m,'#c2211c',.18,Coat_Weight=.6),'black':lambda m:plain(m,'#202225',.4),'whiteboard':lambda m:plain(m,'#fafaf8',.1),'devScreen':lambda m:emis(m,(.1,.4,.5),1.2),
     'white':lambda m:plain(m,'#f2f2ee',.35,var=.015),'devWhite':lambda m:plain(m,'#efefec',.32,var=.015),'shelfW':lambda m:plain(m,'#f3f3f0',.25,var=.012),'sofaBlue':lambda m:plain(m,'#24357c',.85,Sheen_Weight=.3),'sofaBeige':lambda m:plain(m,'#b99a6e',.85,Sheen_Weight=.3),'officeChair':lambda m:plain(m,'#1f2022',.7),'pot':lambda m:plain(m,'#ece8df',.25),'cover':lambda m:picture(m,IM['cover'],.8,.004)}
    for k,m in M.items():
        b=k.split('@')[0]; f=P.get(b)
        if f: f(m)
        elif b in('leafGreen','leafOrange','leafPurple','foliage','frond','grille'): picture(m,IM[k],.5,0,True)
        elif IM[k]:
            tint=lin('#b08a72') if b in('ph_ent_door','ph_ent_panel') else None
            if b=='ph_ent_door' or b=='ph_ent_panel': tint=lin('#8a6450')
            picture(m,IM[k],.35 if b.startswith('x') else .45,.0015 if b in('campus','books') else 0,False,.0,.3 if b.startswith('ph_') else 0,tint,.0)
        elif b in J: plain(m,J[b][1] or '#cccccc',.45)
    e=([],[]); box(-2.88,-9.98,-.3,2.88,-5.6,-.012,e); mk('porchbase',e,'stone')
    windows()
    dejitter(({'ext','maroon','wall','wallW','stone','core'},-.22))
    # نبات حقيقي بدل اللوحات المتقاطعة
    T=[tree_mesh(f't{i}',10+i,5.6,leaves=11000) for i in range(3)]; B=[tree_mesh(f'b{i}',40+i,1,.55,2600,.055,'bush') for i in range(2)]; PM=tree_mesh('palm',3,6.0,kind='palm')
    R=random.Random(4); n=0
    for o in list(bpy.data.objects):
        q=re.match(r'all\|I:(\w+)\|',o.name)
        if not q: continue
        k=q[1]; w=o.matrix_world
        if k in('trunk','canopy','shrub','palmT','palmF'):
            if k=='trunk': inst(T[n%3],w.translation.copy(),R.uniform(0,6.3),w.to_scale().x*1.05,'tree'); n+=1
            if k=='shrub': inst(B[n%2],w.translation.copy(),R.uniform(0,6.3),w.to_scale().x*1.05,'bush'); n+=1
            if k=='palmT': inst(PM,w.translation.copy(),R.uniform(0,6.3),w.to_scale().x,'palm')
            bpy.data.objects.remove(o)
    # عشب
    rects=[]
    for o in bpy.data.objects:
        if o.name.endswith('|floorGrass'):
            for p in o.data.polygons:
                vs=[o.matrix_world@o.data.vertices[i].co for i in p.vertices]; xs=[v.x for v in vs]; ys=[v.y for v in vs]; rects.append((round(min(xs),2),round(min(ys),2),round(max(xs),2),round(max(ys),2),vs[0].z))
    rs=sorted(set(rects)); print('grass',rs)
    out=[]
    for x0,y0,x1,y1,z in rs: # قريب من الجولة فقط
        a=(max(x0,-24),max(y0,-44),min(x1,24),min(y1,-6)); 
        if a[2]>a[0] and a[3]>a[1]: out.append(a); gz=z
    if out: grass_fill(out,gz)
    sky(33,222,.085); setup(); bpy.context.scene.unit_settings.scale_length=1
if __name__=='__main__':
    build(); c=cam(); c.data.lens=22; c.data.clip_start=.05
    W=int(sys.argv[2]) if len(sys.argv)>2 else 960; S=int(sys.argv[3]) if len(sys.argv)>3 else 24
    V={'front':((2.6,-19,1.55),(-.4,-5,2.6)),'yard':((9.5,-37,2.2),(-1,-12,2.2)),'env':((4.1,2.0,1.6),(11.5,5.6,1.0)),'cor':((-1,-.2,1.6),(12,0,1.45)),'lobby':((0,-4.9,1.6),(0,1,1.5)),'maj':((-11,-2.2,1.6),(-15.5,-6.8,1.1)),'head':((6.1,-2.1,FH+1.6),(9.6,-6.6,FH+1.0))}
    for k in sys.argv[1].split(','): look(c,*V[k]); render(f'out/c_{k}.jpg',W,W*9//16,S)
