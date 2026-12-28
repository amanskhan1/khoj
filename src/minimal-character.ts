import { AmbientLight, BoxGeometry, Color, DirectionalLight, LoadingManager, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, Scene, SkinnedMesh, WebGLRenderer } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { checkpoint, diagnostic, priorDiagnostics } from './loading-diagnostics'

const previous=priorDiagnostics()
const tests:Record<string,{label:string;file?:string;simple?:boolean}>={cube:{label:'1. Basic Three.js cube'},male:{label:'2. Male geometry only',file:'Superhero_Male_Geometry.gltf',simple:true},female:{label:'3. Female geometry only',file:'Superhero_Female_Geometry.gltf',simple:true},maleTexture:{label:'4. Male with textures',file:'Superhero_Male_FullBody.gltf'},femaleTexture:{label:'5. Female with textures',file:'Superhero_Female_FullBody.gltf'}}
const current=new URLSearchParams(location.search).get('test')||'cube'
const test=tests[current]||tests.cube
const root=document.getElementById('root')!
root.innerHTML=`<main style="font:14px system-ui;color:#dcebea;background:#111b1c;min-height:100vh;padding:16px;box-sizing:border-box"><h1>KHOJ — Minimal character test</h1><p>Each test reloads independently. Keep this tab in the foreground. These checkpoints persist after reload when browser storage is available.</p><label>Test <select id="test">${Object.entries(tests).map(([k,v])=>`<option value="${k}" ${k===current?'selected':''}>${v.label}</option>`).join('')}</select></label> <button id="run">Run selected test</button> <a style="color:#9bdbeb" href="/">Playground</a><div style="display:flex;gap:16px;flex-wrap:wrap;margin-top:12px"><div id="view" style="width:min(700px,100%);height:520px;background:#adbdbd"></div><div style="flex:1;min-width:300px"><h2>Loading diagnostics</h2><pre id="status" style="white-space:pre-wrap;overflow-wrap:anywhere"></pre><p>A timeout cannot fire while the main thread is blocked. Reload to inspect the previous saved checkpoints.</p><h3>Current checkpoints</h3><textarea id="log" readonly style="width:100%;height:240px"></textarea><h3>Previous saved checkpoints</h3><textarea id="previous" readonly style="width:100%;height:200px"></textarea></div></div></main>`
const view=document.getElementById('view')!,status=document.getElementById('status')!,log=document.getElementById('log') as HTMLTextAreaElement
;(document.getElementById('previous') as HTMLTextAreaElement).value=previous
;(document.getElementById('run') as HTMLButtonElement).onclick=()=>{const value=(document.getElementById('test') as HTMLSelectElement).value;location.href=`/?minimal-character=1&test=${encodeURIComponent(value)}`}
let lastBeat=performance.now(),finished=false,frame=0
function update(){const requests=diagnostic.requests;status.textContent=`Current operation: ${diagnostic.current}\nCurrent asset: ${diagnostic.asset||'none'}\nElapsed: ${((performance.now()-diagnostic.start)/1000).toFixed(1)} s\nCompleted requests: ${requests.filter(r=>r.state==='complete'||r.state==='buffer loaded').length}\nPending requests: ${requests.filter(r=>r.state==='pending'||r.state==='response received').map(r=>r.url+' ('+r.state+')').join(', ')||'none'}\nFailed requests: ${requests.filter(r=>r.state==='failed').map(r=>r.url+' '+r.error).join(', ')||'none'}\nModel loads: ${diagnostic.modelLoads}\nComponent mounts: ${diagnostic.mounts} (no React components in this test)\nSkeleton clones: ${diagnostic.clones}\nLast checkpoint: ${diagnostic.last}\nLargest heartbeat delay: ${diagnostic.maxDelayMs.toFixed(0)} ms\nFirst successful frame: ${frame?'yes':'not yet'}`;log.value=JSON.stringify({test:current,...diagnostic},null,2)}
window.addEventListener('khoj-diagnostic',update)
window.setInterval(()=>{const now=performance.now();diagnostic.maxDelayMs=Math.max(diagnostic.maxDelayMs,now-lastBeat-1000);lastBeat=now;update()},1000)
const timeout=window.setTimeout(()=>{if(!finished)checkpoint('Loading timeout: operation still pending after 30 seconds',{requests:diagnostic.requests})},30000)
async function run(){
 try{
  checkpoint('Renderer initialization started');const renderer=new WebGLRenderer({antialias:false});renderer.setPixelRatio(1);renderer.setSize(view.clientWidth,view.clientHeight);view.appendChild(renderer.domElement);renderer.setClearColor(new Color('#c6d2d2'));checkpoint('Renderer initialized')
  const scene=new Scene(),camera=new PerspectiveCamera(50,view.clientWidth/view.clientHeight,.1,100);camera.position.set(0,1.1,4);camera.lookAt(0,1,0);scene.add(new AmbientLight(0xffffff,1.2));const light=new DirectionalLight(0xffffff,1.5);light.position.set(4,9,5);scene.add(light)
  function render(){try{renderer.render(scene,camera);if(!frame){frame=1;checkpoint('First successful rendered frame')}requestAnimationFrame(render)}catch(error){checkpoint('Render failed',{error:String(error)})}}
  requestAnimationFrame(render)
  if(!test.file){scene.add(new Mesh(new BoxGeometry(1,1,1),new MeshStandardMaterial({color:0xb38665})));checkpoint('Cube attached');finished=true;clearTimeout(timeout);return}
  const url=`/assets/quaternius/fast/${test.file}`,manager=new LoadingManager()
  manager.onStart=(url,loaded,total)=>checkpoint('Loading manager item started',{url,loaded,total})
  manager.onProgress=(url,loaded,total)=>{const record=[...diagnostic.requests].reverse().find(r=>new URL(r.url,location.href).href===new URL(url,location.href).href);if(record&&record.state!=='failed')record.state='complete';checkpoint('Loading manager item completed',{url,loaded,total})}
  manager.onError=url=>checkpoint('Loading manager item failed',{url})
  const loader=new GLTFLoader(manager);diagnostic.modelLoads++
  const response=await fetch(url);if(!response.ok)throw Error(`HTTP ${response.status} for ${url}`);const data=await response.arrayBuffer()
  checkpoint('GLTF parsing started',{url,bytes:data.byteLength});await new Promise<void>(r=>setTimeout(r,500))
  const parseStart=performance.now();const gltf=await loader.parseAsync(data,'/assets/quaternius/fast/');checkpoint('GLTF parsing completed',{durationMs:Math.round(performance.now()-parseStart)})
  checkpoint('Geometry and skeleton inspection started');const processing=performance.now();let meshes=0,skinned=0,bones=0;gltf.scene.traverse(object=>{if((object as Mesh).isMesh)meshes++;const skin=object as SkinnedMesh;if(skin.isSkinnedMesh){skinned++;bones+=skin.skeleton.bones.length}});checkpoint('Geometry and skeleton inspection completed',{durationMs:Math.round(performance.now()-processing),meshes,skinnedMeshes:skinned,bonesAcrossSkins:bones})
  checkpoint('Material initialization started',{simple:!!test.simple});const materialStart=performance.now();if(test.simple){const material=new MeshBasicMaterial({color:0xc4a18d});gltf.scene.traverse(object=>{const mesh=object as Mesh;if(mesh.isMesh)mesh.material=material})}checkpoint('Material initialization completed',{durationMs:Math.round(performance.now()-materialStart)})
  checkpoint('Scene attachment started');scene.add(gltf.scene);checkpoint('Scene attachment completed');checkpoint('First character render started');await new Promise<void>(resolve=>requestAnimationFrame(()=>{renderer.render(scene,camera);checkpoint('First character render completed');resolve()}));finished=true;clearTimeout(timeout);checkpoint('Test complete')
 }catch(error){clearTimeout(timeout);checkpoint('Test failed',{error:String(error),stack:error instanceof Error?error.stack:undefined});status.textContent+='\nTEST FAILED: '+String(error)}
}
void run()
