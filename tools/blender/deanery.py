from kit import *
FH=3.8; GY=-.45
def build():
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath='glb/deanery.glb'); capture()
    M={};IM={}
    for m in list(bpy.data.materials):
        im=[n.image for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image]; M[m.name]=m; IM[m.name]=im[0] if im else None
    J={r[0]:r for r in json.load(open('glb/deanery.json'))['mats']}
    for n,f in {'bark':(bark,),'leafA':(leafmat,'#4a7029','#7f9c3c'),'leafC':(leafmat,'#2f5524','#5b7f35'),'leafP':(leafmat,'#4b6b2c','#8b9a4c'),'blade':(leafmat,'#4f7029','#9aa850')}.items(): newmat(n,*f)
    im=lambda k,r=.4,b=0,**k2:(lambda m:picture(m,IM[k],r,b,**k2))
    P={'carpetG':lambda m:carpet(m,'#7d7c79','#a09e99'),'carpetB':lambda m:carpet(m,'#8f8069','#b0a084'),'carpetS':lambda m:carpet(m,'#6d7076','#8e9196'),'terr':lambda m:terrazzo(m,'#cfc6b8','#4b4036'),'terrDots':lambda m:terrazzo(m,'#dcd3c6','#3e3833',3,.3,45),
     'marbleF':lambda m:terrazzo(m,'#cdbfa8','#a08c70',.6,.15,30),'grass':grassbase,'concrete':lambda m:ground(m,'#b8ab99','#9d9182',22,.92,True),'asphalt':lambda m:ground(m,'#b5aa9b','#968c7f',24,.92,True),'hexPav':pavers,'mosaic':crazy,'gravel':lambda m:ground(m,'#a89f92','#7d766b',60),
     'wall':lambda m:plaster(m,'#f1eee7'),'wallM':lambda m:plaster(m,'#f3f0ea'),'ext':ashlar,'extSide':lambda m:stucco(m,'#d8cbb0'),'stoneT':lambda m:stucco(m,'#cdb68c',22,.004),'plinth':lambda m:stucco(m,'#b9a47f',22,.005),'slab':lambda m:stucco(m,'#cfc7b6'),
     'pinkStone':lambda m:stucco(m,'#bf917f',22,.003,.25),'roof':lambda m:ground(m,'#b4ad9f','#958d80',20),'ceil':lambda m:plaster(m,'#f3f1eb'),'ceilW':lambda m:plaster(m,'#f0eee8'),'parapet':im('parapet',.85,.01),'flute':im('flute',.85,.02),
     'cove':lambda m:emis(m,(1,.60,.18),2.2,3),'led':lambda m:emis(m,(1,.95,.88),12,3.5),'ledWarm':lambda m:emis(m,(1,.84,.6),10,3.5),'down':lambda m:emis(m,(1,.965,.91),52,5),'lampGlass':lambda m:emis(m,(1,.72,.38),8,3),'crystal':lambda m:emis(m,(1,.8,.5),4,2.2),'skyWin':skywin,'screenOn':lambda m:emis(m,(.12,.38,.6),1.2),
     'gold':lambda m:plain(m,'#d2a742',.24,1),'goldTrim':lambda m:plain(m,'#d2a742',.24,1),'brass':lambda m:plain(m,'#d8b25a',.22,1),'nameGold':lambda m:plain(m,'#e0b545',.25,1),'goldMirror':lambda m:plain(m,'#b88f45',.04,1,var=.02),'chrome':lambda m:plain(m,'#d6dade',.12,1,var=.02),'steel':lambda m:plain(m,'#c0c5ca',.28,1),'alu':lambda m:plain(m,'#a9adb1',.35,1),
     'woodDark':lambda m:wood(m,'#56372a','#301d14'),'wood':lambda m:wood(m,'#9a6840','#6a4426'),'woodLight':lambda m:wood(m,'#c9a477','#a17a4e'),'mahogDark':lambda m:wood(m,'#4d2113','#28100a',.22),'mahog':lambda m:wood(m,'#74301c','#45190e',.2,1,False,.5),'woodPanelD':lambda m:wood(m,'#8a5a32','#573519'),'woodFrame':lambda m:wood(m,'#6e4626','#432a16'),'woodPanel':lambda m:wood(m,'#7a5433','#4d321c'),
     'glass':lambda m:glass(m,(.88,.94,.95)),'glassDark':lambda m:glass(m,(.42,.46,.48)),'glassCab':lambda m:glass(m,(.9,.95,.95)),'glassDoor':lambda m:glass(m,(.5,.55,.57)),'glass2s':lambda m:glass(m,(.85,.92,.93)),'glassTop':lambda m:glass(m,(.8,.9,.88)),'glassDiamond':lambda m:glass(m,(.62,.68,.7),.05),'glassFrost':lambda m:glass(m,(.7,.74,.75),.25),
     'roofRed':lambda m:stucco(m,'#8f3630',20,.004,.3),'roofRedD':lambda m:stucco(m,'#7c2a27',20,.003,.3),'iron':lambda m:plain(m,'#2c2622',.5,.6),'truss':lambda m:plain(m,'#4d443c',.55,.5),'roofUnder':lambda m:plain(m,'#8a6d50',.6,.2),
     'leatherBrown':lambda m:lea(m,'#5a3320'),'leatherDark':lambda m:lea(m,'#38211a'),'leatherCream':lambda m:lea(m,'#e3d5bc'),'leatherBeige':lambda m:lea(m,'#cdbb9b'),'sofaGrey':lambda m:lea(m,'#b0a797'),'leatherYellow':lambda m:lea(m,'#c9951f'),'leatherWhite':lambda m:lea(m,'#ebe7df'),'leatherBlue':lambda m:lea(m,'#223c67'),'seatBlue':lambda m:plain(m,'#2b4f9c',.4),
     'curtain':lambda m:plain(m,'#efe8da',.9),'white':lambda m:plain(m,'#f3f2ee',.3,var=.015),'winFrame':lambda m:plain(m,'#f0f0ed',.3,var=.01),'devWhite':lambda m:plain(m,'#efefec',.32,var=.015),'marbleStep':lambda m:marb(m),'wallMarble':lambda m:marb(m),'stairT':lambda m:terrazzo(m,'#8b8d90','#3e4043',3,.25),
     'quilt':im('quilt',.45,.012),'panelWhite':im('panelWhite',.4,.012),'panelBeige':im('panelBeige',.4,.006),'greek':im('greek',.4,.004),'latticeCeil':im('latticeCeil',.6,.02),'ceilTile':im('ceilTile',.7,.006),'ceilPerf':im('ceilPerf',.7,.004),'ceilReg':im('ceilReg',.25,.003),'binders':im('binders',.5,.01),'pigeon':im('pigeon',.5,.02),'goldMarble':im('goldMarble',.12,0,coat=.5),'terrCheck':im('terrCheck',.2)}
    for k in('doorWood','doorDark','doorWhite','doorBlack','doorCarved','doorCarvedL','doorDiamond'): P[k]=(lambda k:lambda m:picture(m,IM[k],.32,.008,coat=.3))(k)
    for k in('rugDean','rugBlue','rugBeige','rugRound','prayer'): P[k]=(lambda k:lambda m:picture(m,IM[k],.98,.004))(k)
    for k,m in M.items():
        b=k.split('@')[0]; f=P.get(b)
        if f: f(m)
        elif b in('leaf','ironScroll','latticeGlass','transomLattice','bigGrille') or b in('x34','x38','x40','x50','x56','x57','x24','x23') and J.get(b,[0,0,0,1])[3]==1 and IM[k] and IM[k].depth==32: picture(m,IM[k],.4,0,True)
        elif IM[k]: picture(m,IM[k],.4)
        elif b in J: plain(m,J[b][1] or '#cccccc',.45)
    for o in bpy.data.objects:
        if '|skyWin' in o.name:
            c=o.matrix_world.translation; dx=max(o.dimensions.x,.01); wx=o.dimensions.x<o.dimensions.y; o.location+=Vector(((.026 if c.x<0 else -.026) if wx else 0,0 if wx else (.026 if c.y<17 else -.026),0))
    windows(); dejitter(({'ext','extSide','wall'},-.5))
    for o in list(bpy.data.objects):
        q=o.name.split('|'); k=q[-1].split('.')[0]
        if k in('foliage','foliageD','hedge') or (k=='trunk' and q[0]=='site'): bpy.data.objects.remove(o)
    vases()
    R=random.Random(5); T=[tree_mesh(f't{i}',20+i,4.6,leaves=10000) for i in range(3)]; C=tree_mesh('cone',2,4.0,1.0,9000,.075,'cone'); B=[tree_mesh(f'b{i}',50+i,1,.5,2600,.05,'bush') for i in range(2)]
    for x,z,k,t in((-4.2,3.6,1,'c'),(-1.2,4.8,.75,'r'),(7.6,3.8,1,'c'),(9,7.2,.8,'r'),(-5.2,7.8,.8,'r'),(-9,-10,1.1,'r'),(-9,-22,1,'c'),(13.2,-6,.9,'r')): inst(C if t=='c' else R.choice(T),(x,-z,GY),R.uniform(0,6),k,'tree')
    x=-5.2
    while x<0: inst(R.choice(B),(x,-.9,GY),R.uniform(0,6),.9,'bush'); x+=1.6
    x=6.2
    while x<10: inst(R.choice(B),(x,-.9,GY),R.uniform(0,6),.9,'bush'); x+=1.6
    for i in range(26): # أشجار بعيدة خلف المباني
        a=R.uniform(0,6.28); r=R.uniform(48,66); inst(R.choice(T),(2+math.cos(a)*r,-10+math.sin(a)*r,GY),R.uniform(0,6),R.uniform(1.3,2),'far')
    grass_fill([(-6.6,-9,1.25,-.25),(5.55,-9,10.6,-.25)],GY+.012)
    sky(36,205,.085); setup()
def skywin(m):
    g=G(m); p=g.pos; s=g.n('ShaderNodeSeparateXYZ'); g.l(p,s.inputs[0]); z=g.math('MODULO',g.math('ADD',s.outputs[2],.001),FH); n=g.noise(p,4,5,.6)
    f=g.rng(g.math('ADD',z,g.math('MULTIPLY',n,.9)),1.75,2.0,0,1); c=g.mix(f,g.mix(n,lin('#5d7a3c'),lin('#b5b98a')),lin('#cfe3f5'))
    e=g.n('ShaderNodeEmission'); g.l(c,e.inputs[0]); lp=g.n('ShaderNodeLightPath'); g.l(g.math('ADD',g.math('MULTIPLY',lp.outputs['Is Camera Ray'],1.0-7),7.),e.inputs[1]); g.l(e.outputs[0],g.out.inputs[0])
def vases():
    vg=newmat('vase',lambda m:plain(m,'#d9e6e8',.05,0,Coat_Weight=1)); newmat('petal',leafmat,'#c9647f','#f0c2cd')
    pts=[]
    for o in list(bpy.data.objects):
        k=o.name.split('|')[-1].split('.')[0].split('@')[0]
        if k=='crystal' and o.type=='MESH':
            o.data.materials.append(vg); i=len(o.data.materials)-1
            for p in o.data.polygons:
                if (o.matrix_world@p.center).z%FH<1.35: p.material_index=i
        if k=='flowers' and o.type=='MESH':
            cs=[]
            for v in o.data.vertices:
                w=o.matrix_world@v.co
                for c in cs:
                    if (w-c[0]).length<.4: c[1].append(w); break
                else: cs.append((w,[w]))
            pts+=[sum(c[1],Vector())/len(c[1]) for c in cs]; bpy.data.objects.remove(o)
        elif k=='plantG' and o.type=='MESH':
            import bmesh; b=bmesh.new(); b.from_mesh(o.data); q=Vector((-3.75,26.7,FH+.75)); vs=[v for v in b.verts if (o.matrix_world@v.co-q).length<.17]
            if vs: bmesh.ops.delete(b,geom=vs,context='VERTS'); b.to_mesh(o.data)
            b.free()
    f=tree_mesh('posy',77,.3,.14,420,.05,'bush'); f.materials[1]=bpy.data.materials['petal']
    for p in pts: inst(f,p-Vector((0,0,.12)),0,1.1,'posy')
    inst(tree_mesh('posyg',78,.3,.14,420,.06,'bush'),Vector((-3.75,26.7,FH+.63)),0,1.1,'posy')
def lea(m,c):
    g=G(m); p=g.pos; h=g.vor(p,150); g.pbr(g.mix(g.rng(g.noise(p,6),.3,.7,0,.3),lin(c),mul(lin(c),.7)),.42,0,g.bump(h,.0012,.5,g.bump(g.noise(p,7,4),.006,.5,g.bevel(.028))))
def marb(m):
    g=G(m); p=g.pos; v=g.noise(p,1.4,9,.62,1.8); c=g.ramp(v,[(0,lin('#f3f0ea')),(.47,lin('#efece5')),(.5,lin('#b7b0a6')),(.53,lin('#f0ede6')),(1,lin('#f4f1ec'))]); g.pbr(c,.12,0,g.bevel(.004),Coat_Weight=.3)
def windows():
    """شبابيك الواجهة: إطار حجري وردي، زجاج أزرق، ستائر معدنية ومشبك حديد، بدل اللوحة المرسومة"""
    st=([],[]);gl=([],[]);sl=([],[]);fr=([],[]);gr=([],[])
    newmat('blueglass',lambda m:plain(m,'#2456a8',.06,0,Coat_Weight=1)); newmat('slat',lambda m:plain(m,'#3f78c8',.35))
    for o in [o for o in bpy.data.objects if '|winOut' in o.name]:
        bb=[o.matrix_world@Vector(c) for c in o.bound_box]; lo=[min(c[i] for c in bb) for i in range(3)]; hi=[max(c[i] for c in bb) for i in range(3)]; ax='x' if hi[0]-lo[0]>hi[1]-lo[1] else 'y'
        p=lo[1] if ax=='x' else lo[0]; s=(1 if p>17 else -1) if ax=='x' else (1 if p>2 else -1); a,b=(lo[0],hi[0]) if ax=='x' else (lo[1],hi[1]); z0,z1=lo[2],hi[2]
        def Q(acc,u0,u1,d0,d1,h0,h1):
            d0,d1=sorted((p+s*d0,p+s*d1)); box(*((u0,d0,h0,u1,d1,h1) if ax=='x' else (d0,u0,h0,d1,u1,h1)),acc)
        w=.11
        for q in((a,a+w,z0,z1),(b-w,b,z0,z1),(a,b,z0,z0+w),(a,b,z1-w,z1)): Q(st,q[0],q[1],-.02,.09,q[2],q[3])
        A,B_,Z0,Z1=a+w,b-w,z0+w,z1-w; Q(gl,A,B_,-.01,.004,Z0,Z1); m=(A+B_)/2
        for q in((m-.02,m+.02,Z0,Z1),(A,B_,Z0,Z0+.04),(A,B_,Z1-.04,Z1),(A,A+.04,Z0,Z1),(B_-.04,B_,Z0,Z1),(A,B_,Z0+(Z1-Z0)*.62,Z0+(Z1-Z0)*.62+.035)): Q(fr,q[0],q[1],0,.022,q[2],q[3])
        n=16
        for i in range(n): h=Z0+(i+.5)*(Z1-Z0)/n; Q(sl,A,B_,.003,.009,h-.012,h+.012)
        k=max(4,int((B_-A)/.12))
        for i in range(k+1): u=A+i*(B_-A)/k; Q(gr,u-.007,u+.007,.075,.089,Z0,Z1)
        for h in(Z0+.03,Z0+.2,Z1-.2,Z1-.03): Q(gr,A,B_,.072,.092,h-.01,h+.01)
        bpy.data.objects.remove(o)
    for n,a,m in(('st',st,'pinkStone'),('gl',gl,'blueglass'),('sl',sl,'slat'),('fr',fr,'winFrame'),('gr',gr,'iron')): mk(n,a,m)
if __name__=='__main__':
    build(); c=cam(); c.data.lens=22; c.data.clip_start=.05
    W=int(sys.argv[2]); S=int(sys.argv[3])
    V={'front':((-7.5,-19.5,1.5),(2.6,0,2.9)),'walk':((3.4,-13.5,1.2),(3.4,0,1.7)),'lobby':((3.6,-.5,1.62),(2.4,9,1.5)),'cor':((3.4,6,1.62),(3.4,20,1.5)),'dean':((-2.3,24.2,FH+1.6),(-4.2,33,FH+1)),'council':((5.3,25.6,FH+1.62),(5.3,33.5,FH+1.0)),'hall':((5.0,2.9,FH+1.6),(-1.4,5.3,FH+1.4))}
    for k in sys.argv[1].split(','): look(c,*V[k]); render(f'out/d_{k}.jpg',W,W*9//16,S)
