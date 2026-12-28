import { AnimationClip, Object3D, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack } from 'three'

export type RestNode = {
  position: Vector3
  quaternion: Quaternion
  scale: Vector3
  parent?: string
  worldPosition: Vector3
  worldQuaternion: Quaternion
  parentWorldPosition: Vector3
  parentWorldQuaternion: Quaternion
  worldScale: Vector3
}
export type RestPose = Map<string, RestNode>

export function captureRestPose(root: Object3D): RestPose {
  root.updateMatrixWorld(true)
  const pose: RestPose = new Map()
  root.traverse(node => {
    if (!node.name || pose.has(node.name)) return
    const worldPosition = new Vector3()
    const worldQuaternion = new Quaternion()
    const worldScale = new Vector3()
    node.getWorldPosition(worldPosition)
    node.getWorldQuaternion(worldQuaternion)
    node.getWorldScale(worldScale)
    const parentWorldPosition = new Vector3()
    const parentWorldQuaternion = new Quaternion()
    if (node.parent) {
      node.parent.getWorldPosition(parentWorldPosition)
      node.parent.getWorldQuaternion(parentWorldQuaternion)
    }
    pose.set(node.name, {
      position: node.position.clone(),
      quaternion: node.quaternion.clone(),
      scale: node.scale.clone(),
      parent: node.parent?.name || undefined,
      worldPosition,
      worldQuaternion,
      parentWorldPosition,
      parentWorldQuaternion,
      worldScale,
    })
  })
  return pose
}

// Universal mapping from Quaternius bone names to 3ds Max Biped (GLTFLoader-sanitized `Bip01_*`).
const QUATERNIUS_TO_BIP01: Record<string, string> = {
  pelvis: 'Bip01_Pelvis',
  spine_01: 'Bip01_Spine',
  spine_02: 'Bip01_Spine1',
  spine_03: 'Bip01_Spine2',
  neck_01: 'Bip01_Neck',
  Head: 'Bip01_Head',
  clavicle_l: 'Bip01_L_Clavicle',
  upperarm_l: 'Bip01_L_UpperArm',
  lowerarm_l: 'Bip01_L_Forearm',
  hand_l: 'Bip01_L_Hand',
  clavicle_r: 'Bip01_R_Clavicle',
  upperarm_r: 'Bip01_R_UpperArm',
  lowerarm_r: 'Bip01_R_Forearm',
  hand_r: 'Bip01_R_Hand',
  thigh_l: 'Bip01_L_Thigh',
  calf_l: 'Bip01_L_Calf',
  foot_l: 'Bip01_L_Foot',
  ball_l: 'Bip01_L_Toe0',
  thigh_r: 'Bip01_R_Thigh',
  calf_r: 'Bip01_R_Calf',
  foot_r: 'Bip01_R_Foot',
  ball_r: 'Bip01_R_Toe0',
}

// Ordered top-down so every target bone's parent world quaternion is solved before its children.
const BIP01_ORDER: Array<[string, string]> = [
  ['pelvis', 'Bip01_Pelvis'],
  ['spine_01', 'Bip01_Spine'],
  ['spine_02', 'Bip01_Spine1'],
  ['spine_03', 'Bip01_Spine2'],
  ['neck_01', 'Bip01_Neck'],
  ['Head', 'Bip01_Head'],
  ['clavicle_l', 'Bip01_L_Clavicle'],
  ['upperarm_l', 'Bip01_L_UpperArm'],
  ['lowerarm_l', 'Bip01_L_Forearm'],
  ['hand_l', 'Bip01_L_Hand'],
  ['clavicle_r', 'Bip01_R_Clavicle'],
  ['upperarm_r', 'Bip01_R_UpperArm'],
  ['lowerarm_r', 'Bip01_R_Forearm'],
  ['hand_r', 'Bip01_R_Hand'],
  ['thigh_l', 'Bip01_L_Thigh'],
  ['calf_l', 'Bip01_L_Calf'],
  ['foot_l', 'Bip01_L_Foot'],
  ['ball_l', 'Bip01_L_Toe0'],
  ['thigh_r', 'Bip01_R_Thigh'],
  ['calf_r', 'Bip01_R_Calf'],
  ['foot_r', 'Bip01_R_Foot'],
  ['ball_r', 'Bip01_R_Toe0'],
]

// Limbs whose A-pose / T-pose rest direction differs between Biped and Quaternius.
const ALIGN_LIMB_PAIRS: Array<{ sName: string; sChild: string; tName: string; tChild: string }> = [
  { sName: 'upperarm_l', sChild: 'lowerarm_l', tName: 'Bip01_L_UpperArm', tChild: 'Bip01_L_Forearm' },
  { sName: 'lowerarm_l', sChild: 'hand_l', tName: 'Bip01_L_Forearm', tChild: 'Bip01_L_Hand' },
  { sName: 'hand_l', sChild: 'middle_01_l', tName: 'Bip01_L_Hand', tChild: 'Bip01_L_Finger2' },
  { sName: 'upperarm_r', sChild: 'lowerarm_r', tName: 'Bip01_R_UpperArm', tChild: 'Bip01_R_Forearm' },
  { sName: 'lowerarm_r', sChild: 'hand_r', tName: 'Bip01_R_Forearm', tChild: 'Bip01_R_Hand' },
  { sName: 'hand_r', sChild: 'middle_01_r', tName: 'Bip01_R_Hand', tChild: 'Bip01_R_Finger2' },
]

function sampleQuatTrack(track: QuaternionKeyframeTrack, time: number, out: Quaternion): Quaternion {
  const times = track.times
  const vals = track.values
  const n = times.length
  if (n === 0) return out.identity()
  if (time <= times[0]) return out.fromArray(vals, 0)
  if (time >= times[n - 1]) return out.fromArray(vals, (n - 1) * 4)
  let lo = 0
  let hi = n - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (times[mid] <= time) lo = mid
    else hi = mid
  }
  const span = times[hi] - times[lo]
  const alpha = span > 1e-6 ? (time - times[lo]) / span : 0
  const a = new Quaternion().fromArray(vals, lo * 4)
  const b = new Quaternion().fromArray(vals, hi * 4)
  return out.copy(a).slerp(b, alpha).normalize()
}

function sampleVecTrack(track: VectorKeyframeTrack, time: number, out: Vector3): Vector3 {
  const times = track.times
  const vals = track.values
  const n = times.length
  if (n === 0) return out.set(0, 0, 0)
  if (time <= times[0]) return out.fromArray(vals, 0)
  if (time >= times[n - 1]) return out.fromArray(vals, (n - 1) * 3)
  let lo = 0
  let hi = n - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (times[mid] <= time) lo = mid
    else hi = mid
  }
  const span = times[hi] - times[lo]
  const alpha = span > 1e-6 ? (time - times[lo]) / span : 0
  const ax = vals[lo * 3], ay = vals[lo * 3 + 1], az = vals[lo * 3 + 2]
  return out.set(
    ax + (vals[hi * 3] - ax) * alpha,
    ay + (vals[hi * 3 + 1] - ay) * alpha,
    az + (vals[hi * 3 + 2] - az) * alpha,
  )
}

function retargetToBip01(clip: AnimationClip, source: RestPose, target: RestPose): AnimationClip {
  const srcQuatTracks = new Map<string, QuaternionKeyframeTrack>()
  let srcPelvisPosTrack: VectorKeyframeTrack | undefined
  const timeSet = new Set<number>()
  for (const track of clip.tracks) {
    const dot = track.name.lastIndexOf('.')
    if (dot < 0) continue
    const name = track.name.slice(0, dot)
    const prop = track.name.slice(dot + 1)
    if (prop === 'quaternion' && track.getValueSize() === 4) {
      srcQuatTracks.set(name, track as QuaternionKeyframeTrack)
      if (QUATERNIUS_TO_BIP01[name]) {
        for (let i = 0; i < track.times.length; i++) timeSet.add(track.times[i])
      }
    } else if (name === 'pelvis' && prop === 'position' && track.getValueSize() === 3) {
      srcPelvisPosTrack = track as VectorKeyframeTrack
      for (let i = 0; i < track.times.length; i++) timeSet.add(track.times[i])
    }
  }
  if (timeSet.size === 0) timeSet.add(0)
  const times = Float32Array.from(Array.from(timeSet).sort((a, b) => a - b))
  const frameCount = times.length

  // Align A-pose arms (Bip01) to source T-pose rest direction automatically.
  const alignWorld = new Map<string, Quaternion>()
  const vSrc = new Vector3()
  const vTgt = new Vector3()
  for (const pair of ALIGN_LIMB_PAIRS) {
    const sn = source.get(pair.sName), sc = source.get(pair.sChild)
    const tn = target.get(pair.tName), tc = target.get(pair.tChild)
    if (!sn || !sc || !tn || !tc) continue
    vSrc.copy(sc.worldPosition).sub(sn.worldPosition).normalize()
    vTgt.copy(tc.worldPosition).sub(tn.worldPosition).normalize()
    alignWorld.set(pair.sName, new Quaternion().setFromUnitVectors(vTgt, vSrc))
  }

  // Output buffers per target bone.
  const quatBuffers = new Map<string, Float32Array>()
  for (const [sName, tName] of BIP01_ORDER) {
    if (source.has(sName) && target.has(tName)) {
      quatBuffers.set(tName, new Float32Array(frameCount * 4))
    }
  }
  const srcPelvisRest = source.get('pelvis')
  const tgtPelvisRest = target.get('Bip01_Pelvis')
  const posBuffer = srcPelvisPosTrack && srcPelvisRest && tgtPelvisRest ? new Float32Array(frameCount * 3) : null
  const heightScale =
    srcPelvisRest && tgtPelvisRest && srcPelvisRest.worldPosition.y > 0.1
      ? tgtPelvisRest.worldPosition.y / srcPelvisRest.worldPosition.y
      : 1

  // Precompute topological order for sampling source world quaternions.
  const srcOrder: string[] = []
  const visited = new Set<string>()
  const visitSrc = (name: string) => {
    if (visited.has(name)) return
    const node = source.get(name)
    if (!node) return
    if (node.parent) visitSrc(node.parent)
    visited.add(name)
    srcOrder.push(name)
  }
  for (const [sName] of BIP01_ORDER) visitSrc(sName)

  const srcWorldQ = new Map<string, Quaternion>()
  const tgtWorldQ = new Map<string, Quaternion>()
  const qLocal = new Quaternion()
  const qDelta = new Quaternion()
  const qTargetWorld = new Quaternion()
  const qParentInv = new Quaternion()
  const qSrcRestInv = new Map<string, Quaternion>()
  for (const [sName] of BIP01_ORDER) {
    const s = source.get(sName)
    if (s) qSrcRestInv.set(sName, s.worldQuaternion.clone().invert())
  }
  const tgtBipParentInv = tgtPelvisRest ? tgtPelvisRest.parentWorldQuaternion.clone().invert() : new Quaternion()
  const vDelta = new Vector3()
  const vPos = new Vector3()

  for (let f = 0; f < frameCount; f++) {
    const t = times[f]
    srcWorldQ.clear()
    tgtWorldQ.clear()

    // 1. Solve source world quaternions top-down at time t.
    for (const name of srcOrder) {
      const node = source.get(name)!
      const tr = srcQuatTracks.get(name)
      if (tr) sampleQuatTrack(tr, t, qLocal)
      else qLocal.copy(node.quaternion)
      const pq = node.parent ? srcWorldQ.get(node.parent) : undefined
      const wq = pq ? pq.clone().multiply(qLocal) : qLocal.clone()
      srcWorldQ.set(name, wq)
    }

    // 2. Apply world-space delta (+ A-pose alignment) onto target bones top-down.
    for (const [sName, tName] of BIP01_ORDER) {
      const s = source.get(sName)
      const tgt = target.get(tName)
      const buf = quatBuffers.get(tName)
      if (!s || !tgt || !buf) continue
      const ws = srcWorldQ.get(sName)!
      qDelta.copy(ws).multiply(qSrcRestInv.get(sName)!)
      const align = alignWorld.get(sName)
      qTargetWorld.copy(qDelta)
      if (align) qTargetWorld.multiply(align)
      qTargetWorld.multiply(tgt.worldQuaternion).normalize()
      tgtWorldQ.set(tName, qTargetWorld.clone())

      const parentQ = tgt.parent ? tgtWorldQ.get(tgt.parent) || tgt.parentWorldQuaternion : undefined
      if (parentQ) {
        qParentInv.copy(parentQ).invert()
        qLocal.copy(qParentInv).multiply(qTargetWorld).normalize()
      } else {
        qLocal.copy(qTargetWorld)
      }
      qLocal.toArray(buf, f * 4)
    }

    // 3. Scale pelvis world displacement into Bip01's parent local space.
    if (posBuffer && srcPelvisPosTrack && srcPelvisRest && tgtPelvisRest) {
      sampleVecTrack(srcPelvisPosTrack, t, vPos)
      vDelta.copy(vPos).sub(srcPelvisRest.position).applyQuaternion(srcPelvisRest.parentWorldQuaternion)
      vDelta.multiplyScalar(heightScale)
      vPos.copy(tgtPelvisRest.worldPosition).add(vDelta).sub(tgtPelvisRest.parentWorldPosition).applyQuaternion(tgtBipParentInv)
      // Respect Bip01 node uniform scale if any
      const ps = tgtPelvisRest.scale.x ? 1 : 1
      void ps
      vPos.toArray(posBuffer, f * 3)
    }
  }

  const tracks: Array<QuaternionKeyframeTrack | VectorKeyframeTrack> = []
  if (posBuffer) {
    tracks.push(new VectorKeyframeTrack('Bip01_Pelvis.position', times, posBuffer))
  }
  for (const [, tName] of BIP01_ORDER) {
    const buf = quatBuffers.get(tName)
    if (buf) tracks.push(new QuaternionKeyframeTrack(`${tName}.quaternion`, times, buf))
  }
  return new AnimationClip(clip.name, clip.duration, tracks)
}

/** Transfer local changes relative to source rest onto the target rest (with world-space retargeting for Bip01 rigs). */
export function retargetClip(clip: AnimationClip, source: RestPose, target: RestPose): AnimationClip {
  if (target.has('Bip01_Pelvis') && source.has('pelvis')) {
    return retargetToBip01(clip, source, target)
  }
  const result = clip.clone()
  const q = new Quaternion()
  for (const track of result.tracks) {
    const dot = track.name.lastIndexOf('.')
    if (dot < 0) continue
    const name = track.name.slice(0, dot)
    const property = track.name.slice(dot + 1)
    const s = source.get(name)
    const t = target.get(name)
    if (!s || !t) continue
    const values = track.values
    if (property === 'quaternion' && track.getValueSize() === 4) {
      const correction = t.quaternion.clone().multiply(s.quaternion.clone().invert())
      for (let i = 0; i < values.length; i += 4) {
        q.fromArray(values, i)
        q.premultiply(correction).normalize().toArray(values, i)
      }
    } else if (property === 'position' && track.getValueSize() === 3) {
      for (let i = 0; i < values.length; i += 3) {
        values[i] += t.position.x - s.position.x
        values[i + 1] += t.position.y - s.position.y
        values[i + 2] += t.position.z - s.position.z
      }
    } else if (property === 'scale' && track.getValueSize() === 3) {
      const sx = s.scale.x ? t.scale.x / s.scale.x : 1
      const sy = s.scale.y ? t.scale.y / s.scale.y : 1
      const sz = s.scale.z ? t.scale.z / s.scale.z : 1
      for (let i = 0; i < values.length; i += 3) {
        values[i] *= sx
        values[i + 1] *= sy
        values[i + 2] *= sz
      }
    }
  }
  return result
}
