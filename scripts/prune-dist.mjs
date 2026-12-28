import fs from 'node:fs'
import path from 'node:path'

// Prune unused high-res raw textures and duplicate archives from dist/ while keeping public/ intact.
const qDir = path.resolve('dist/assets/quaternius')
if (fs.existsSync(qDir)) {
  const removePath = rel => {
    const target = path.join(qDir, rel)
    if (fs.existsSync(target)) fs.rmSync(target, { recursive: true, force: true })
  }
  removePath('low')
  removePath('UAL1_Standard.glb')
  removePath('UAL1_playground.glb')
  for (const entry of fs.readdirSync(qDir)) {
    if (entry.startsWith('T_') && entry.endsWith('.png')) removePath(entry)
  }
  console.log('Pruned unused high-res textures and duplicate archives from dist/assets/quaternius')
}
