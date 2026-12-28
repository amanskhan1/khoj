/** Character identity is stable independently of the visual model. */
export type CharacterId = 'P01'|'P02'|'C01'|'C02'|'C03'
export type ModelQuality = 'low'|'medium'|'high'
export type GarmentStyle = 'inspector'|'constable'|'casual'|'checked'|'kurti'
export type CharacterConfig = {id:CharacterId;displayName:string;role:string;modelProfile:string;models:Record<ModelQuality,string|null>;outfit:GarmentStyle;animationProfile:string;physicsProfile:string;heightMeters:number}
export const models:Record<string,{file:string;scale:number;groundOffset:number;profile:string}>={
 'quaternius-male':{file:'Superhero_Male_FullBody.gltf',scale:1,groundOffset:0,profile:'khoj-humanoid-v1'},
 'quaternius-female':{file:'Superhero_Female_FullBody.gltf',scale:1,groundOffset:0,profile:'khoj-humanoid-v1'},
}
const variant=(id:string):Record<ModelQuality,string|null>=>({low:id,medium:null,high:null})
export const characters:CharacterConfig[]=[
 {id:'P01',displayName:'Inspector Vikram Singh',role:'Inspector',modelProfile:'khoj-humanoid-v1',models:variant('quaternius-male'),outfit:'inspector',animationProfile:'humanoid-standard',physicsProfile:'adult-humanoid',heightMeters:1.81},
 {id:'P02',displayName:'Constable Ramesh Kumar',role:'Constable',modelProfile:'khoj-humanoid-v1',models:variant('quaternius-male'),outfit:'constable',animationProfile:'humanoid-standard',physicsProfile:'adult-humanoid',heightMeters:1.81},
 {id:'C01',displayName:'Amit Sharma',role:'Young Man',modelProfile:'khoj-humanoid-v1',models:variant('quaternius-male'),outfit:'casual',animationProfile:'humanoid-standard',physicsProfile:'adult-humanoid',heightMeters:1.81},
 {id:'C02',displayName:'Rajesh Verma',role:'Shopkeeper',modelProfile:'khoj-humanoid-v1',models:variant('quaternius-male'),outfit:'checked',animationProfile:'humanoid-standard',physicsProfile:'adult-humanoid',heightMeters:1.81},
 {id:'C03',displayName:'Neha Gupta',role:'Female Witness',modelProfile:'khoj-humanoid-v1',models:variant('quaternius-female'),outfit:'kurti',animationProfile:'humanoid-standard',physicsProfile:'adult-humanoid',heightMeters:1.77},
]
export const semanticClips={idle:'Idle_Loop',walk:'Walk_Loop',jog:'Jog_Fwd_Loop',run:'Sprint_Loop',talk:'Idle_Talking_Loop',sit:'Sitting_Idle_Loop',sitDown:'Sitting_Enter',stand:'Sitting_Exit',interact:'Interact'} as const
export function resolveModel(character:CharacterConfig,quality:ModelQuality='low'){
 const order:ModelQuality[]=quality==='high'?['high','medium','low']:quality==='medium'?['medium','low']:['low']
 for(const level of order){const id=character.models[level];if(id&&models[id])return {id,quality:level,...models[id]}}
 throw new Error(`No registered model for ${character.id}`)
}
/** Stable appearance choice; seed and character identity are independent of mesh or UI state. */
export function seededAppearance(seed:string,id:CharacterId):GarmentStyle {
 let value=2166136261
 for(const char of `${seed}:${id}`){value^=char.charCodeAt(0);value=Math.imul(value,16777619)}
 const options:GarmentStyle[]=id.startsWith('P')?['inspector','constable']:id==='C03'?['kurti','casual','checked']:['casual','checked']
 return options[(value>>>0)%options.length]
}

export function isAppearanceCompatible(id:CharacterId,style:GarmentStyle):boolean {
 if(id.startsWith('P'))return style==='inspector'||style==='constable'
 if(id==='C03')return style==='kurti'||style==='casual'||style==='checked'
 return style==='casual'||style==='checked'
}
