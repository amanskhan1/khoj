import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {
 targets,
 academyTargets,
 walls,
 nearestVisibleTarget,
 getSceneObstacles,
 getSceneStaticCircles,
 getSceneBounds,
 getSceneCameraWalls,
 CHARACTER_RADIUS,
 resolveCircleObstacles,
 resolveMoveWithSliding,
 clipSegmentToWalls,
 findPath2D,
 hasClearLine2D,
 isWalkablePoint,
} from '../src/game/floorplan.ts'
import { designCaseWorld } from '../src/designer/caseDesigner.ts'
import { buildDynamicTours, findClearTourStart } from '../src/game/dynamicTours.ts'
import { InvestigationEngine, LocalCaseProvider } from '../src/investigation/engine.ts'
import { case001 } from '../src/investigation/case001.ts'
import { MemoryRepository } from '../src/investigation/persistence.ts'
import { isFemalePerson, pickFemalePreset } from '../src/game/gender.ts'

test('station targets have stable unique IDs, positive ranges and finite coordinates',()=>{
 assert.equal(new Set(targets.map(x=>x.id)).size,targets.length)
 assert.ok(targets.every(t=>t.range>0&&t.position.every(Number.isFinite)))
 assert.ok(walls.every(w=>w.s.every(n=>n>0)))
})
test('nearest interaction respects range, line of sight and distance',()=>{
 const candidates=[{id:'blocked',label:'blocked',position:[1,0,0],range:2},{id:'visible',label:'visible',position:[1.5,0,0],range:2},{id:'far',label:'far',position:[4,0,0],range:2}]
 assert.equal(nearestVisibleTarget([0,0,0],candidates,t=>t.id!=='blocked')?.id,'visible')
 assert.equal(nearestVisibleTarget([0,0,0],candidates,()=>false),undefined)
 assert.equal(nearestVisibleTarget([10,0,0],candidates,()=>true),undefined)
})
test('Rahul invoice uses the existing case engine and survives persistence',async()=>{
 const provider=new LocalCaseProvider([case001]),engine=new InvestigationEngine(provider,case001.id)
 assert.equal(engine.publicView().evidence.length,0)
 assert.ok(engine.publicView().people.find(p=>p.id==='RAHUL').questions.some(q=>q.id==='invoice'))
 assert.ok(engine.dispatch({type:'ASK',character:'RAHUL',question:'invoice'}).ok)
 assert.ok(engine.publicView().evidence.some(e=>e.id==='E01'))
 const repo=new MemoryRepository();await repo.save(engine.snapshot())
 const resumed=new InvestigationEngine(provider,case001.id,await repo.load())
 assert.ok(resumed.publicView().evidence.some(e=>e.id==='E01'))
 assert.equal(resumed.publicView().state.dialogue.length,1)
})

test('jeep travel targets clear chassis collider height with generous boarding range',()=>{
 for(const id of ['police-jeep','academy-jeep']){
  const list=id==='police-jeep'?targets:academyTargets
  const jeep=list.find(t=>t.id===id)
  assert.ok(jeep,`missing ${id}`)
  assert.ok(jeep.position[1]>1.1,`${id} target must clear chassis collider`)
  assert.ok(jeep.range>=3.2,`${id} range must allow boarding from all sides`)
 }
})

test('wall plan leaves capsule-width routes from reception to cabin, interview and evidence',()=>{
 // Geometric smoke test of the wall plan only; furniture and actual physics still need browser testing.
 const step=.25, radius=.35, start=[0,3], goalPoints=[[-8,-3],[6,-4],[4,-8]]
 const blocked=(x,z)=>walls.some(w=>Math.abs(x-w.p[0])<w.s[0]/2+radius&&Math.abs(z-w.p[2])<w.s[2]/2+radius)
 const encode=(x,z)=>`${x},${z}`, queue=[[Math.round(start[0]/step),Math.round(start[1]/step)]],seen=new Set([encode(...queue[0])])
 for(let i=0;i<queue.length;i++){const [x,z]=queue[i];for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,nz=z+dz,key=encode(nx,nz);if(Math.abs(nx*step)>11.5||Math.abs(nz*step)>8.5||seen.has(key)||blocked(nx*step,nz*step))continue;seen.add(key);queue.push([nx,nz])}}
 for(const [x,z] of goalPoints)assert.ok(seen.has(encode(Math.round(x/step),Math.round(z/step))),`no wall-plan route to ${x},${z}`)
})

test('2D wall & furniture collision blocks penetration across station and academy',()=>{
 // Station: closed interview door blocks, open cabin door passes!
 const stationClosed=getSceneObstacles('station',{'cabin-door':true,'interview-door':false})
 const [ox,oz]=resolveMoveWithSliding(-7,0,-7,-2,0.36,stationClosed)
 assert.ok(oz<-1.1,`expected open cabin door pass, got z=${oz}`)
 assert.ok(Math.abs(ox+7)<0.01)

 const [,cz]=resolveMoveWithSliding(7,0,7,-2,0.36,stationClosed)
 assert.ok(cz>-0.6,`expected closed interview door to block, got z=${cz}`)

 // Station: solid east wall blocks passing outside x=12
 const [wx]=resolveMoveWithSliding(11.3,2,13.5,2,0.36,stationClosed)
 assert.ok(wx<11.6,`expected station east wall to block, got x=${wx}`)

 // Academy: west canteen wall & north cricket net fence block
 const academyObs=getSceneObstacles('academy')
 const [cx]=resolveMoveWithSliding(-10.4,-4.2,-12.5,-4.2,0.36,academyObs)
 assert.ok(cx>-11.0,`expected canteen west wall to block, got x=${cx}`)

 const [,nz]=resolveMoveWithSliding(8.2,-8.0,8.2,-10.0,0.36,academyObs)
 assert.ok(nz>-8.6,`expected cricket net back fence to block, got z=${nz}`)

 // Academy: west cricket net fence (x=6.4) blocks, south net opening (z=1.6) stays open!
 const [wnx]=resolveMoveWithSliding(5.4,-2.0,7.4,-2.0,0.44,academyObs)
 assert.ok(wnx<6.0,`expected west cricket net fence to block, got x=${wnx}`)
 const [,snz]=resolveMoveWithSliding(8.2,2.8,8.2,0.2,0.44,academyObs)
 assert.ok(snz<0.5,`expected open south cricket net entrance to pass, got z=${snz}`)

 // Character-vs-character collision blocks walking straight inside an NPC!
 const npcCircle=[{x:7.2,z:-1.8,r:0.44}]
 const [px,pz]=resolveMoveWithSliding(7.2,0.0,7.2,-1.8,0.44,[],npcCircle)
 assert.ok(Math.hypot(px-7.2,pz+1.8)>=0.87,`expected character separation >= 0.88m, got ${Math.hypot(px-7.2,pz+1.8)}`)

 // Camera wall ray-clipping pulls camera cleanly in front of walls (ignores low furniture)
 const camWalls=getSceneCameraWalls('station')
 const t=clipSegmentToWalls(10.5,2,14.5,2,camWalls,0.25)
 assert.ok(t<0.4 && t>0,`expected east wall camera ray clip, got t=${t}`)
 const tOpen=clipSegmentToWalls(-7,0,-7,-3,camWalls,0.25)
 assert.equal(tOpen,1,'open doorway should not clip camera ray')
})

test('A* pathfinding routes cleanly around jeep, canteen counter, nets and every tour stop is clear',()=>{
 const obs=getSceneObstacles('academy')
 const cir=getSceneStaticCircles('academy')
 const bnd=getSceneBounds('academy')

 // 1. Every single tour stop in case001 must have full clearance (zero embedded obstacles).
 for(const tour of case001.tours){
  for(let i=0;i<tour.stops.length;i++){
   const [x,,z]=tour.stops[i].position
   const [rx,rz]=resolveCircleObstacles(x,z,CHARACTER_RADIUS,obs,cir,bnd)
   const shift=Math.hypot(rx-x,rz-z)
   assert.ok(shift<0.05,`${tour.id} stop ${i} (${x},${z}) overlaps obstacle by ${shift.toFixed(2)}m`)
  }
 }

 // 2. Rahul stuck behind Police Jeep front bumper ([0.5, 11.4]) routes AROUND the jeep to Inspector ([0.4, 5.8]).
 const jeepPath=findPath2D(0.5,11.4,0.4,5.8,CHARACTER_RADIUS,obs,cir,bnd)
 assert.ok(jeepPath.length>=2,`expected multi-segment detour around jeep, got ${JSON.stringify(jeepPath)}`)
 let px=0.5,pz=11.4
 for(const [wx,wz] of jeepPath){
  assert.ok(hasClearLine2D(px,pz,wx,wz,CHARACTER_RADIUS*0.92,obs,cir,bnd),`jeep path leg (${px},${pz})->(${wx},${wz}) hits obstacle`)
  px=wx;pz=wz
 }
 assert.ok(Math.hypot(px-0.4,pz-5.8)<0.2,`jeep path did not reach goal: (${px},${pz})`)

 // 3. Mahesh CCTV walkthrough routes cleanly around the east side of the canteen counter to the CCTV monitor.
 const cctvPath=findPath2D(-7.55,-2.2,-8.95,-5.85,CHARACTER_RADIUS,obs,cir,bnd)
 assert.ok(cctvPath.length>=2,`expected detour around canteen counter, got ${JSON.stringify(cctvPath)}`)
 px=-7.55;pz=-2.2
 for(const [wx,wz] of cctvPath){
  assert.ok(hasClearLine2D(px,pz,wx,wz,CHARACTER_RADIUS*0.92,obs,cir,bnd),`cctv path leg (${px},${pz})->(${wx},${wz}) hits obstacle`)
  px=wx;pz=wz
 }
 assert.ok(Math.hypot(px+8.95,pz+5.85)<0.2,`cctv path did not reach goal: (${px},${pz})`)

 // 4. Mahesh -> Kabir walkthrough from inside canteen to outside nets (and into open south gate!) never clips fences.
 const kabirPath=findPath2D(-8.95,-5.85,5.2,-1.8,CHARACTER_RADIUS,obs,cir,bnd)
 px=-8.95;pz=-5.85
 for(const [wx,wz] of kabirPath){
  assert.ok(hasClearLine2D(px,pz,wx,wz,CHARACTER_RADIUS*0.92,obs,cir,bnd),`kabir path leg (${px},${pz})->(${wx},${wz}) hits obstacle`)
  px=wx;pz=wz
 }
 assert.ok(Math.hypot(px-5.2,pz+1.8)<0.2,`kabir path did not reach goal: (${px},${pz})`)

 const netPath=findPath2D(5.2,-1.8,7.8,-2.2,CHARACTER_RADIUS,obs,cir,bnd)
 assert.ok(netPath.length>=2,`expected south gate detour into cricket nets, got ${JSON.stringify(netPath)}`)
 px=5.2;pz=-1.8
 for(const [wx,wz] of netPath){
  assert.ok(hasClearLine2D(px,pz,wx,wz,CHARACTER_RADIUS*0.92,obs,cir,bnd),`net path leg (${px},${pz})->(${wx},${wz}) hits obstacle`)
  px=wx;pz=wz
 }
 assert.ok(Math.hypot(px-7.8,pz+2.2)<0.25,`net path did not reach goal: (${px},${pz})`)
})

test('station back-wall file racks block clipping and preserve Ramesh-to-cabin route',()=>{
 const obs=getSceneObstacles('station',{'cabin-door':true,'interview-door':true})
 const cir=getSceneStaticCircles('station')
 const bnd=getSceneBounds('station')
 // Walking straight into the file rack behind Ramesh stops cleanly outside z=-0.28
 const [,rz]=resolveMoveWithSliding(0.5,1.0,0.5,-0.7,CHARACTER_RADIUS,obs,cir,bnd)
 assert.ok(rz>-0.28,`expected back-wall file rack to block, got z=${rz}`)
 // Ramesh's walk route from reception ([-1.5, 1.4]) into Inspector cabin ([-7.05, -2.5]) stays clear
 const path=findPath2D(-1.5,1.4,-7.05,-2.5,CHARACTER_RADIUS,obs,cir,bnd)
 assert.ok(path.length>=1,'expected clear A* route from reception to cabin')
 let px=-1.5,pz=1.4
 for(const [wx,wz] of path){
  assert.ok(hasClearLine2D(px,pz,wx,wz,CHARACTER_RADIUS*0.9,obs,cir,bnd),`station route (${px},${pz})->(${wx},${wz}) clips obstacle`)
  px=wx;pz=wz
 }
 assert.ok(Math.hypot(px+7.05,pz+2.5)<0.25,`station route did not reach cabin: (${px},${pz})`)
})

test('case intro config validates supported styles and exposes intro in publicView',()=>{
 const directCase={...structuredClone(case001),intro:{style:'direct_call',callerLabel:'VIP CALLER',complainantAtStationAfterIntro:false}}
 const eng=new InvestigationEngine(new LocalCaseProvider([directCase]),directCase.id)
 assert.equal(eng.publicView().intro?.style,'direct_call')
 assert.equal(eng.publicView().intro?.callerLabel,'VIP CALLER')
 assert.equal(eng.publicView().intro?.complainantAtStationAfterIntro,false)

 const badCase={...structuredClone(case001),intro:{style:'helicopter_drop'}}
 assert.throws(()=>new InvestigationEngine(new LocalCaseProvider([badCase]),badCase.id),/Invalid intro\.style/)

 const briefCase={...structuredClone(case001),intro:{style:'constable_brief',briefLine:'Written complaint on desk.'}}
 const engBrief=new InvestigationEngine(new LocalCaseProvider([briefCase]),briefCase.id)
 assert.equal(engBrief.publicView().intro?.style,'constable_brief')
})

test('female presets classify rich, girl, working, and traditional Indian women distinctly',()=>{
 assert.equal(isFemalePerson('SUNITA','Sunita Kapoor','Mother / Complainant'),true)
 assert.equal(pickFemalePreset('SUNITA','Mother / Complainant'),'female:bun_maroon')
 assert.equal(pickFemalePreset('ANJALI','College Student / Sister'),'female:girl_pink')
 assert.equal(pickFemalePreset('KAMLA','Maid / Domestic Helper'),'female:working_cotton')
 assert.equal(pickFemalePreset('PRIYA','Canteen Attendant / Witness'),'female:teal')
 assert.equal(pickFemalePreset('DR_MEERA','Doctor / Wife'),'female:navy')
 assert.equal(pickFemalePreset('KIRAN','Neighbour / Complainant'),'female:maroon')
})

test('dynamic tours empower every character across all cases without leaking hidden recovery clues',()=>{
 const stored=JSON.parse(fs.readFileSync(new URL('../server/data/cases.json',import.meta.url),'utf8'))

 // 1. KHOJ-001: keeps manual rahul-canteen-tour without duplicating, adds uncovered worldObjects & known NPCs
 const e1=new InvestigationEngine(new LocalCaseProvider([case001]),'KHOJ-001')
 const v1=e1.publicView()
 const rahulTours=buildDynamicTours({
  guideId:'RAHUL',
  manualTours:v1.tours,
  people:v1.people,
  knownPeople:v1.knownPeople,
  victimId:v1.victimId,
  discoveredEvidence:v1.evidence,
  discoveredEvidenceIds:v1.state.evidence,
  canSurrender:v1.canSurrender,
  mechanics:{confessionEvidence:v1.mechanics.confessionEvidence,recoveryEvidence:v1.mechanics.recoveryEvidence},
  confrontationTargets:['AMIT'],
  worldObjects:v1.worldObjects,
 })
 assert.equal(rahulTours.filter(t=>t.id==='rahul-canteen-tour').length,1)
 assert.ok(rahulTours.some(t=>t.id.includes('obj-chai-stain')),'Rahul should auto-get spilled chai stain tour')
 assert.ok(rahulTours.some(t=>t.id.includes('obj-office-register')),'Rahul should auto-get register tour')

 // 2. KHOJ-003: Sunita gets flat props (NOT Raju's hidden village blood cloth!), Ranger gets forest props, Raju hides E04 until surrender/discovery
 const k3=stored.find(c=>c.id==='KHOJ-003').caseDef
 const wp3=designCaseWorld(k3)
 const e3=new InvestigationEngine(new LocalCaseProvider([k3]),'KHOJ-003')
 const v3=e3.publicView()
 const makeK3Tours=(guideId,view)=>buildDynamicTours({
  guideId,
  manualTours:view.tours,
  people:view.people,
  knownPeople:view.knownPeople,
  victimId:view.victimId,
  discoveredEvidence:view.evidence,
  discoveredEvidenceIds:view.state.evidence,
  canSurrender:view.canSurrender,
  mechanics:{confessionEvidence:view.mechanics.confessionEvidence,recoveryEvidence:view.mechanics.recoveryEvidence},
  confrontationTargets:['RAJU'],
  worldPlan:wp3,
 })
 const sunitaTours=makeK3Tours('SUNITA',v3)
 assert.ok(sunitaTours.some(t=>t.id.includes('flat-vase')),'Sunita should show broken vase')
 assert.ok(!sunitaTours.some(t=>t.id.includes('car-cloth')),'Sunita must NOT leak Raju bloodstained cloth')
 const rangerTours=makeK3Tours('RANGER',v3)
 assert.ok(rangerTours.some(t=>t.id.includes('forest-tyres')),'Ranger should show muddy tyre marks')
 const rajuBefore=makeK3Tours('RAJU',v3)
 assert.ok(!rajuBefore.some(t=>t.id.includes('car-cloth')),'Raju must NOT auto-expose secret E04 before discovery/surrender')
 const rameshBefore3=makeK3Tours('RAMESH',v3)
 assert.ok(!rameshBefore3.some(t=>t.id.includes('car-cloth')),'Ramesh must NOT leak undiscovered recoveryEvidence E04')

 // 3. KHOJ-004 (ZERO manual tours!): Kiran gets chawl props, Suresh hides E03 duffel bag before discovery
 const k4=stored.find(c=>c.id==='KHOJ-004').caseDef
 const wp4=designCaseWorld(k4)
 const e4=new InvestigationEngine(new LocalCaseProvider([k4]),'KHOJ-004')
 const v4=e4.publicView()
 const makeK4Tours=(guideId,view)=>buildDynamicTours({
  guideId,
  manualTours:view.tours,
  people:view.people,
  knownPeople:view.knownPeople,
  victimId:view.victimId,
  discoveredEvidence:view.evidence,
  discoveredEvidenceIds:view.state.evidence,
  canSurrender:view.canSurrender,
  mechanics:{confessionEvidence:view.mechanics.confessionEvidence,recoveryEvidence:view.mechanics.recoveryEvidence},
  confrontationTargets:['SURESH'],
  worldPlan:wp4,
 })
 const kiranTours=makeK4Tours('KIRAN',v4)
 assert.ok(kiranTours.some(t=>t.id.includes('chawl-note')),'Kiran should show torn note')
 assert.ok(kiranTours.some(t=>t.id.includes('chawl-phone')),'Kiran should show cracked phone')
 assert.ok(!kiranTours.some(t=>t.id.includes('home-bag')),'Kiran must NOT leak Suresh hidden duffel bag')
 const sureshBefore=makeK4Tours('SURESH',v4)
 assert.ok(sureshBefore.some(t=>t.id.includes('home-register')),'Suresh can show his debt ledger')
 assert.ok(!sureshBefore.some(t=>t.id.includes('home-bag')),'Suresh must hide E03 duffel bag before discovery')
 e4.dispatch({type:'OBSERVE',observation:'found-bag',evidence:'E03'})
 const sureshAfter=makeK4Tours('SURESH',e4.publicView())
 assert.ok(sureshAfter.some(t=>t.id.includes('home-bag')),'Suresh can show duffel bag once discovered')

 // 4. findClearTourStart avoids walls and furniture near station desk
 const stObs=getSceneObstacles('station',{'cabin-door':true})
 const stCir=getSceneStaticCircles('station')
 const stBnd=getSceneBounds('station')
 const safeStart=findClearTourStart([-8.2,0,-6.05],stObs,stCir,stBnd)
 assert.ok(isWalkablePoint(safeStart[0],safeStart[2],CHARACTER_RADIUS,stObs,stCir,stBnd),`expected clear tour start, got ${safeStart}`)
})
