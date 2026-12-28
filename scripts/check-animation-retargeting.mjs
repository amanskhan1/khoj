import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { captureRestPose, retargetClip } from '../src/retarget.ts'

globalThis.ProgressEvent ??= class ProgressEvent { constructor(type, options){this.type=type;Object.assign(this,options)} }
globalThis.fetch=async input=>{const url=new URL(input instanceof Request?input.url:String(input),'http://localhost/');try{const b=await readFile('public'+decodeURIComponent(url.pathname));return new Response(b,{status:200,headers:{'Content-Length':String(b.length)}})}catch{return new Response(null,{status:404})}}
async function body(sex){const path=`public/assets/quaternius/fast/Superhero_${sex}_FullBody.gltf`;const j=JSON.parse(await readFile(path,'utf8'));for(const m of j.materials||[]){delete m.normalTexture;delete m.occlusionTexture;delete m.emissiveTexture;if(m.pbrMetallicRoughness){delete m.pbrMetallicRoughness.baseColorTexture;delete m.pbrMetallicRoughness.metallicRoughnessTexture}}delete j.images;delete j.textures;delete j.samplers;return (await new GLTFLoader().parseAsync(JSON.stringify(j),'http://localhost/assets/quaternius/fast/')).scene}
const clips=['Idle_Loop','Walk_Loop','Jog_Fwd_Loop','Sprint_Loop','Idle_Talking_Loop','Sitting_Enter','Sitting_Idle_Loop','Sitting_Talking_Loop','Sitting_Exit','Interact']
for(const sex of ['Male','Female']){const target=captureRestPose(await body(sex));for(const name of clips){const b=await readFile(`public/assets/quaternius/clips/${name}.glb`);const gltf=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');const original=gltf.animations[0],copy=retargetClip(original,captureRestPose(gltf.scene),target);assert.equal(copy.tracks.length,original.tracks.length);assert(copy.tracks.every(t=>Array.from(t.values).every(Number.isFinite)));assert.notEqual(copy,original);console.log(`${sex} ${name}: ${copy.tracks.length} finite tracks`)}}
