import { useEffect, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import { Box3, BufferAttribute, Color, Group, Material, MeshStandardMaterial, Object3D, Skeleton, SkinnedMesh, Vector3 } from 'three'

export type OutfitStyle = '' | 'Peasant' | 'Ranger'
export type OutfitSelection = { upper: OutfitStyle; lower: OutfitStyle; feet: OutfitStyle; color:string }
export const emptyOutfit = (): OutfitSelection => ({upper:'', lower:'', feet:'', color:'#ffffff'})

/** Experimental: the provided outfits and body have different bind poses. */
export function Outfit({body,model,selection}:{body:Object3D;model:string;selection:OutfitSelection}) {
 const sex=model.includes('Female')?'Female':'Male'
 const paths=useMemo(()=>{
  const p:string[]=[]
  if(selection.upper)for(const part of ['Body','Arms'])p.push(`${sex}_${selection.upper}_${part}`)
  if(selection.lower)p.push(`${sex}_${selection.lower}_Legs`)
  if(selection.feet)p.push(`${sex}_${selection.feet}_${selection.feet==='Ranger'?'Feet_Boots':'Feet'}`)
  return p.map(x=>`/assets/quaternius/outfits/${x}.gltf`)
 },[sex,selection.upper,selection.lower,selection.feet])
 const empty='/assets/quaternius/outfits/empty.gltf'
 // Separate cache keys let individual parts be reused across different outfit combinations.
 const one=useGLTF(paths[0]||empty),two=useGLTF(paths[1]||empty),three=useGLTF(paths[2]||empty),four=useGLTF(paths[3]||empty)
 const sources=useMemo(()=>[one,two,three,four].filter((_,index)=>Boolean(paths[index])),[one,two,three,four,paths])
 const group=useMemo(()=>new Group(),[])
 useEffect(()=>{
  let target:SkinnedMesh|undefined
  body.traverse(object=>{const mesh=object as SkinnedMesh;if(mesh.isSkinnedMesh&&(!target||mesh.geometry.getAttribute('position').count>target.geometry.getAttribute('position').count))target=mesh})
  if(!target)return
  const targetBody:SkinnedMesh=target
  const byName=new Map(targetBody.skeleton.bones.map(bone=>[bone.name,bone]))
  const sourceMeshes:SkinnedMesh[]=[]
  for(const source of sources){let found:SkinnedMesh|undefined;source.scene.traverse(object=>{const mesh=object as SkinnedMesh;if(mesh.isSkinnedMesh&&!found)found=mesh});if(found)sourceMeshes.push(found)}
  const skeletons:Skeleton[]=[],boxes:Box3[]=[],materials:Material[]=[]
  for(const source of sourceMeshes){
   const bones=source.skeleton.bones.map(bone=>byName.get(bone.name))
   if(bones.some(bone=>!bone)){console.warn('Outfit skipped: incompatible skeleton',source.name);continue}
   const skeleton=new Skeleton(bones as Skeleton['bones'],source.skeleton.boneInverses.map(matrix=>matrix.clone()))
   const copyMaterial=(value:Material)=>{const material=value.clone();const colored=material as MeshStandardMaterial;if(colored.color)colored.color.multiply(new Color(selection.color));materials.push(material);return material};const material=Array.isArray(source.material)?source.material.map(copyMaterial):copyMaterial(source.material);const mesh=new SkinnedMesh(source.geometry,material);mesh.name=source.name;mesh.position.copy(source.position);mesh.quaternion.copy(source.quaternion);mesh.scale.copy(source.scale);mesh.bind(skeleton,source.bindMatrix);mesh.frustumCulled=false;group.add(mesh);skeletons.push(skeleton)
   if(!source.geometry.boundingBox)source.geometry.computeBoundingBox()
   if(source.geometry.boundingBox)boxes.push(source.geometry.boundingBox.clone().expandByScalar(.005))
  }
  // Hide only triangles wholly inside the selected clothing bounds. Original shared geometry is never mutated.
  const original=targetBody.geometry,geometry=original.clone(),index=original.index,position=original.getAttribute('position'),kept:number[]=[]
  const a=new Vector3(),b=new Vector3(),c=new Vector3()
  const count=index?index.count:position.count
  for(let i=0;i+2<count;i+=3){const ia=index?index.getX(i):i,ib=index?index.getX(i+1):i+1,ic=index?index.getX(i+2):i+2;a.fromBufferAttribute(position as BufferAttribute,ia);b.fromBufferAttribute(position as BufferAttribute,ib);c.fromBufferAttribute(position as BufferAttribute,ic);if(!boxes.some(box=>box.containsPoint(a)&&box.containsPoint(b)&&box.containsPoint(c)))kept.push(ia,ib,ic)}
  geometry.setIndex(kept);targetBody.geometry=geometry
  return()=>{targetBody.geometry=original;geometry.dispose();for(const child of [...group.children])group.remove(child);skeletons.forEach(skeleton=>skeleton.dispose());materials.forEach(material=>material.dispose())}
 },[body,group,sources,selection.color])
 return <primitive object={group}/>
}
