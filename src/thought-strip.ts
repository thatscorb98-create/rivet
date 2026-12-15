/**
 * His thought, one line, in italic, over the yard.
 *
 * It is the same line the page already shows in his card: it is put here when he
 * thinks something else, and the old one leaves the screen first. A finger goes
 * through it to the yard, so it never eats a tap.
 */

const CSS = `
.skyThought {
  position: absolute;
  left: 16px;
  right: 16px;
  top: calc(62px + env(safe-area-inset-top));
  margin: 0;
  z-index: 4;
  text-align: left;
  font-size: 15.5px;
  line-height: 1.32;
  font-style: italic;
  color: #f1e9db;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.7), 0 0 14px rgba(0, 0, 0, 0.45);
  white-space: normal;
  overflow: visible;
  overflow-wrap: break-word;
  word-break: normal;
  hyphens: none;
  /* a finger goes through it to the yard, so a tap still opens what is under it */
  pointer-events: none;
  opacity: 1;
  transform: translateY(0);
  transition: opacity 0.28s ease, transform 0.28s ease;
}
.skyThought.out {
  opacity: 0;
  transform: translateY(-4px);
}
`

function build(): HTMLElement | null {
  const stage = document.querySelector('.stage')
  if (!stage) return null
  if (!document.getElementById('skyThoughtStyles')) {
    const style = document.createElement('style')
    style.id = 'skyThoughtStyles'
    style.textContent = CSS
    document.head.appendChild(style)
  }
  const strip = document.createElement('p')
  strip.id = 'skyThought'
  strip.className = 'skyThought'
  strip.setAttribute('aria-live', 'polite')
  stage.appendChild(strip)
  return strip
}

const strip = build()

let shown = ''
let swap = 0

/** The old line leaves the screen first, and the new one takes its place. */
export function sayThought(next: string): void {
  if (!strip || next === shown) return
  const had = Boolean(shown)
  shown = next
  window.clearTimeout(swap)
  if (!had) {
    strip.textContent = next
    strip.classList.remove('out')
    return
  }
  strip.classList.add('out')
  swap = window.setTimeout(() => {
    strip.textContent = next
    strip.classList.remove('out')
  }, 280)
}
