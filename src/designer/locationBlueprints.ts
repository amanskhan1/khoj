import type { AtmosphereId, BuiltinPropKind, LocationBlueprintId } from '../investigation/types'

export type Vec3 = [number, number, number]

export type BlueprintWall = {
  p: Vec3
  s: Vec3
  color?: string
  trim?: string
  label?: string
}

export type BlueprintFloor = {
  p: Vec3
  s: [number, number] // [widthX, depthZ]
  color: string
  kind: 'tile' | 'wood' | 'earth' | 'grass' | 'forest' | 'concrete' | 'rug' | 'road' | 'bath'
}

export type BlueprintSlot = {
  x: number
  y: number
  z: number
  rotationY?: number
  kind: 'floor' | 'surface' | 'wall' | 'vehicle' | 'npc'
}

export type BlueprintZone = {
  id: string
  label: string
  rect: [number, number, number, number] // [minX, maxX, minZ, maxZ]
  slots: BlueprintSlot[]
}

export type BlueprintBaseProp = {
  asset: BuiltinPropKind
  position: Vec3
  rotationY?: number
  tint?: string
  scale?: number
}

export type LocationBlueprint = {
  id: LocationBlueprintId
  label: string
  setting: 'indoor' | 'outdoor'
  defaultAtmosphere: AtmosphereId
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
  spawn: Vec3
  jeepPos: Vec3
  groundColor: string
  wallColor: string
  trimColor: string
  walls: BlueprintWall[]
  floors: BlueprintFloor[]
  signs: { text: string; position: Vec3; width: number; rotationY?: number }[]
  zones: BlueprintZone[]
  baseProps: BlueprintBaseProp[]
}

/**
 * 6 reusable Indian location blueprints.
 * Single source of truth for 3D geometry, Rapier colliders, A* pathfinding, camera walls & Minimap SVG.
 * Every doorway is >= 2.2m wide so players, companions & walkthroughs never jam.
 */
export const LOCATION_BLUEPRINTS: Record<LocationBlueprintId, LocationBlueprint> = {
  society_flat: {
    id: 'society_flat',
    label: 'Rich Society Flat',
    setting: 'indoor',
    defaultAtmosphere: 'rain_dusk',
    bounds: { minX: -10.8, maxX: 10.8, minZ: -6.9, maxZ: 12.2 },
    spawn: [0, 0.85, 4.4],
    jeepPos: [0, 0, 10.4],
    groundColor: '#1f2826',
    wallColor: '#ddd4c1',
    trimColor: '#3f564e',
    walls: [
      { p: [0, 1.4, -7.5], s: [18.2, 2.8, 0.25] },
      { p: [-9, 1.4, -1.0], s: [0.25, 2.8, 13.2] },
      { p: [9, 1.4, -1.0], s: [0.25, 2.8, 13.2] },
      // South exterior wall with 2.6m main foyer entrance at x=-1.3..1.3
      { p: [-5.15, 1.4, 5.5], s: [7.7, 2.8, 0.25] },
      { p: [5.15, 1.4, 5.5], s: [7.7, 2.8, 0.25] },
      // Exterior society courtyard curb
      { p: [-11.5, 0.7, 9.2], s: [0.25, 1.4, 7.6], color: '#394745' },
      { p: [11.5, 0.7, 9.2], s: [0.25, 1.4, 7.6], color: '#394745' },
      { p: [0, 0.7, 13.0], s: [23.2, 1.4, 0.25], color: '#394745' },
      // North bedroom partitions (2.5m doors)
      { p: [0, 1.4, -4.35], s: [0.22, 2.8, 6.3] },
      { p: [-6.0, 1.4, -1.2], s: [6.0, 2.8, 0.22] },
      { p: [6.0, 1.4, -1.2], s: [6.0, 2.8, 0.22] },
      // Kitchen divider
      { p: [-3.4, 1.4, 0.2], s: [0.22, 2.8, 2.8] },
    ],
    floors: [
      { p: [0, 0.01, -1.0], s: [18, 13], color: '#cfc4af', kind: 'tile' },
      { p: [-4.5, 0.018, -4.35], s: [8.8, 6.2], color: '#78563f', kind: 'wood' },
      { p: [4.5, 0.018, -4.35], s: [8.8, 6.2], color: '#6b4c37', kind: 'wood' },
      { p: [0.4, 0.025, 2.2], s: [4.8, 3.4], color: '#6b2a2a', kind: 'rug' },
      { p: [0, 0.014, 9.4], s: [22.6, 7.2], color: '#2d3336', kind: 'road' },
    ],
    signs: [
      { text: 'MASTER BEDROOM', position: [-6.0, 2.35, -1.0], width: 2.2 },
      { text: 'STUDY / SUITE', position: [6.0, 2.35, -1.0], width: 2.1 },
      { text: 'MODULAR KITCHEN', position: [-6.2, 2.25, -0.3], width: 2.1 },
    ],
    zones: [
      {
        id: 'living',
        label: 'Living Room',
        rect: [-3.0, 8.2, -0.8, 4.9],
        slots: [
          { x: 1.6, y: 0, z: 0.6, kind: 'floor' },
          { x: 2.4, y: 0, z: 2.4, kind: 'floor' },
          { x: 0.0, y: 0.54, z: 1.25, kind: 'surface' },
          { x: 4.9, y: 0, z: 1.8, kind: 'floor' },
          { x: 3.1, y: 0, z: 1.7, rotationY: -1.8, kind: 'npc' },
          { x: 5.8, y: 0, z: 3.2, rotationY: -2.4, kind: 'npc' },
          { x: -1.8, y: 0, z: 3.8, rotationY: 0.6, kind: 'npc' },
        ],
      },
      {
        id: 'bedroom',
        label: 'Master Bedroom',
        rect: [-8.4, -0.6, -6.9, -1.6],
        slots: [
          { x: -4.2, y: 0, z: -4.2, kind: 'floor' },
          { x: -3.2, y: 0, z: -5.8, kind: 'floor' },
          { x: -4.0, y: 0, z: -3.4, rotationY: 0.3, kind: 'npc' },
        ],
      },
      {
        id: 'study',
        label: 'Study / Bedroom 2',
        rect: [0.6, 8.4, -6.9, -1.6],
        slots: [
          { x: 2.4, y: 0.88, z: -6.5, kind: 'surface' },
          { x: 4.4, y: 0, z: -4.2, kind: 'floor' },
          { x: 4.0, y: 0, z: -3.6, rotationY: -0.4, kind: 'npc' },
        ],
      },
      {
        id: 'kitchen',
        label: 'Kitchen & Dining',
        rect: [-8.4, -3.8, -0.8, 4.9],
        slots: [
          { x: -6.0, y: 0.96, z: -0.35, kind: 'surface' },
          { x: -5.6, y: 0, z: 1.6, kind: 'floor' },
          { x: -5.0, y: 0, z: 1.5, rotationY: 1.1, kind: 'npc' },
        ],
      },
      {
        id: 'parking',
        label: 'Society Parking',
        rect: [-10.0, 10.0, 6.2, 12.0],
        slots: [
          { x: -6.2, y: 0, z: 9.2, rotationY: 0, kind: 'vehicle' },
          { x: 6.2, y: 0, z: 9.2, rotationY: 0, kind: 'vehicle' },
          { x: -5.6, y: 0, z: 7.4, kind: 'floor' },
        ],
      },
    ],
    baseProps: [
      { asset: 'sofa', position: [0.4, 0, 2.9], rotationY: 0 },
      { asset: 'coffee_table', position: [0.4, 0, 1.25] },
      { asset: 'tv_unit', position: [0.4, 0, -0.85] },
      { asset: 'dining_table', position: [5.4, 0, 2.4] },
      { asset: 'bed_double', position: [-6.8, 0, -5.6] },
      { asset: 'wardrobe', position: [-1.4, 0, -6.95] },
      { asset: 'bed_single', position: [7.0, 0, -5.8] },
      { asset: 'desk', position: [2.4, 0, -6.5] },
      { asset: 'gas_stove', position: [-6.1, 0, -0.35] },
      { asset: 'fridge', position: [-8.2, 0, 4.7] },
      { asset: 'family_photo', position: [0.95, 0.54, 1.22] },
    ],
  },

  rich_house: {
    id: 'rich_house',
    label: 'Bungalow / Rich House',
    setting: 'indoor',
    defaultAtmosphere: 'warm_evening',
    bounds: { minX: -12.0, maxX: 12.0, minZ: -8.0, maxZ: 12.8 },
    spawn: [0, 0.85, 8.2],
    jeepPos: [0, 0, 10.8],
    groundColor: '#1f2b22',
    wallColor: '#e2dac6',
    trimColor: '#4c3e30',
    walls: [
      { p: [0, 1.5, -8.5], s: [20.4, 3.0, 0.28] },
      { p: [-10.1, 1.5, -1.5], s: [0.28, 3.0, 14.2] },
      { p: [10.1, 1.5, -1.5], s: [0.28, 3.0, 14.2] },
      { p: [-5.8, 1.5, 5.5], s: [8.8, 3.0, 0.28] },
      { p: [5.8, 1.5, 5.5], s: [8.8, 3.0, 0.28] },
      { p: [-12.5, 0.7, 9.4], s: [0.25, 1.4, 8.0], color: '#495449' },
      { p: [12.5, 0.7, 9.4], s: [0.25, 1.4, 8.0], color: '#495449' },
      { p: [0, 0.7, 13.4], s: [25.2, 1.4, 0.25], color: '#495449' },
      { p: [0, 1.5, -5.0], s: [0.24, 3.0, 7.0] },
      { p: [-6.6, 1.5, -1.5], s: [6.8, 3.0, 0.24] },
      { p: [6.6, 1.5, -1.5], s: [6.8, 3.0, 0.24] },
    ],
    floors: [
      { p: [0, 0.01, -1.5], s: [20, 14], color: '#d7cab3', kind: 'tile' },
      { p: [-5.0, 0.018, -5.0], s: [9.8, 6.8], color: '#6b4b34', kind: 'wood' },
      { p: [5.0, 0.018, -5.0], s: [9.8, 6.8], color: '#63442f', kind: 'wood' },
      { p: [0, 0.025, 2.0], s: [6.0, 4.0], color: '#6a2626', kind: 'rug' },
      { p: [0, 0.014, 9.5], s: [25, 8], color: '#263b29', kind: 'grass' },
    ],
    signs: [
      { text: 'BUNGALOW HALL', position: [0, 2.6, 5.75], width: 2.8 },
    ],
    zones: [
      {
        id: 'living',
        label: 'Grand Drawing Room',
        rect: [-6.0, 8.0, -0.8, 4.8],
        slots: [
          { x: 1.8, y: 0, z: 0.6, kind: 'floor' },
          { x: -1.8, y: 0, z: 1.2, kind: 'floor' },
          { x: 0, y: 0.54, z: 1.3, kind: 'surface' },
          { x: 3.6, y: 0, z: 2.0, rotationY: -1.8, kind: 'npc' },
          { x: -3.2, y: 0, z: 2.2, rotationY: 1.4, kind: 'npc' },
        ],
      },
      {
        id: 'bedroom',
        label: 'Master Suite',
        rect: [-9.4, -0.8, -7.8, -2.0],
        slots: [
          { x: -4.2, y: 0, z: -4.5, kind: 'floor' },
          { x: -4.0, y: 0, z: -3.2, rotationY: 0.2, kind: 'npc' },
        ],
      },
      {
        id: 'study',
        label: 'Private Study',
        rect: [0.8, 9.4, -7.8, -2.0],
        slots: [
          { x: 3.5, y: 0.88, z: -7.2, kind: 'surface' },
          { x: 4.5, y: 0, z: -4.2, rotationY: -0.4, kind: 'npc' },
        ],
      },
      {
        id: 'parking',
        label: 'Front Lawn / Driveway',
        rect: [-11.0, 11.0, 6.2, 12.2],
        slots: [
          { x: -6.8, y: 0, z: 9.6, rotationY: 0, kind: 'vehicle' },
          { x: 6.8, y: 0, z: 9.6, rotationY: 0, kind: 'vehicle' },
        ],
      },
    ],
    baseProps: [
      { asset: 'sofa', position: [0, 0, 3.0] },
      { asset: 'coffee_table', position: [0, 0, 1.3] },
      { asset: 'dining_table', position: [6.4, 0, 2.2] },
      { asset: 'bed_double', position: [-7.4, 0, -6.2] },
      { asset: 'wardrobe', position: [-1.6, 0, -7.9] },
      { asset: 'desk', position: [3.5, 0, -7.2] },
      { asset: 'safe_box', position: [8.4, 0, -7.2] },
      { asset: 'tree_leafy', position: [-10.5, 0, 10.2] },
      { asset: 'tree_leafy', position: [10.5, 0, 10.2] },
    ],
  },

  simple_home: {
    id: 'simple_home',
    label: 'Simple Family Home',
    setting: 'indoor',
    defaultAtmosphere: 'warm_evening',
    bounds: { minX: -8.6, maxX: 8.6, minZ: -6.0, maxZ: 10.8 },
    spawn: [0, 0.85, 6.4],
    jeepPos: [0, 0, 9.2],
    groundColor: '#252620',
    wallColor: '#c9bfae',
    trimColor: '#4c5c50',
    walls: [
      { p: [0, 1.35, -6.2], s: [13.2, 2.7, 0.24] },
      { p: [-6.6, 1.35, -1.0], s: [0.24, 2.7, 10.6] },
      { p: [6.6, 1.35, -1.0], s: [0.24, 2.7, 10.6] },
      { p: [-3.9, 1.35, 4.2], s: [5.4, 2.7, 0.24] },
      { p: [3.9, 1.35, 4.2], s: [5.4, 2.7, 0.24] },
      { p: [-2.8, 1.35, -1.2], s: [7.6, 2.7, 0.22] },
    ],
    floors: [
      { p: [0, 0.01, -1.0], s: [13, 10.2], color: '#a89f8d', kind: 'concrete' },
      { p: [0, 0.014, 7.8], s: [18, 7.0], color: '#5f5542', kind: 'earth' },
    ],
    signs: [
      { text: 'RESIDENCE', position: [0, 2.4, 4.42], width: 2.0 },
    ],
    zones: [
      {
        id: 'room',
        label: 'Main Room',
        rect: [-6.0, 5.8, -0.8, 3.6],
        slots: [
          { x: 1.5, y: 0, z: 0.9, kind: 'floor' },
          { x: -1.6, y: 0, z: 1.8, kind: 'floor' },
          { x: 2.4, y: 0, z: 1.5, rotationY: -1.6, kind: 'npc' },
          { x: -2.6, y: 0, z: 1.5, rotationY: 1.2, kind: 'npc' },
        ],
      },
      {
        id: 'bedroom',
        label: 'Inner Bedroom',
        rect: [-5.8, 5.8, -5.6, -1.8],
        slots: [
          { x: 2.8, y: 0, z: -3.6, kind: 'floor' },
          { x: 2.2, y: 0, z: -2.8, rotationY: -0.5, kind: 'npc' },
        ],
      },
      {
        id: 'courtyard',
        label: 'Front Courtyard',
        rect: [-7.5, 7.5, 4.8, 9.8],
        slots: [
          { x: -4.2, y: 0, z: 6.4, kind: 'floor' },
          { x: 4.5, y: 0, z: 6.2, rotationY: 0, kind: 'npc' },
        ],
      },
    ],
    baseProps: [
      { asset: 'bed_single', position: [-4.6, 0, -4.4] },
      { asset: 'wardrobe', position: [5.4, 0, -5.4] },
      { asset: 'gas_stove', position: [-5.0, 0, 1.0] },
      { asset: 'charpai', position: [-4.2, 0, 2.8] },
      { asset: 'chair', position: [3.2, 0, 0.2] },
      { asset: 'lantern', position: [0.6, 0, 0.2] },
    ],
  },

  chawl: {
    id: 'chawl',
    label: 'Mumbai / Old-City Chawl',
    setting: 'outdoor',
    defaultAtmosphere: 'rain_dusk',
    bounds: { minX: -12.0, maxX: 12.0, minZ: -8.6, maxZ: 11.4 },
    spawn: [0, 0.85, 6.8],
    jeepPos: [0, 0, 9.8],
    groundColor: '#242522',
    wallColor: '#b5ab94',
    trimColor: '#41615c',
    walls: [
      // Back row wall of 3 shared chawl tenements (wide 2.4m doors into each kholi!)
      { p: [0, 1.5, -8.5], s: [22.4, 3.0, 0.26] },
      { p: [-11.1, 1.5, -4.5], s: [0.26, 3.0, 8.2] },
      { p: [11.1, 1.5, -4.5], s: [0.26, 3.0, 8.2] },
      // Dividers between Kholi 101 (-11..-3.7), Kholi 102 (-3.7..3.7), Kholi 103 (3.7..11)
      { p: [-3.7, 1.5, -4.5], s: [0.22, 3.0, 8.0] },
      { p: [3.7, 1.5, -4.5], s: [0.22, 3.0, 8.0] },
      // Front corridor wall segments leaving 2.4m open door per room!
      { p: [-9.8, 1.5, -0.5], s: [2.6, 3.0, 0.24] },
      { p: [-4.9, 1.5, -0.5], s: [2.4, 3.0, 0.24] },
      { p: [-2.4, 1.5, -0.5], s: [2.6, 3.0, 0.24] },
      { p: [2.4, 1.5, -0.5], s: [2.6, 3.0, 0.24] },
      { p: [4.9, 1.5, -0.5], s: [2.4, 3.0, 0.24] },
      { p: [9.8, 1.5, -0.5], s: [2.6, 3.0, 0.24] },
      // Courtyard front railing stubs
      { p: [-12.0, 0.65, 5.2], s: [0.25, 1.3, 12.2], color: '#535852' },
      { p: [12.0, 0.65, 5.2], s: [0.25, 1.3, 12.2], color: '#535852' },
    ],
    floors: [
      { p: [0, 0.01, -4.5], s: [22, 8.0], color: '#9c9282', kind: 'concrete' },
      { p: [0, 0.012, 2.2], s: [24, 5.6], color: '#6b6d66', kind: 'concrete' },
      { p: [0, 0.01, 8.4], s: [24, 6.8], color: '#2b3032', kind: 'road' },
    ],
    signs: [
      { text: 'SHANTI CHAWL · 101', position: [-7.3, 2.55, -0.26], width: 2.3 },
      { text: 'ROOM 102', position: [0, 2.55, -0.26], width: 1.9 },
      { text: 'ROOM 103', position: [7.3, 2.55, -0.26], width: 1.9 },
    ],
    zones: [
      {
        id: 'corridor',
        label: 'Shared Corridor',
        rect: [-10.6, 10.6, 0.2, 4.6],
        slots: [
          { x: -3.2, y: 0, z: 2.2, kind: 'floor' },
          { x: 3.4, y: 0, z: 2.2, kind: 'floor' },
          { x: 0.0, y: 0, z: 2.5, kind: 'floor' },
          { x: -5.4, y: 0, z: 1.8, rotationY: 0.4, kind: 'npc' },
          { x: 5.6, y: 0, z: 1.8, rotationY: -0.4, kind: 'npc' },
          { x: 0.2, y: 0, z: 1.4, rotationY: 0, kind: 'npc' },
        ],
      },
      {
        id: 'room',
        label: 'Room 101 (Victim / Resident)',
        rect: [-10.5, -4.3, -7.9, -1.1],
        slots: [
          { x: -6.8, y: 0, z: -4.2, kind: 'floor' },
          { x: -8.6, y: 0.88, z: -7.1, kind: 'surface' },
          { x: -6.4, y: 0, z: -3.2, rotationY: 0.2, kind: 'npc' },
        ],
      },
      {
        id: 'room2',
        label: 'Room 102',
        rect: [-3.1, 3.1, -7.9, -1.1],
        slots: [
          { x: 0, y: 0, z: -4.2, kind: 'floor' },
          { x: 0.8, y: 0, z: -3.6, rotationY: -0.2, kind: 'npc' },
        ],
      },
      {
        id: 'room3',
        label: 'Room 103',
        rect: [4.3, 10.5, -7.9, -1.1],
        slots: [
          { x: 7.2, y: 0, z: -4.2, kind: 'floor' },
          { x: 6.4, y: 0, z: -3.4, rotationY: 0.3, kind: 'npc' },
        ],
      },
    ],
    baseProps: [
      { asset: 'chawl_bench', position: [-9.2, 0, 3.6] },
      { asset: 'chawl_bench', position: [9.0, 0, 3.6] },
      { asset: 'hand_pump', position: [8.8, 0, 1.2] },
      { asset: 'bed_single', position: [-9.8, 0, -6.2] },
      { asset: 'bed_single', position: [-2.4, 0, -6.2] },
      { asset: 'charpai', position: [8.8, 0, -6.2] },
      { asset: 'gas_stove', position: [-5.4, 0, -7.4] },
      { asset: 'lantern', position: [-0.8, 0, -0.1] },
      { asset: 'lantern', position: [6.4, 0, -0.1] },
    ],
  },

  village: {
    id: 'village',
    label: 'Gaon / Village Home',
    setting: 'outdoor',
    defaultAtmosphere: 'warm_evening',
    bounds: { minX: -13.0, maxX: 13.0, minZ: -11.0, maxZ: 12.2 },
    spawn: [0, 0.85, 7.6],
    jeepPos: [0, 0, 10.4],
    groundColor: '#3a3829',
    wallColor: '#c7b08a',
    trimColor: '#6b4d32',
    walls: [
      // Small village cottage (north-west) with wide 2.4m door
      { p: [-5.2, 1.35, -8.5], s: [8.4, 2.7, 0.28] },
      { p: [-9.3, 1.35, -5.0], s: [0.28, 2.7, 7.2] },
      { p: [-1.1, 1.35, -5.0], s: [0.28, 2.7, 7.2] },
      { p: [-7.7, 1.35, -1.5], s: [3.2, 2.7, 0.28] },
      { p: [-2.5, 1.35, -1.5], s: [2.8, 2.7, 0.28] },
      // Low village mud boundary walls
      { p: [-13.2, 0.7, 0.5], s: [0.3, 1.4, 22.8], color: '#8d795a' },
      { p: [13.2, 0.7, 0.5], s: [0.3, 1.4, 22.8], color: '#8d795a' },
      { p: [0, 0.7, -11.2], s: [26.8, 1.4, 0.3], color: '#8d795a' },
    ],
    floors: [
      { p: [0, 0.01, 0.5], s: [26.4, 23.8], color: '#6b5c42', kind: 'earth' },
      { p: [-5.2, 0.018, -5.0], s: [8.0, 6.8], color: '#8a7456', kind: 'concrete' },
      { p: [5.5, 0.016, 4.0], s: [12.0, 14.0], color: '#4f483b', kind: 'road' },
    ],
    signs: [
      { text: 'GAON NIWAS', position: [-5.2, 2.45, -1.25], width: 2.2 },
    ],
    zones: [
      {
        id: 'room',
        label: 'Village House Interior',
        rect: [-8.7, -1.7, -7.9, -2.0],
        slots: [
          { x: -4.8, y: 0, z: -4.8, kind: 'floor' },
          { x: -5.2, y: 0, z: -3.5, rotationY: 0, kind: 'npc' },
        ],
      },
      {
        id: 'courtyard',
        label: 'Aangan (Courtyard)',
        rect: [-10.0, 1.5, 0.0, 6.2],
        slots: [
          { x: -4.2, y: 0, z: 2.6, kind: 'floor' },
          { x: -1.8, y: 0, z: 1.5, kind: 'floor' },
          { x: -3.0, y: 0, z: 1.6, rotationY: 0.4, kind: 'npc' },
          { x: -7.2, y: 0, z: 2.0, rotationY: 1.2, kind: 'npc' },
        ],
      },
      {
        id: 'parking',
        label: 'Lane / Car Spot',
        rect: [2.5, 11.2, -5.5, 7.2],
        slots: [
          { x: 6.4, y: 0, z: -1.2, rotationY: Math.PI / 2, kind: 'vehicle' },
          { x: 4.0, y: 0, z: -1.0, kind: 'floor' },
          { x: 8.6, y: 0, z: -1.2, kind: 'floor' },
          { x: 4.2, y: 0, z: 2.0, rotationY: -0.9, kind: 'npc' },
        ],
      },
    ],
    baseProps: [
      { asset: 'charpai', position: [-6.6, 0, -6.2] },
      { asset: 'charpai', position: [-6.8, 0, 2.8] },
      { asset: 'hand_pump', position: [-10.4, 0, 3.6] },
      { asset: 'lantern', position: [-3.2, 0, 0.1] },
      { asset: 'tree_leafy', position: [10.4, 0, -7.8] },
      { asset: 'tree_leafy', position: [-10.8, 0, -8.8] },
      { asset: 'bush', position: [10.2, 0, 4.8] },
      { asset: 'gas_stove', position: [-2.8, 0, -7.2] },
    ],
  },

  forest: {
    id: 'forest',
    label: 'Pine Forest Crime Scene',
    setting: 'outdoor',
    defaultAtmosphere: 'fog_forest',
    bounds: { minX: -13.2, maxX: 13.2, minZ: -12.6, maxZ: 12.6 },
    spawn: [0, 0.85, 5.2],
    jeepPos: [0, 0, 10.6],
    groundColor: '#1b261d',
    wallColor: '#2d3b2f',
    trimColor: '#1a241c',
    walls: [
      // Natural forest perimeter fence/boundary
      { p: [0, 0.75, -13.0], s: [27.0, 1.5, 0.3], color: '#2b3a2e' },
      { p: [-13.6, 0.75, 0], s: [0.3, 1.5, 26.4], color: '#2b3a2e' },
      { p: [13.6, 0.75, 0], s: [0.3, 1.5, 26.4], color: '#2b3a2e' },
      { p: [0, 0.75, 13.2], s: [27.0, 1.5, 0.3], color: '#2b3a2e' },
    ],
    floors: [
      { p: [0, 0.01, 0], s: [27.2, 26.4], color: '#253624', kind: 'forest' },
      // Muddy vehicle trail leading from jeep straight into the clearing!
      { p: [0, 0.02, 2.5], s: [4.8, 19.0], color: '#4d4131', kind: 'earth' },
      // Forest clearing mound at north-center
      { p: [0, 0.022, -5.2], s: [11.0, 7.6], color: '#38462c', kind: 'grass' },
    ],
    signs: [
      { text: 'RESERVE FOREST · TRAIL 4', position: [-3.4, 1.8, 7.8], width: 2.6 },
    ],
    zones: [
      {
        id: 'clearing',
        label: 'Forest Clearing',
        rect: [-5.2, 5.2, -8.5, -1.8],
        slots: [
          { x: 0.4, y: 0, z: -5.4, kind: 'floor' },
          { x: -2.4, y: 0, z: -4.2, kind: 'floor' },
          { x: 2.8, y: 0, z: -3.6, kind: 'floor' },
          { x: -3.8, y: 0, z: -6.0, rotationY: 0.9, kind: 'npc' },
          { x: 3.6, y: 0, z: -5.8, rotationY: -0.9, kind: 'npc' },
        ],
      },
      {
        id: 'trail',
        label: 'Vehicle Mud Trail',
        rect: [-2.4, 2.4, -1.5, 7.2],
        slots: [
          { x: 0.0, y: 0, z: 2.6, rotationY: 0, kind: 'vehicle' },
          { x: 0.0, y: 0, z: 0.2, kind: 'floor' },
          { x: -1.6, y: 0, z: 4.5, rotationY: 1.0, kind: 'npc' },
        ],
      },
    ],
    baseProps: [
      { asset: 'tree_pine', position: [-9.8, 0, -9.2], scale: 1.2 },
      { asset: 'tree_pine', position: [-6.4, 0, -10.4], scale: 1.0 },
      { asset: 'tree_pine', position: [6.8, 0, -10.2], scale: 1.15 },
      { asset: 'tree_pine', position: [10.4, 0, -8.4], scale: 1.05 },
      { asset: 'tree_pine', position: [-10.8, 0, -2.5], scale: 1.1 },
      { asset: 'tree_pine', position: [10.6, 0, -2.0], scale: 1.2 },
      { asset: 'tree_pine', position: [-9.6, 0, 4.4], scale: 1.0 },
      { asset: 'tree_pine', position: [9.8, 0, 4.6], scale: 1.05 },
      { asset: 'tree_leafy', position: [-6.8, 0, 0.8], scale: 0.95 },
      { asset: 'tree_leafy', position: [7.2, 0, 1.4], scale: 0.9 },
      { asset: 'rock', position: [-5.6, 0, -7.2] },
      { asset: 'rock', position: [6.2, 0, -6.4], scale: 0.9 },
      { asset: 'log', position: [5.0, 0, -3.2], rotationY: 0.45 },
      { asset: 'bush', position: [-4.8, 0, 3.2] },
      { asset: 'bush', position: [5.2, 0, 2.8] },
      { asset: 'bush', position: [-6.4, 0, -4.6] },
    ],
  },
}

export function getLocationBlueprint(id: string): LocationBlueprint | null {
  return LOCATION_BLUEPRINTS[id as LocationBlueprintId] || null
}
