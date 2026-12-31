import sys; from kit import *; import bmesh
from bpy_extras.object_utils import world_to_camera_view as wv
v,l,W,S=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4])
import campus,deanery; mod={'campus':campus,'deanery':deanery}[v]; mod.build(); FH=mod.FH; H=l*FH+2.25
newmat('cap',lambda m:plain(m,'#3b4a4e',.6,var=.01))
WALL={'wall','wallW','ext','extSide','maroon','alu','core','stoneT','plinth','slab','woodPanel','quilt','panelWhite','panelBeige','wallM','wallMarble','aluFrame','ws','doorDark','frameDark','creamDoor','cream','woodDark','doorWood','stone'}
seen={}
for o in list(bpy.data.objects):
    if o.type!='MESH' : continue
    q=o.name.split('|'); lay=q[0]; k=q[-1].split('.')[0].split('@')[0]
    if lay in('roof',) or (l==0 and lay in('s1','c1','c0')) or (l==1 and lay=='c1') or k.startswith('ceil') and v=='campus': bpy.data.objects.remove(o); continue
    if o.name.split('.')[0] in('tree','bush','grass','palm','far'): continue
    zs=[(o.matrix_world@Vector(c)).z for c in o.bound_box]; lo,hi=min(zs),max(zs)
    if hi<=H: continue
    if lo>=H-.02: bpy.data.objects.remove(o); continue
    if lay=='site' : continue
    if o.data.users>1: o.data=o.data.copy()
    b=bmesh.new(); b.from_mesh(o.data); b.transform(o.matrix_world); o.matrix_world=Matrix()
    r=bmesh.ops.bisect_plane(b,geom=b.verts[:]+b.edges[:]+b.faces[:],plane_co=(0,0,H),plane_no=(0,0,1),clear_outer=True)
    if k in WALL or o.name in WALL:
        cv=[e for e in r['geom_cut'] if isinstance(e,bmesh.types.BMVert)]; ce=[e for e in r['geom_cut'] if isinstance(e,bmesh.types.BMEdge)]
        # كل صندوق جدار يعطي مستطيلاً: نغلقه بوجه واحد
        import collections; par={}
        def f(x):
            while par[x]!=x: x=par[x]
            return x
        key=lambda c:(round(c.x,3),round(c.y,3)); segs=[]
        for e in ce:
            a,c=key(e.verts[0].co),key(e.verts[1].co)
            if a==c: continue
            par.setdefault(a,a); par.setdefault(c,c); par[f(a)]=f(c); segs.append((a,c))
        g=collections.defaultdict(list)
        for a in par: g[f(a)].append(a)
        o.data.materials.append(bpy.data.materials['cap']); mi=len(o.data.materials)-1
        for ps in g.values():
            xs=[p[0] for p in ps]; ys=[p[1] for p in ps]; A=(max(xs)-min(xs))*(max(ys)-min(ys))
            if min(max(xs)-min(xs),max(ys)-min(ys))>.5: continue
            vs=[b.verts.new((x,y,H-.0005*random.random())) for x,y in((min(xs),min(ys)),(max(xs),min(ys)),(max(xs),max(ys)),(min(xs),max(ys)))]; b.faces.new(vs).material_index=mi
    b.to_mesh(o.data); b.free()
for o in list(bpy.data.objects):
    if o.name.split('.')[0] in('tree','palm','far'):
        x,y,_=o.location
        if v=='campus' and abs(x)<26 and -17<y<12 or v=='deanery' and o.name.startswith('tree') and False: o.scale=[s*.72 for s in o.scale]
R=[r for r in json.load(open(f'glb/{v}-reg.json')) if r['lvl']==l]
c=cam(); d=c.data; d.clip_start=.1; d.lens=50
if v=='campus': asp=16/9; look(c,(0,-34 if l==0 else -31,l*FH+38),(0,-1.2,l*FH)); d.lens=33
else: asp=10/13; look(c,(2-3.4,17-21,l*FH+45),(2,16.6,l*FH)); d.lens=30.5; d.sensor_fit='VERTICAL'
sc=bpy.context.scene; h=int(W/asp); sc.render.resolution_x=W; sc.render.resolution_y=h; bpy.context.view_layer.update(); out=[]
for r in R:
    p=[wv(sc,c,Vector((x,y,l*FH+.02))) for x,y in((r['x0'],-r['z0']),(r['x1'],-r['z0']),(r['x1'],-r['z1']),(r['x0'],-r['z1']))]; out.append({'id':r['id'],'name':r['name'],'short':r['short'],'p':[[round(q.x*100,2),round((1-q.y)*100,2)] for q in p]})
json.dump(out,open(f'out/cut-{v}-{l}.json','w'),ensure_ascii=False)
render(f'out/cut-{v}-{l}.jpg',W,h,S,None,.2,90)
