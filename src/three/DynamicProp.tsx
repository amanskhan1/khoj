import { Component, Suspense, useEffect, useState } from 'react'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { Group } from 'three'
import type { BuiltinPropKind, WorldObject } from '../investigation/types'
import { getAssetSpec } from '../designer/assetLibrary'
import { AssetLibraryMesh } from './AssetLibraryMesh'

const PROP_CACHE_NAME = 'khoj-props-v1'
const glbMemoryCache = new Map<string, Promise<Group>>()

export function isAllowedAssetUrl(url: string, allowedHosts: string[] = []): boolean {
  if (url.startsWith('/')) return true
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:') return false
    if (allowedHosts.length === 0) return false
    return allowedHosts.some(host => parsed.hostname === host || parsed.hostname.endsWith(`.${host}`))
  } catch {
    return false
  }
}

async function fetchCachedGlb(url: string): Promise<ArrayBuffer> {
  if (typeof caches !== 'undefined') {
    const cache = await caches.open(PROP_CACHE_NAME)
    const hit = await cache.match(url)
    if (hit) return hit.arrayBuffer()
    const res = await fetch(url)
    if (!res.ok) throw new Error(`Prop download failed (${res.status})`)
    await cache.put(url, res.clone())
    return res.arrayBuffer()
  }
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Prop download failed (${res.status})`)
  return res.arrayBuffer()
}

function loadRemoteGlb(url: string): Promise<Group> {
  let pending = glbMemoryCache.get(url)
  if (!pending) {
    pending = fetchCachedGlb(url).then(buf =>
      new Promise<Group>((resolve, reject) => {
        new GLTFLoader().parse(buf, '', gltf => resolve(gltf.scene), reject)
      }),
    )
    glbMemoryCache.set(url, pending)
  }
  return pending
}

class PropBoundary extends Component<{ fallback: React.ReactNode; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

function RemoteGlbProp({ url, fallback }: { url: string; fallback: React.ReactNode }) {
  const [scene, setScene] = useState<Group | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let alive = true
    loadRemoteGlb(url)
      .then(g => {
        if (alive) setScene(g.clone(true))
      })
      .catch(() => {
        if (alive) setFailed(true)
      })
    return () => {
      alive = false
    }
  }, [url])
  if (failed || !scene) return <>{fallback}</>
  return <primitive object={scene} />
}

/**
 * Renders a case-defined WorldObject using either a built-in library prop OR a
 * runtime-downloaded, CacheStorage-cached GLB from an allowlisted HTTPS CDN URL.
 */
export function DynamicProp({
  item,
  allowedHosts = [],
}: {
  item: WorldObject
  allowedHosts?: string[]
}) {
  const rawKind = item.fallbackProp || item.prop
  const spec = getAssetSpec(rawKind)
  const safeKind: BuiltinPropKind = spec ? spec.id : 'evidence_box'
  const fallback = <AssetLibraryMesh kind={safeKind} tint={item.tint} />
  const canLoadRemote = !!item.modelUrl && isAllowedAssetUrl(item.modelUrl, allowedHosts)
  return (
    <group
      position={item.position}
      rotation={item.rotation || [0, 0, 0]}
      scale={item.scale ?? 1}
    >
      {canLoadRemote ? (
        <PropBoundary fallback={fallback}>
          <Suspense fallback={fallback}>
            <RemoteGlbProp url={item.modelUrl!} fallback={fallback} />
          </Suspense>
        </PropBoundary>
      ) : (
        fallback
      )}
    </group>
  )
}
