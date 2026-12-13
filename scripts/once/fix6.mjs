import { readFileSync, writeFileSync } from 'node:fs'

let yard = readFileSync('src/yard.ts', 'utf8')
const oldRoof = `  const roof = new THREE.Group()
  for (const s of [-1, 1]) {
    const slope = box(3.2, 0.1, 2.7, std(0x6d5a4a, 0.85))
    slope.position.set(s * 0.76, 2.32, 0)
    slope.rotation.z = s * 0.42
    roof.add(shadowy(slope))
  }
  const ridge = box(0.18, 0.14, 2.7, std(0x574a3f, 0.8))
  ridge.position.y = 2.56
  roof.add(shadowy(ridge))`
const newRoof = `  // a gable roof: two slabs that meet at the ridge and fall away to the eaves.
  // The high edge of each slab is the edge nearest the middle of the house.
  const roof = new THREE.Group()
  const roofHalf = 1.9 // from the ridge out to one eave
  const roofRise = 0.85 // how far the ridge stands above the eave
  const roofLen = Math.hypot(roofHalf, roofRise)
  const roofAngle = Math.atan2(roofRise, roofHalf)
  for (const s of [-1, 1]) {
    const slope = box(roofLen, 0.1, 3.0, std(0x6d5a4a, 0.85))
    slope.position.set((s * roofHalf) / 2, 2.56 - roofRise / 2, 0)
    slope.rotation.z = -s * roofAngle
    roof.add(shadowy(slope))
  }
  const ridge = box(0.2, 0.16, 3.0, std(0x574a3f, 0.8))
  ridge.position.y = 2.56
  roof.add(shadowy(ridge))`

if (yard.includes('a gable roof: two slabs')) {
  console.log('roof already fixed')
} else {
  if (!yard.includes(oldRoof)) throw new Error('roof anchor missing')
  yard = yard.replace(oldRoof, newRoof)
  writeFileSync('src/yard.ts', yard, 'utf8')
  console.log('roof fixed')
}

let art = readFileSync('scripts/mind/art.ts', 'utf8')
if (art.includes('max_tokens: 420,')) art = art.replace('max_tokens: 420,', 'max_tokens: 1600,')
if (art.includes('max_tokens: 900,')) art = art.replace('max_tokens: 900,', 'max_tokens: 1600,')
art = art.replace('room 420', 'room 1600').replace('room 900', 'room 1600')
if (!art.includes('max_tokens: 1600,')) throw new Error('art budget missing')
writeFileSync('scripts/mind/art.ts', art, 'utf8')
console.log('critic budget 1600')
