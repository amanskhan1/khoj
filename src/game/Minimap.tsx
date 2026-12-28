import { academyJeepPos, academyWalls, flatJeepPos, flatWalls, stationJeepPos, walls, type Point, type SceneId } from './floorplan'
import type { SceneTemplateId } from '../investigation/types'
import type { CompiledScenePlan } from '../designer/caseDesigner'

export type MinimapNpc = { id: string; label: string; position: Point }

export function Minimap({
  scene,
  sceneTemplate = 'academy',
  crimeSceneLabel = 'CRICKET ACADEMY',
  customPlan,
  playerPos,
  playerYaw,
  objectivePoint,
  npcs,
}: {
  scene: SceneId
  sceneTemplate?: SceneTemplateId
  crimeSceneLabel?: string
  customPlan?: CompiledScenePlan | null
  playerPos: Point
  playerYaw: number
  objectivePoint: Point | null
  npcs: MinimapNpc[]
}) {
  const isStation = scene === 'station'
  const isCustom = !isStation && !!customPlan
  const isFlat = !isStation && !isCustom && sceneTemplate === 'flat_2bhk'
  const viewBox = isCustom
    ? `${customPlan!.bounds.minX - 2} ${customPlan!.bounds.minZ - 2} ${customPlan!.bounds.maxX - customPlan!.bounds.minX + 4} ${customPlan!.bounds.maxZ - customPlan!.bounds.minZ + 4}`
    : isStation
      ? '-14 -11 28 30'
      : isFlat
        ? '-13 -10 26 25'
        : '-16 -16 32 32'
  const wallList = isCustom ? customPlan!.walls : isStation ? walls : isFlat ? flatWalls : academyWalls
  const jeep = isCustom ? customPlan!.jeepPos : isStation ? stationJeepPos : isFlat ? flatJeepPos : academyJeepPos
  const deg = (playerYaw * 180) / Math.PI

  return (
    <div className="minimap-shell" aria-label="Area minimap">
      <div className="minimap-compass">N</div>
      <div className="minimap-frame">
        <span className="mm-corner tl" aria-hidden="true" />
        <span className="mm-corner tr" aria-hidden="true" />
        <span className="mm-corner bl" aria-hidden="true" />
        <span className="mm-corner br" aria-hidden="true" />
        <svg viewBox={viewBox} className="minimap-svg">
          <defs>
            <radialGradient id="mm-fov" cx="50%" cy="100%" r="100%">
              <stop offset="0%" stopColor="#f5cf6b" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#f5cf6b" stopOpacity="0" />
            </radialGradient>
            <pattern id="mm-grid" width="4" height="4" patternUnits="userSpaceOnUse">
              <path d="M 4 0 L 0 0 0 4" fill="none" stroke="rgba(160, 200, 180, 0.08)" strokeWidth="0.18" />
            </pattern>
          </defs>

          {/* Tactical grid backdrop */}
          <rect x="-20" y="-20" width="40" height="44" fill="#091311" />
          <rect x="-20" y="-20" width="40" height="44" fill="url(#mm-grid)" />

          {/* Floor outline */}
          {isCustom ? (
            <>
              {customPlan!.floors.map((fl, i) => (
                <rect
                  key={`cf-${i}`}
                  x={fl.p[0] - fl.s[0] / 2}
                  y={fl.p[2] - fl.s[1] / 2}
                  width={fl.s[0]}
                  height={fl.s[1]}
                  fill={fl.kind === 'forest' ? '#1c2f1f' : fl.kind === 'grass' ? '#243a25' : fl.kind === 'earth' ? '#403425' : fl.kind === 'road' ? '#1f2527' : '#2a2d29'}
                />
              ))}
              {customPlan!.props.map(cp => (
                <circle key={`cp-${cp.id}`} cx={cp.position[0]} cy={cp.position[2]} r="0.45" fill="#f5c542" opacity="0.85" />
              ))}
            </>
          ) : isStation ? (
            <>
              <rect x="-12" y="-9" width="24" height="18" fill="#142722" stroke="#2c4a40" strokeWidth="0.25" />
              <rect x="-12" y="11.7" width="24" height="5.5" fill="#1f272a" />
            </>
          ) : isFlat ? (
            <>
              <rect x="-9" y="-7.5" width="18" height="13" fill="#2c2924" stroke="#536860" strokeWidth="0.25" />
              <rect x="-8.9" y="-7.4" width="8.8" height="6.1" fill="#3a2d24" />
              <rect x="0.1" y="-7.4" width="8.8" height="6.1" fill="#362c25" />
              <rect x="4.5" y="-1.1" width="4.4" height="6.5" fill="#223638" />
              <rect x="-11" y="6.2" width="22" height="6.8" fill="#1f272a" />
            </>
          ) : (
            <>
              <rect x="-14" y="-13.8" width="28" height="27.6" fill="#16291e" stroke="#2c4a38" strokeWidth="0.25" />
              <rect x="-11.2" y="-6.7" width="6.6" height="7.5" fill="#322820" />
              <rect x="-5.5" y="-12.8" width="11" height="4.8" fill="#203136" />
              <rect x="6.6" y="-9" width="3.2" height="11" fill="#24472d" />
              <rect x="-14" y="8.2" width="28" height="4.6" fill="#1f272a" />
            </>
          )}

          {/* Subtle radar range rings centered on player */}
          <g transform={`translate(${playerPos[0]}, ${playerPos[2]})`} opacity="0.28">
            <circle r="5" fill="none" stroke="#9ac2ad" strokeWidth="0.18" strokeDasharray="0.9 0.7" />
            <circle r="10" fill="none" stroke="#9ac2ad" strokeWidth="0.16" />
          </g>

          {/* Walls */}
          {wallList.map((w, i) => (
            <rect
              key={i}
              x={w.p[0] - w.s[0] / 2}
              y={w.p[2] - w.s[2] / 2}
              width={w.s[0]}
              height={w.s[2]}
              fill="#97b0a0"
            />
          ))}

          {/* Police Jeep */}
          <g transform={`translate(${jeep[0]}, ${jeep[2]})`}>
            <rect x="-2" y="-1" width="4" height="2" rx="0.45" fill="#ece8da" stroke="#3b82f6" strokeWidth="0.45" />
            <rect x="-0.45" y="-0.6" width="0.9" height="1.2" fill="#ef4444" />
          </g>

          {/* NPCs */}
          {npcs.map(npc => (
            <g key={npc.id} transform={`translate(${npc.position[0]}, ${npc.position[2]})`}>
              <circle r="1.05" fill="#68c3f8" opacity="0.22" />
              <circle r="0.68" fill="#7bd0ff" stroke="#081311" strokeWidth="0.28" />
            </g>
          ))}

          {/* Objective pulsing diamond beacon */}
          {objectivePoint && (
            <g transform={`translate(${objectivePoint[0]}, ${objectivePoint[2]})`}>
              <circle r="1.4" fill="#f5c542" opacity="0.32">
                <animate attributeName="r" values="0.9;2.7;0.9" dur="1.8s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.7;0.06;0.7" dur="1.8s" repeatCount="indefinite" />
              </circle>
              <polygon points="0,-1.05 1.05,0 0,1.05 -1.05,0" fill="#ffd45c" stroke="#181205" strokeWidth="0.24" />
            </g>
          )}

          {/* Player FOV cone + tactical chevron */}
          <g transform={`translate(${playerPos[0]}, ${playerPos[2]}) rotate(${deg})`}>
            <path d="M 0 0 L -3.2 -5.8 A 6.6 6.6 0 0 1 3.2 -5.8 Z" fill="url(#mm-fov)" />
            <polygon points="0,-1.55 1.05,1.15 0,0.5 -1.05,1.15" fill="#fff7d6" stroke="#0b1512" strokeWidth="0.32" />
          </g>
        </svg>
      </div>
      <div className="minimap-label">{isStation ? 'POLICE STATION' : isCustom ? customPlan!.subtitle : crimeSceneLabel}</div>
    </div>
  )
}
