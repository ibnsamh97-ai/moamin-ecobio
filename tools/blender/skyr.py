import sys; from kit import *
for v,a in(('campus',(33,222)),('deanery',(36,205))):
    bpy.ops.wm.read_factory_settings(use_empty=True); sky(a[0],a[1],.085); setup(16,2); s=bpy.context.scene; s.render.film_transparent=False
    pano(f'out/{v}-sky.png',0,0,1,2048,12,.2)
    from PIL import Image; im=Image.open(f'out/{v}-sky.png'); print(im.size); im.save(f'../moamin-ecobio/assets/real/{v}-sky.webp',quality=84)
