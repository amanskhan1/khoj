import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { designCaseWorld } from '../src/designer/caseDesigner.ts'
import { InvestigationEngine, LocalCaseProvider, validateCase } from '../src/investigation/engine.ts'

const flatForest = JSON.parse(fs.readFileSync(new URL('./fixtures/KHOJ-003-flat-forest.json', import.meta.url), 'utf8'))
const chawlMissing = JSON.parse(fs.readFileSync(new URL('./fixtures/KHOJ-004-chawl-missing.json', import.meta.url), 'utf8'))

test('Case Designer compiles KHOJ-003 (Rich Society Flat + Pine Forest + Village) with zero missing assets & full A* reachability', () => {
  assert.deepEqual(validateCase(flatForest), [])
  const plan = designCaseWorld(flatForest)
  assert.equal(plan.usesBlueprintEngine, true)
  assert.equal(plan.scenes.length, 3)
  assert.deepEqual(plan.report.missingAssets, [])
  assert.deepEqual(plan.report.unreachableTargets, [])
  assert.deepEqual(plan.report.errors, [])

  const raju = plan.characters.find(c => c.personId === 'RAJU')
  assert.equal(raju?.homeLocation, 'village')
  assert.equal(raju?.location, 'village')

  // Verify semantic prop placement (body in clearing, tyre marks on trail, broken vase in living, car in parking)
  assert.equal(plan.sceneById.forest.props.find(p => p.id === 'forest-body')?.zoneId, 'clearing')
  assert.equal(plan.sceneById.forest.props.find(p => p.id === 'forest-tyres')?.zoneId, 'trail')
  assert.equal(plan.sceneById.society_flat.props.find(p => p.id === 'flat-vase')?.zoneId, 'living')
  assert.equal(plan.sceneById.village.props.find(p => p.id === 'car-cloth')?.zoneId, 'parking')

  // Solve end-to-end through InvestigationEngine with zero case-specific code!
  const eng = new InvestigationEngine(new LocalCaseProvider([flatForest]), 'KHOJ-003')
  assert.equal(eng.dispatch({ type: 'OBSERVE', observation: 'found-forest-body', evidence: 'E01' }).ok, true)
  assert.equal(eng.dispatch({ type: 'OBSERVE', observation: 'found-tyre-marks', evidence: 'E02' }).ok, true)
  assert.equal(eng.dispatch({ type: 'OBSERVE', observation: 'saw-broken-vase', evidence: 'E03' }).ok, true)
  assert.equal(eng.dispatch({ type: 'ASK', character: 'SUNITA', question: 'q_complaint' }).ok, true)
  assert.equal(eng.dispatch({ type: 'OBSERVE', observation: 'found-blood-cloth', evidence: 'E04' }).ok, true)
  assert.equal(eng.dispatch({ type: 'DEDUCE', deduction: 'D_CONFRONT', evidence: ['E02', 'E04'] }).ok, true)
  assert.equal(eng.dispatch({ type: 'RECOVER', target: 'RAJU', method: 'surrender' }).ok, true)
  assert.equal(eng.dispatch({ type: 'VERIFY', serial: 'PR-8821' }).ok, true)
  const solved = eng.dispatch({
    type: 'REPORT',
    confirmWrong: true,
    report: {
      suspect: 'RAJU',
      crime: 'murder',
      evidence: ['E01', 'E02', 'E03', 'E04', 'E05', 'E10'],
      deductions: ['D_CONFRONT'],
      reason: 'Tyre marks, flat vase, mother statement, car cloth & forensic match prove Raju.',
    },
  })
  assert.equal(solved.ok, true)
  assert.equal(eng.snapshot().status, 'SOLVED')
})

test('Case Designer compiles KHOJ-004 (Chawl + Simple Home missing-person case) cleanly & solves end-to-end', () => {
  assert.deepEqual(validateCase(chawlMissing), [])
  const plan = designCaseWorld(chawlMissing)
  assert.equal(plan.usesBlueprintEngine, true)
  assert.equal(plan.scenes.length, 2)
  assert.deepEqual(plan.report.missingAssets, [])
  assert.deepEqual(plan.report.unreachableTargets, [])
  assert.deepEqual(plan.report.errors, [])

  const eng = new InvestigationEngine(new LocalCaseProvider([chawlMissing]), 'KHOJ-004')
  assert.equal(eng.dispatch({ type: 'ASK', character: 'KIRAN', question: 'q_k1' }).ok, true)
  assert.equal(eng.dispatch({ type: 'OBSERVE', observation: 'found-note', evidence: 'E01' }).ok, true)
  assert.equal(eng.dispatch({ type: 'OBSERVE', observation: 'found-phone', evidence: 'E02' }).ok, true)
  assert.equal(eng.dispatch({ type: 'VISIT', location: 'simple_home' }).ok, true)
  assert.equal(eng.dispatch({ type: 'RECOVER', target: 'SURESH', method: 'search' }).ok, true)
  assert.equal(eng.dispatch({ type: 'VERIFY', serial: 'SC-402' }).ok, true)
  const solved = eng.dispatch({
    type: 'REPORT',
    confirmWrong: true,
    report: {
      suspect: 'SURESH',
      crime: 'missing_person',
      evidence: ['E01', 'E02', 'E03', 'E04', 'E07'],
      deductions: [],
      reason: 'Note, phone call, neighbour statement, recovered bag & ID tag implicate Suresh.',
    },
  })
  assert.equal(solved.ok, true)
  assert.equal(eng.snapshot().status, 'SOLVED')
})

test('Case Designer honestly reports unknown/missing assets instead of silently substituting fake props', () => {
  const broken = structuredClone(chawlMissing)
  broken.worldBlueprint.locations[0].props.push({
    id: 'alien-ufo',
    label: 'Flying Saucer',
    asset: 'flying_saucer_xyz',
  })
  const plan = designCaseWorld(broken)
  assert.equal(plan.report.missingAssets.length, 1)
  assert.equal(plan.report.missingAssets[0].requested, 'flying_saucer_xyz')
})
