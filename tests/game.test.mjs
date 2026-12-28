import { test } from 'node:test'
import assert from 'node:assert/strict'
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
} from '../src/game/floorplan.ts'
import { InvestigationEngine, LocalCaseProvider } from '../src/investigation/engine.ts'
import { case001 } from '../src/investigation/case001.ts'
import { MemoryRepository } from '../src/investigation/persistence.ts'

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
