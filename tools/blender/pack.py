import json,os,sys
from PIL import Image
O='/home/claude/moamin-ecobio/assets/real'; os.makedirs(O,exist_ok=True)
S={'yard':'الساحة','out':'أمام الباب','street':'الواجهة','lobby':'المدخل','c0':'الممر الأرضي','c1':'ممر الطابق الأول','g-lobby':'المدخل','g-cor':'الممر الأرضي','u-cor':'ممر الطابق الأول','u-hall':'بهو الإدارية والمالية','u-sec':'استقبال العميد','u-dean':'مكتب العميد','u-council':'مجلس الكلية','g-reg':'التسجيل','g-003':'الدراسات العليا','u-acc':'الحسابات','u-media':'الإعلام','u-17':'رئاسة القسم','g-c4':'المرحلة الرابعة','g-maj':'الماجستير','u-grad':'مختبر الدراسات العليا','u-phd':'مختبر الدكتوراه','g-env':'البيئة والتلوث','g-phy':'فسلجة الحيوان','g-nab':'النبات','g-laf':'اللافقريات'}
OUT={'campus':{'yard':'الساحة أمام القسم','out':'أمام باب القسم'},'deanery':{'street':'واجهة العمادة','out':'الممر المسقّف أمام باب العمادة'}}
TO={'campus':{'yard':['out'],'out':['yard','lobby'],'lobby':['out','c0','c1'],'c0':['lobby','g-env','g-phy','g-laf','g-nab','g-c4','g-maj'],'c1':['lobby','u-grad','u-phd','u-17'],'g-env':['c0','g-phy'],'g-phy':['c0','g-env'],'g-nab':['c0','g-laf'],'g-laf':['c0','g-nab'],'g-c4':['c0','lobby'],'g-maj':['c0'],'u-grad':['c1','u-phd'],'u-phd':['c1','u-grad'],'u-17':['c1']},
'deanery':{'street':['out'],'out':['street','g-lobby'],'g-lobby':['out','g-cor','u-hall'],'g-cor':['g-lobby','g-003','g-reg'],'g-003':['g-cor'],'g-reg':['g-cor'],'u-hall':['g-lobby','u-cor'],'u-cor':['u-hall','u-acc','u-media','u-sec','u-council'],'u-sec':['u-cor','u-dean'],'u-dean':['u-sec'],'u-council':['u-cor'],'u-acc':['u-cor'],'u-media':['u-cor']}}
FALL={'deanery':{'u-hall':['u-dean','u-council'],'u-cor':['u-dean']}}
DIR={'campus':{'lobby':{'c1':45},'c1':{'lobby':0}},'deanery':{'g-lobby':{'u-hall':330},'u-hall':{'g-lobby':340}}}
NOTE={'campus':'الصور مرندرة ببرنامج Blender من نموذج القسم المبني على مخططيه المعلّقين وصوره. الخامات والنباتات والمباني البعيدة تقريبية.','deanery':'الصور مرندرة ببرنامج Blender من نموذج مبني على فيديوهات العمادة وصورها. لا يوجد مخطط هندسي، لذا الأبعاد تقديرية، والخامات والنباتات تقريبية.'}
A={'campus':{'lobby':90,'c0':0,'g-env':30},'deanery':{'g-lobby':95,'u-dean':90,'g-cor':90,'u-council':90}}
FN={0:'الطابق الأرضي',1:'الطابق الأول'}; T={'campus':'قسم علوم الحياة','deanery':'عمادة الكلية'}
D={}; q=lambda src,dst,k,w=None:(lambda im:(im.resize((w,round(im.height*w/im.width)),Image.LANCZOS) if w and w!=im.width else im).save(f'{O}/{dst}',quality=k,method=6) if not os.path.exists(f'{O}/{dst}') or os.path.getmtime(src)>os.path.getmtime(f'{O}/{dst}') else None)(Image.open(src))
for v in('campus','deanery'):
    P=json.load(open(f'out/{v}-pts.json')); have=[k for k in P if os.path.exists(f'out/p3072-{v}-{k}.jpg')]; pts=[]
    for k in have:
        q(f'out/p3072-{v}-{k}.jpg',f'{v}-{k}.webp',80); p=P[k]; o=k in OUT[v]; to=[t for t in TO[v].get(k,[])+FALL.get(v,{}).get(k,[]) if t in have]
        e={'id':k,'x':p['x'],'y':p['y'],'a':A[v].get(k,p['a']),'lvl':p['lvl'],'name':OUT[v].get(k) or p['name'],'short':S[k],'img':f'{v}-{k}.webp','to':list(dict.fromkeys(to))}
        if o: e['out']=True
        if k in DIR[v]: e['dir']=DIR[v][k]
        pts.append(e)
    fl=[]
    for l in(0,1):
        f=f'out/cut-{v}-{l}.jpg'; im=Image.open(f); q(f,f'{v}-floor{l}.webp',82); fl.append({'name':FN[l],'img':f'{v}-floor{l}.webp','w':im.width,'h':im.height,'alt':f'{FN[l]} في {T[v]} من الأعلى والسقف مرفوع','rooms':[{'id':r['id'],'short':S.get(r['id'],r['short']),'p':r['p']} for r in json.load(open(f'out/cut-{v}-{l}.json')) if r['id'] in have]})
    pts.sort(key=lambda e:list(TO[v]).index(e['id'])); D[v]={'note':NOTE[v],'floors':fl,'points':pts}; print(v,have)
for n in('wall','bench','front','left','right','floor','env'):
    if os.path.exists(f'out/lab-{n}.jpg'): q(f'out/lab-{n}.jpg' if n=='env' else f'out/labg-{n}.png',f'lab-{n}.webp',84)
open('/home/claude/moamin-ecobio/js/real-data.js','w').write('/* مولّد من مشهد Blender: نقاط الوقوف وحدود الغرف على صور الطوابق. لا يُعدَّل يدوياً */\nwindow.ECO.REAL = '+json.dumps(D,ensure_ascii=False,separators=(',',':'))+';\n')
os.system(f'du -sh {O}')
