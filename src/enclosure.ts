import * as THREE from 'three'
import { drawPicture } from './feed'
import { makeRobot } from './robot'
import { makeRig, type CamMode } from './camera'
import { makeWalker, standAt } from './paths'
import { buildYard } from './yard'
import { WARDROBE } from '../shared/types'
import type { CreatureState, Feeling } from '../shared/types'
import { spotOf, type Made, type Spot } from '../shared/zoo'
import { sendSignal } from './signals'
import { BUILDS } from '../shared/mind'
import { BUILT_AT, makeBuild } from './built'
import { onLive } from './mind-view'

/** The parts of his file that the page reads and older files may not have. */
type Soul = {
  identity?: {
    traits?: string[]
    opinions?: string[]
    habits?: string[]
    goodAt?: string[]
    badAt?: string[]
  }
  interests?: { q: string; heat: number }[]
  drives?: Record<string, number>
  memory?: { log?: string[]; ongoing?: string; kept?: { at: string; text: string }[] }
  art?: { noticed?: string[]; painted?: string[]; notes?: { at: string; works?: string; weak?: string; next?: string }[] }
  runs?: { cycles?: number; failures?: number; tokensIn?: number; tokensOut?: number }
  next?: string
}
type BoardLine = { at: string; text: string; read?: boolean }
type Ask = {
  id: string
  at: string
  text: string
  kind: string
  dire?: boolean
  answer?: string
  note?: string
  from?: string
  doneAt?: string
  did?: string
  said?: string
}
type WishLine = {
  id: string
  at?: string
  text: string
  status?: string
  build?: string
  place?: string
  uses?: number
  builtAt?: string
  usedAt?: string
  pot?: {
    seed?: string
    growth?: number
    waterings?: number
    dead?: boolean
    plantedDay?: number
    plantedAt?: string
    lastWateredAt?: string | null
  }
}
type Live = CreatureState & {
  made?: Made[]
  soul?: Soul
  board?: BoardLine[]
  requests?: Ask[]
  wishes?: WishLine[]
  obsessions?: { what: string; until: string }[]
  thoughtLimit?: string
  lowDay?: { day: number; level: number; note: string } | null
  moved?: { what: string; x: number; z: number }[]
  tries?: { at: string; action: string; what: string; place: string }[]
}

const madeList = (s: Live | null): Made[] => (s?.made ?? []).slice(-40)
const newest = (s: Live | null, kind: Made['kind']): Made | undefined =>
  [...madeList(s)].reverse().find((m) => m.kind === kind)


const feels: Feeling[] = ['fullness', 'energy', 'wonder', 'joy', 'calm']
const ago = (iso?: string | null): string => {
  if (!iso) return 'no line yet'
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000))
  if (s < 60) return `${s} s ago`
  const min = Math.round(s / 60)
  return min < 60 ? `${min} min ago` : `${Math.round(min / 60)} h ago`
}

export async function startEnclosure(): Promise<void> {
  const canvas = document.getElementById('view') as HTMLCanvasElement | null
  if (!canvas) return

  const r = new THREE.WebGLRenderer({ canvas, antialias: window.devicePixelRatio < 2.5 })
  r.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  r.outputColorSpace = THREE.SRGBColorSpace
  r.shadowMap.enabled = true
  r.shadowMap.type = THREE.PCFSoftShadowMap
  r.setClearColor(0xbcd6e2, 1)

  const sc = new THREE.Scene()
  const yard = buildYard()
  sc.add(yard.group)

  const rig = makeRig(canvas)
  const cam = rig.camera
  const camButtons: { id: string; mode: CamMode }[] = [
    { id: 'roamBtn', mode: 'roam' },
    { id: 'lockBtn', mode: 'lock' },
    { id: 'overviewBtn', mode: 'island' },
  ]
  const paintMode = (mode: CamMode) => {
    for (const b of camButtons) document.getElementById(b.id)?.classList.toggle('on', b.mode === mode)
  }
  for (const b of camButtons) {
    document.getElementById(b.id)?.addEventListener('click', () => {
      rig.setMode(b.mode)
      paintMode(b.mode)
    })
  }
  rig.setMode('roam')
  paintMode('roam')

  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth
    const h = canvas.clientHeight || window.innerHeight
    r.setSize(w, h, false)
    cam.aspect = w / h
    cam.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)

  // what he wished for and the person approved stands in the yard, for real
  const builtGroup = new THREE.Group()
  sc.add(builtGroup)
  const stood = new Map<string, THREE.Group>()

  function syncBuilt(wishes?: WishLine[]) {
    const built = (wishes ?? []).filter((w) => w.status === 'built' && w.build)
    const live = new Set(built.map((w) => w.id))
    for (const [id, group] of Array.from(stood)) {
      if (live.has(id)) continue
      builtGroup.remove(group)
      stood.delete(id)
    }
    // two pots stand side by side, not inside each other
    const counts: Record<string, number> = {}
    for (const w of built) {
      const key = w.build as string
      const index = counts[key] ?? 0
      counts[key] = index + 1
      const spec = BUILDS.find((b) => b.key === key)
      if (!spec) continue
      let group = stood.get(w.id)
      if (!group) {
        group = makeBuild(key)
        const at = spotOf(spec.place)
        const off = BUILT_AT[key] ?? [1.5, 1.5, 0]
        group.position.set(at.x + off[0] + index * 1.05, off[2], at.z + off[1] + index * 0.4)
        builtGroup.add(group)
        stood.set(w.id, group)
      }
      // a tap finds it by the thing under the finger, not by a list of boxes
      group.userData.wishId = w.id
      // the plant is the pot's own number, not an animation
      const plant = group.userData.plant as THREE.Group | undefined
      if (!plant) continue
      const grown = Math.max(0, Math.min(1, w.pot?.growth ?? 0))
      plant.visible = Boolean(w.pot)
      plant.scale.setScalar(w.pot?.dead ? 0.22 : 0.18 + 0.82 * grown)
      const leaves = (plant.userData.leaves ?? []) as THREE.Mesh[]
      for (const leaf of leaves) {
        const mat = leaf.material as THREE.MeshStandardMaterial
        mat.color.setHex(w.pot?.dead ? 0x7d6a44 : 0x5d8c3f)
      }
    }
  }

  const bot = makeRobot()
  // big enough to read on a phone: what he is doing must be visible
  bot.group.scale.setScalar(1.45)
  sc.add(bot.group)
  const start = spotOf('middle')
  bot.group.position.set(start.x, 0, start.z)

  // a label over his head while a new act starts, so the change is visible
  const lc = document.createElement('canvas')
  lc.width = 512
  lc.height = 96
  const ltex = new THREE.CanvasTexture(lc)
  ltex.colorSpace = THREE.SRGBColorSpace
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: ltex, transparent: true, depthWrite: false }))
  label.scale.set(2.6, 0.5, 1)
  label.visible = false
  sc.add(label)
  let labelText = ''
  const drawLabel = (text: string) => {
    if (text === labelText) return
    labelText = text
    const g = lc.getContext('2d')!
    g.clearRect(0, 0, 512, 96)
    g.fillStyle = 'rgba(18,26,30,0.82)'
    g.fillRect(6, 10, 500, 76)
    g.fillStyle = '#f6efe0'
    g.font = '600 28px ui-sans-serif, system-ui, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(text.slice(0, 32), 256, 48)
    ltex.needsUpdate = true
  }

  let state: Live | null = null
  // the thing a tap opened, kept here so the first read of his file can see it
  let inside: Inside | null = null

  /**
   * What he does when the block in his file has run out.
   *
   * He does not stand at the last prop until the next block arrives. He keeps
   * living in the yard: a slow walk round real places, a stand and a look at
   * each, then on to the next. It is read from the clock alone, so nothing is
   * written to his file and two viewers see the same thing.
   */
  const IDLE_ROUTE = ['seat', 'pond', 'tree', 'path', 'reeds', 'garden', 'fence', 'pondtree'] as const
  const IDLE_SECS = 50
  const idleNow = (now: number) => {
    const k = Math.floor(now / (IDLE_SECS * 1000))
    const key = IDLE_ROUTE[((k % IDLE_ROUTE.length) + IDLE_ROUTE.length) % IDLE_ROUTE.length]
    return { act: undefined, spot: spotOf(key), started: k * IDLE_SECS * 1000, index: 1_000_000 + k }
  }

  const actNow = (now: number) => {
    const plan = state?.plan
    const acts = plan?.acts ?? []
    if (!plan || !acts.length) return idleNow(now)
    const t0 = Date.parse(plan.startedAt) || now
    let at = t0
    for (let i = 0; i < acts.length; i++) {
      const end = at + Math.max(15, acts[i].secs) * 1000
      if (now < end) return { act: acts[i], spot: spotOf(acts[i].at), started: at, index: i }
      at = end
    }
    // the block is over and the next one has not come: he goes on with his day
    return idleNow(now)
  }

  const set = (id: string, text: string) => {
    const node = document.getElementById(id)
    if (node && node.textContent !== text) node.textContent = text
  }
  const list = (id: string, items: string[]) => {
    const node = document.getElementById(id)
    if (!node) return
    const html = items.map((t) => `<li>${String(t).replace(/</g, '&lt;')}</li>`).join('')
    if (node.dataset.sig !== html) {
      node.dataset.sig = html
      node.innerHTML = html || '<li class="none">nothing yet</li>'
    }
  }

  // ---- one painting, full screen -----------------------------------------

  const picWrap = document.getElementById('picWrap')
  const picCanvas = document.getElementById('picCanvas') as HTMLCanvasElement | null
  const closePic = () => {
    picWrap?.classList.remove('open')
    document.body.classList.remove('showing')
  }
  document.getElementById('picBack')?.addEventListener('click', closePic)
  const openPic = (item: Made) => {
    if (!picCanvas || !item.drawing) return
    drawPicture(picCanvas.getContext('2d')!, item.drawing)
    set('picTitle', item.title || 'a painting')
    set('picDay', item.day ? `day ${item.day}` : ago(item.at))
    const note = item.note
      ? `${item.note.works} Still weak: ${item.note.weak} Next time: ${item.note.next}`
      : 'no note on this one'
    set('picNote', note)
    picWrap?.classList.add('open')
    document.body.classList.add('showing')
  }

  const galleryOf = (s: Live) => {
    const gallery = document.getElementById('made')
    if (!gallery) return
    const items = [...madeList(s)].reverse().slice(0, showAll ? 40 : 3)
    const sig = items.map((i) => i.id).join(',')
    if (gallery.dataset.sig === sig) return
    gallery.dataset.sig = sig
    const esc = (v = '') => String(v).replace(/</g, '&lt;')
    gallery.innerHTML = items.length
      ? items
          .map((item) => {
            const when = `<span class="madeWhen">${ago(item.at)}</span>`
            if (item.kind === 'page' && item.href)
              return `<li class="made page"><a href="./${item.href}">${esc(item.title || 'a page he made')}</a>${when}</li>`
            if (item.kind === 'painting' && item.drawing)
              return `<li class="made painting" data-pic="${item.id}"><canvas class="thumb" width="96" height="72" data-paint="${item.id}"></canvas><span class="madeTitle">${esc(item.title || 'a painting')}</span>${when}</li>`
            return `<li class="made thought"><span class="madeTitle">${esc(item.text || item.title || 'a thought')}</span>${when}</li>`
          })
          .join('')
      : '<li class="none">nothing made yet</li>'
    for (const item of items) {
      if (item.kind !== 'painting' || !item.drawing) continue
      const c = gallery.querySelector(`[data-paint="${item.id}"]`) as HTMLCanvasElement | null
      if (c) drawPicture(c.getContext('2d')!, item.drawing)
    }
    for (const li of Array.from(gallery.querySelectorAll('[data-pic]'))) {
      li.addEventListener('click', () => {
        const found = items.find((i) => i.id === (li as HTMLElement).dataset.pic)
        if (found) openPic(found)
      })
    }
  }

  // ---- the sheets: bulletin, requests, and the quiet page's "more" --------

  const openSheet = (id: string, open: boolean) => {
    const node = document.getElementById(id)
    if (!node) return
    if (open) closeInside()
    node.classList.toggle('open', open)
    node.setAttribute('aria-hidden', open ? 'false' : 'true')
    document.body.classList.toggle('showing', open)
  }
  for (const b of [
    ['boardBtn', 'boardSheet'],
    ['reqBtn', 'reqSheet'],
    ['moreBtn', 'moreSheet'],
  ]) {
    document.getElementById(b[0])?.addEventListener('click', () => openSheet(b[1], true))
  }
  for (const b of Array.from(document.querySelectorAll('[data-close]'))) {
    b.addEventListener('click', () => openSheet((b as HTMLElement).dataset.close ?? '', false))
  }

  let showAll = false
  document.getElementById('showAll')?.addEventListener('click', () => {
    showAll = !showAll
    const btn = document.getElementById('showAll')
    if (btn) btn.textContent = showAll ? 'show less' : 'show all'
    const made = document.getElementById('made')
    if (made) delete made.dataset.sig
    paintDom()
  })

  const asked = new Set<string>()

  function boardDom(s: Live) {
    const list = document.getElementById('boardList')
    if (!list) return
    const lines = [...(s.board ?? [])].slice(-6).reverse()
    const sig = lines.map((l) => `${l.at}:${l.read ? 1 : 0}`).join('|')
    if (list.dataset.sig === sig) return
    list.dataset.sig = sig
    const esc = (v = '') => String(v).replace(/</g, '&lt;')
    if (!lines.length) {
      list.innerHTML = '<li class="none">nothing pinned yet</li>'
      return
    }
    list.innerHTML = lines
      .map(
        (l) =>
          `<li class="pin${l.read ? ' read' : ''}" data-at="${esc(l.at)}"><span>${esc(l.text)}</span><em>${l.read ? 'you read it' : 'tap when you read it'}</em></li>`,
      )
      .join('')
    for (const li of Array.from(list.querySelectorAll('.pin'))) {
      li.addEventListener('click', async () => {
        const at = (li as HTMLElement).dataset.at ?? ''
        if (!at || li.classList.contains('read')) return
        li.classList.add('read')
        const em = li.querySelector('em')
        if (em) em.textContent = 'you read it'
        await sendSignal('board_read', at)
      })
    }
  }

  function requestsDom(s: Live) {
    const list = document.getElementById('reqList')
    const count = document.getElementById('reqCount')
    // one line per set of words, newest state first: he asked for the same pot
    // twice and the sheet showed it twice
    const flat = (t = ''): string =>
      t
        .toLowerCase()
        .replace(/[^a-z0-9 ]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    const seen = new Set<string>()
    const all = [...(s.requests ?? [])]
      .reverse()
      .filter((r) => {
        const key = flat(r.text)
        if (!key) return true
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
    const openOnes = all.filter((r) => (r.answer ?? 'open') === 'open')
    if (count) count.textContent = String(openOnes.length)
    if (!list) return
    const replyOf = (r: { reply?: string }) => (typeof r.reply === 'string' ? r.reply : '')
    const sig = all
      .map((r) => `${r.id}:${r.answer ?? 'open'}:${r.did ?? ''}:${r.said ?? ''}:${replyOf(r as { reply?: string })}`)
      .join('|')
    if (list.dataset.sig === sig) return
    list.dataset.sig = sig
    const esc = (v = '') => String(v).replace(/</g, '&lt;')
    if (!all.length) {
      list.innerHTML = '<li class="none">nothing asked yet</li>'
      return
    }
    list.innerHTML = all
      .slice(0, 20)
      .map((r) => {
        const answer = r.answer ?? 'open'
        const reply = replyOf(r as { reply?: string })
        // a job the person asked for: the page says what he did about it, when,
        // and what he said. The person asked, and the yard answered.
        const word =
          answer === 'done'
            ? `he did it${r.doneAt ? ` · ${ago(r.doneAt)}` : ''}${r.did ? ` · ${esc(r.did)}` : ''}${
                r.said ? ` · "${esc(r.said)}"` : ''
              }`
            : answer === 'couldnot'
              ? `he could not do it${r.said ? ` · "${esc(r.said)}"` : ''}${r.did ? ` · ${esc(r.did)}` : ''}`
              : (r.from ?? 'him') === 'person' && answer === 'open'
                ? 'waiting on him · the next block does it'
                : answer === 'yes'
                  ? 'you said yes'
                  : answer === 'no'
                    ? 'you said no'
                    : reply
                      ? `you said: ${esc(reply)}`
                      : answer === 'expired'
                        ? 'no answer came, and he let it go'
                        : answer === 'closed'
                          ? esc(r.note || 'he asked something else')
                          : 'waiting on you'
        const buttons =
          answer === 'open'
            ? `<span class="ans"><button type="button" data-yes="${esc(r.id)}">yes</button><button type="button" data-no="${esc(r.id)}">no</button></span><form class="answer" data-id="${esc(r.id)}"><input type="text" maxlength="200" placeholder="or answer in your own words" aria-label="answer in your own words" /><button type="submit">send</button></form>`
            : ''
        return `<li class="req ${answer}${r.dire ? ' dire' : ''}"><span class="what">${esc(r.text)}</span><em>${word}${r.dire ? ' · he says it is dire' : ''}</em>${buttons}</li>`
      })
      .join('')
    for (const b of Array.from(list.querySelectorAll('[data-yes],[data-no]'))) {
      b.addEventListener('click', async () => {
        const el = b as HTMLElement
        const id = el.dataset.yes ?? el.dataset.no ?? ''
        const kind = el.dataset.yes ? 'approve' : 'deny'
        if (!id || asked.has(id)) return
        asked.add(id)
        el.parentElement?.replaceChildren(document.createTextNode(kind === 'approve' ? 'sending yes' : 'sending no'))
        await sendSignal(kind, id)
      })
    }
    // his question can be answered in your own words, not only yes or no
    for (const form of Array.from(list.querySelectorAll('form.answer'))) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault()
        const f = form as HTMLFormElement
        const id = f.dataset.id ?? ''
        const input = f.querySelector('input') as HTMLInputElement | null
        const words = (input?.value ?? '').trim()
        if (!id || !words || asked.has(id)) return
        asked.add(id)
        if (input) input.value = ''
        const em = f.parentElement?.querySelector('em')
        if (em) em.textContent = 'your words are on their way to him'
        await sendSignal('answer', id, words.slice(0, 200))
      })
    }
  }

  document.getElementById('askForm')?.addEventListener('submit', async (e) => {
    e.preventDefault()
    const input = document.getElementById('askText') as HTMLInputElement | null
    const words = (input?.value ?? '').trim()
    if (!words) return
    if (input) input.value = ''
    await sendSignal('ask', '', words.slice(0, 200))
    const list = document.getElementById('reqList')
    if (list) {
      list.insertAdjacentHTML(
        'afterbegin',
        `<li class="req open"><span class="what">${words.replace(/</g, '&lt;')}</span><em>from you, on its way to him</em></li>`,
      )
    }
  })

  let liveHour = 12

  /**
   * The clock and the activity strip, and nothing else.
   *
   * These are the only words on the page that move while his file sits still, so
   * they are the only words written once a second. Every write goes through
   * `set`, which returns at once when the text is already right, so a second in
   * which nothing changed costs one string compare per line and no layout.
   */
  function paintClock() {
    const s = state
    if (!s) return
    // the clock runs in real time. His file is written every five minutes, so
    // the hour is the hour of that write plus everything since, and the day
    // rolls over at local midnight even when no block has run.
    const wrote = s.lastTick ? Date.parse(s.lastTick) : NaN
    const since = Number.isFinite(wrote) ? Math.max(0, (Date.now() - wrote) / 3_600_000) : 0
    let hour = (s.hour ?? 12) + since
    let day = s.day
    while (hour >= 24) {
      hour -= 24
      day += 1
    }
    liveHour = hour
    const hh = Math.floor(hour)
    const mm = Math.floor((hour - hh) * 60)
    set('when', `day ${day} · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`)
    const now = actNow(Date.now())
    set('where', now.spot.label)
    set('thoughtText', s.thought || 'nothing said yet')
    set('thoughtAge', ago(s.thoughtAt))
    set('line', `Rivet is at ${now.spot.label}, ${now.act?.do || s.activity || 'looking around'}`)
  }

  /**
   * Everything else on the page: the bulletin, the gallery, the requests.
   *
   * This runs when his file really changed, never on a timer, so a poll that
   * brought the same file draws nothing at all.
   */
  function paintDom() {
    const s = state
    if (!s) return
    const now = actNow(Date.now())
    paintClock()
    set('blockGoal', s.plan?.goal || 'between things')
    const end = s.plan ? Date.parse(s.plan.endsAt) : 0
    const secs = end ? Math.max(0, Math.round((end - Date.now()) / 1000)) : 0
    set('blockLeft', end && secs > 0 ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')} left` : 'time is up')

    for (const key of feels) {
      const host = document.querySelector(`[data-feel="${key}"]`)
      if (!host) continue
      const raw = s.feelings?.[key] ?? (key === 'energy' ? s.energy : key === 'calm' ? s.mood : 0.5)
      const bar = host.querySelector('.bar') as HTMLElement | null
      const num = host.querySelector('.num') as HTMLElement | null
      if (bar) bar.style.width = `${Math.round(Math.max(0, Math.min(1, raw)) * 100)}%`
      if (num) num.textContent = String(Math.round(Math.max(0, Math.min(1, raw)) * 100))
    }

    const acts = document.getElementById('blockActs')
    if (acts) {
      const html = (s.plan?.acts ?? [])
        .map((a, i) => `<li${i === now.index ? ' class="on"' : ''}><span>${spotOf(a.at).label.replace(/^the /, '')}</span>${a.do.replace(/</g, '&lt;')}</li>`)
        .join('')
      if (acts.dataset.sig !== html) {
        acts.dataset.sig = html
        acts.innerHTML = html || '<li><span>yard</span>nothing planned yet</li>'
      }
    }

    // the observer view: what he is doing, and what is going on inside
    const soul = s.soul
    set('obDoing', now.act ? `${now.act.do} (${now.spot.label})` : s.activity || 'looking around')
    const interest = (soul?.interests ?? []).filter((i) => i.heat > 0.2).sort((a, b) => b.heat - a.heat)
    set('obInterest', interest.length ? interest.slice(0, 3).map((i) => i.q).join(' · ') : 'no question yet')
    set('obDiscovered', (soul?.art?.noticed ?? []).slice(-3).reverse().join(' · ') || 'nothing noticed yet')
    const drives = soul?.drives ?? {}
    set(
      'obThinking',
      s.thought || (drives.curiosity ? `curiosity ${Math.round(drives.curiosity * 100)}` : 'quiet'),
    )
    const id = soul?.identity
    // each line is one whole short thing. A line longer than this is a broken
    // one from before the rule, and a line already said is not said again.
    const plain = (list?: string[]): string[] => {
      const kept: string[] = []
      for (const raw of list ?? []) {
        const line = (raw ?? '').replace(/\s+/g, ' ').trim()
        if (!line || line.length > 70) continue
        const low = line.toLowerCase()
        if (kept.some((had) => had.toLowerCase() === low || had.toLowerCase().includes(low))) continue
        if (/\b[a-z]$/.test(line)) continue
        kept.push(line)
      }
      return kept
    }
    const about: string[] = []
    for (const line of [
      ...plain(id?.traits).slice(0, 3),
      ...plain(id?.goodAt).slice(0, 1).map((g) => `good at ${g}`),
      ...plain(id?.badAt).slice(0, 1).map((b) => `still bad at ${b}`),
    ]) {
      const low = line.toLowerCase()
      if (about.some((had) => had.toLowerCase().includes(low))) continue
      about.push(line)
    }
    set('obPersonality', about.length ? about.join(' · ') : 'still forming')
    list('obJournal', (s.journal ?? []).slice(-3).reverse().map((j) => `${j.block}: ${j.text}`))
    list('obMemory', (soul?.memory?.kept ?? []).slice(-4).reverse().map((m) => m.text))
    set('obNext', soul?.next || (interest[0]?.q ?? 'he has not said'))
    set('obOngoing', soul?.memory?.ongoing || 'nothing in the middle')
    const runs = soul?.runs
    set(
      'obRuns',
      runs
        ? `${runs.cycles ?? 0} cycles · ${runs.failures ?? 0} failures · ${(runs.tokensIn ?? 0) + (runs.tokensOut ?? 0)} tokens`
        : 'no runs yet',
    )

    // what he is on for days, how deep he chose to think, and the day itself
    const obs = (s.obsessions ?? []).filter((o) => Date.parse(o.until) > Date.now())
    set('obObsession', obs.length ? obs.map((o) => `${o.what} (until ${o.until.slice(0, 10)})`).join(' · ') : 'nothing yet')
    const limit = s.thoughtLimit ?? 'normal'
    set(
      'obDepth',
      limit === 'short'
        ? 'short · few decisions, each one lasts'
        : limit === 'deep'
          ? 'deep · more decisions, shorter steps'
          : 'ordinary · a decision every half minute',
    )
    const low = s.lowDay && s.lowDay.day === s.day ? s.lowDay : null
    set('obToday', low ? `a low one · ${low.note}` : 'steady')

    const wishList = document.getElementById('obWishes')
    if (wishList) {
      const wishes = [...(s.wishes ?? [])].reverse().slice(0, 4)
      const esc = (v = '') => String(v).replace(/</g, '&lt;')
      const word = (w: WishLine): string => {
        const spec = w.build ? BUILDS.find((b) => b.key === w.build) : null
        if (w.status === 'built' && w.pot) {
          const grown = Math.round(Math.max(0, Math.min(1, w.pot.growth ?? 0)) * 100)
          return w.pot.dead
            ? 'built · the plant in it died'
            : `built · ${w.pot.seed ? `"${w.pot.seed}" ` : ''}grown ${grown} of 100${w.pot.waterings ? ` · watered ${w.pot.waterings}` : ''}`
        }
        if (w.status === 'built') return spec ? `built · use it at ${spec.place}${w.uses ? ` · ${w.uses} times` : ''}` : 'built'
        if (w.status === 'approved') return 'he said yes · built next block'
        if (w.status === 'wished') return 'waiting on him'
        return 'wished'
      }
      const html = wishes.length
        ? wishes
            .map(
              (w) =>
                `<li class="wish ${esc(w.status ?? 'wished')}"><span>${esc(w.text)}</span><em>${esc(word(w))}</em></li>`,
            )
            .join('')
        : '<li class="none">nothing yet</li>'
      if (wishList.dataset.sig !== html) {
        wishList.dataset.sig = html
        wishList.innerHTML = html
      }
    }

    galleryOf(s)
    boardDom(s)
    requestsDom(s)
    yard.setHour(liveHour)
  }

  let placed = false
  /** His file, applied once each time it really changes. One reader for the page. */
  const apply = (next: Live) => {
    state = next
    // the first look puts him where the block says he is, so a refresh does not
    // show him walking up from the middle of the yard
    if (!placed) {
      placed = true
      const at = actNow(Date.now())
      const point = standAt(at.spot)
      bot.group.position.set(point.x, 0, point.z)
      bot.group.rotation.y = at.spot.face
    }
    bot.setState(next)
    yard.setHour(next.hour ?? 12)
    yard.setPicture(newest(next, 'painting'))
    yard.setThought(newest(next, 'thought'))
    syncBuilt(next.wishes)
    yard.setMoved(next.moved)
    paintDom()
    if (inside) paintInside()
  }
  onLive(apply)
  setInterval(paintClock, 1_000)

  const clock = new THREE.Clock()
  let lastIndex = -2
  let popAt = 0
  let popKey = ''
  // the angle he faces is worked out once for each act, and held
  let faceIndex = -2
  let faceHeld = 0
  let frames = 0
  const walker = makeWalker()
  const target = new THREE.Vector3()
  const props: Record<string, THREE.Group> = {
    easel: yard.props.easel.group,
    desk: yard.props.desk.group,
    board: yard.props.board.group,
    seat: yard.props.seat.group,
  }

  // where each thing to work on really is, once, from the shape the yard built.
  // His body turns toward this, so the canvas, the paper and the board are in
  // front of him and not off to one side
  const propCentre: Record<string, THREE.Vector3> = {}
  for (const [key, group] of Object.entries(props)) {
    propCentre[key] = new THREE.Box3().setFromObject(group).getCenter(new THREE.Vector3())
  }

  /**
   * The way he faces while he is at a place.
   *
   * It is read from the point he stands at, not from where he is this frame, and
   * the caller keeps it for the whole act. A prop's own centre decides it when
   * there is a prop; anywhere else it is the place's own angle. So the angle he
   * faces holds still for a whole act, and it never flips between two readings
   * as his feet come closer.
   */
  const faceFor = (at: { act?: { at: string }; spot: Spot }): number => {
    const key = at.act?.at ?? at.spot.key
    const centre = propCentre[key]
    if (!centre) return at.spot.face
    const stand = standAt(at.spot)
    return Math.atan2(centre.x - stand.x, centre.z - stand.z)
  }

  /* ------------------------------------------------- a tap on a thing ---- */

  /**
   * One tap on the yard, one small inside view of the thing under the finger.
   *
   * The pick is a real one: a ray from the camera through the point he touched,
   * against the very objects the render drew (him, the desk, the board, every
   * thing that stands in `builtGroup`). Nothing is placed over the canvas. If
   * the ray misses, the same ray is checked against a slightly grown box round
   * each thing, because a finger is wider than a point.
   *
   * Every line in the card is read from his file. A value his file does not have
   * says "not recorded"; nothing is made up for the view.
   */

  type Inside = { key: 'him' | 'desk' | 'board' | 'built'; wish?: string }

  const insideCard = document.getElementById('inside')
  const insideName = document.getElementById('insideName')
  const insideVals = document.getElementById('insideVals')
  const esc = (v: string): string => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;')

  /** 0 to 1 in his file, a whole number on the page. */
  const outOf100 = (n: unknown): string =>
    typeof n === 'number' && Number.isFinite(n)
      ? String(Math.round(Math.max(0, Math.min(1, n)) * 100))
      : 'not recorded'

  const wishWord = (w: WishLine): string => {
    if (w.status === 'built') return w.uses ? `built, used ${w.uses} times` : 'built'
    if (w.status === 'approved') return 'you said yes, built next block'
    return 'waiting on you'
  }

  function insideOf(what: Inside): { name: string; rows: [string, string][] } {
    const s = state
    if (!s) return { name: 'not loaded yet', rows: [['state', 'his file has not arrived yet']] }
    // his file keeps wishes as he wrote them, plus what was built from them
    const wishes = (s.wishes ?? []) as unknown as WishLine[]

    if (what.key === 'him') {
      const needs = s.needs ?? ({} as Record<string, number>)
      const f = s.feelings
      const low = s.lowDay && s.lowDay.day === s.day ? s.lowDay : null
      const wear = WARDROBE.find((g) => g.key === s.wearing)
      return {
        name: 'Rivet himself',
        rows: [
          ['energy', outOf100(s.energy)],
          [
            'needs',
            `rest ${outOf100(needs.rest)} · curiosity ${outOf100(needs.curiosity)} · company ${outOf100(
              needs.company,
            )} · making ${outOf100(needs.making)} · quiet ${outOf100(needs.quiet)}`,
          ],
          [
            'feelings',
            f
              ? `joy ${outOf100(f.joy)} · calm ${outOf100(f.calm)} · wonder ${outOf100(f.wonder)} · fullness ${outOf100(
                  f.fullness,
                )}`
              : 'not recorded',
          ],
          ['today', low ? `a low one · ${low.note}` : 'steady'],
          [
            'intention',
            s.intention
              ? `${s.intention.title} · step ${s.intention.step} of ${s.intention.of}`
              : 'not in the middle of anything',
          ],
          ['carrying', wear ? wear.name : 'not recorded'],
          ['last said', s.thought ? `“${s.thought}” · ${ago(s.thoughtAt)}` : 'not recorded'],
        ],
      }
    }

    if (what.key === 'board') {
      const open = wishes.filter((w) => w.status !== 'built')
      const asked = [...(s.requests ?? [])].reverse().slice(0, 3)
      return {
        name: 'the notice board',
        rows: [
          ['purpose', s.plan?.goal ? `“${s.plan.goal}”` : 'no block yet'],
          ['open wishes', open.length ? open.map((w) => `${w.text} — ${wishWord(w)}`).join(' / ') : 'none open'],
          [
            'last asked',
            asked.length
              ? asked
                  .map((r) => `${r.text} — ${r.answer === 'yes' ? 'you said yes' : r.answer === 'no' ? 'you said no' : 'waiting on you'}`)
                  .join(' / ')
              : 'not recorded',
          ],
          ['pinned', (s.board ?? []).slice(-1)[0]?.text ?? 'nothing pinned'],
        ],
      }
    }

    if (what.key === 'desk') {
      const log = s.places?.desk
      const painted = newest(s, 'painting')
      const notes = (s.journal ?? []).slice(-2).reverse()
      return {
        name: 'the writing desk',
        rows: [
          ['on it', log ? `${log.lastText} · ${ago(log.lastAt)}` : 'not recorded'],
          ['last painting', painted ? `${painted.title || 'a painting'} · ${ago(painted.at)}` : 'nothing painted yet'],
          ['notes', notes.length ? notes.map((n) => n.text).join(' / ') : 'not recorded'],
        ],
      }
    }

    const wish = wishes.find((w) => w.id === what.wish)
    if (!wish) return { name: 'a thing he built', rows: [['state', 'not recorded in his file']] }
    const spec = wish.build ? BUILDS.find((b) => b.key === wish.build) : null
    const built = wish.builtAt ?? wish.at
    const rows: [string, string][] = [
      ['what it is', spec ? spec.name : (wish.build ?? 'not recorded')],
      ['built', built ? ago(built) : 'not recorded'],
      ['used', wish.uses ? `${wish.uses} times${wish.usedAt ? ` · last ${ago(wish.usedAt)}` : ''}` : 'not used yet'],
    ]
    const pot = wish.pot
    if (pot) {
      rows.push(
        [
          'in it',
          pot.seed
            ? `a seed: “${pot.seed}”${pot.plantedDay ? ` · planted on day ${pot.plantedDay}` : ''}`
            : 'empty, nothing planted',
        ],
        ['growth', `${Math.round(Math.max(0, Math.min(1, pot.growth ?? 0)) * 100)} of 100`],
        ['watered', pot.lastWateredAt ? `${ago(pot.lastWateredAt)}${pot.waterings ? ` · ${pot.waterings} times` : ''}` : 'not recorded'],
        ['alive', pot.dead ? 'no, the plant died' : 'yes'],
      )
    }
    return { name: spec ? spec.name : 'a thing he built', rows }
  }

  function paintInside(): void {
    if (!inside) return
    const view = insideOf(inside)
    if (insideName && insideName.textContent !== view.name) insideName.textContent = view.name
    if (!insideVals) return
    const html = view.rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')
    if (insideVals.dataset.sig !== html) {
      insideVals.dataset.sig = html
      insideVals.innerHTML = html
    }
  }

  function openInside(what: Inside): void {
    inside = what
    paintInside()
    insideCard?.classList.add('open')
    insideCard?.setAttribute('aria-hidden', 'false')
    // one panel at a time: the brain ring steps aside
    window.dispatchEvent(new Event('rivet:inside'))
  }

  function closeInside(): void {
    inside = null
    insideCard?.classList.remove('open')
    insideCard?.setAttribute('aria-hidden', 'true')
  }

  document.getElementById('insideClose')?.addEventListener('click', () => closeInside())
  // and the other way round: opening the brain ring closes this one
  window.addEventListener('rivet:brain', () => closeInside())

  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2()

  /** The nearest thing under the finger, from the objects the render drew. */
  function pickAt(clientX: number, clientY: number): Inside | null {
    const rect = canvas!.getBoundingClientRect()
    if (!rect.width || !rect.height) return null
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
    raycaster.setFromCamera(ndc, cam)
    const targets: { obj: THREE.Object3D; inside: Inside }[] = [
      { obj: bot.group, inside: { key: 'him' } },
      { obj: yard.props.desk.group, inside: { key: 'desk' } },
      { obj: yard.props.board.group, inside: { key: 'board' } },
      ...Array.from(stood.entries()).map(([id, group]) => ({ obj: group, inside: { key: 'built' as const, wish: id } })),
    ]
    let best: { d: number; inside: Inside } | null = null
    for (const t of targets) {
      const hit = raycaster.intersectObject(t.obj, true)[0]
      if (hit && (!best || hit.distance < best.d)) best = { d: hit.distance, inside: t.inside }
    }
    if (best) return best.inside
    // a finger is not a ray: the same pick, with a little room round the shape
    for (const t of targets) {
      const box = new THREE.Box3().setFromObject(t.obj)
      if (box.isEmpty()) continue
      const sphere = box.getBoundingSphere(new THREE.Sphere())
      sphere.radius *= 1.2
      if (!raycaster.ray.intersectsSphere(sphere)) continue
      const d = raycaster.ray.origin.distanceTo(sphere.center)
      if (!best || d < best.d) best = { d, inside: t.inside }
    }
    return best ? best.inside : null
  }

  let downX = 0
  let downY = 0
  let downAt = 0
  canvas.addEventListener('pointerdown', (e) => {
    downX = e.clientX
    downY = e.clientY
    downAt = performance.now()
  })
  canvas.addEventListener('pointerup', (e) => {
    // a drag is the camera, a quick light touch is a tap
    if (performance.now() - downAt > 700) return
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 9) return
    const found = pickAt(e.clientX, e.clientY)
    if (found) openInside(found)
    else closeInside()
  })

  /* ------------------------------------------------------------- the frame ---- */

  /**
   * One step of the world, always the same length, whatever the screen does.
   *
   * The old loop moved him by whatever the frame gap was, capped at 50 ms, so a
   * slow phone walked him at half speed. Now the time is collected and spent in
   * whole steps of 1/60 s. Five steps is the cap for one frame, so a long stall
   * is dropped instead of jumping.
   */
  const STEP = 1 / 60
  let behind = 0
  let t = 0
  let realDt = 0
  const headQuat = new THREE.Quaternion()
  const bodyQuat = new THREE.Quaternion()
  const upNow = new THREE.Vector3()
  const faceNow = new THREE.Vector3()
  const bodyFwd = new THREE.Vector3()
  const WORLD_UP = new THREE.Vector3(0, 1, 0)
  const HEAD_FWD = new THREE.Vector3(0, 0, 1)
  /** the act, read again four times a second instead of every frame */
  let actCached = actNow(Date.now())
  let actReadAt = Date.now()
  /** one object, written in place, so the head check allocates nothing */
  const headProbe: Record<string, number> = {}

  /** how long the script of one frame really takes, smoothed. Not drawn. */
  let costMs = 0

  const loop = () => {
    const costFrom = performance.now()
    realDt = Math.min(0.25, clock.getDelta())
    const now = Date.now()
    behind += realDt
    if (now - actReadAt > 250) {
      actReadAt = now
      actCached = actNow(now)
    }
    const current = actCached
    const spot: Spot = current.spot
    const p = bot.group.position
    const step = walker.next(p.x, p.z, spot)
    target.set(step.x, 0, step.z)
    const viewer = Math.atan2(cam.position.x - p.x, cam.position.z - p.z)
    if (current.index !== faceIndex) {
      faceIndex = current.index
      faceHeld = faceFor(current)
    }
    bot.setWorking(Boolean(current.act))
    // his body does the act: sitting, painting, writing, reaching for the board
    bot.setPose(current.act?.anim || 'walk', current.act?.tool || '')
    let ran = 0
    while (behind >= STEP && ran < 5) {
      t += STEP
      bot.update(t, STEP, target, faceHeld, viewer)
      yard.animate(t, STEP)
      behind -= STEP
      ran += 1
    }
    if (ran === 5) behind = 0
    rig.follow(p.x, p.z)
    // a small reading of what his body really did this frame, for a check of the
    // motion on a real page. It is not drawn anywhere.
    frames += 1
    ;(window as unknown as { __rivet?: Record<string, number | string> }).__rivet = {
      frame: frames,
      t: Math.round(t * 1000) / 1000,
      x: Math.round(p.x * 1000) / 1000,
      z: Math.round(p.z * 1000) / 1000,
      face: Math.round((bot.group.rotation.y * 180) / Math.PI * 10) / 10,
      place: spot.key,
      act: current.index,
      cost: Math.round(costMs * 100) / 100,
    }

    // The head, read from the world: its up axis, the way its face points, and
    // the angle between that face and the body's own forward axis. It is
    // updated every frame and written nowhere on the page, so a check can sample
    // the real angles from outside.
    bot.head.getWorldQuaternion(headQuat)
    bot.group.getWorldQuaternion(bodyQuat)
    upNow.copy(WORLD_UP).applyQuaternion(headQuat).normalize()
    faceNow.copy(HEAD_FWD).applyQuaternion(headQuat).normalize()
    bodyFwd.copy(HEAD_FWD).applyQuaternion(bodyQuat).normalize()
    headProbe.upDeg = Math.round(upNow.angleTo(WORLD_UP) * 180 / Math.PI * 100) / 100
    headProbe.faceDeg = Math.round(faceNow.angleTo(bodyFwd) * 180 / Math.PI * 100) / 100
    headProbe.upx = Math.round(upNow.x * 1000) / 1000
    headProbe.upy = Math.round(upNow.y * 1000) / 1000
    headProbe.upz = Math.round(upNow.z * 1000) / 1000
    headProbe.fx = Math.round(faceNow.x * 1000) / 1000
    headProbe.fy = Math.round(faceNow.y * 1000) / 1000
    headProbe.fz = Math.round(faceNow.z * 1000) / 1000
    headProbe.yawDeg = Math.round((bot.head.rotation.y * 180) / Math.PI * 100) / 100
    headProbe.pitchDeg = Math.round((bot.head.rotation.x * 180) / Math.PI * 100) / 100
    headProbe.ms = now
    ;(window as unknown as { __head?: Record<string, number> }).__head = headProbe

    if (current.index !== lastIndex) {
      lastIndex = current.index
      popKey = spot.key
      popAt = t
    }
    const prop = props[popKey]
    if (prop) {
      const k = Math.max(0, 1 - (t - popAt) / 0.45)
      prop.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.12)
    }
    const show = Boolean(current.act && current.index >= 0 && now - current.started < 8_000)
    label.visible = show
    if (show && current.act) {
      drawLabel(current.act.do)
      label.position.set(p.x, 1.75, p.z)
    }
    rig.update(realDt)
    r.render(sc, cam)
    // the cost of the script of this frame, smoothed over a few frames
    costMs = costMs * 0.9 + (performance.now() - costFrom) * 0.1
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)
}

void startEnclosure()
