import type { BuiltinPropKind } from '../investigation/types'

export type AssetCategory = 'furniture' | 'household' | 'investigation' | 'outdoor' | 'building'
export type AssetSetting = 'indoor' | 'outdoor' | 'both'
export type AssetPlacement = 'floor' | 'surface' | 'wall'

export type AssetSpec = {
  id: BuiltinPropKind
  label: string
  category: AssetCategory
  setting: AssetSetting
  placement: AssetPlacement
  size: [number, number, number] // [width, height, depth] in metres
  roomTags: string[]
  interactable: boolean
  hasCollider: boolean
  keywords: string[]
}

/**
 * Single source of truth for KHOJ's searchable 3D prop library.
 * Used by both the Case Designer (semantic placement + collision/missing-asset validation)
 * and the 3D AssetLibraryMesh renderer.
 */
export const ASSET_LIBRARY: AssetSpec[] = [
  // --- Furniture ---
  { id: 'sofa', label: 'Sofa', category: 'furniture', setting: 'indoor', placement: 'floor', size: [2.6, 0.9, 0.95], roomTags: ['living', 'hall'], interactable: false, hasCollider: true, keywords: ['sofa', 'couch', 'settee'] },
  { id: 'bed_double', label: 'Double Bed', category: 'furniture', setting: 'indoor', placement: 'floor', size: [2.2, 0.75, 2.5], roomTags: ['bedroom'], interactable: false, hasCollider: true, keywords: ['double bed', 'bed', 'master bed'] },
  { id: 'bed_single', label: 'Single Bed', category: 'furniture', setting: 'indoor', placement: 'floor', size: [1.25, 0.65, 2.1], roomTags: ['bedroom', 'room'], interactable: false, hasCollider: true, keywords: ['single bed', 'cot'] },
  { id: 'dining_table', label: 'Dining Table', category: 'furniture', setting: 'indoor', placement: 'floor', size: [1.8, 0.84, 1.05], roomTags: ['dining', 'living', 'kitchen'], interactable: false, hasCollider: true, keywords: ['dining', 'table'] },
  { id: 'coffee_table', label: 'Coffee Table', category: 'furniture', setting: 'indoor', placement: 'floor', size: [1.4, 0.52, 0.78], roomTags: ['living'], interactable: false, hasCollider: true, keywords: ['coffee table', 'center table'] },
  { id: 'desk', label: 'Study Desk', category: 'furniture', setting: 'indoor', placement: 'floor', size: [1.8, 0.86, 0.85], roomTags: ['study', 'bedroom', 'office', 'room'], interactable: false, hasCollider: true, keywords: ['desk', 'study table', 'office desk'] },
  { id: 'chair', label: 'Wooden Chair', category: 'furniture', setting: 'both', placement: 'floor', size: [0.55, 0.9, 0.55], roomTags: ['living', 'dining', 'study', 'room', 'courtyard'], interactable: false, hasCollider: false, keywords: ['chair', 'stool'] },
  { id: 'wardrobe', label: 'Wardrobe', category: 'furniture', setting: 'indoor', placement: 'floor', size: [1.7, 2.0, 0.65], roomTags: ['bedroom', 'room'], interactable: true, hasCollider: true, keywords: ['wardrobe', 'almirah', 'cupboard', 'closet'] },
  { id: 'fridge', label: 'Refrigerator', category: 'furniture', setting: 'indoor', placement: 'floor', size: [0.85, 1.85, 0.85], roomTags: ['kitchen'], interactable: false, hasCollider: true, keywords: ['fridge', 'refrigerator'] },
  { id: 'gas_stove', label: 'Kitchen Counter & Stove', category: 'furniture', setting: 'indoor', placement: 'floor', size: [2.2, 0.96, 0.82], roomTags: ['kitchen'], interactable: false, hasCollider: true, keywords: ['stove', 'gas', 'kitchen counter', 'burner'] },
  { id: 'tv_unit', label: 'TV Console', category: 'furniture', setting: 'indoor', placement: 'floor', size: [1.9, 0.75, 0.45], roomTags: ['living'], interactable: false, hasCollider: true, keywords: ['tv', 'television', 'console'] },
  { id: 'charpai', label: 'Charpai (Village Cot)', category: 'furniture', setting: 'both', placement: 'floor', size: [1.9, 0.5, 0.98], roomTags: ['courtyard', 'room', 'village'], interactable: false, hasCollider: true, keywords: ['charpai', 'khaat', 'village bed', 'cot'] },
  { id: 'chawl_bench', label: 'Chawl Bench', category: 'furniture', setting: 'both', placement: 'floor', size: [1.8, 0.52, 0.55], roomTags: ['corridor', 'courtyard', 'lane'], interactable: false, hasCollider: true, keywords: ['bench', 'seat'] },

  // --- Household ---
  { id: 'family_photo', label: 'Family Photo Frame', category: 'household', setting: 'indoor', placement: 'surface', size: [0.28, 0.34, 0.08], roomTags: ['living', 'bedroom', 'study', 'room'], interactable: true, hasCollider: false, keywords: ['family photo', 'photo frame', 'picture', 'portrait'] },
  { id: 'lantern', label: 'Lantern / Oil Lamp', category: 'household', setting: 'both', placement: 'floor', size: [0.26, 0.42, 0.26], roomTags: ['courtyard', 'corridor', 'room', 'forest', 'lane'], interactable: false, hasCollider: false, keywords: ['lantern', 'lamp', 'diya', 'light'] },
  { id: 'laptop', label: 'Laptop', category: 'household', setting: 'indoor', placement: 'surface', size: [0.42, 0.28, 0.32], roomTags: ['study', 'living', 'office', 'bedroom'], interactable: true, hasCollider: false, keywords: ['laptop', 'computer', 'notebook pc'] },
  { id: 'safe_box', label: 'Locked Safe', category: 'household', setting: 'indoor', placement: 'floor', size: [0.68, 0.72, 0.58], roomTags: ['bedroom', 'study', 'office', 'room'], interactable: true, hasCollider: true, keywords: ['safe', 'locker', 'vault'] },
  { id: 'cricket_bag', label: 'Duffel / Kit Bag', category: 'household', setting: 'both', placement: 'floor', size: [0.85, 0.45, 0.42], roomTags: ['room', 'living', 'courtyard', 'corridor', 'office'], interactable: true, hasCollider: false, keywords: ['bag', 'duffel', 'kit bag', 'suitcase', 'luggage'] },
  { id: 'parcel_box', label: 'Parcel Box', category: 'household', setting: 'both', placement: 'floor', size: [0.5, 0.38, 0.45], roomTags: ['living', 'corridor', 'courtyard', 'office', 'room'], interactable: true, hasCollider: false, keywords: ['parcel', 'box', 'package', 'carton'] },
  { id: 'chai_stain', label: 'Spilled Tea / Chai Cup', category: 'household', setting: 'both', placement: 'floor', size: [0.45, 0.14, 0.45], roomTags: ['living', 'kitchen', 'corridor', 'courtyard'], interactable: true, hasCollider: false, keywords: ['chai', 'tea', 'stain', 'cup'] },
  { id: 'hand_pump', label: 'Hand Pump', category: 'outdoor', setting: 'outdoor', placement: 'floor', size: [0.55, 1.15, 0.55], roomTags: ['courtyard', 'lane', 'village'], interactable: false, hasCollider: true, keywords: ['hand pump', 'well', 'tap', 'water pump'] },

  // --- Investigation / Forensic ---
  { id: 'broken_vase', label: 'Broken Ceramic Vase', category: 'investigation', setting: 'indoor', placement: 'floor', size: [0.65, 0.28, 0.65], roomTags: ['living', 'bedroom', 'dining', 'hall', 'room'], interactable: true, hasCollider: false, keywords: ['broken vase', 'vase', 'shards', 'ceramic', 'pot'] },
  { id: 'blood_marks', label: 'Blood Marks', category: 'investigation', setting: 'both', placement: 'floor', size: [0.95, 0.04, 0.95], roomTags: ['living', 'bedroom', 'clearing', 'corridor', 'room'], interactable: true, hasCollider: false, keywords: ['blood', 'blood marks', 'bloodstain', 'blood stain'] },
  { id: 'body_outline', label: 'Victim Crime Marker', category: 'investigation', setting: 'both', placement: 'floor', size: [1.9, 0.08, 0.9], roomTags: ['clearing', 'living', 'bedroom', 'forest', 'room'], interactable: true, hasCollider: false, keywords: ['body', 'corpse', 'victim', 'body outline', 'chalk outline', 'dead body'] },
  { id: 'tyre_marks', label: 'Tyre Marks', category: 'investigation', setting: 'outdoor', placement: 'floor', size: [2.2, 0.03, 3.6], roomTags: ['trail', 'road', 'parking', 'lane', 'clearing'], interactable: true, hasCollider: false, keywords: ['tyre', 'tire', 'skid', 'tyre marks', 'wheel tracks'] },
  { id: 'car_blood_cloth', label: 'Bloodstained Cloth', category: 'investigation', setting: 'both', placement: 'floor', size: [0.62, 0.14, 0.52], roomTags: ['parking', 'courtyard', 'trail', 'room', 'living'], interactable: true, hasCollider: false, keywords: ['cloth', 'rag', 'towel', 'bloodstained cloth', 'stained cloth', 'dupatta'] },
  { id: 'murder_knife', label: 'Knife / Blade', category: 'investigation', setting: 'both', placement: 'floor', size: [0.38, 0.06, 0.16], roomTags: ['kitchen', 'living', 'bedroom', 'clearing', 'room'], interactable: true, hasCollider: false, keywords: ['knife', 'blade', 'weapon', 'dagger', 'murder weapon'] },
  { id: 'gun', label: 'Pistol / Firearm', category: 'investigation', setting: 'both', placement: 'floor', size: [0.32, 0.08, 0.2], roomTags: ['living', 'bedroom', 'study', 'clearing', 'room'], interactable: true, hasCollider: false, keywords: ['gun', 'pistol', 'revolver', 'firearm'] },
  { id: 'shell_casing', label: 'Shell Casing', category: 'investigation', setting: 'both', placement: 'floor', size: [0.18, 0.05, 0.18], roomTags: ['living', 'bedroom', 'clearing', 'corridor', 'room'], interactable: true, hasCollider: false, keywords: ['shell', 'casing', 'bullet', 'cartridge'] },
  { id: 'footprint', label: 'Muddy Footprint', category: 'investigation', setting: 'both', placement: 'floor', size: [0.5, 0.02, 0.72], roomTags: ['corridor', 'living', 'trail', 'clearing', 'courtyard'], interactable: true, hasCollider: false, keywords: ['footprint', 'shoe print', 'boot print', 'tracks'] },
  { id: 'note_paper', label: 'Handwritten Note / Letter', category: 'investigation', setting: 'both', placement: 'surface', size: [0.28, 0.04, 0.22], roomTags: ['living', 'bedroom', 'study', 'room', 'corridor'], interactable: true, hasCollider: false, keywords: ['note', 'letter', 'diary', 'paper', 'chit', 'receipt'] },
  { id: 'register_book', label: 'Entry Register / Logbook', category: 'investigation', setting: 'both', placement: 'surface', size: [0.42, 0.08, 0.3], roomTags: ['corridor', 'office', 'living', 'study', 'room'], interactable: true, hasCollider: false, keywords: ['register', 'logbook', 'diary', 'ledger', 'attendance'] },
  { id: 'phone_prop', label: 'Mobile Phone', category: 'investigation', setting: 'both', placement: 'surface', size: [0.18, 0.04, 0.11], roomTags: ['living', 'bedroom', 'study', 'clearing', 'room', 'corridor'], interactable: true, hasCollider: false, keywords: ['phone', 'mobile', 'handset', 'smartphone'] },
  { id: 'cctv_cam', label: 'CCTV Camera / DVR', category: 'investigation', setting: 'both', placement: 'wall', size: [0.36, 0.24, 0.4], roomTags: ['corridor', 'living', 'office', 'lane', 'courtyard'], interactable: true, hasCollider: false, keywords: ['cctv', 'camera', 'dvr', 'footage'] },
  { id: 'evidence_box', label: 'Evidence Case Box', category: 'investigation', setting: 'both', placement: 'floor', size: [0.55, 0.36, 0.42], roomTags: ['living', 'office', 'corridor', 'clearing', 'room'], interactable: true, hasCollider: false, keywords: ['evidence', 'box', 'case box', 'kit'] },

  // --- Outdoor / Forest / Village ---
  { id: 'car_sedan', label: 'Parked Sedan Car', category: 'outdoor', setting: 'outdoor', placement: 'floor', size: [4.2, 1.45, 1.9], roomTags: ['parking', 'road', 'trail', 'courtyard', 'lane'], interactable: true, hasCollider: true, keywords: ['car', 'sedan', 'vehicle', 'taxi', 'driver car', 'swift'] },
  { id: 'tree_pine', label: 'Pine Tree', category: 'outdoor', setting: 'outdoor', placement: 'floor', size: [0.75, 6.2, 0.75], roomTags: ['forest', 'clearing', 'trail', 'lane'], interactable: false, hasCollider: true, keywords: ['pine', 'pine tree', 'deodar', 'tree'] },
  { id: 'tree_leafy', label: 'Broadleaf Tree', category: 'outdoor', setting: 'outdoor', placement: 'floor', size: [0.8, 5.4, 0.8], roomTags: ['forest', 'courtyard', 'lane', 'village'], interactable: false, hasCollider: true, keywords: ['banyan', 'neem', 'mango', 'leafy tree'] },
  { id: 'bush', label: 'Wild Bush', category: 'outdoor', setting: 'outdoor', placement: 'floor', size: [1.1, 0.9, 1.1], roomTags: ['forest', 'clearing', 'courtyard', 'lane'], interactable: false, hasCollider: false, keywords: ['bush', 'shrub', 'grass'] },
  { id: 'rock', label: 'Boulder / Rock', category: 'outdoor', setting: 'outdoor', placement: 'floor', size: [1.2, 0.85, 1.0], roomTags: ['forest', 'clearing', 'trail'], interactable: false, hasCollider: true, keywords: ['rock', 'stone', 'boulder'] },
  { id: 'log', label: 'Fallen Log', category: 'outdoor', setting: 'outdoor', placement: 'floor', size: [2.2, 0.45, 0.55], roomTags: ['forest', 'clearing'], interactable: false, hasCollider: true, keywords: ['log', 'wood', 'fallen tree'] },
  { id: 'campfire', label: 'Campfire Ash Pit', category: 'outdoor', setting: 'outdoor', placement: 'floor', size: [1.0, 0.35, 1.0], roomTags: ['forest', 'clearing', 'courtyard'], interactable: true, hasCollider: false, keywords: ['campfire', 'fire', 'ash', 'bonfire'] },
  { id: 'tent', label: 'Field Tent', category: 'outdoor', setting: 'outdoor', placement: 'floor', size: [2.4, 1.6, 2.2], roomTags: ['forest', 'clearing'], interactable: true, hasCollider: true, keywords: ['tent', 'camp'] },
]

const ASSET_BY_ID = new Map<string, AssetSpec>(ASSET_LIBRARY.map(a => [a.id, a]))

export function getAssetSpec(id: string): AssetSpec | null {
  return ASSET_BY_ID.get(id) || null
}

/**
 * Resolves an asset id or human hint strictly against the library.
 * Returns null if missing so the Case Designer reports it honestly instead of faking a prop!
 */
export function resolveAsset(idOrHint: string): AssetSpec | null {
  const raw = (idOrHint || '').trim().toLowerCase()
  if (!raw) return null
  const direct = ASSET_BY_ID.get(raw)
  if (direct) return direct
  const slug = raw.replace(/[\s-]+/g, '_')
  const bySlug = ASSET_BY_ID.get(slug)
  if (bySlug) return bySlug
  // Keyword match (prefer longest matching phrase)
  let best: { spec: AssetSpec; score: number } | null = null
  for (const spec of ASSET_LIBRARY) {
    for (const kw of spec.keywords) {
      if (raw.includes(kw)) {
        const score = kw.length
        if (!best || score > best.score) best = { spec, score }
      }
    }
  }
  return best?.spec || null
}
