import type { AnimationClip, SkinnedMesh } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { captureRestPose, retargetClip, type RestPose } from '../retarget'
import { characters, resolveModel } from '../character-registry'

export const assetBase = '/assets/quaternius/'
// Reduced local textures avoid large GPU uploads on integrated graphics.
export const lowBase = `${assetBase}fast/`
export const people = characters.map(character => ({ ...character, model: resolveModel(character).file }))
export const clips = [
  'Idle_Loop',
  'Walk_Loop',
  'Jog_Fwd_Loop',
  'Sprint_Loop',
  'Idle_Talking_Loop',
  'Sitting_Enter',
  'Sitting_Idle_Loop',
  'Sitting_Talking_Loop',
  'Sitting_Exit',
  'Interact',
] as const

export const keys = [
  { name: 'forward', keys: ['KeyW', 'ArrowUp'] },
  { name: 'backward', keys: ['KeyS', 'ArrowDown'] },
  { name: 'leftward', keys: ['KeyA', 'ArrowLeft'] },
  { name: 'rightward', keys: ['KeyD', 'ArrowRight'] },
  { name: 'run', keys: ['ShiftLeft', 'ShiftRight'] },
]

const clipCache = new Map<string, Promise<{ clip: AnimationClip; rest: RestPose }>>()
const resolvedClipCache = new Map<string, { clip: AnimationClip; rest: RestPose }>()
const retargetCache = new Map<string, Promise<AnimationClip>>()
const resolvedRetargetCache = new Map<string, AnimationClip>()
const clipLoader = new GLTFLoader()

export const coreClips = [
  'Idle_Loop',
  'Walk_Loop',
  'Sprint_Loop',
  'Idle_Talking_Loop',
  'Sitting_Idle_Loop',
  'Sitting_Talking_Loop',
  'Sitting_Exit',
  'Interact',
] as const

function loadClip(name: string): Promise<{ clip: AnimationClip; rest: RestPose }> {
  let pending = clipCache.get(name)
  if (!pending) {
    pending = clipLoader
      .loadAsync(`${assetBase}clips/${encodeURIComponent(name)}.glb`)
      .then(gltf => {
        const clip = gltf.animations.find(item => item.name === name)
        if (!clip) throw new Error(`Animation ${name} is missing from its file`)
        const entry = { clip, rest: captureRestPose(gltf.scene) }
        resolvedClipCache.set(name, entry)
        return entry
      })
      .catch(error => {
        clipCache.delete(name)
        throw error
      })
    clipCache.set(name, pending)
  }
  return pending
}

/** Preloads core gameplay animation clips so characters spawn directly in pose with zero T-pose flash. */
export function preloadCoreClips(): Promise<void> {
  return Promise.all(coreClips.map(name => loadClip(name).catch(() => undefined))).then(() => undefined)
}

/** Synchronous lookup when a clip is already preloaded (eliminates first-frame T-pose). */
export function getCachedCharacterClip(name: string, model: string, target: RestPose): AnimationClip | null {
  const key = `${model}:${name}`
  const existing = resolvedRetargetCache.get(key)
  if (existing) return existing
  const raw = resolvedClipCache.get(name)
  if (!raw) return null
  const retargeted = retargetClip(raw.clip, raw.rest, target)
  resolvedRetargetCache.set(key, retargeted)
  return retargeted
}

export function loadCharacterClip(name: string, model: string, target: RestPose): Promise<AnimationClip> {
  const key = `${model}:${name}`
  const sync = getCachedCharacterClip(name, model, target)
  if (sync) return Promise.resolve(sync)
  let pending = retargetCache.get(key)
  if (!pending) {
    pending = loadClip(name)
      .then(({ clip, rest }) => {
        const retargeted = retargetClip(clip, rest, target)
        resolvedRetargetCache.set(key, retargeted)
        return retargeted
      })
      .catch(error => {
        retargetCache.delete(key)
        throw error
      })
    retargetCache.set(key, pending)
  }
  return pending
}

export function disposeSkeletons(scene: ReturnType<typeof clone>) {
  const skeletons = new Set<SkinnedMesh['skeleton']>()
  scene.traverse(object => {
    const mesh = object as SkinnedMesh
    if (mesh.isSkinnedMesh) skeletons.add(mesh.skeleton)
  })
  skeletons.forEach(skeleton => skeleton.dispose())
}
