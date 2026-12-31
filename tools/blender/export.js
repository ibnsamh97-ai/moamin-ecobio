const {chromium}=require('/opt/npm-tools/node_modules/playwright');const http=require('http'),fs=require('fs'),path=require('path');
const ROOT='/home/claude/moamin-ecobio';const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2'};
const EXP=fs.readFileSync('t147/package/examples/js/exporters/GLTFExporter.js','utf8');
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u==='/')u='/index.html';const f=path.join(ROOT,u);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}
 r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});if(/baked(-data)?\.js$/.test(f))return r.end('');
 if(/(campus|deanery)3d\.js$/.test(f)){let s=fs.readFileSync(f,'utf8');const n=s.length;s=s.replace(/flushBatches\(\); flushInst\(\);/,'window.__MAT=MAT;window.__SC=scene;window.__INST=INST;flushBatches(); flushInst();').replace('buildAvatar();\n','\n').replace(/buildAvatar\(\);(\s*flushB|\s*window)/,'$1');s=s.replace(/(function textTex\(w, h, draw\) \{\s*const c = document.createElement\("canvas"\); )c\.width = w; c\.height = h;/,'$1c.width = w*3; c.height = h*3;').replace('g.clearRect(0, 0, w, h); g.direction','g.setTransform(3,0,0,3,0,0); g.clearRect(0, 0, w, h); g.direction');{const F=fs.readFileSync('furn.js','utf8');const dn=/deanery/.test(f);
 if(dn){s=s.replace(/(\n  const C = \(r, h, mat[^\n]*\n)/,'$1'+F+'\n');
  s=s.replace(/function chairExec\(mat = MAT.leatherBrown, tall = 0.8\) \{/,'$& return execChair(mat, tall);').replace(/function chairGuest\([^)]*\) \{/,'$& return guestChair(mat, frame);').replace(/function sofa\(n, mat = MAT.leatherBrown, arm = null, tuft = false\) \{/,'$& return sofaNew(n, mat, arm, tuft);');
  s=s.replace(/const chest = \(\) => \[/,'const chest = () => execChair(MAT.leatherBrown, 0.86, 0.62); const chestOld = () => [');
  s=s.replace(/device\("deandesk", \[C\(0\.32[^\n]*\n/,'device("deandesk", execChair(MAT.leatherBrown, 1.0, 0.68), -3.7, y, -33.0, 0, 1);\n').replace('device(null, chest().concat([B(0.66, 0.2, 0.17, MAT.leatherBrown, 0, 1.3, -0.27)])','device(null, execChair(MAT.leatherBrown, 1.02, 0.66)');
  s=s.replace(/new THREE\.CylinderGeometry\(0\.75, 0\.75, 0\.06, 32\)/,'new THREE.CylinderGeometry(0.75, 0.75, 0.06, 64)');
 }else{s=s.replace(/(\n  const C = \(r, h, mat[^\n]*\n)/,'$1'+F+'\n');
  s=s.replace(/const sofa = \(u, v, len, f, mat\) => c\.dev\(null, \[/,'const sofa = (u, v, len, f, mat) => c.dev(null, sofaNew(Math.max(1, Math.round((len - 0.32) / 0.68)), mat, null, false), u, v, 0, f, [len / 2, 0.38]); const sofaOld = (u, v, len, f, mat) => c.dev(null, [');
  s=s.replace(/defInst\("offC", mg\(oc\), M\.officeChair\);/,'defInst("offC", mg(execChair(M.officeChair, 0.62, 0.52).map(o => { o.updateMatrix(); return o.geometry.clone().applyMatrix4(o.matrix); })), M.officeChair);');
  s=s.replace('new THREE.BoxGeometry(0.44, 0.04, 0.42).translate(0, 0.45, 0), new THREE.BoxGeometry(0.42, 0.34, 0.03).translate(0, 0.7, -0.2).rotateX(0)','RB(0.44, 0.035, 0.43, null, 0, 0.435, 0, 0.016, -0.012).geometry.clone().translate(0, 0.4525, 0), RB(0.43, 0.34, 0.03, null, 0, 0, 0, 0.014, 0.008).geometry.clone().rotateX(-0.12).translate(0, 0.72, -0.2)');
  s=s.replace('new THREE.BoxGeometry(0.3, 0.025, 0.46).translate(0.26, 0.74, 0.08)','RB(0.3, 0.025, 0.46, null, 0, 0, 0, 0.012, 0).geometry.clone().translate(0.26, 0.74, 0.08)');
 }
 for(const k of (dn?['execChair(mat, tall)','guestChair(mat, frame)','sofaNew(n, mat','= () => execChair','execChair(MAT.leatherBrown, 1.0,','1.02, 0.66']:['sofaNew(Math','mg(execChair','RB(0.44','RB(0.3, 0.025']))if(!s.includes(k))console.log('MISSING',k)}
 if(s.length===n)console.log('no patch',f);return r.end(s)}
 fs.createReadStream(f).pipe(r)});
(async()=>{await new Promise(r=>srv.listen(0,r));const port=srv.address().port;
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
for(const v of process.argv.slice(2)){const c=await b.newContext({viewport:{width:900,height:600},serviceWorkers:'block'});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>/MISSING/.test(m.text())&&console.log(m.text()));
await p.route('**/*',r=>new URL(r.request().url()).hostname==='localhost'?r.continue():r.abort());
const F=['arabic','latin'].map(x=>`@font-face{font-family:"Readex Pro";font-weight:160 700;src:url(data:font/woff2;base64,${fs.readFileSync(`fr/package/files/readex-pro-${x}-wght-normal.woff2`).toString('base64')}) format("woff2");unicode-range:${x==='arabic'?'U+0600-06FF,U+FB50-FDFF,U+FE70-FEFF':'U+0000-00FF,U+2000-206F'}}`).join('');
await p.addInitScript(F=>{const go=()=>{const s=document.createElement('style');s.textContent=F;document.documentElement.appendChild(s);['400','600','700'].forEach(w=>{document.fonts.load(w+' 20px "Readex Pro"','عمادة');document.fonts.load(w+' 20px "Readex Pro"','A')})};document.documentElement?go():addEventListener('DOMContentLoaded',go)},F);
await p.goto(`http://localhost:${port}/index.html#${v}`);await p.waitForTimeout(9000);
await p.evaluate(EXP);
const info=await p.evaluate(async()=>{const MAT=window.__MAT,sc=window.__SC;const nm=new Map();const reg=(m,k)=>{if(m&&m.isMaterial&&!nm.has(m)){nm.set(m,k)}};
 for(const k in MAT){const m=MAT[k];if(Array.isArray(m))m.forEach((x,i)=>reg(x,k+'_'+i));else reg(m,k)}
 let ex=0;const cv=new Map();const std=(m)=>{if(cv.has(m))return cv.get(m);if(!nm.has(m))nm.set(m,'x'+(ex++));const s=new THREE.MeshStandardMaterial({color:m.color?m.color.clone():0xffffff,map:m.map||null,transparent:m.transparent,opacity:m.opacity,side:m.side,alphaTest:m.alphaTest||0,roughness:.8,metalness:0,vertexColors:!!m.vertexColors});s.name=nm.get(m)+(m.isMeshBasicMaterial?'@B':'');cv.set(m,s);return s};
 const out=new THREE.Group();const keyOf=new Map();for(const k in window.__INST)keyOf.set(window.__INST[k].geo,k);
 sc.updateMatrixWorld(true);let n=0,skip=0;
 sc.traverse(o=>{if(!o.isMesh)return;const ms=Array.isArray(o.material)?o.material:[o.material];if(ms.every(m=>!m.visible))return;let vis=true,q=o,layer='';while(q){if(!q.visible&&!/^(s|c)[01]$|roof|site/.test(q.name||''))vis=false;if(/^(site|s0|c0|s1|c1|roof)$/.test(q.name))layer=q.name;q=q.parent}if(!vis){skip++;return}
  if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();if(o.geometry.boundingSphere.radius>200&&ms[0].isMeshBasicMaterial)return;
  const mat=Array.isArray(o.material)?o.material.map(std):std(o.material);const dv=(function(q){while(q){if(q.userData&&q.userData.device)return q.userData.device;q=q.parent}return ''})(o);
  const add=(M,name)=>{const m=new THREE.Mesh(o.geometry,mat);m.name=name;m.matrixAutoUpdate=false;m.matrix.copy(M);m.matrix.decompose(m.position,m.quaternion,m.scale);m.matrixAutoUpdate=true;out.add(m);n++};
  const base=(layer||'all')+'|'+(dv||'')+'|'+ms[0].uuid.slice(0,0)+nm.get(ms[0]);
  if(o.isInstancedMesh){const t=new THREE.Matrix4();for(let i=0;i<o.count;i++){o.getMatrixAt(i,t);const W=new THREE.Matrix4().multiplyMatrices(o.matrixWorld,t);if(Math.abs(W.determinant())<1e-12)continue;add(W,(layer||'all')+'|I:'+(keyOf.get(o.geometry)||'?')+'|'+nm.get(ms[0]))}}else add(o.matrixWorld,base)});
 const buf=await new Promise((ok,no)=>new THREE.GLTFExporter().parse(out,ok,no,{binary:true,onlyVisible:false,maxTextureSize:4096}));
 window.__buf=new Uint8Array(buf);const inst={};for(const k in window.__INST)inst[k]=window.__INST[k].list.length;
 const mats=[...nm].map(([m,k])=>[k,m.color?'#'+m.color.getHexString():'',m.map?((m.map.image&&m.map.image.width)+'x'+(m.map.image&&m.map.image.height)+' r'+m.map.repeat.x.toFixed(2)):'',m.opacity,cv.has(m)?1:0]);
 return{n,skip,len:window.__buf.length,mats,inst}});
 const parts=[];for(let o=0;o<info.len;o+=8e6){parts.push(Buffer.from(await p.evaluate(o=>{const a=window.__buf.subarray(o,o+8e6);let s='';for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode.apply(null,a.subarray(i,i+32768));return btoa(s)},o),'base64'))}
 fs.writeFileSync(`glb/${v}.glb`,Buffer.concat(parts));fs.writeFileSync(`glb/${v}.json`,JSON.stringify(info));console.log(v,info.n,'skip',info.skip,(info.len/1e6).toFixed(1)+'MB','mats',info.mats.filter(m=>m[4]).length);await c.close()}
await b.close();process.exit(0)})();
