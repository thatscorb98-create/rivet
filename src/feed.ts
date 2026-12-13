import './feed.css'
import type { Drawing, PaletteKey, Post } from '../shared/types'
import { crayonPicture } from '../shared/crayon'

/**
 * His feed, on the page. He draws the shapes in the tick; the page draws the
 * picture here, so every post is made from his own state and his own hand.
 *
 * The share card is 1080 x 1920 and is made in this browser. Nothing here
 * talks to Instagram. The person saves the file and posts it himself.
 */

const PALETTE: Record<PaletteKey, string> = {
  wall: '#8d9488',
  wood: '#a9794f',
  dark: '#3a332c',
  iron: '#6f7b82',
  glow: '#e8a765',
  plant: '#6f9c5f',
  cloth: '#b9b2a2',
  sky: '#a9cfe0',
  sea: '#6fa8c4',
  paper: '#ece7db',
}

export const FEED_URL =
  'https://raw.githubusercontent.com/thatscorb98-create/rivet/main/world/feed/index.json'

/**
 * His picture, on any canvas, at any size.
 *
 * One plan of wax marks, drawn the way a hand lays crayon on paper: the paper
 * first, then every mark, gathered by colour and strength into one path so a
 * phone fills a few hundred paths and not twenty thousand circles. The same
 * plan is what the PNG renderer walks, so what is on the page and what the
 * critic judges are the same picture.
 */
export function drawPicture(ctx: CanvasRenderingContext2D, drawing: Drawing): void {
  const { width: w, height: h } = ctx.canvas
  if (!w || !h) return
  const art = crayonPicture(drawing, w, h)

  ctx.save()
  ctx.globalAlpha = 1
  ctx.fillStyle = `rgb(${art.paper[0]}, ${art.paper[1]}, ${art.paper[2]})`
  ctx.fillRect(0, 0, w, h)

  // one path for each colour and strength: a wax mark is a disc, and a run of
  // discs that overlap is a stroke
  const buckets = new Map<string, { color: PaletteKey; alpha: number; dabs: typeof art.dabs }>()
  for (const d of art.dabs) {
    const step = Math.round(Math.max(0, Math.min(1, d.a)) * 10)
    const key = `${d.color}|${step}`
    let bucket = buckets.get(key)
    if (!bucket) {
      bucket = { color: d.color, alpha: step / 10, dabs: [] }
      buckets.set(key, bucket)
    }
    bucket.dabs.push(d)
  }

  for (const bucket of buckets.values()) {
    if (bucket.alpha <= 0) continue
    ctx.globalAlpha = bucket.alpha
    ctx.fillStyle = PALETTE[bucket.color] ?? PALETTE.wall
    ctx.beginPath()
    for (const d of bucket.dabs) {
      ctx.moveTo(d.x + d.r, d.y)
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2)
    }
    ctx.fill()
  }

  // the paper is a sheet, not a hole: a soft edge all round, and a light that
  // falls off the way a lamp over a table does
  ctx.globalAlpha = 1
  const glow = ctx.createRadialGradient(w * 0.42, h * 0.36, Math.min(w, h) * 0.2, w * 0.5, h * 0.5, Math.max(w, h) * 0.78)
  glow.addColorStop(0, 'rgba(255, 252, 244, 0.16)')
  glow.addColorStop(0.62, 'rgba(255, 252, 244, 0)')
  glow.addColorStop(1, 'rgba(72, 62, 46, 0.16)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)
  ctx.restore()
}

type FeedOptions = {
  /** the page's own toast, so one voice tells him what happened */
  toast: (text: string) => void
  /** a place key, in words */
  placeName: (key: string) => string
  /** where the index lives, when the page is tested from a folder */
  indexUrl?: string
}

export type Feed = {
  open: () => void
  /** the posts, newest first, when they have been read */
  posts: () => Post[]
  /** one drawing by post id, for the picture on his wall */
  picture: (id: string) => Promise<Drawing | null>
}

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id)
  if (!el) throw new Error(`missing #${id}`)
  return el as T
}

export function makeFeed(options: FeedOptions): Feed {
  const sheet = $<HTMLElement>('feed-sheet')
  const list = $('feed-list')
  const note = $('feed-note')
  const closeFeed = $<HTMLButtonElement>('feed-close')

  const postSheet = $<HTMLElement>('post-sheet')
  const postCanvas = $<HTMLCanvasElement>('post-canvas')
  const postCaption = $('post-caption')
  const postMeta = $('post-meta')
  const saveBtn = $<HTMLButtonElement>('post-save')
  const copyBtn = $<HTMLButtonElement>('post-copy')
  const closePost = $<HTMLButtonElement>('post-close')

  let loaded: Post[] = []
  let asked = false
  let current: Post | null = null

  const indexUrl = (): string => {
    const custom = new URLSearchParams(window.location.search).get('feed')
    return custom ?? options.indexUrl ?? FEED_URL
  }

  async function load(): Promise<Post[]> {
    if (asked) return loaded
    asked = true
    try {
      const res = await fetch(`${indexUrl()}?v=${Date.now()}`, { cache: 'no-store' })
      if (!res.ok) throw new Error(String(res.status))
      const data = (await res.json()) as Post[]
      loaded = Array.isArray(data) ? data.filter((p) => p && p.drawing && p.caption) : []
    } catch {
      loaded = []
    }
    return loaded
  }

  function row(post: Post): HTMLElement {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'feed-row'

    const thumb = document.createElement('canvas')
    thumb.className = 'feed-thumb'
    thumb.width = 220
    thumb.height = 280
    const ctx = thumb.getContext('2d')
    if (ctx) drawPicture(ctx, post.drawing)

    const text = document.createElement('span')
    text.className = 'feed-text'
    const cap = document.createElement('span')
    cap.className = 'feed-cap'
    cap.textContent = post.caption
    const meta = document.createElement('span')
    meta.className = 'feed-meta'
    meta.textContent = `day ${post.day} · ${options.placeName(post.place)}`
    text.append(cap, meta)

    btn.append(thumb, text)
    btn.addEventListener('click', () => openPost(post))
    return btn
  }

  async function open(): Promise<void> {
    sheet.hidden = false
    note.textContent = 'reading his feed'
    const posts = await load()
    note.textContent = posts.length ? '' : 'nothing posted yet'
    list.replaceChildren(...posts.map(row))
  }

  function openPost(post: Post): void {
    current = post
    postCaption.textContent = post.caption
    postMeta.textContent = `day ${post.day} · ${options.placeName(post.place)}`
    const ctx = postCanvas.getContext('2d')
    if (ctx) drawPicture(ctx, post.drawing)
    postSheet.hidden = false
  }

  /** 1080 x 1920: his picture, his words, the day, and the mark. */
  function card(post: Post): HTMLCanvasElement {
    const W = 1080
    const H = 1920
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    const ctx = c.getContext('2d')
    if (!ctx) return c

    ctx.fillStyle = '#0a0e11'
    ctx.fillRect(0, 0, W, H)

    // the mark and the day
    ctx.fillStyle = '#e8a765'
    ctx.beginPath()
    ctx.arc(96, 118, 9, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ece7dd'
    ctx.font = '600 34px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    ctx.textBaseline = 'middle'
    ctx.fillText('R I V E T', 120, 120)

    ctx.fillStyle = '#8a928d'
    ctx.font = '500 30px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    ctx.textAlign = 'right'
    ctx.fillText(`DAY ${post.day}`, W - 96, 120)
    ctx.textAlign = 'left'

    // the picture, set into the middle
    const picW = 936
    const picH = 1170
    const picX = (W - picW) / 2
    const picY = 210
    // the picture is drawn on its own canvas and placed, so the shapes keep
    // the same frame they have on the page
    const art = document.createElement('canvas')
    art.width = picW
    art.height = picH
    const actx = art.getContext('2d')
    if (actx) drawPicture(actx, post.drawing)
    ctx.fillStyle = '#0f1519'
    ctx.fillRect(picX, picY, picW, picH)
    ctx.drawImage(art, picX, picY)

    // his words
    const words = post.caption
    ctx.fillStyle = '#f4efe6'
    ctx.font = '700 58px "Iowan Old Style", "Palatino Linotype", Georgia, serif'
    let line = ''
    let y = picY + picH + 110
    for (const word of words.split(' ')) {
      const test = line ? `${line} ${word}` : word
      if (ctx.measureText(test).width > W - 192) {
        ctx.fillText(line, 96, y)
        y += 74
        line = word
      } else {
        line = test
      }
      if (y > H - 240) break
    }
    if (line && y <= H - 200) ctx.fillText(line, 96, y)

    // the foot
    ctx.fillStyle = '#6c746f'
    ctx.font = '500 28px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    ctx.fillText('a small robot on a small island', 96, H - 96)

    return c
  }

  const fileOf = (c: HTMLCanvasElement, name: string): Promise<File | null> =>
    new Promise((resolve) => {
      c.toBlob((blob) => {
        if (!blob) return resolve(null)
        resolve(new File([blob], name, { type: 'image/png' }))
      }, 'image/png')
    })

  saveBtn.addEventListener('click', async () => {
    if (!current) return
    saveBtn.disabled = true
    const name = `rivet-day-${current.day}-${current.id}.png`
    const file = await fileOf(card(current), name)
    saveBtn.disabled = false
    if (!file) {
      options.toast('The card did not come out. Try again.')
      return
    }
    // a phone with a share sheet can put it straight in the photos. A desktop
    // browser is never asked, and a share sheet that never answers falls back.
    const phone = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)
    if (phone && navigator.canShare?.({ files: [file] })) {
      try {
        await Promise.race([
          navigator.share({ files: [file], text: current.caption }),
          new Promise((_, reject) => window.setTimeout(() => reject(new Error('timeout')), 2500)),
        ])
        options.toast('Saved from the share sheet.')
        return
      } catch {
        /* they closed it, or it never opened: offer the download instead */
      }
    }
    const url = URL.createObjectURL(file)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.rel = 'noopener'
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 5000)
    options.toast('The card is in your downloads. It is 1080 by 1920.')
  })

  copyBtn.addEventListener('click', async () => {
    if (!current) return
    const words = `${current.caption}\n\nday ${current.day} · rivet, a small robot on a small island`
    try {
      await navigator.clipboard.writeText(words)
      options.toast('Words copied.')
    } catch {
      const box = document.createElement('textarea')
      box.value = words
      box.setAttribute('readonly', '')
      box.style.position = 'fixed'
      box.style.opacity = '0'
      document.body.appendChild(box)
      box.select()
      document.execCommand('copy')
      box.remove()
      options.toast('Words copied.')
    }
  })

  closeFeed.addEventListener('click', () => {
    sheet.hidden = true
  })
  closePost.addEventListener('click', () => {
    postSheet.hidden = true
    current = null
  })

  /** The drawing of one post, by its id. Null when the feed has no such post. */
  async function picture(id: string): Promise<Drawing | null> {
    const list = await load()
    return list.find((p) => p.id === id)?.drawing ?? null
  }

  return {
    open: () => void open(),
    posts: () => loaded,
    picture,
  }
}
