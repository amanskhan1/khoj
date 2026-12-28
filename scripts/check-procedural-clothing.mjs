import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { generateGarment } from '../src/garmentGeometry.ts'
globalThis.ProgressEvent ??= class {constructor(type,options){this.type=type;Object.assign(this,options)}}
globalThis.fetch=async input=>{const u=new URL(input instanceof Request?input.url:String(input),'http://localhost/');try{const b=await readFile('public'+decodeURIComponent(u.pathname));return new Response(b,{status:200,headers:{'Content-Length':String(b.length)}})}catch{return new Response(null,{status:404})}}
for(const sex of ['Male','Female']){
 const path=`public/assets/quaternius/fast/Superhero_${sex}_FullBody.gltf`,j=JSON.parse(await readFile(path,'utf8'));for(const m of j.materials||[]){delete m.normalTexture;delete m.occlusionTexture;delete m.emissiveTexture;if(m.pbrMetallicRoughness){delete m.pbrMetallicRoughness.baseColorTexture;delete m.pbrMetallicRoughness.metallicRoughnessTexture}}delete j.images;delete j.textures;delete j.samplers
 const scene=(await new GLTFLoader().parseAsync(JSON.stringify(j),'http://localhost/assets/quaternius/fast/')).scene;let body;scene.traverse(o=>{if(o.isSkinnedMesh&&(!body||o.geometry.attributes.position.count>body.geometry.attributes.position.count))body=o});assert(body)
 const geometry=body.geometry,original=[...geometry.index.array],names=body.skeleton.bones.map(b=>b.name)
 for(const style of ['inspector','constable','casual','checked','kurti']){
  const result=generateGarment(geometry,names,style),skin=result.geometry.getAttribute('skinIndex'),weight=result.geometry.getAttribute('skinWeight');assert(result.counts.upper>0&&result.counts.lower>0&&result.counts.feet>0);assert.equal(result.remaining.length+result.geometry.getAttribute('position').count,original.length);assert.deepEqual([...geometry.index.array],original);assert.equal(generateGarment(geometry,names,style),result)
  let maxError=0;for(let i=0;i<skin.count;i++){const sum=weight.getX(i)+weight.getY(i)+weight.getZ(i)+weight.getW(i);maxError=Math.max(maxError,Math.abs(sum-1));for(const v of [skin.getX(i),skin.getY(i),skin.getZ(i),skin.getW(i)])assert(v>=0&&v<names.length)}assert(maxError<.01,`invalid skin weights ${maxError}`)
  console.log(`${sex} ${style}: upper ${result.counts.upper}, lower ${result.counts.lower}, feet ${result.counts.feet} triangles; source unchanged; skin weights valid`)
 }
}
