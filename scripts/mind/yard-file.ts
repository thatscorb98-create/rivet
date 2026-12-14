import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { emptyYard, parseYard, serializeYard, YARD_FILE, type YardFile } from '../../shared/changes'

/**
 * The yard's own file, read and written by the worker only.
 *
 * The yard is not in his file. Corbin asked for it this way: the tick writes his
 * file every ten minutes, and a change of his must not be able to lose a race
 * with that write. So the changes live in `state/yard.json`, in one small file,
 * and the same worker that made a change writes it at once.
 *
 * A read that fails, or a file that is not there yet, is an empty yard: nothing
 * is guessed and nothing is filled in.
 */
export const yardPathOf = (path?: string): string => resolve(path ?? process.env.YARD_PATH ?? YARD_FILE)

export function readYardFile(path?: string): YardFile {
  try {
    const raw = readFileSync(yardPathOf(path), 'utf8')
    return parseYard(JSON.parse(raw))
  } catch {
    return emptyYard()
  }
}

/**
 * Save the yard. Returns true when the file really changed on disk, so a tick
 * with nothing new writes nothing at all.
 */
export function saveYardFile(yard: YardFile, path?: string): boolean {
  const target = yardPathOf(path)
  const text = serializeYard(yard)
  try {
    const before = readFileSync(target, 'utf8')
    if (before === text) return false
  } catch {
    // the file is new, and that is a real change
  }
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, text, 'utf8')
  return true
}
