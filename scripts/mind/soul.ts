import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { defaultSoul, mergeSoul, type Soul } from '../../shared/soul'

/**
 * His soul file, on disk.
 *
 * `state/soul.json` is read at the start of every cycle and written at the end,
 * so a restart, a new runner or a lost container finds him as he was. A file
 * that will not parse gives his starting self, and the log says so: nothing is
 * invented to fill a hole.
 */

export const SOUL_PATH = resolve(process.env.SOUL_PATH ?? 'state/soul.json')

export function loadSoul(): { soul: Soul; fresh: boolean } {
  if (!existsSync(SOUL_PATH)) {
    console.log('soul: no file yet, so he starts from his first self. Nothing was made up.')
    return { soul: defaultSoul(), fresh: true }
  }
  try {
    const raw = JSON.parse(readFileSync(SOUL_PATH, 'utf8')) as unknown
    return { soul: mergeSoul(raw), fresh: false }
  } catch (err) {
    const why = err instanceof Error ? err.message : String(err)
    console.log(`::warning::soul file would not parse (${why}). He starts from his first self.`)
    return { soul: defaultSoul(), fresh: true }
  }
}

export function saveSoul(soul: Soul): void {
  mkdirSync(dirname(SOUL_PATH), { recursive: true })
  writeFileSync(SOUL_PATH, `${JSON.stringify(soul, null, 2)}\n`, 'utf8')
}
