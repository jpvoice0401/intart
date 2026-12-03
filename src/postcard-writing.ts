import handUrl from './assets/postcard/writing-hand.png'
import { letterStrokes } from './postcard-glyphs'

const svgNamespace = 'http://www.w3.org/2000/svg'
function svg<K extends keyof SVGElementTagNameMap>(tag: K, attributes: Record<string, string | number> = {}) {
  const element = document.createElementNS(svgNamespace, tag)
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value))
  return element
}

const letterSize = 25
const lineHeight = 38
const linesPerPage = 5
const leftMargin = 16
type Glyph = { letter: string; x: number; y: number; width: number }
type Point = { x: number; y: number }
type Gesture = { duration: number; draw: (fraction: number) => Point }

function pagesFor(message: string, width: number, firstLine: number): Glyph[][] {
  const pages: Glyph[][] = [[]]
  let x = leftMargin
  let line = 0
  const text = message.normalize('NFC').replace(/\r\n?/g, '\n')
  const letters = typeof Intl.Segmenter === 'function'
    ? Array.from(new Intl.Segmenter('ko', { granularity: 'grapheme' }).segment(text), part => part.segment)
    : Array.from(text)
  function nextLine() {
    line++
    x = leftMargin
    if (line === linesPerPage) { pages.push([]); line = 0 }
  }
  for (const letter of letters) {
    if (letter === '\n') { nextLine(); continue }
    const space = /^\s+$/u.test(letter)
    const advance = space ? (letter === '\t' ? 29 : 9) : /^[ilj!.,']$/.test(letter) ? 9 : /^[\x21-\x7e]$/.test(letter) ? 18 : 27
    if (x + advance > width - leftMargin) nextLine()
    if (!space) {
      const n = pages[pages.length - 1].length
      const wobble = Math.sin(n * 3.7 + line * 1.8)
      pages[pages.length - 1].push({ letter, x, y: firstLine + line * lineHeight + wobble * 1.1, width: advance - 2 })
    }
    x += advance
  }
  return pages
}

function gesturesFor(layer: SVGGElement, glyph: Glyph, speed: number): Gesture[] {
  const strokes = letterStrokes(glyph.letter)
  if (!strokes.length) {
    // Keep other scripts and emoji intact; reveal their actual glyph as the nib passes.
    const cell = svg('svg', { x: glyph.x, y: glyph.y - 3, width: 0, height: 34, overflow: 'hidden' })
    const text = svg('text', { x: 0, y: letterSize, fill: '#292e36', stroke: 'none', 'font-size': letterSize, textLength: glyph.width, lengthAdjust: 'spacingAndGlyphs' })
    text.textContent = glyph.letter
    cell.append(text)
    layer.append(cell)
    return [{ duration: 250 * speed, draw(f) {
      cell.setAttribute('width', String((glyph.width + 1) * f))
      return { x: glyph.x + glyph.width * f, y: glyph.y + 15 + 5 * Math.sin(f * Math.PI * 4) }
    } }]
  }
  return strokes.map(stroke => {
    const x = glyph.x + glyph.width * stroke.x
    const y = glyph.y + letterSize * stroke.y
    const sx = glyph.width * stroke.width / 10
    const sy = letterSize * stroke.height / 10
    const path = svg('path', {
      d: stroke.path, transform: `translate(${x} ${y}) scale(${sx} ${sy})`,
      'stroke-width': 1.6 + .12 * Math.sin(glyph.x + x + y), visibility: 'hidden',
    })
    layer.append(path)
    const total = path.getTotalLength()
    // Measure in paper coordinates so a compressed vowel and a wide final
    // consonant both put the nib at the actual end of the wet ink.
    const samples = Math.max(2, Math.ceil(total * Math.max(sx, sy) / 1.3))
    const points = Array.from({ length: samples + 1 }, (_, i) => {
      const at = path.getPointAtLength(total * i / samples)
      return { x: x + sx * at.x, y: y + sy * at.y }
    })
    path.removeAttribute('transform')
    const coordinates = points.map(p => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
    path.setAttribute('d', 'M' + coordinates.join(' L'))
    const distance = path.getTotalLength()
    path.setAttribute('stroke-dasharray', `${distance} ${distance + 2}`)
    return { duration: (48 + distance * 5.5) * speed, draw(f) {
      const traveled = distance * (f - .065 * Math.sin(2 * Math.PI * f))
      if (f > 0) {
        path.setAttribute('stroke-dashoffset', String(distance - traveled))
        path.removeAttribute('visibility')
      }
      return path.getPointAtLength(traveled)
    } }
  })
}

export function setupPostcardWriting() {
  const dialog = document.querySelector<HTMLDialogElement>('#postcard-writing')!
  const surface = dialog.querySelector<SVGSVGElement>('.writing-stage')!
  const title = dialog.querySelector<HTMLElement>('h2')!
  const close = dialog.querySelector<HTMLButtonElement>('.writing-close')!
  const caption = dialog.querySelector<HTMLElement>('.writing-caption')!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let frame = 0
  let currentText = ''
  let finished = false
  let returnTo: HTMLElement | null = null
  let publishing = false
  const finalText = document.createElement('p')
  finalText.className = 'writing-final'
  surface.after(finalText)

  function finish() {
    cancelAnimationFrame(frame)
    if (publishing) {
      dialog.close('publish')
      return
    }
    finished = true
    title.textContent = '완성된 엽서'
    close.textContent = '닫기'
    surface.style.display = 'none'
    finalText.hidden = false
    finalText.textContent = currentText
    caption.textContent = ''
  }
  close.addEventListener('click', () => { if (finished) dialog.close(); else finish() })
  dialog.addEventListener('close', () => {
    cancelAnimationFrame(frame)
    surface.replaceChildren()
    finalText.textContent = ''
    if (returnTo?.isConnected) returnTo.focus({ preventScroll: true })
  })
  reduced.addEventListener?.('change', () => { if (dialog.open && reduced.matches) finish() })
  window.addEventListener('pagehide', () => { if (dialog.open) dialog.close(); cancelAnimationFrame(frame) })

  function play(message: string, name: string, trigger: HTMLElement | null, beforePublish = false) {
    if (dialog.open || typeof dialog.showModal !== 'function') return
    currentText = message
    returnTo = trigger
    publishing = beforePublish
    dialog.returnValue = ''
    finished = false
    title.textContent = '엽서를 쓰는 중'
    close.textContent = beforePublish ? '건너뛰고 붙이기' : '건너뛰기'
    dialog.querySelector<HTMLElement>('.writing-sender')!.textContent = `보낸 이  ·  ${name}`
    dialog.querySelector<HTMLElement>('#writing-transcript')!.textContent = message
    finalText.hidden = true
    finalText.textContent = ''
    surface.style.display = 'block'
    dialog.showModal()
    if (reduced.matches) { finish(); return }

    const width = Math.max(240, Math.round(surface.getBoundingClientRect().width))
    // Pixel coordinates in the transparent illustration. The ball is the pivot.
    const handWidth = 768, handHeight = 512
    const nibX = 37, nibY = 427
    const handScale = Math.min(.25, width / 2100)
    const tiltPadding = Math.ceil(handWidth * handScale * Math.sin(2 * Math.PI / 180))
    const firstLine = Math.ceil(nibY * handScale) + tiltPadding + 14
    const rightMargin = Math.ceil((handWidth - nibX) * handScale) + tiltPadding
    const pages = pagesFor(message, width - rightMargin, firstLine)
    const speed = Math.max(.20, Math.min(1.15, 75 / Math.max(1, message.length)))
    const height = firstLine + linesPerPage * lineHeight + Math.ceil((handHeight - nibY) * handScale) + tiltPadding
    surface.setAttribute('viewBox', `0 0 ${width} ${height}`)
    const rules = svg('g', { stroke: '#b9ad98', opacity: .5, 'stroke-width': .7 })
    for (let row = 0; row < linesPerPage; row++) {
      const y = firstLine + row * lineHeight + letterSize + 3
      rules.append(svg('line', { x1: leftMargin, x2: width - leftMargin, y1: y, y2: y }))
    }
    const ink = svg('g', { fill: 'none', stroke: '#292e36', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })
    const hand = svg('image', { href: handUrl, x: -nibX * handScale, y: -nibY * handScale, width: handWidth * handScale, height: handHeight * handScale })
    surface.replaceChildren(rules, ink, hand)
    let pen: Point = { x: leftMargin + 8, y: firstLine - 6 }
    function position(point: Point) {
      hand.setAttribute('transform', `translate(${point.x} ${point.y}) rotate(${(Math.sin(point.x * .06) * 1.8).toFixed(2)})`)
      pen = point
    }
    // Build gestures one letter at a time. Pauses happen between strokes,
    // at punctuation and as the wrist returns to start the next line.
    function* sequence(): Generator<Gesture> {
      for (const [pageIndex, page] of pages.entries()) {
        ink.replaceChildren()
        caption.textContent = pages.length > 1 ? `${pageIndex + 1} / ${pages.length}장` : ''
        for (const glyph of page) {
          for (const stroke of gesturesFor(ink, glyph, speed)) {
            const start = stroke.draw(0), from = pen
            const distance = Math.hypot(start.x - from.x, start.y - from.y)
            yield { duration: Math.min(320, 25 + distance * 1.7) * speed, draw(f) {
              return { x: from.x + (start.x - from.x) * f, y: from.y + (start.y - from.y) * f - 4 * Math.sin(f * Math.PI) }
            } }
            yield stroke
          }
          if (/[,.!?。！？]/u.test(glyph.letter)) yield { duration: 210 * speed, draw: () => pen }
        }
        yield { duration: 550, draw: () => pen }
      }
    }
    position(pen)
    const gestures = sequence()
    let next = gestures.next()
    let elapsed = -220
    let previousTime = performance.now()
    function tick(now: number) {
      if (!dialog.open || finished) return
      elapsed += Math.min(65, now - previousTime)
      previousTime = now
      while (!next.done && elapsed >= next.value.duration) {
        position(next.value.draw(1))
        elapsed -= next.value.duration
        next = gestures.next()
      }
      if (next.done) {
        // Keep the actual pen strokes visible on a single-page finished card.
        if (publishing || pages.length > 1) finish()
        else {
          hand.remove()
          title.textContent = '완성된 엽서'
          close.textContent = '닫기'
          finished = true
        }
        return
      }
      position(next.value.draw(Math.max(0, elapsed / next.value.duration)))
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }

  const board = document.querySelector<HTMLElement>('#guestbook-notes')!
  board.addEventListener('click', event => {
    const button = (event.target as Element).closest<HTMLButtonElement>('.postcard-replay')
    const card = button?.closest('article')
    if (button && card) play(card.querySelector('p')!.textContent!, card.querySelector('strong')!.textContent!, button)
  })
  return async ({ name, message }: { name: string; message: string }) => {
    if (reduced.matches || typeof dialog.showModal !== 'function') return true
    if (dialog.open) return false
    play(message, name, null, true)
    return new Promise<boolean>(resolve => {
      dialog.addEventListener('close', () => resolve(dialog.returnValue === 'publish'), { once: true })
    })
  }
}
