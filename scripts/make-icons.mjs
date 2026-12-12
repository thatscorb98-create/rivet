// The home screen icon, drawn once from the same marks as the page.
import { mkdirSync } from 'node:fs'
import sharp from 'sharp'

const out = 'public/icons'
mkdirSync(out, { recursive: true })

const mark = (scale) => `
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)">
    <circle cx="256" cy="196" r="10" fill="#e8a765" />
    <rect x="253" y="206" width="6" height="42" rx="3" fill="#5a6066" />
    <circle cx="256" cy="292" r="104" fill="#9aa1a8" />
    <rect x="196" y="254" width="120" height="12" rx="6" fill="#4a5055" />
    <circle cx="222" cy="292" r="15" fill="#e8a765" />
    <circle cx="290" cy="292" r="15" fill="#e8a765" />
    <rect x="220" y="330" width="72" height="8" rx="4" fill="#2b3034" />
    <rect x="228" y="346" width="56" height="8" rx="4" fill="#2b3034" />
    <rect x="238" y="362" width="36" height="8" rx="4" fill="#2b3034" />
  </g>`

const rounded = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect width="512" height="512" rx="112" fill="#0b1013" />${mark(1)}
</svg>`

const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect width="512" height="512" fill="#0b1013" />${mark(0.78)}
</svg>`

await sharp(Buffer.from(rounded), { density: 384 }).resize(192, 192).png().toFile(`${out}/icon-192.png`)
await sharp(Buffer.from(rounded), { density: 384 }).resize(512, 512).png().toFile(`${out}/icon-512.png`)
await sharp(Buffer.from(maskable), { density: 384 })
  .resize(512, 512)
  .png()
  .toFile(`${out}/icon-maskable-512.png`)

console.log('icons written')
