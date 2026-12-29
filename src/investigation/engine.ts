import type {Action,CaseDefinition,CaseResult,Deduction,InvestigationEvent,Outcome,PointsBreakdown,Report,Rule,State} from './types.ts'

/**
 * Effort-based points formula out of 500 (strictly capped at 499 — nobody can ever earn full 500!).
 * Rewards thorough evidence gathering, deductions, interrogation depth, and speed while penalizing hints & wrong attempts.
 */
export function calculateCasePoints(
 s:State,
 c:CaseDefinition,
 nowMs:number=Date.now(),
):{points:number;maxPoints:500;elapsedSec:number;breakdown:PointsBreakdown}{
 const startedMs=Date.parse(s.startedAt)
 const elapsedSec=Number.isFinite(startedMs)?Math.max(1,Math.round((nowMs-startedMs)/1000)):300
 const base=240
 const timeBonus=Math.round(95*Math.exp(-elapsedSec/900))
 const evidenceBonus=Math.round(75*Math.min(1,s.evidence.length/Math.max(1,c.evidence.length)))
 const deductionBonus=Math.round(55*Math.min(1,s.deductions.length/Math.max(1,c.deductions.length)))
 const dialogueBonus=Math.min(30,s.dialogue.length*3)
 const hintPenalty=s.hints*18
 const attemptPenalty=Math.max(0,s.attempts)*20
 const raw=base+timeBonus+evidenceBonus+deductionBonus+dialogueBonus-hintPenalty-attemptPenalty
 const points=Math.max(50,Math.min(499,raw))
 return {
  points,
  maxPoints:500,
  elapsedSec,
  breakdown:{base,timeBonus,evidenceBonus,deductionBonus,dialogueBonus,hintPenalty,attemptPenalty},
 }
}

export interface CaseProvider { get(id:string):CaseDefinition|undefined }
export class LocalCaseProvider implements CaseProvider { private cases:CaseDefinition[]; constructor(cases:CaseDefinition[]){this.cases=cases} get(id:string){return this.cases.find(c=>c.id===id)} }
/** Fetches and caches validated CaseDefinition JSON from a backend/admin-panel API. */
export class ApiCaseProvider implements CaseProvider {
 private cache = new Map<string, CaseDefinition>()
 private baseUrl: string
 constructor(baseUrl: string){this.baseUrl=baseUrl.replace(/\/+$/,'')}
 async preload(id:string):Promise<CaseDefinition>{
  const res=await fetch(`${this.baseUrl}/cases/${encodeURIComponent(id)}`)
  if(!res.ok)throw new Error(`Failed to fetch case ${id}: HTTP ${res.status}`)
  const data=await res.json() as CaseDefinition
  const errs=validateCase(data)
  if(errs.length)throw new Error(`Invalid case JSON from API: ${errs.join('; ')}`)
  this.cache.set(data.id,data)
  return data
 }
 get(id:string){return this.cache.get(id)}
}
export function validateCase(c:CaseDefinition):string[]{
 const errors:string[]=[],unique=(values:string[],kind:string)=>{if(new Set(values).size!==values.length)errors.push(`Duplicate ${kind} ID`)}
 unique(c.persons.map(x=>x.id),'character');unique(c.evidence.map(x=>x.id),'evidence');unique(c.locations.map(x=>x.id),'location');unique(c.deductions.map(x=>x.id),'deduction')
 const people=new Set(c.persons.map(x=>x.id)),evidence=new Set(c.evidence.map(x=>x.id)),locations=new Set(c.locations.map(x=>x.id)),deductions=new Set(c.deductions.map(x=>x.id))
 if(!people.has(c.truth.culprit)||!people.has(c.truth.victim))errors.push('Unknown culprit or victim')
 if(c.mandatoryFacts.length<4)errors.push('Missing mandatory facts')
 for(const e of c.evidence){if(!locations.has(e.location))errors.push(`Unknown location: ${e.id}`);for(const p of e.characters)if(!people.has(p))errors.push(`Unknown character: ${p}`)}
 for(const p of c.persons){unique(p.questions.map(q=>q.id),`question in ${p.id}`);for(const q of p.questions){if(q.evidence&&!evidence.has(q.evidence))errors.push(`Unknown question evidence: ${q.evidence}`);if(q.revealPeople)for(const rp of q.revealPeople)if(!people.has(rp))errors.push(`Unknown revealPeople target: ${rp}`)}}
 for(const r of c.records)if(!locations.has(r.location)||(r.evidence&&!evidence.has(r.evidence)))errors.push(`Invalid record: ${r.id}`)
 for(const d of c.deductions)for(const id of [...d.evidence,...(d.alternatives||[]).flat()])if(!evidence.has(id))errors.push(`Unknown deduction evidence: ${id}`)
 const check=(rule:Rule,path:Set<string>)=>{if('evidence'in rule&&!evidence.has(rule.evidence))errors.push(`Unknown evidence rule: ${rule.evidence}`);if('deduction'in rule){if(!deductions.has(rule.deduction))errors.push(`Unknown deduction rule: ${rule.deduction}`);else if(path.has(rule.deduction))errors.push(`Cyclic deduction: ${rule.deduction}`);else{const next=new Set(path);next.add(rule.deduction);check(c.deductions.find(d=>d.id===rule.deduction)!.requires,next)}}if('presented'in rule&&(!people.has(rule.presented.character)||!evidence.has(rule.presented.evidence)))errors.push('Invalid presentation rule');if('visited'in rule&&!locations.has(rule.visited))errors.push('Unknown location rule');if('independent'in rule&&(rule.independent.min<1||rule.independent.min>rule.independent.evidence.length||rule.independent.evidence.some(id=>!evidence.has(id))))errors.push('Invalid independent sources rule');if('allOf'in rule)rule.allOf.forEach(x=>check(x,path));if('anyOf'in rule)rule.anyOf.forEach(x=>check(x,path));if('not'in rule)check(rule.not,path)}
 c.deductions.forEach(d=>check(d.requires,new Set([d.id])));[...c.proofs,...c.confrontations].forEach(r=>check(r,new Set()))
 c.persons.forEach(p=>{
  p.questions.forEach(q=>{if(q.requires)check(q.requires,new Set());if(q.showWhen)check(q.showWhen,new Set());q.alternate?.forEach(a=>check(a.requires,new Set()))})
  p.guardedFacts?.forEach(gf=>{if(gf.when)check(gf.when,new Set())})
 })
 c.records.forEach(r=>{if(r.requires)check(r.requires,new Set());if(r.showWhen)check(r.showWhen,new Set())})
 if(c.mechanics.inspectRequires)check(c.mechanics.inspectRequires,new Set())
 if(c.worldObjects){
  unique(c.worldObjects.map(o=>o.id),'worldObject')
  for(const o of c.worldObjects){
   if(!o.position.every(Number.isFinite))errors.push(`Invalid worldObject coordinates: ${o.id}`)
   if(o.revealsEvidence&&!evidence.has(o.revealsEvidence))errors.push(`Unknown worldObject evidence: ${o.revealsEvidence}`)
   if(o.modelUrl&&!/^https:\/\//i.test(o.modelUrl)&&!o.modelUrl.startsWith('/'))errors.push(`Untrusted worldObject modelUrl: ${o.id}`)
  }
 }
 if(c.briefing){
  unique(c.briefing.map(b=>b.id),'briefing')
  c.briefing.forEach(b=>{if(b.when)check(b.when,new Set())})
 }
 if(c.tours){
  unique(c.tours.map(t=>t.id),'tour')
  for(const t of c.tours){
   if(!people.has(t.guide))errors.push(`Unknown tour guide: ${t.guide}`)
   if(t.showWhen)check(t.showWhen,new Set())
   if(!t.stops.length)errors.push(`Tour has no stops: ${t.id}`)
   for(const st of t.stops){
    if(!st.position.every(Number.isFinite))errors.push(`Invalid tour stop coords: ${t.id}`)
    if(st.requestRecord&&!c.records.some(r=>r.id===st.requestRecord))errors.push(`Unknown tour requestRecord: ${st.requestRecord}`)
    if(st.askQuestion){const tp=c.persons.find(p=>p.id===st.askQuestion!.character);if(!tp||!tp.questions.some(q=>q.id===st.askQuestion!.question))errors.push(`Unknown tour askQuestion: ${st.askQuestion.character}.${st.askQuestion.question}`)}
   }
  }
 }
 if(c.intro){
  if(!['walk_in','station_call','direct_call','constable_brief'].includes(c.intro.style))errors.push(`Invalid intro.style: ${String(c.intro.style)}`)
  for(const key of ['callerLabel','complainantLine','rameshLine','inspectorLine','briefLine'] as const){
   const val=c.intro[key]
   if(val!==undefined&&typeof val!=='string')errors.push(`Invalid intro.${key}: must be a string`)
  }
  if(c.intro.complainantAtStationAfterIntro!==undefined&&typeof c.intro.complainantAtStationAfterIntro!=='boolean')errors.push('Invalid intro.complainantAtStationAfterIntro: must be boolean')
 }
 for(const id of [c.mechanics.invoiceEvidence,c.mechanics.verifiedEvidence,c.mechanics.recoveryEvidence,c.mechanics.photoEvidence,c.mechanics.cctvEvidence,c.mechanics.confessionEvidence])if(!evidence.has(id))errors.push(`Missing required evidence: ${id}`)
 return [...new Set(errors)]
}
export function newState(c:CaseDefinition):State {return {schemaVersion:1,caseId:c.id,caseVersion:c.version,investigationId:globalThis.crypto?.randomUUID?.()??`${Date.now()}-${Math.random()}`,startedAt:new Date().toISOString(),status:'ACTIVE',location:'station',visited:['station'],evidence:[],observations:[],deductions:[],presented:{},dialogue:[],events:[],commands:[],notes:[],hints:0,attempts:0,reportAttempts:[]}}
function evaluate(rule:Rule,s:State,c:CaseDefinition):boolean{
 if('allOf'in rule)return rule.allOf.every(r=>evaluate(r,s,c));if('anyOf'in rule)return rule.anyOf.some(r=>evaluate(r,s,c));if('not'in rule)return !evaluate(rule.not,s,c)
 if('independent'in rule){const sources=rule.independent.evidence.filter(id=>s.evidence.includes(id)).map(id=>c.evidence.find(e=>e.id===id)?.source).filter(Boolean);return new Set(sources).size>=rule.independent.min}if('evidence'in rule)return s.evidence.includes(rule.evidence);if('deduction'in rule)return s.deductions.includes(rule.deduction);if('observation'in rule)return s.observations.includes(rule.observation);if('visited'in rule)return s.visited.includes(rule.visited);return (s.presented[rule.presented.character]||[]).includes(rule.presented.evidence)
}
const ok=(message:string,code?:string):Outcome=>({ok:true,message,code}),fail=(message:string,code?:string):Outcome=>({ok:false,message,code})
export class InvestigationEngine {
 private def:CaseDefinition; private state:State; private listeners=new Set<(event:InvestigationEvent)=>void>()
 constructor(provider:CaseProvider,id:string,saved?:State){const loaded=provider.get(id);if(!loaded)throw new Error('Case not found');const c=structuredClone(loaded);const errors=validateCase(c);if(errors.length)throw new Error(errors.join('; '));this.def=c;this.state=saved?structuredClone(saved):newState(c);if(this.state.schemaVersion!==1||this.state.caseId!==id||this.state.caseVersion!==c.version||!Array.isArray(this.state.evidence)||!Array.isArray(this.state.events)||!Array.isArray(this.state.dialogue)||!Array.isArray(this.state.deductions)||!Array.isArray(this.state.commands)||!Array.isArray(this.state.notes)||!this.state.presented||!Array.isArray(this.state.observations)||!Array.isArray(this.state.visited)||!['ACTIVE','SOLVED','FAILED'].includes(this.state.status))throw new Error('Save is damaged or incompatible');
  this.state.reportAttempts??=[];
  const invalid=(message:string):never=>{throw new Error(`Save is damaged or incompatible: ${message}`)}
  if(typeof this.state.investigationId!=='string'||typeof this.state.startedAt!=='string'||!Number.isFinite(this.state.hints)||!Number.isFinite(this.state.attempts))invalid('invalid metadata')
  if(!this.state.evidence.every(id=>typeof id==='string'&&c.evidence.some(e=>e.id===id))||new Set(this.state.evidence).size!==this.state.evidence.length)invalid('invalid evidence')
  if(!this.state.deductions.every(id=>typeof id==='string'&&c.deductions.some(d=>d.id===id))||!this.state.visited.every(id=>c.locations.some(l=>l.id===id))||!c.locations.some(l=>l.id===this.state.location))invalid('invalid progress')
  if(!this.state.dialogue.every(d=>d&&typeof d.answer==='string'&&typeof d.question==='string'&&c.persons.some(p=>p.id===d.character))||!this.state.notes.every(n=>n&&typeof n.id==='string'&&typeof n.text==='string'))invalid('invalid history')
  if(!Object.entries(this.state.presented).every(([id,list])=>c.persons.some(p=>p.id===id)&&Array.isArray(list)&&list.every(item=>this.state.evidence.includes(item))))invalid('invalid presentations')
  if(!Array.isArray(this.state.reportAttempts)||!this.state.reportAttempts.every(a=>a&&typeof a.suspect==='string'&&Array.isArray(a.evidence)&&Array.isArray(a.deductions)&&typeof a.result==='string'&&typeof a.at==='string'))invalid('invalid report history')
  if(!this.state.commands.every(command=>command&&typeof command.id==='string'&&typeof command.target==='string'&&['QUEUED','IN_PROGRESS','COMPLETED'].includes(command.status)))invalid('invalid commands')
  if(this.state.status!=='ACTIVE'&&(!this.state.result||this.state.result.status!==this.state.status))invalid('missing case result')
 }
 snapshot():State{return structuredClone(this.state)}
 subscribe(listener:(event:InvestigationEvent)=>void){this.listeners.add(listener);return()=>this.listeners.delete(listener)}
 private computeKnownPeople():string[]{
  const c=this.def,s=this.state,known=new Set<string>()
  if(c.truth.victim)known.add(c.truth.victim)
  for(const p of c.persons)if(p.startsKnown)known.add(p.id)
  for(const d of s.dialogue)known.add(d.character)
  for(const eId of s.evidence){const ev=c.evidence.find(x=>x.id===eId);ev?.characters.forEach(id=>known.add(id))}
  for(const obs of s.observations)if(obs.startsWith('known:')){const id=obs.slice(6);if(c.persons.some(p=>p.id===id))known.add(id)}
  for(const id of Object.keys(s.presented))known.add(id)
  for(const cmd of s.commands){if(cmd.id.startsWith('bring:')||cmd.id.startsWith('inspect:'))known.add(cmd.target)}
  return [...known]
 }
 publicView(){const c=this.def,s=this.state,m=c.mechanics;const knownPeople=this.computeKnownPeople(),knownSet=new Set(knownPeople);const briefing=(c.briefing||[]).filter(b=>!b.when||evaluate(b.when,s,c)).sort((a,b)=>(b.priority||0)-(a.priority||0)).map(({id,speaker,role,text})=>({id,speaker,role,text}));const constableCommands:{kind:'bring'|'inspect';target:string;label:string}[]=[];for(const p of c.persons){if(p.id===c.truth.victim||!knownSet.has(p.id))continue;if(!s.commands.some(cmd=>cmd.id===`bring:${p.id}`))constableCommands.push({kind:'bring',target:p.id,label:`Bring ${p.name} to station`})}const recTarget=c.persons.find(p=>p.id===m.recoveryTarget);if(recTarget&&!s.recovery&&knownSet.has(recTarget.id)&&(!m.inspectRequires||evaluate(m.inspectRequires,s,c))&&!s.commands.some(cmd=>cmd.id===`inspect:${recTarget.id}`))constableCommands.push({kind:'inspect',target:recTarget.id,label:`Inspect ${recTarget.name}’s bag`});const canChallenge=s.deductions.includes(m.challengeDeduction)?[m.challengeCharacter]:[];const canSurrender=!s.recovery&&this.enoughConfrontation()?[m.recoveryTarget]:[];const victimPerson=c.persons.find(p=>p.id===c.truth.victim);const offences=c.offences?.length?c.offences:[{code:m.crimeCode,label:m.crimeCode.replace(/-/g,' ').replace(/\b\w/g,ch=>ch.toUpperCase())}];const serialMatch=s.evidence.includes(m.invoiceEvidence)&&s.evidence.includes(m.recoveryEvidence)?c.truth.serial:undefined;const confrontationChains=(c.confrontationChains||[]).filter(ch=>knownSet.has(ch.target)&&ch.requiredEvidence.some(id=>s.evidence.includes(id)));const dynamicObjectives=(c.objectives||[]).filter(o=>!o.when||evaluate(o.when,s,c)).sort((a,b)=>(b.priority||0)-(a.priority||0)).map(({textHinglish,textEnglish,waypoint})=>({textHinglish,textEnglish,waypoint:waypoint??null}));return {case:{id:c.id,title:c.title,hindiTitle:c.hindiTitle,description:c.description,location:c.location,difficulty:c.difficulty,duration:c.duration,complaint:c.complaint},victimId:c.truth.victim,victimIds:c.truth.victims?.length?c.truth.victims:[c.truth.victim],complainantName:victimPerson?.name||'',offences,serialMatch,confrontationChains,objectives:dynamicObjectives,mechanics:{cctvRecord:m.cctvRecord,cctvEvidence:m.cctvEvidence,pickupFrame:m.pickupFrame,photoRecord:m.photoRecord,photoEvidence:m.photoEvidence,recoveryEvidence:m.recoveryEvidence,invoiceEvidence:m.invoiceEvidence,verifiedEvidence:m.verifiedEvidence,searchLocation:m.searchLocation,confessionEvidence:m.confessionEvidence,confessionQuestion:m.confessionQuestion,crimeCode:m.crimeCode},state:this.snapshot(),people:c.persons.map(p=>({id:p.id,name:p.name,role:p.role,model:p.model,portrait:p.portrait,aiFacts:p.aiFacts||[],persona:p.persona,publicFacts:p.publicFacts||[],coverStory:p.coverStory||[],unlockedGuardedFacts:(p.guardedFacts||[]).filter(gf=>!gf.when||evaluate(gf.when,s,c)).map(gf=>gf.fact),questions:p.questions.filter(q=>(!q.requires||evaluate(q.requires,s,c))&&(!q.showWhen||evaluate(q.showWhen,s,c))).map(q=>({id:q.id,label:q.label,isFollowUp:!!q.showWhen}))})),locations:c.locations,records:c.records.filter(r=>(!r.requires||evaluate(r.requires,s,c))&&(!r.showWhen||evaluate(r.showWhen,s,c))).map(({id,label,location})=>({id,label,location})),knownPeople,constableCommands,canChallenge,canSurrender,evidence:c.evidence.filter(e=>s.evidence.includes(e.id)).map(({detail,prerequisite,...e})=>({...e,description:detail&&evaluate(detail.requires,s,c)?detail.description:e.description})),deductions:c.deductions.filter(d=>this.isDiscoverable(d)).map(({id,label,relation})=>({id,label,relation})),briefing,worldObjects:c.worldObjects||[],tours:(c.tours||[]).filter(t=>!t.showWhen||evaluate(t.showWhen,s,c)),sceneConfig:c.sceneConfig,worldBlueprint:c.worldBlueprint,intro:c.intro,allowedAssetHosts:c.assets?.allowedHosts||[]}}
 private isDiscoverable(d:Deduction){return d.evidence.some(id=>this.state.evidence.includes(id))||(d.alternatives||[]).some(a=>a.some(id=>this.state.evidence.includes(id)))}
 private event(type:string,target:string,outcome:string){const sequence=this.state.events.length+1;const event:InvestigationEvent={id:`${this.state.investigationId}:${sequence}`,sequence,caseId:this.state.caseId,actorId:'P01',type,target,outcome,at:new Date().toISOString()};this.state.events.push(event);for(const listener of this.listeners)listener({...event})}
 private collect(id:string){const e=this.def.evidence.find(e=>e.id===id);if(!e)throw new Error('Unknown evidence');if(e.prerequisite&&!evaluate(e.prerequisite,this.state,this.def))return false;if(!this.state.evidence.includes(id)){this.state.evidence.push(id);this.event('EVIDENCE_COLLECTED',id,e.title)}return true}
 private presented(character:string,evidence:string){return (this.state.presented[character]||[]).includes(evidence)}
 private enoughConfrontation(){return this.def.confrontations.some(rule=>evaluate(rule,this.state,this.def))}
 dispatch(action:Action):Outcome{
  const s=this.state,c=this.def,m=c.mechanics;if(s.status!=='ACTIVE')return fail('This investigation is closed.','TERMINAL')
  let out:Outcome=fail('Action is not available.')
  switch(action.type){
   case 'VISIT': {const location=c.locations.find(x=>x.id===action.location);if(!location)break;s.location=location.id;if(!s.visited.includes(location.id))s.visited.push(location.id);out=ok(`Visited ${location.name}.`);break}
   case 'OBSERVE': {const obs=action.observation.trim();if(!obs)return fail('Empty observation.');if(!s.observations.includes(obs))s.observations.push(obs);if(action.evidence&&c.evidence.some(e=>e.id===action.evidence))this.collect(action.evidence);out=ok(action.label?`Noted: ${action.label}`:`Noted: ${obs}`);break}
   case 'ASK': {const person=c.persons.find(p=>p.id===action.character),q=person?.questions.find(q=>q.id===action.question);if(!person||!q||q.requires&&!evaluate(q.requires,s,c))return fail('That question is not available.');let answer=q.alternate?.find(a=>evaluate(a.requires,s,c))?.answer||q.answer
    if(q.observation&&!s.observations.includes(q.observation))s.observations.push(q.observation)
    if(q.revealPeople)for(const id of q.revealPeople){const tag=`known:${id}`;if(!s.observations.includes(tag))s.observations.push(tag)}
    if(q.evidence)this.collect(q.evidence)
    if(person.id===m.challengeCharacter&&q.id===m.confessionQuestion&&this.enoughConfrontation()&&q.alternate?.some(a=>evaluate(a.requires,s,c)))this.collect(m.confessionEvidence)
    s.dialogue.push({character:person.id,question:q.label,answer,sequence:s.events.length+1});out=ok(answer);break}
   case 'REQUEST': {const r=c.records.find(r=>r.id===action.record);if(!r||r.requires&&!evaluate(r.requires,s,c))break;if(r.evidence)this.collect(r.evidence);else if(!s.observations.includes(`record:${r.id}`))s.observations.push(`record:${r.id}`);out=ok(r.evidence?'Record added to evidence.':'Record available for inspection.');break}
   case 'CAPTURE_CCTV': {if(!s.observations.includes(`record:${m.cctvRecord}`))return fail('Request the recording first.');if(!Number.isInteger(action.frame)||action.frame<0||action.frame>3)return fail('Unknown frame.');if(action.frame===m.pickupFrame){this.collect(m.cctvEvidence);out=ok('Pickup frame captured. The face remains obscured.')}else out=ok('Frame inspected. This frame alone does not establish a pickup.');break}
   case 'INSPECT_PHOTO': {if(!s.observations.includes(`record:${m.photoRecord}`))return fail('Request the photo sequence first.');this.collect(m.photoEvidence);out=ok('Relevant sequence inspected and added to evidence.');break}
   case 'PRESENT': {if(!c.persons.some(p=>p.id===action.character)||!s.evidence.includes(action.evidence))return fail('Choose a person and discovered evidence.');const arr=s.presented[action.character]??=[];if(!arr.includes(action.evidence))arr.push(action.evidence);out=ok('Evidence presented. The person can now respond to it.');break}
   case 'DEDUCE': {const d=c.deductions.find(x=>x.id===action.deduction);if(!d||action.evidence.some(id=>!s.evidence.includes(id)))return fail('Choose discovered evidence.');const selections=new Set(action.evidence),valid=[d.evidence,...(d.alternatives||[])].some(group=>group.every(id=>selections.has(id)));if(!valid||!evaluate(d.requires,s,c))return fail('These observations do not establish that conclusion.');if(!s.deductions.includes(d.id))s.deductions.push(d.id);out=ok('Connection recorded.');break}
   case 'REMOVE_DEDUCTION': {if(!s.deductions.includes(action.deduction))return fail('Connection not found.');s.deductions=s.deductions.filter(id=>id!==action.deduction);let changed=true;while(changed){const before=s.deductions.length;s.deductions=s.deductions.filter(id=>{const d=c.deductions.find(item=>item.id===id);return !!d&&evaluate(d.requires,s,c)});changed=s.deductions.length!==before}out=ok('Connection removed; dependent conclusions were rechecked.');break}
   case 'CHALLENGE': {if(action.character!==m.challengeCharacter||!s.deductions.includes(m.challengeDeduction))return fail('A supported contradiction is needed first.');if(!s.observations.includes(m.challengeObservation))s.observations.push(m.challengeObservation);const person=c.persons.find(p=>p.id===action.character)!;s.dialogue.push({character:person.id,question:'Challenge the earlier statement',answer:'Sir, main apna bag lene thodi der ke liye wapas aaya tha.',sequence:s.events.length+1});out=ok('The earlier account was challenged; the original statement remains on record.');break}
   case 'RECOVER': {if(s.recovery)return fail('Key evidence has already been recovered.');if(!c.persons.some(p=>p.id===action.target))return fail('Unknown target.');if(action.method==='search'&&!s.visited.includes(m.searchLocation))return fail('Visit the search location before inspecting.');if(action.method==='surrender'&&(action.target!==m.recoveryTarget||!this.enoughConfrontation()))return fail('Voluntary surrender is not available yet.');if(action.target!==m.recoveryTarget){out=ok('Nothing relevant found in this inspection.');break}s.recovery={source:action.method,target:action.target,officer:action.method==='delegate'?'P02':'P01',at:new Date().toISOString()};this.collect(m.recoveryEvidence);const recName=c.evidence.find(e=>e.id===m.recoveryEvidence)?.title||'key evidence';out=ok(c.id==='KHOJ-001'?'A blue device has been recovered. Examine its serial.':`${recName} secured! Verify forensic match code (${m.verifiedEvidence}) in Evidence tab.`);break}
   case 'VERIFY': {if(!s.evidence.includes(m.invoiceEvidence)||!s.evidence.includes(m.recoveryEvidence))return fail(`Both ${m.invoiceEvidence} and ${m.recoveryEvidence} are needed before verification.`);if(action.serial.trim().toUpperCase()!==c.truth.serial)return fail('The verification code/serial does not match.');this.collect(m.verifiedEvidence);out=ok('Verification match confirmed.');break}
   case 'COMMAND': {const bring=action.command==='bring'&&c.persons.some(p=>p.id===action.target);const request=action.command==='request'&&c.records.some(r=>r.id===action.target);const inspect=action.command==='inspect'&&c.persons.some(p=>p.id===action.target);if(!bring&&!request&&!inspect)return fail('Invalid command target.');const id=`${action.command}:${action.target}`;if(s.commands.some(q=>q.id===id))return fail('That command is already recorded.');if(s.commands.some(q=>q.status==='QUEUED'||q.status==='IN_PROGRESS'))return fail('The constable is already assigned.');s.commands.push({id,target:action.target,status:'QUEUED'});out=ok('Command queued. Other investigation actions remain available.');break}
   case 'START_COMMAND': {const cmd=s.commands.find(q=>q.id===action.command&&q.status==='QUEUED');if(!cmd)return fail('No queued command found.');cmd.status='IN_PROGRESS';out=ok('Command started.');break}
   case 'COMPLETE_COMMAND': {const cmd=s.commands.find(q=>q.id===action.command&&(q.status==='QUEUED'||q.status==='IN_PROGRESS'));if(!cmd)return fail('No pending command found.');if(cmd.id.startsWith('request:')){const result=this.dispatch({type:'REQUEST',record:cmd.target});if(!result.ok)return result}if(cmd.id.startsWith('inspect:')){const result=this.dispatch({type:'RECOVER',target:cmd.target,method:'delegate'});if(!result.ok)return result;cmd.result=result.message}cmd.status='COMPLETED';cmd.result ||= 'Completed';out=ok('Command completed.');break}
   case 'NOTE': {const text=action.text.trim().slice(0,2000);if(!text)return fail('Enter a note first.');if(action.character&&!c.persons.some(p=>p.id===action.character)||action.evidence&&!s.evidence.includes(action.evidence))return fail('Choose a known person or discovered evidence.');s.notes.push({id:`n${Date.now()}-${s.notes.length}`,text,character:action.character||undefined,evidence:action.evidence||undefined});out=ok('Note saved.');break}
   case 'EDIT_NOTE': {const note=s.notes.find(n=>n.id===action.id),text=action.text.trim().slice(0,2000);if(!note||!text)return fail('Note not found or empty.');note.text=text;out=ok('Note updated.');break}
   case 'DELETE_NOTE': {if(!s.notes.some(n=>n.id===action.id))return fail('Note not found.');s.notes=s.notes.filter(n=>n.id!==action.id);out=ok('Note removed.');break}
   case 'HINT': {const next=c.hints[Math.min(s.hints,c.hints.length-1)];if(s.hints<c.hints.length)s.hints++;out=ok(next.alternatives?.find(item=>evaluate(item.when,s,c))?.text||next.text);break}
   case 'REPORT': {out=this.submit(action.report,!!action.confirmWrong);break}
  }
  if(out.ok)this.event(action.type,'character'in action?action.character||'':'target'in action?action.target:'',out.message)
  return out
 }
 private submit(report:Report,confirmed:boolean):Outcome{
  const s=this.state,c=this.def,m=c.mechanics
  if(!c.persons.some(p=>p.id===report.suspect)||report.crime!==m.crimeCode||!report.reason.trim()||report.evidence.length===0)return fail('Choose an accused, crime, reasoning and evidence.','INCOMPLETE_REPORT')
  if(report.evidence.some(id=>!s.evidence.includes(id))||report.deductions.some(id=>!s.deductions.includes(id)))return fail('Only discovered evidence and established deductions may be submitted.','INVALID_REPORT')
  if(!confirmed)return ok('Review your report before the final decision. A confirmed wrong accusation can close the case.','READY_FOR_FINAL_ACCUSATION')
  const recordAttempt=(result:string)=>s.reportAttempts.push({suspect:report.suspect,evidence:[...report.evidence],deductions:[...report.deductions],result,at:new Date().toISOString()})
  if(report.suspect!==c.truth.culprit){recordAttempt('CASE_FAILED');s.status='FAILED';s.result={status:'FAILED',score:0,reconstruction:c.truth.reconstruction,reason:'The final accusation was not supported by the actual events.'};return ok('Case closed: accusation failed.','CASE_FAILED')}
  const selected=new Set(report.evidence),chosen=new Set(report.deductions)
  const supported=c.deductions.filter(d=>chosen.has(d.id)&&[d.evidence,...(d.alternatives||[])].some(ids=>ids.every(id=>selected.has(id)))).map(d=>d.id)
  const subset:State={...s,evidence:[...selected],deductions:supported}
  const ownership=[m.invoiceEvidence,m.recoveryEvidence,m.verifiedEvidence].every(id=>selected.has(id))&&!!s.recovery
  if(!ownership||!c.proofs.some(rule=>evaluate(rule,subset,c))){s.attempts++;recordAttempt('INSUFFICIENT_EVIDENCE');return fail('The report needs stronger independent identification, recovery and verified ownership. You may continue investigating.','INSUFFICIENT_EVIDENCE')}
  const optional=c.mechanics.optionalScores.reduce((sum,rule)=>sum+(rule.deduction&&supported.includes(rule.deduction)||rule.evidence&&selected.has(rule.evidence)?rule.points:0),0);const score=Math.max(0,Math.min(100,70+optional-s.hints*3-Math.max(0,s.attempts)*5))
  const effort=calculateCasePoints(s,c)
  const solvedCulprit=c.persons.find(p=>p.id===c.truth.culprit)?.name||'Culprit'
  const solvedRecTitle=c.evidence.find(e=>e.id===m.recoveryEvidence)?.title||'key evidence'
  const reportReason=c.id==='KHOJ-001'
    ?'The selected evidence establishes identity, recovery and ownership.'
    :`Verified evidence and deductions establish ${solvedCulprit}’s guilt and secure ${solvedRecTitle}.`
  recordAttempt('CASE_SOLVED');const result:CaseResult={status:'SOLVED',score,points:effort.points,maxPoints:effort.maxPoints,elapsedSec:effort.elapsedSec,pointsBreakdown:effort.breakdown,reconstruction:c.truth.reconstruction,reason:reportReason};s.status='SOLVED';s.result=result;return ok(`Case solved! You earned ${effort.points} / ${effort.maxPoints} points.`,'CASE_SOLVED')
 }
 /** Directly close a case once the culprit has surrendered the recovered item after a valid confrontation. */
 solveAfterSurrender():Outcome{
  const s=this.state,c=this.def,m=c.mechanics
  if(s.status!=='ACTIVE')return fail('This investigation is already closed.','TERMINAL')
  if(!s.recovery||s.recovery.target!==c.truth.culprit)return fail('Recover the item from the culprit first.')
  if(s.evidence.includes(m.invoiceEvidence)&&s.evidence.includes(m.recoveryEvidence)&&!s.evidence.includes(m.verifiedEvidence)){
   this.collect(m.verifiedEvidence)
  }
  const optional=m.optionalScores.reduce((sum,rule)=>sum+(rule.deduction&&s.deductions.includes(rule.deduction)||rule.evidence&&s.evidence.includes(rule.evidence)?rule.points:0),0)
  const score=Math.max(0,Math.min(100,70+optional-s.hints*3-Math.max(0,s.attempts)*5))
  const effort=calculateCasePoints(s,c)
  s.reportAttempts.push({suspect:c.truth.culprit,evidence:[...s.evidence],deductions:[...s.deductions],result:'CASE_SOLVED',at:new Date().toISOString()})
  s.status='SOLVED'
  const culpritName=c.persons.find(p=>p.id===c.truth.culprit)?.name||'Culprit';
  const recTitle=c.evidence.find(e=>e.id===m.recoveryEvidence)?.title||'key evidence';
  const solveReason=c.id==='KHOJ-001'
    ?'Culprit surrendered after decisive confrontation and the stolen device was recovered.'
    :`${culpritName} surrendered after decisive confrontation and key evidence (${recTitle}) was secured.`;
  s.result={status:'SOLVED',score,points:effort.points,maxPoints:effort.maxPoints,elapsedSec:effort.elapsedSec,pointsBreakdown:effort.breakdown,reconstruction:c.truth.reconstruction,reason:solveReason}
  this.event('REPORT',c.truth.culprit,`Case solved (${effort.points}/${effort.maxPoints} pts)`)
  return ok(`Case solved! You earned ${effort.points} / ${effort.maxPoints} points.`,'CASE_SOLVED')
 }
}
