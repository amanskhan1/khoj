// Structural checks for locally supplied models; visual fit and animation still require browser testing.
import { readFile } from 'node:fs/promises'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { Skeleton, SkinnedMesh } from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import assert from 'node:assert/strict'

globalThis.ProgressEvent ??= class ProgressEvent { constructor(type, options){this.type=type;Object.assign(this,options)} }
globalThis.fetch = async input => {
  const url = new URL(input instanceof Request ? input.url : String(input), 'http://localhost/')
  const file = `public${decodeURIComponent(url.pathname)}`
  try {const bytes = await readFile(file);return new Response(bytes,{status:200,headers:{'Content-Length':String(bytes.length)}})}
  catch {return new Response(null,{status:404})}
}
async function readModel(path){
 const j=JSON.parse(await readFile(`public${path}`,'utf8'))
 for(const m of j.materials||[]){delete m.normalTexture;delete m.occlusionTexture;delete m.emissiveTexture;if(m.pbrMetallicRoughness){delete m.pbrMetallicRoughness.baseColorTexture;delete m.pbrMetallicRoughness.metallicRoughnessTexture}}
 delete j.images;delete j.textures;delete j.samplers
 const base=path.slice(0,path.lastIndexOf('/')+1)
 return (await new GLTFLoader().parseAsync(JSON.stringify(j),'http://localhost'+base)).scene
}
function skin(scene){let result;scene.traverse(o=>{if(o.isSkinnedMesh&&(!result||o.geometry.attributes.position.count>result.geometry.attributes.position.count))result=o});assert(result);return result}
for(const sex of ['Male','Female']){
 const body=clone(await readModel(`/assets/quaternius/fast/Superhero_${sex}_FullBody.gltf`));const target=skin(body);body.updateMatrixWorld(true);const targetBones=new Map(target.skeleton.bones.map(b=>[b.name,b]));
 for(const style of ['Peasant','Ranger'])for(const part of ['Body','Arms','Legs',style==='Ranger'?'Feet_Boots':'Feet']){
  const clothing=skin(await readModel(`/assets/quaternius/outfits/${sex}_${style}_${part}.gltf`));
  const bones=clothing.skeleton.bones.map(b=>targetBones.get(b.name));assert(bones.every(Boolean),`${sex} ${style} ${part}: missing bone`)
  const skeleton=new Skeleton(bones,clothing.skeleton.boneInverses.map(m=>m.clone()));const mesh=new SkinnedMesh(clothing.geometry,clothing.material);mesh.bind(skeleton,clothing.bindMatrix);body.add(mesh);body.updateMatrixWorld(true);skeleton.update();assert([...skeleton.boneMatrices].every(Number.isFinite),'non-finite bone matrix');assert(skeleton.bones.every(b=>targetBones.get(b.name)===b),'bones not shared');body.remove(mesh);skeleton.dispose();
  console.log(`${sex} ${style} ${part}: ${bones.length} mapped bones, finite skin matrices`)
 }
}
