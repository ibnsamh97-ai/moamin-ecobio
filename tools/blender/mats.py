"""خامات الويب: بلاطة لون لكل خامة إجرائية، ولون متوسط للخامات السادة، والخشونة والمعدن من عقد بلندر"""
import sys; from kit import *; import numpy as np; from PIL import Image
v=sys.argv[1]; import campus,deanery; mod={'campus':campus,'deanery':deanery}[v]; mod.build(); FH=mod.FH
OUTD='../moamin-ecobio/assets/real'; os.makedirs(OUTD,exist_ok=True)
TILE={'floorTerr':2.4,'floorPorch':2.4,'floorPav':2.2,'floorGrass':-3,'soil':-2,'marble':-2.5,'ceilG':2.4,'ext':-3,'maroon':-3,'stone':-3,'slab':-3,'roof':-3,'woodP':-1,'terr':2.4,'terrDots':-2.4,'marbleF':2.4,'grass':-3,'concrete':-5,'asphalt':-5,'hexPav':2.2,'mosaic':-3,'gravel':-1.5,'extSide':-3,'stoneT':-3,'plinth':-3,'pinkStone':-3,'carpetG':-1.5,'carpetB':-1.5,'carpetS':-1.5,'stairT':-2.4,'marbleStep':-2,'wallMarble':-2,'roofRed':-3}
WOOD={'doorBrown','doorDark','frameDark','wood','woodDark','woodLight','mahog','mahogDark','woodPanelD','woodFrame'}
if v=='deanery': WOOD.add('woodPanel'); WOOD.discard('doorDark'); WOOD|={'doorDark_'}
sc=bpy.context.scene; info={}
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
W=bpy.data.worlds.new('w0'); sc.world=W
me=bpy.data.meshes.new('pl'); me.from_pydata([(0,0,0),(1,0,0),(1,1,0),(0,1,0)],[],[(0,1,2,3)]); u=me.uv_layers.new(); u.data.foreach_set('uv',[0,0,1,0,1,1,0,1]); pl=bpy.data.objects.new('pl',me); sc.collection.objects.link(pl); me.materials.append(None)
c=cam(); c.data.type='ORTHO'; setup(24,1); sc.cycles.use_denoising=False; sc.cycles.use_adaptive_sampling=False; sc.view_settings.view_transform='Standard'; sc.view_settings.look='None'; sc.view_settings.exposure=0
def shot(size,px,path,pos=(0,0,0),rot=None,ax=False):
    pl.scale=(size,size,size); pl.location=pos; pl.rotation_euler=rot or (0,0,0); c.data.ortho_scale=size; c.data.clip_start=.01
    bpy.context.view_layer.update(); ctr=pl.matrix_world@Vector((.5,.5,0)); n=(pl.matrix_world.to_3x3()@Vector((0,0,1))).normalized(); c.location=ctr+n*2
    m=pl.matrix_world.to_3x3().normalized(); c.rotation_euler=m.to_euler()
    sc.render.resolution_x=sc.render.resolution_y=px; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGB'; sc.render.filepath=os.path.abspath(path); bpy.ops.render.render(write_still=True); return Image.open(path).convert('RGB')
def val(s,d=.5):
    if not s.is_linked: return s.default_value
    n=s.links[0].from_node
    if n.type=='MAP_RANGE': return (n.inputs[3].default_value+n.inputs[4].default_value)/2
    return d
print({k:REP[k] for k in list(REP)[:4]}, [k for k in REP if 'all' in k],flush=True)
names=[m.name for m in bpy.data.materials if m.name not in('bark','leafA','leafC','leafP','blade','petal','Dots Stroke')]
for k in names:
    m=bpy.data.materials[k]; b=k.split('@')[0]; nt=m.node_tree; pr=[n for n in nt.nodes if n.type=='BSDF_PRINCIPLED']; em=[n for n in nt.nodes if n.type=='EMISSION']; mix=[n for n in nt.nodes if n.type=='BSDF_TRANSPARENT']; I={}
    if em and not pr:
        col=em[0].inputs[0]; I={'e':1,'c':list(col.default_value)[:3] if not col.is_linked else [.75,.86,.97],'s':2.6}
    elif mix: I={'g':1,'c':list(mix[0].inputs[0].default_value)[:3]}
    elif pr:
        p=pr[0]; I={'r':round(float(val(p.inputs['Roughness'])),3),'m':round(float(val(p.inputs['Metallic'],0)),2)}
        if p.inputs['Coat Weight'].default_value>.25 and not p.inputs['Coat Weight'].is_linked: I['r']=min(I['r'],.3)
        tx=[n for n in nt.nodes if n.type=='TEX_IMAGE' and n.image]
        if p.inputs['Transmission Weight'].default_value>.5: I['t']=1
        if tx:
            im=tx[0].image; f=f'tex/{v}/{k}.png'; src=Image.open(f); al=p.inputs['Alpha'].is_linked; I['map']=f'{v[0]}-{b}.webp'; I['rep']=[list(x)[:2] for x in REP.get(im.name,((0,0,0),(1,1,1)))]; I['a']=int(al)
            tint=None
            if b in('ph_ent_door','ph_ent_panel'): I['c']=list(lin('#8a6450'))
            src=src.convert('RGBA' if al else 'RGB'); 
            if max(src.size)>1536: src.thumbnail((1536,1536))
            src.save(f'{OUTD}/{I["map"]}',quality=82,method=6)
        else:
            e=nt.nodes.new('ShaderNodeEmission'); s=p.inputs['Base Color']
            if s.is_linked: nt.links.new(s.links[0].from_socket,e.inputs[0])
            else: e.inputs[0].default_value=s.default_value
            o=[n for n in nt.nodes if n.type=='OUTPUT_MATERIAL'][0]; nt.links.new(e.outputs[0],o.inputs[0]); me.materials[0]=m
            if b in('wall',) and v=='campus':
                import colorsys; im=Image.new('RGB',(8,512)); hi=(243,239,229); lo=(230,220,200)
                for y in range(512): [im.putpixel((x,y),hi if y/512*FH>1.2 else lo) for x in range(8)]
                im.save(f'{OUTD}/c-wall.webp',lossless=True); I['map']='c-wall.webp'; I['rep']=[[0,1-1/FH],[1,1/FH]]
            elif b=='ext' and v=='deanery':
                u.data.foreach_set('uv',[0,0,3.6,0,3.6,3.36,0,3.36]); im=shot(1,1024,'/tmp/t.png',(1.3,-.1,2.1),(math.pi/2,0,0)); u.data.foreach_set('uv',[0,0,1,0,1,1,0,1]); I['map']='d-ext.webp'; im.save(f'{OUTD}/d-ext.webp',quality=82,method=6); I['tile']=[3.6,3.36]; I['mir']=0
            elif b in TILE:
                t=TILE[b]; px=1024 if b in('floorTerr','terr','floorPav','mosaic','ceilG','hexPav','terrDots') else 512; im=shot(abs(t),px,'/tmp/t.png'); I['map']=f'{v[0]}-{b}.webp'; im.save(f'{OUTD}/{I["map"]}',quality=80,method=6); I['tile']=abs(t); I['mir']=int(t<0)
            elif b=='ext':
                im=shot(3.36,1024,'/tmp/t.png')
            elif b in WOOD:
                im=shot(1,512,'/tmp/t.png',(0,0,0),(math.pi/2,0,0)); I['map']=f'{v[0]}-{b}.webp'; im.save(f'{OUTD}/{I["map"]}',quality=80,method=6); I['tile']=1; I['mir']=1
            else:
                im=shot(2,24,'/tmp/t.png'); a=(np.asarray(im)/255.)**2.2; I['c']=[round(float(x),4) for x in a.reshape(-1,3).mean(0)]
    info[k]=I
if v=='deanery': # حجر الواجهة بإحداثياته
    pass
json.dump(info,open(f'out/{v}-mats.json','w')); print('MATS',len(info),sum('map' in i for i in info.values())); os.system(f'du -sh {OUTD}')
