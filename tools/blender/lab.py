from kit import *
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath='glb/lab.glb')
Wq=float(sys.argv[1]); S=int(sys.argv[2])
def tiles(m):
    g=G(m); p=g.pos; s=g.n('ShaderNodeSeparateXYZ'); g.l(p,s.inputs[0]); c=g.n('ShaderNodeCombineXYZ'); g.l(g.math('ADD',s.outputs[0],s.outputs[1]),c.inputs[0]); g.l(s.outputs[2],c.inputs[1]); b=g.brick(c.outputs[0],1.12,.56,.018,.5,.25)
    col=g.mix(g.math('MULTIPLY',b.outputs['Color'],.35),lin('#dfe3dd'),lin('#cdd5cf')); col=g.mix(g.rng(g.noise(p,.9,5),.4,.75,0,.3),col,lin('#b9c2b8')); col=g.mix(b.outputs['Factor'],col,lin('#a7aaa2')); w=g.noise(p,1.6,3)
    g.pbr(col,.14,0,g.bump(g.math('SUBTRACT',1.,b.outputs['Factor']),.02,.8,g.bump(w,.03,.4)),Coat_Weight=.4)
def granite(m):
    g=G(m); p=g.pos; v=g.vor(p,42,o=None); s=g.n('ShaderNodeSeparateColor'); g.l(v.outputs['Color'],s.inputs[0]); c=g.mix(g.math('GREATER_THAN',s.outputs[0],.82),lin('#23282b'),lin('#363d40')); v2=g.vor(p,70,o=None); s2=g.n('ShaderNodeSeparateColor'); g.l(v2.outputs['Color'],s2.inputs[0]); c=g.mix(g.math('GREATER_THAN',s2.outputs[1],.95),c,lin('#5f686a')); c=g.mix(g.rng(g.noise(p,1.1,6),.4,.7,0,.5),c,lin('#343b3e')); g.pbr(c,g.rng(g.noise(p,3,6),.3,.7,.13,.3),0,g.bevel(.03),Coat_Weight=.3)
M={'tile':newmat('tile',tiles),'gr':newmat('gr',granite),'cabw':newmat('cabw',lambda m:plain(m,'#e6e6e0',.28,0,.025,.02)),'st':newmat('st',lambda m:plain(m,'#cfd4d8',.2,1,.01,.02)),'fl':newmat('fl',lambda m:terrazzo(m,'#cfc3b0','#4b4036',2.4,.25,11)),'pl':newmat('pl',lambda m:plaster(m,'#ece7db')),'led':newmat('led',lambda m:emis(m,(1,.93,.82),22,5)),'pan':newmat('pan',lambda m:emis(m,(1,.97,.93),9,4)),'amb':newmat('amb',lambda m:plain(m,'#6b3a12',.05,0,Transmission_Weight=.75)),'clr':newmat('clr',lambda m:plain(m,'#e6f0ef',.03,0,Transmission_Weight=.95)),'wood':newmat('wd',lambda m:wood(m,'#a97b4d','#76502e',.35,.2))}
newmat('bark',bark); newmat('leafA',leafmat)
def setm(o,k): o.data.materials.clear(); o.data.materials.append(M[k])
bottles=[]; signs=[]; fronts=[]; shelf=[]
for o in list(bpy.data.objects):
    if o.type!='MESH': continue
    k,g,i=o.name.split('|'); i=int(i.split('.')[0])
    if i in(0,1): setm(o,'gr'); o['r']='bench'
    elif k=='cab': setm(o,'cabw'); fronts.append(o)
    elif k=='steel' and i==23: setm(o,'wood'); shelf.append(o)
    elif k=='steel': setm(o,'st'); fronts.append(o)
    elif i==18: setm(o,'fl')
    elif i==19: setm(o,'tile'); wall=o
    elif i in(20,21): bpy.data.objects.remove(o)
    elif i==22: bpy.data.objects.remove(o)
    elif i==24: setm(o,'led'); shelf.append(o)
    elif i in(61,62,63): 
        im=[n.image for n in o.data.materials[0].node_tree.nodes if n.type=='TEX_IMAGE'][0]; picture(o.data.materials[0],im,.5); signs.append(o)
    else:
        bottles.append(o)
        if k in('c7a4a1c','cdbe9ec'): setm(o,'amb' if k=='c7a4a1c' else 'clr')
        else: plain(o.data.materials[0],'#'+k[1:],.35)
        for p in o.data.polygons: p.use_smooth=k in('c7a4a1c','cdbe9ec')
a=([],[]); # هيكل الغرفة: جوانب وسقف وجسم الدواليب
box(-7.68,-1.88,-3.1,7.68,2.2,-.17,a); mk('body',a,'cabw')
def side(sx,win):
    a=([],[]); x0,x1=sorted((sx*7.9,sx*8.4))
    if not win: box(x0,-9,-3.1,x1,2.3,8.6,a)
    else:
        for y0,y1,z0,z1 in((-9,-4.2,-3.1,8.6),(1.0,2.3,-3.1,8.6),(-4.2,1.0,-3.1,.9),(-4.2,1.0,6.2,8.6)): box(x0,y0,z0,x1,y1,z1,a)
    mk('side',a,'pl'); 
    if win:
        f=([],[]); 
        for y0,y1,z0,z1 in((-4.2,-4,.9,6.2),(.8,1,.9,6.2),(-4.2,1,.9,1.1),(-4.2,1,6,6.2),(-1.72,-1.48,.9,6.2)): box(-8.2,y0,z0,-7.98,y1,z1,f)
        mk('wf',f,'cabw')
side(-1,True); side(1,False)
a=([],[]); box(-8.4,-9,8.5,8.4,2.4,8.7,a); box(-8.4,-9.2,-3.1,8.4,-9,8.6,a); mk('ceil',a,'pl')
a=([],[]); 
for x in(-5,0,5):
    for y in(-1.2,-5.6): box(x-1.5,y-.75,8.40,x+1.5,y+.75,8.46,a)
mk('pan',a,'pan')
T=tree_mesh('t',5,14,leaves=9000,ls=.3); inst(T,(-19,-1,-9),0,1); inst(T,(-24,-8,-9),2,1.2)
for z in(4.26,): pass
sky(30,262,.10); setup(S,7); s=bpy.context.scene; s.render.film_transparent=False
c=cam(); d=c.data; d.clip_start=.01; EV=float(sys.argv[3])
def ortho(name,p,t,w,h,px,hide=(),clip=.01):
    d.type='ORTHO'; d.ortho_scale=max(w,h); d.sensor_fit='AUTO'; d.clip_start=clip; look(c,p,t)
    for o in hide: o.visible_camera=False
    render(f'out/lab-{name}.jpg',int(px*Wq),int(px*h/w*Wq),S,EV,q=92)
    for o in hide: o.visible_camera=True
if len(sys.argv)>5:
    for o in bpy.data.objects:
        if o.name.startswith('pan') or o in shelf: o.visible_glossy=False
only=sys.argv[4].split(',') if len(sys.argv)>4 else ['view','wall','bench','front','left','right','floor','env']
if 'view' in only: d.type='PERSP'; d.lens=27; look(c,(1.2,-8.7,4.2),(0,0,1.3)); render('out/lab-view.jpg',int(960*Wq*1.6),int(540*Wq*1.6),S,EV)
if 'wall' in only: ortho('wall',(0,-1.0,2.7),(0,2,2.7),15.8,11.6,2048,bottles+shelf+[o for o in bpy.data.objects if o.name.startswith('bench')])
if 'bench' in only:
    d.type='ORTHO'; ortho('bench',(0,.05,.5),(0,.0501,-1),15.4,4.3,2048,bottles+shelf,.01)
if 'front' in only: ortho('front',(0,-3,-1.55),(0,0,-1.55),15.4,3.1,2048,[o for o in bpy.data.objects if o.name.startswith('body')] and [])
if 'left' in only: ortho('left',(-7.0,-3.4,2.7),(-9,-3.4,2.7),11.2,11.6,1024,bottles+shelf+fronts+[o for o in bpy.data.objects if o.name.startswith(('bench','body'))])
if 'right' in only: ortho('right',(7.0,-3.4,2.7),(9,-3.4,2.7),11.2,11.6,768,bottles+shelf+fronts+[o for o in bpy.data.objects if o.name.startswith(('bench','body'))])
if 'floor' in only: ortho('floor',(0,-5.4,-2.5),(0,-5.3999,-4),15.8,7.2,768)
if 'env' in only: d.clip_start=.01; pano('out/lab-env.jpg',0,-1.2,1.6,1024,S)
