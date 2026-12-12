import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Post } from '../shared/types'

/**
 * His own feed. One file per post, in his own repository, written by the tick
 * with the workflow token. The page reads the index, newest first.
 *
 * Nothing here makes a picture. The shapes come from the tick, and the page
 * draws them.
 */

const FEED_DIR = resolve(process.env.FEED_DIR ?? 'world/feed')
const INDEX = join(FEED_DIR, 'index.json')
const KEEP = 24

export const postId = (now: Date): string => now.toISOString().slice(0, 16).replace(/[:T]/g, '-')

export function readIndex(): Post[] {
  try {
    const raw = JSON.parse(readFileSync(INDEX, 'utf8')) as unknown
    return Array.isArray(raw) ? (raw as Post[]) : []
  } catch {
    return []
  }
}

/** Write the post, then the index. The newest post is first. */
export function writePost(post: Post): void {
  mkdirSync(FEED_DIR, { recursive: true })

  const file = join(FEED_DIR, `${post.id}.json`)
  if (existsSync(file)) return

  writeFileSync(file, `${JSON.stringify(post, null, 2)}\n`, 'utf8')

  const posts = [post, ...readIndex().filter((p) => p.id !== post.id)].slice(0, KEEP)
  writeFileSync(INDEX, `${JSON.stringify(posts, null, 2)}\n`, 'utf8')
}
