import type { CharacterId } from './character-registry'
export type InteractionRequested={type:'INTERACTION_REQUESTED';actorId:CharacterId;targetId:CharacterId}
export function nearestNpc(position:{x:number;z:number},count:number,range=2.2,positions?:ReadonlyArray<{x:number;z:number}>):number|null {
 let nearest:number|null=null,best=range*range
 for(let index=1;index<count;index++){const x=positions?.[index]?.x??(-5+(index-1)*3.2),z=positions?.[index]?.z??-5,dx=position.x-x,dz=position.z-z,distance=dx*dx+dz*dz;if(distance<best){best=distance;nearest=index}}
 return nearest
}
export function interactionEvent(targetId:CharacterId):InteractionRequested{return {type:'INTERACTION_REQUESTED',actorId:'P01',targetId}}
