import bpy,math,random,re,sys,json,os
from mathutils import Vector,Matrix
import warnings; warnings.filterwarnings('ignore')
REP={}
FAST=os.environ.get('FAST')=='1'
def capture():
    for m in bpy.data.materials:
        im=[n.image for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image]; mp=[n for n in m.node_tree.nodes if n.type=='MAPPING']
        if im and mp: REP[im[0].name]=(tuple(mp[0].inputs['Location'].default_value),tuple(mp[0].inputs['Scale'].default_value))
    print('REP',len(REP),flush=True)
class G:
    """مساعد صغير لبناء العقد"""
    def __init__(s,m):
        s.m=m; m.use_nodes=True; s.t=m.node_tree; s.t.nodes.clear()
        s.out=s.n('ShaderNodeOutputMaterial'); s._pos=None
    def n(s,k,**p):
        x=s.t.nodes.new(k)
        for a,b in p.items(): setattr(x,a,b)
        return x
    def l(s,a,b): s.t.links.new(a,b)
    def put(s,sock,v):
        if isinstance(v,bpy.types.NodeSocket): s.l(v,sock)
        else: sock.default_value=v
    @property
    def pos(s):
        if not s._pos: s._pos=s.n('ShaderNodeNewGeometry').outputs['Position']
        return s._pos
    def obj(s): return s.n('ShaderNodeTexCoord').outputs['Object']
    def uv(s): return s.n('ShaderNodeTexCoord').outputs['UV']
    def scale(s,v,xyz):
        m=s.n('ShaderNodeMapping'); s.l(v,m.inputs['Vector']); m.inputs['Scale'].default_value=xyz; return m.outputs[0]
    def noise(s,v,sc,det=4,ro=.55,dis=0):
        x=s.n('ShaderNodeTexNoise'); s.l(v,x.inputs['Vector']); x.inputs['Scale'].default_value=sc; x.inputs['Detail'].default_value=det; x.inputs['Roughness'].default_value=ro; x.inputs['Distortion'].default_value=dis; return x.outputs[0]
    def vor(s,v,sc,f='F1',o='Distance'):
        x=s.n('ShaderNodeTexVoronoi',feature=f); s.l(v,x.inputs['Vector']); x.inputs['Scale'].default_value=sc; return x if o is None else x.outputs[o]
    def math(s,op,a,b=0.,c=None):
        x=s.n('ShaderNodeMath',operation=op); s.put(x.inputs[0],a); s.put(x.inputs[1],b)
        if c is not None: s.put(x.inputs[2],c)
        return x.outputs[0]
    def ramp(s,f,stops,interp='LINEAR'):
        x=s.n('ShaderNodeValToRGB'); s.l(f,x.inputs[0]); r=x.color_ramp; r.interpolation=interp
        while len(r.elements)<len(stops): r.elements.new(.5)
        for e,(p,c) in zip(r.elements,stops): e.position=p; e.color=c if len(c)==4 else (*c,1)
        return x.outputs[0]
    def rng(s,f,a,b,c,d):
        x=s.n('ShaderNodeMapRange'); s.l(f,x.inputs[0])
        for i,v in enumerate((a,b,c,d)): x.inputs[i+1].default_value=v
        return x.outputs[0]
    def mix(s,f,a,b,t='MIX'):
        x=s.n('ShaderNodeMix',data_type='RGBA',blend_type=t); s.put(x.inputs[0],f); s.put(x.inputs[6],a if not isinstance(a,tuple) else rgba(a)); s.put(x.inputs[7],b if not isinstance(b,tuple) else rgba(b)); return x.outputs[2]
    def brick(s,v,w,h,mort=.004,off=.5,smooth=.2):
        x=s.n('ShaderNodeTexBrick',offset=off,offset_frequency=2,squash=1); s.l(v,x.inputs['Vector']); x.inputs['Scale'].default_value=1; x.inputs['Brick Width'].default_value=w; x.inputs['Row Height'].default_value=h; x.inputs['Mortar Size'].default_value=mort; x.inputs['Mortar Smooth'].default_value=smooth
        x.inputs['Color1'].default_value=(0,0,0,1); x.inputs['Color2'].default_value=(1,1,1,1); x.inputs['Mortar'].default_value=(.5,.5,.5,1); return x
    def bump(s,h,dist=.002,st=1.,nrm=None):
        if FAST: return s.n('ShaderNodeNewGeometry').outputs['Normal']
        x=s.n('ShaderNodeBump'); s.l(h,x.inputs['Height']); x.inputs['Distance'].default_value=dist; x.inputs['Strength'].default_value=st
        if nrm is not None: s.l(nrm,x.inputs['Normal'])
        return x.outputs[0]
    def bevel(s,r=.004):
        if FAST: return s.n('ShaderNodeNewGeometry').outputs['Normal']
        x=s.n('ShaderNodeBevel',samples=3); x.inputs['Radius'].default_value=r; return x.outputs[0]
    def img(s,im,v=None,ext='REPEAT'):
        if v is None and im.name in REP:
            q=s.n('ShaderNodeMapping'); s.l(s.uv(),q.inputs['Vector']); q.inputs['Location'].default_value=REP[im.name][0]; q.inputs['Scale'].default_value=REP[im.name][1]; v=q.outputs[0]
        x=s.n('ShaderNodeTexImage',extension=ext); x.image=im
        if v is not None: s.l(v,x.inputs['Vector'])
        return x
    def pbr(s,col,rough=.6,metal=0.,nrm=None,**kw):
        p=s.n('ShaderNodeBsdfPrincipled'); s.put(p.inputs['Base Color'],rgba(col) if isinstance(col,tuple) else col); s.put(p.inputs['Roughness'],rough); s.put(p.inputs['Metallic'],metal)
        if nrm is not None: s.l(nrm,p.inputs['Normal'])
        for k,v in kw.items(): s.put(p.inputs[k.replace('_',' ')],v)
        s.l(p.outputs[0],s.out.inputs[0]); return p
def rgba(c): return c if len(c)==4 else (*c,1.)
def lin(h):
    h=h.lstrip('#'); f=lambda v:(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4); return tuple(f(int(h[i:i+2],16)/255) for i in (0,2,4))
mul=lambda c,k:tuple(min(1,x*k) for x in c)

# ---------------- الخامات ----------------
def terrazzo(m,base='#cfc3b0',dark='#4b4036',tile=.4,polish=.22,cs=60):
    g=G(m); p=g.pos; b=g.brick(p,tile,tile,.0016,0,.1)
    c=rgba(lin(base)); col=g.mix(g.math('MULTIPLY',b.outputs['Color'],.10),lin(base),mul(lin(base),.8))
    for sc,th,cc in ((cs,.42,lin(dark)),(cs*1.7,.34,lin('#8f7d68')),(cs*.8,.26,lin('#efe7da')),(cs*2.6,.4,lin('#5d5147'))):
        v=g.vor(p,sc,o=None); r=g.n('ShaderNodeSeparateColor'); g.l(v.outputs['Color'],r.inputs[0])
        pick=g.math('GREATER_THAN',r.outputs[0],.55); d=g.math('LESS_THAN',v.outputs['Distance'],g.math('MULTIPLY',r.outputs[1],th))
        col=g.mix(g.math('MULTIPLY',g.math('MULTIPLY',pick,d),.85),col,cc)
    col=g.mix(g.math('MULTIPLY',b.outputs['Factor'],.75),col,lin('#6f6253'))
    dirt=g.noise(p,.7,6,.65); col=g.mix(g.rng(dirt,.4,.8,0,.28),col,lin('#8a7a66'),'MULTIPLY')
    r=g.rng(g.noise(p,2.3,5),.3,.75,polish,polish+.22)
    g.pbr(col,r,0,g.bump(g.math('SUBTRACT',1.,b.outputs['Factor']),.0008,.5),Specular_IOR_Level=.5)
def plaster(m,top='#f1efe9',low=None,h=1.25,FH=3.7,z0=0,rough=.62):
    g=G(m); p=g.pos; col=rgba(lin(top))
    if low:
        s=g.n('ShaderNodeSeparateXYZ'); g.l(p,s.inputs[0]); z=g.math('MODULO',g.math('ADD',s.outputs[2],FH-z0+.001),FH)
        col=g.mix(g.math('LESS_THAN',z,h),lin(top),lin(low))
    n1=g.noise(p,.8,5,.6); col=g.mix(g.rng(n1,.35,.8,0,.12),col,lin('#b9ad9a'),'MULTIPLY')
    n=g.noise(p,38,6,.6); n2=g.noise(p,3.5,3)
    g.pbr(col,rough,0,g.bump(n2,.012,.35,g.bump(n,.0016,.55,g.bevel(.006))))
def stucco(m,col,scale=30,amt=.006,stain=.4):
    g=G(m); p=g.pos; n=g.noise(p,scale,8,.7); big=g.noise(g.scale(p,(.9,.9,.22)),1.3,6,.65); sm=g.noise(p,6,4)
    c=g.mix(g.rng(big,.42,.78,0,stain),lin(col),mul(lin(col),.52)); c=g.mix(g.rng(sm,.3,.7,0,.2),c,mul(lin(col),1.18))
    g.pbr(c,.88,0,g.bump(n,amt,.7,g.bevel(.012)))
def ashlar(m,col='#d9c39d',w=1.2,h=.42):
    g=G(m); u=g.uv(); b=g.brick(u,w,h,.008,.5,.25); p=g.pos
    c=g.mix(g.math('MULTIPLY',b.outputs['Color'],.55),lin(col),mul(lin(col),.8))
    vein=g.noise(g.scale(p,(1,1,9)),2.2,8,.65,.6); c=g.mix(g.rng(vein,.45,.7,0,.35),c,lin('#a98d63')); st=g.noise(g.scale(p,(1,1,.25)),1.1,6); c=g.mix(g.rng(st,.5,.8,0,.3),c,mul(lin(col),.55))
    c=g.mix(g.math('MULTIPLY',b.outputs['Factor'],.7),c,lin('#7d6a4c'))
    g.pbr(c,.72,0,g.bump(g.math('SUBTRACT',1.,b.outputs['Factor']),.006,.9,g.bump(g.noise(p,24,8,.7),.0025,.6,g.bevel(.01))))
def pavers(m):
    g=G(m); p=g.pos; b=g.brick(p,.22,.11,.0045,.5,.4); r=b.outputs['Color']
    c=g.ramp(r,[(0,lin('#6e747b')),(.35,lin('#858a8e')),(.6,lin('#777d85')),(.9,lin('#9a9080')),(1,lin('#8e9297'))],'CONSTANT')
    c=g.mix(g.rng(g.noise(p,45,6,.7),.3,.7,0,.45),c,lin('#565a5e')); c=g.mix(g.rng(g.noise(p,.5,6),.42,.75,0,.55),c,lin('#a89a80'))
    c=g.mix(g.math('MULTIPLY',b.outputs['Factor'],.85),c,lin('#4a4236'))
    g.pbr(c,.82,0,g.bump(g.math('SUBTRACT',1.,b.outputs['Factor']),.007,1,g.bump(g.noise(p,70,5,.7),.0018,.7)))
def crazy(m):
    g=G(m); p=g.pos; d=g.vor(p,5.2,'DISTANCE_TO_EDGE'); v=g.vor(p,5.2,o=None); s=g.n('ShaderNodeSeparateColor'); g.l(v.outputs['Color'],s.inputs[0])
    c=g.ramp(s.outputs[0],[(0,lin('#8d6f4c')),(.25,lin('#b3946a')),(.5,lin('#75583b')),(.7,lin('#c4ab84')),(.88,lin('#9a7c58'))],'CONSTANT')
    c=g.mix(g.rng(g.noise(p,14,8,.7),.35,.7,0,.5),c,lin('#6b5138')); j=g.math('LESS_THAN',d,.045); c=g.mix(j,c,lin('#d8cfbd'))
    g.pbr(c,g.rng(g.noise(p,9),.3,.7,.35,.7),0,g.bump(g.rng(d,0,.09,0,1),.008,.9,g.bump(g.noise(p,30,6,.7),.002,.6)))
def ground(m,a,b,sc=40,rough=.9,cr=False):
    g=G(m); p=g.pos; c=g.mix(g.rng(g.noise(p,sc,8,.75),.3,.7,0,1),lin(a),lin(b)); c=g.mix(g.rng(g.noise(p,.25,6),.4,.75,0,.6),c,lin('#a3947b'))
    h=g.noise(p,sc*2,6,.75)
    if cr:
        q=g.n('ShaderNodeVectorMath',operation='ADD'); nn=g.n('ShaderNodeTexNoise'); g.l(p,nn.inputs['Vector']); nn.inputs['Scale'].default_value=1.6; nn.inputs['Detail'].default_value=6; g.l(p,q.inputs[0]); g.l(nn.outputs['Color'],q.inputs[1]); d=g.vor(q.outputs[0],.22,'DISTANCE_TO_EDGE'); c=g.mix(g.math('MULTIPLY',g.math('LESS_THAN',d,.0011),.6),c,lin('#5a5044'))
    g.pbr(c,rough,0,g.bump(h,.006,.8))
def grassbase(m):
    g=G(m); p=g.pos; c=g.mix(g.rng(g.noise(p,30,6,.7),.35,.7,0,1),lin('#46602a'),lin('#6d8440')); c=g.mix(g.rng(g.noise(p,.6,5),.45,.75,0,.6),c,lin('#8b8652')); g.pbr(c,.95,0,g.bump(g.noise(p,90,4,.8),.02,1))
def wood(m,a,b,rough=.38,sc=1.,uvm=False,coat=.25):
    g=G(m); p=g.pos if not uvm else g.uv(); v=g.scale(p,(14*sc,14*sc,1.1*sc)); n=g.noise(v,2.2,8,.6,1.4); f=g.noise(g.scale(p,(90*sc,90*sc,3*sc)),2,4,.6)
    c=g.mix(g.rng(n,.32,.68,0,1),lin(a),lin(b)); c=g.mix(g.rng(f,.45,.7,0,.35),c,mul(lin(b),.55))
    g.pbr(c,rough,0,g.bump(f,.0006,.5,g.bevel(.004)),Coat_Weight=coat,Coat_Roughness=.2)
def imgwood(m,im,rough=.35):
    g=G(m); t=g.img(im); g.pbr(t.outputs[0],rough,0,g.bump(t.outputs[0],.003,.6,g.bevel(.004)),Coat_Weight=.35,Coat_Roughness=.18)
def carpet(m,a,b):
    g=G(m); p=g.pos; c=g.mix(g.rng(g.noise(p,160,4,.8),.3,.7,0,1),lin(a),lin(b)); c=g.mix(g.rng(g.noise(g.scale(p,(1,.12,1)),9,4),.4,.7,0,.35),c,mul(lin(a),.7)); g.pbr(c,.97,0,g.bump(g.noise(p,260,3,.8),.006,1),Sheen_Weight=.3)
def plain(m,c,rough=.5,metal=0,bev=.004,var=.06,**kw):
    g=G(m); p=g.pos; col=g.mix(g.rng(g.noise(p,5,5),.35,.75,0,var*2.5),lin(c),mul(lin(c),.7)); r=g.rng(g.noise(p,11,4),.3,.7,max(.03,rough-.07),min(1,rough+.09)); g.pbr(col,r,metal,g.bevel(bev),**kw)
def emis(m,c,st,cam=None):
    g=G(m); e=g.n('ShaderNodeEmission'); e.inputs[0].default_value=rgba(c); e.inputs[1].default_value=st
    if cam:
        lp=g.n('ShaderNodeLightPath'); g.l(g.math('ADD',g.math('MULTIPLY',lp.outputs['Is Camera Ray'],cam-st),st),e.inputs[1])
    g.l(e.outputs[0],g.out.inputs[0])
def glass(m,tint=(.93,.97,.96),rough=.0,opac=.0,dark=None):
    """زجاج رقيق: شفاف للظل، عاكس بفرينل"""
    g=G(m); tr=g.n('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value=rgba(tint); gl=g.n('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value=max(rough,.01); gl.inputs[0].default_value=(1,1,1,1)
    fr=g.n('ShaderNodeFresnel'); fr.inputs[0].default_value=1.5; lp=g.n('ShaderNodeLightPath'); f=g.math('MULTIPLY',fr.outputs[0],g.math('SUBTRACT',1.,lp.outputs['Is Shadow Ray'])); mx=g.n('ShaderNodeMixShader'); g.l(f,mx.inputs[0]); g.l(tr.outputs[0],mx.inputs[1]); g.l(gl.outputs[0],mx.inputs[2]); g.l(mx.outputs[0],g.out.inputs[0])
def picture(m,im,rough=.4,bump=0,alpha=False,emit=0,coat=0,tint=None,metal=0):
    g=G(m); t=g.img(im); c=t.outputs[0]
    if tint: c=g.mix(1.,c,tint,'MULTIPLY')
    kw={}
    if alpha: kw['Alpha']=g.math('GREATER_THAN',t.outputs[1],.4)
    if emit: kw['Emission Color']=c; kw['Emission Strength']=emit
    p=g.pbr(c,rough,metal,g.bump(t.outputs[0],bump,.6,g.bevel(.004)) if bump else None,Coat_Weight=coat,Coat_Roughness=.08)
    for k,v in kw.items(): g.put(p.inputs[k],v)
def ceilgrid(m,im,tile=.6):
    g=G(m); p=g.pos; b=g.brick(p,tile,tile,.011,0,.05); c=lin('#eceae4'); n=g.noise(p,55,5,.8); pit=g.math('LESS_THAN',n,.36); col=g.mix(g.math('MULTIPLY',pit,.55),c,lin('#8f8b84')); col=g.mix(b.outputs['Factor'],col,lin('#c9c8c4')); g.pbr(col,.85,0,g.bump(g.math('SUBTRACT',1.,g.math('MAXIMUM',pit,b.outputs['Factor'])),.004,.7))
def leafmat(m,a='#4d7a2b',b='#86a63d'):
    g=G(m); oi=g.n('ShaderNodeNewGeometry'); r=oi.outputs['Random Per Island']; c=g.mix(r,lin(a),lin(b)); p=g.n('ShaderNodeBsdfPrincipled'); g.l(c,p.inputs['Base Color']); p.inputs['Roughness'].default_value=.5
    t=g.n('ShaderNodeBsdfTranslucent'); g.l(g.mix(.6,c,lin('#b9d24a')),t.inputs[0]); mx=g.n('ShaderNodeMixShader'); mx.inputs[0].default_value=.38; g.l(p.outputs[0],mx.inputs[1]); g.l(t.outputs[0],mx.inputs[2]); g.l(mx.outputs[0],g.out.inputs[0])
def bark(m):
    g=G(m); p=g.pos; n=g.noise(g.scale(p,(9,9,1.6)),3,8,.7,.8); g.pbr(g.mix(n,lin('#4a3a2b'),lin('#94806a')),.95,0,g.bump(n,.03,1))
def newmat(name,f,*a,**k):
    m=bpy.data.materials.get(name) or bpy.data.materials.new(name); f(m,*a,**k); return m

# ---------------- نبات ----------------
WEB=os.environ.get('WEB')=='1'
def tree_mesh(name,seed,h=5.5,spread=2.4,leaves=9000,ls=.085,kind='round'):
    if WEB and leaves>1000: leaves=int(leaves*(.5 if leaves>3000 else .5)); ls*=1.4
    R=random.Random(seed); V=[];F=[];MI=[]; tips=[]
    def tube(a,b,r0,r1,n=7):
        if WEB: n=max(3,n//2+1)
        if WEB and r0<.0075 and kind=='round': return
        d=(b-a).normalized(); u=d.orthogonal().normalized(); w=d.cross(u); i=len(V)
        for c,r in((a,r0),(b,r1)):
            for k in range(n): t=2*math.pi*k/n; V.append(c+u*math.cos(t)*r+w*math.sin(t)*r)
        for k in range(n): F.append((i+k,i+(k+1)%n,i+n+(k+1)%n,i+n+k)); MI.append(0)
    def grow(a,d,L,r,dep):
        seg=3
        for s in range(seg):
            d=(d+Vector((R.uniform(-.2,.2),R.uniform(-.2,.2),R.uniform(-.04,.14)))).normalized(); b=a+d*L/seg; tube(a,b,r,r*.84); r*=.84; a=b
            if dep>=2: tips.append((a.copy(),d.copy()))
        if dep<4:
            for k in range(R.choice((2,3,3)) if dep else 4):
                ax=Vector((R.uniform(-1,1),R.uniform(-1,1),R.uniform(-.15,.55 if dep else .9))).normalized(); nd=(d*.55+ax*.95).normalized(); grow(a,nd,L*R.uniform(.62,.84),r*.68,dep+1)
        else: tips.append((a.copy(),d.copy()))
    if kind=='round': grow(Vector((0,0,0)),Vector((.05,.02,1)),h*.33,h*.026,0)
    def leaf(c,s,down=.0):
        a=Vector((R.gauss(0,1),R.gauss(0,1),R.gauss(-down,.6))).normalized(); u=a.orthogonal().normalized()*s*.42; e=a*s; i=len(V)
        V.extend((c,c+e*.45+u,c+e,c+e*.45-u)); F.append((i,i+1,i+2,i+3)); MI.append(1)
    if kind=='round':
        for _ in range(leaves):
            t,d=R.choice(tips); leaf(t+Vector((R.gauss(0,.2),R.gauss(0,.2),R.gauss(0,.17)))*h/5.5,ls*R.uniform(.7,1.4),.4)
    elif kind=='cone':
        tube(Vector((0,0,0)),Vector((0,0,h*.9)),h*.025,h*.006)
        for _ in range(leaves):
            z=R.random()**1.25; rr=(1-z)**.85*spread*(.72+.28*R.random()**.4)*(1+.12*math.sin(z*40+R.random())); t=R.uniform(0,2*math.pi); leaf(Vector((math.cos(t)*rr,math.sin(t)*rr,h*(.1+.9*z))),ls*R.uniform(.7,1.3),-.6)
    elif kind=='bush':
        for k in range(9): d=Vector((R.uniform(-1,1),R.uniform(-1,1),R.uniform(.5,1.4))).normalized(); tube(Vector((0,0,0)),d*spread*.8,.012,.004,5)
        for _ in range(leaves):
            d=Vector((R.gauss(0,1),R.gauss(0,1),R.gauss(.15,.9))).normalized(); r=spread*(.72+.3*R.random())*(1+.1*math.sin(d.x*9)*math.cos(d.y*8)); c=d*r; c.z=max(.02,c.z*.85+spread*.62); leaf(c,ls*R.uniform(.7,1.4))
    elif kind=='palm':
        a=Vector((0,0,0))
        for k in range(40): b=Vector((math.sin(k*.09)*.12,0,h*(k+1)/40)); tube(a,b,.165,.205,11); a=b
        for k in range(46):
            t=k*2.399; el=1.25-k/46*1.9; L=h*.42; pr=a.copy()
            for s in range(16):
                f=s/16; e=el-f*f*1.5; dv=Vector((math.cos(t)*math.cos(e),math.sin(t)*math.cos(e),math.sin(e))); nx=pr+dv*L/16; tube(pr,nx,.016*(1-f)+.004,.014*(1-f)+.003,4); side=dv.cross(Vector((0,0,1))).normalized()
                for q in(-1,1):
                    for w2 in(0,.5):
                        c=pr.lerp(nx,w2); l=.42*math.sin(math.pi*min(1,.18+f*.82))+.06; tip=c+(side*q*.8+dv*.55+Vector((0,0,-.12))).normalized()*l; i=len(V); o=dv*.013; V.extend((c-o,c+o,tip)); F.append((i,i+1,i+2)); MI.append(1)
                pr=nx
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V],[],F); me.polygons.foreach_set('material_index',MI); me.update()
    me.materials.append(bpy.data.materials['bark']); me.materials.append(bpy.data.materials['leafC' if kind=='cone' else 'leafP' if kind=='palm' else 'leafA']); return me
def grass_patch(name,n=5200,size=1.,seed=1,h=.06):
    R=random.Random(seed); V=[];F=[]
    for _ in range(n):
        x,y=R.uniform(0,size),R.uniform(0,size); t=R.uniform(0,6.28); l=h*R.uniform(.5,1.4); w=.0028; dx,dy=math.cos(t),math.sin(t); b=R.uniform(.1,.8)*l; i=len(V)
        V.extend(((x-dy*w,y+dx*w,0),(x+dy*w,y-dx*w,0),(x+dx*b*.4+dy*w*.7,y+dy*b*.4-dx*w*.7,l*.6),(x+dx*b*.4-dy*w*.7,y+dy*b*.4+dx*w*.7,l*.6),(x+dx*b,y+dy*b,l))); F.extend(((i,i+1,i+2,i+3),(i+3,i+2,i+4)))
    me=bpy.data.meshes.new(name); me.from_pydata(V,[],F); me.materials.append(bpy.data.materials['blade']); return me
def inst(me,loc,rot=0,s=1.,name='inst'):
    o=bpy.data.objects.new(name,me); o.location=loc; o.rotation_euler[2]=rot; o.scale=(s,s,s) if not isinstance(s,tuple) else s; bpy.context.scene.collection.objects.link(o); return o
def grass_fill(rects,z,seed=2,step=.5):
    ps=[grass_patch(f'gp{i}',n=1500,size=step,seed=i) for i in range(4)]; R=random.Random(seed); sc=bpy.context.scene; bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); n=0; P=[]
    def ok(x,y):
        o=Vector((x,y,z+.45)); h,loc,_,_,ob,_=sc.ray_cast(dg,o,Vector((0,0,-1))); return h and re.search(r'grass',ob.name,re.I) is not None
    for x0,y0,x1,y1 in rects:
        for i in range(int((x1-x0)/step)):
            for j in range(int((y1-y0)/step)):
                x,y=x0+i*step,y0+j*step
                if ok(x+step/2,y+step/2) and ok(x+.03,y+.03) and ok(x+step-.03,y+step-.03) and ok(x+.03,y+step-.03) and ok(x+step-.03,y+.03): P.append((x,y))
    for x,y in P: inst(R.choice(ps),(x,y,z),0,(1,1,R.uniform(.8,1.25)),'grass')
    print('grass patches',len(P),flush=True)

# ---------------- السماء والكاميرا والإخراج ----------------
def sky(elev=34,az=215,strength=.1,sun=1.):
    """az بدرجات البوصلة (الشمال +y)"""
    w=bpy.data.worlds.new('sky'); bpy.context.scene.world=w; w.use_nodes=True; t=w.node_tree; t.nodes.clear()
    s=t.nodes.new('ShaderNodeTexSky'); s.sky_type='MULTIPLE_SCATTERING'; s.sun_elevation=math.radians(elev); s.sun_rotation=math.radians(az); s.sun_size=math.radians(.6); s.sun_intensity=sun; s.aerosol_density=1.6; s.altitude=100
    # غيوم خفيفة
    c=t.nodes.new('ShaderNodeTexCoord'); sp=t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(c.outputs['Generated'],sp.inputs[0])
    dz=t.nodes.new('ShaderNodeMath'); dz.operation='MAXIMUM'; dz.inputs[1].default_value=.06; t.links.new(sp.outputs[2],dz.inputs[0])
    cb=t.nodes.new('ShaderNodeCombineXYZ')
    for i in(0,1):
        d=t.nodes.new('ShaderNodeMath'); d.operation='DIVIDE'; t.links.new(sp.outputs[i],d.inputs[0]); t.links.new(dz.outputs[0],d.inputs[1]); t.links.new(d.outputs[0],cb.inputs[i])
    n=t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=.95; n.inputs['Detail'].default_value=10; n.inputs['Roughness'].default_value=.62; n.inputs['Distortion'].default_value=.5; t.links.new(cb.outputs[0],n.inputs['Vector'])
    r=t.nodes.new('ShaderNodeMapRange'); t.links.new(n.outputs[0],r.inputs[0]); r.inputs[1].default_value=.52; r.inputs[2].default_value=.8; r.inputs[3].default_value=0; r.inputs[4].default_value=.75
    hz=t.nodes.new('ShaderNodeMapRange'); t.links.new(sp.outputs[2],hz.inputs[0]); hz.inputs[1].default_value=.03; hz.inputs[2].default_value=.22
    mu=t.nodes.new('ShaderNodeMath'); mu.operation='MULTIPLY'; t.links.new(r.outputs[0],mu.inputs[0]); t.links.new(hz.outputs[0],mu.inputs[1])
    mx=t.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; t.links.new(mu.outputs[0],mx.inputs[0]); t.links.new(s.outputs[0],mx.inputs[6]); mx.inputs[7].default_value=(9,9.2,9.6,1)
    b=t.nodes.new('ShaderNodeBackground'); b.inputs[1].default_value=strength; t.links.new(mx.outputs[2],b.inputs[0]); o=t.nodes.new('ShaderNodeOutputWorld'); t.links.new(b.outputs[0],o.inputs[0]); return w
def setup(samples=48,bounces=6):
    s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.device='CPU'; c.samples=samples; c.use_adaptive_sampling=True; c.adaptive_threshold=.03; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=bounces; c.diffuse_bounces=min(4,bounces); c.glossy_bounces=3; c.transmission_bounces=4; c.transparent_max_bounces=12; c.sample_clamp_indirect=6; c.caustics_reflective=False; c.caustics_refractive=False; c.use_light_tree=True; c.blur_glossy=.8
    s.render.use_persistent_data=True; s.render.threads_mode='AUTO'
def cam(name='cam'):
    s=bpy.context.scene; c=bpy.data.cameras.get(name)
    if not c:
        c=bpy.data.cameras.new(name); o=bpy.data.objects.new(name,c); s.collection.objects.link(o); s.camera=o
    return s.camera
def look(o,p,t): o.location=p; o.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler()
def render(path,w,h,samples=None,ev=None,target=.18,q=90,look_='AgX - Medium High Contrast',warm=1.0):
    """يحفظ EXR مرة وحدة ثم يضبط التعريض تلقائياً حسب وسط الصورة"""
    import numpy as np,time; s=bpy.context.scene; t0=time.time()
    s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=100
    if samples: s.cycles.samples=samples
    exr=path.rsplit('.',1)[0]+'.exr'; s.render.image_settings.file_format='OPEN_EXR'; s.render.image_settings.color_depth='16'; s.render.filepath=os.path.abspath(exr); bpy.ops.render.render(write_still=True)
    ev=grade(exr,path,ev,target,q,look_); os.remove(exr); print('RENDER',path,w,h,'%.0fs'%(time.time()-t0),flush=True); return ev
def grade(exr,path,ev=None,target=.18,q=90,look_='AgX - Medium High Contrast'):
    import numpy as np; s=bpy.context.scene; im=bpy.data.images.load(os.path.abspath(exr),check_existing=False); a=np.empty(len(im.pixels),dtype=np.float32); im.pixels.foreach_get(a); a=a.reshape(im.size[1],im.size[0],4); L=a[...,:3]@np.array([.2126,.7152,.0722]); 
    if ev is None:
        k=np.log2(target/np.exp(np.mean(np.log(np.clip(L,1e-3,4))))); ev=float(np.clip(k,-3,5))
    v=s.view_settings; v.view_transform='AgX'; v.look=look_; v.exposure=ev; v.gamma=1; st=s.render.image_settings; st.file_format='PNG' if path.endswith('png') else 'JPEG'; st.color_mode='RGB'; st.quality=q; im.save_render(os.path.abspath(path),scene=s); bpy.data.images.remove(im); print('ev %.2f'%ev); return ev

def dejitter(drop=None,FH=None):
    """وجوه متطابقة من صناديق متداخلة تطلع سودة: إزاحة عشوائية أقل من نصف ملم"""
    import numpy as np
    done=set(); rs=np.random.RandomState(7)
    for o in bpy.data.objects:
        if o.type!='MESH' or o.data in done or '|I:' in o.name: continue
        me=o.data; done.add(me); nv=len(me.vertices); nl=len(me.loops)
        if nv<72: continue
        co=np.empty(nv*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); li=np.empty(nl,np.int32); me.loops.foreach_get('vertex_index',li); nrm=np.empty(nl*3,np.float32); me.corner_normals.foreach_get('vector',nrm); nrm=nrm.reshape(-1,3)
        if nl!=3*len(me.polygons): continue
        q=np.repeat(np.arange(len(me.polygons))//2,3); e=rs.uniform(0,.0009,q.max()+1)[q]; d=np.zeros_like(co); d[li]=nrm*e[:,None]; co+=d
        k=o.name.split('|')[-1].split('.')[0]
        if drop and k in drop[0]: co[np.abs(co[:,1 if False else 2])<.004,2]=drop[1]
        me.vertices.foreach_set('co',co.ravel()); me.update()
def box(x0,y0,z0,x1,y1,z1,acc):
    V,F=acc; i=len(V); V.extend([(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)]); F.extend([(i,i+3,i+2,i+1),(i+4,i+5,i+6,i+7),(i,i+1,i+5,i+4),(i+1,i+2,i+6,i+5),(i+2,i+3,i+7,i+6),(i+3,i,i+4,i+7)])
def mk(name,acc,mat):
    me=bpy.data.meshes.new(name); me.from_pydata(acc[0],[],acc[1]); me.materials.append(bpy.data.materials.get(mat) or bpy.data.materials[mat+'@B']); o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); return o

def ray_floor(x,y,z,d=(0,0,-1)):
    s=bpy.context.scene; dg=bpy.context.evaluated_depsgraph_get(); return s.ray_cast(dg,Vector((x,y,z)),Vector(d))
def best_point(x0,y0,x1,y1,z,prefer=None):
    """نقطة وقوف داخل الغرفة أبعد ما تكون عن الأثاث والجدران"""
    s=bpy.context.scene; dg=bpy.context.evaluated_depsgraph_get(); best=None
    nx=max(3,int((x1-x0)/.3)); ny=max(3,int((y1-y0)/.3))
    for i in range(1,nx):
        for j in range(1,ny):
            x=x0+(x1-x0)*i/nx; y=y0+(y1-y0)*j/ny; m=9; tot=[]
            for h in(z,z-.55,z-1.05):
                for k in range(16):
                    a=k*math.pi/8; ok,loc,*_=s.ray_cast(dg,Vector((x,y,h)),Vector((math.cos(a),math.sin(a),0))); r=(loc-Vector((x,y,h))).length if ok else 12
                    m=min(m,r); 
                    if h==z: tot.append(min(r,12))
            ok,loc,*_=s.ray_cast(dg,Vector((x,y,z)),Vector((0,0,-1))); dn=(z-loc.z) if ok else 0
            if dn<1.3: continue
            sc=min(m,.9)*2+sum(tot)/16*.35
            if prefer: sc-=.12*math.hypot(x-prefer[0],y-prefer[1])
            if best is None or sc>best[0]: best=(sc,x,y,m,tot)
    if not best: return None
    sc,x,y,m,tot=best; w=[sum(tot[(k+q)%16] for q in(-2,-1,0,1,2)) for k in range(16)]; k=w.index(max(w)); return x,y,m,k*math.pi/8
def pano(path,x,y,z,w,samples,target=.2,ev=None):
    s=bpy.context.scene; o=cam(); c=o.data; c.type='PANO'
    c.panorama_type='EQUIRECTANGULAR'; c.clip_start=.03; o.location=(x,y,z); o.rotation_euler=(math.pi/2,0,0) # الوسط باتجاه الشمال +y
    return render(path,w,w//2,samples,ev,target,92)
