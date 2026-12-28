import assert from 'node:assert/strict'
import { characters,models,resolveModel,seededAppearance } from '../src/character-registry.ts'
import { nearestNpc,interactionEvent } from '../src/interaction.ts'
assert.equal(new Set(characters.map(c=>c.id)).size,5)
for(const c of characters){for(const q of ['low','medium','high']){const resolved=resolveModel(c,q);assert.equal(resolved.quality,'low');assert(models[resolved.id]);assert.equal(resolved.profile,'khoj-humanoid-v1')}assert.equal(seededAppearance('seed',c.id),seededAppearance('seed',c.id));assert(!['inspector','constable'].includes(seededAppearance('seed',c.id))||c.id.startsWith('P'))}
assert.equal(nearestNpc({x:-5,z:-5},5),1);assert.equal(nearestNpc({x:0,z:0},5),null);assert.equal(nearestNpc({x:-5,z:-5},1),null)
assert.deepEqual(interactionEvent('C01'),{type:'INTERACTION_REQUESTED',actorId:'P01',targetId:'C01'})
console.log('PASS: 5 stable IDs; registered quality fallback; deterministic role-compatible presets; proximity and event payload')
