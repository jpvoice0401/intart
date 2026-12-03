import './style.css'
import './guestbook.css'
import { createGuestbookClient, loadEntries, saveEntry, validConfiguration } from './guestbook-client'
import { createEntryId, isEntry, mergeEntries, noteStyle, PAGE_SIZE, validateDraft, type GuestbookDraft, type GuestbookEntry } from './guestbook-model'

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <div class="guestbook-shell">
    <header class="guestbook-header">
      <a class="guestbook-brand" href="${import.meta.env.BASE_URL}"><span aria-hidden="true">✳</span> VIBE <small>PLAY LAB</small></a>
      <a class="guestbook-back" href="${import.meta.env.BASE_URL}">← 메인으로</a>
    </header>
    <main class="guestbook-main">
      <div class="guestbook-intro"><p class="guestbook-eyebrow">A LITTLE NOTE, A LASTING MOMENT</p>
        <h1>당신의 한마디를<br><span>붙여 주세요.</span></h1>
        <p>즐거웠던 순간, 떠오른 생각, 가벼운 인사까지.<br>이곳에 작은 흔적을 남겨보세요.</p>
      </div>
      <div class="guestbook-layout">
        <aside class="guestbook-compose">
          <form id="guestbook-form">
            <p class="guestbook-form-kicker">LEAVE A NOTE</p>
            <h2>방명록 쓰기</h2>
            <label for="guestbook-name">이름</label>
            <input id="guestbook-name" name="name" type="text" required maxlength="40" autocomplete="nickname" placeholder="어떤 이름으로 남길까요?" aria-describedby="guestbook-name-hint" />
            <small id="guestbook-name-hint">최대 40자</small>
            <div class="guestbook-message-label"><label for="guestbook-message">하고 싶은 말</label><span id="guestbook-counter">0 / 500</span></div>
            <textarea id="guestbook-message" name="message" required maxlength="500" rows="7" placeholder="오늘의 마음을 자유롭게 적어 주세요." aria-describedby="guestbook-counter guestbook-public-hint"></textarea>
            <p id="guestbook-public-hint" class="guestbook-form-hint">이름과 글은 모두에게 공개돼요.</p>
            <button class="guestbook-submit" type="submit" disabled>작성하기</button>
            <p id="guestbook-form-status" class="guestbook-status" role="status" aria-live="polite"></p>
          </form>
        </aside>
        <section class="guestbook-board" aria-labelledby="guestbook-board-title">
          <div class="guestbook-board-header"><div><p class="guestbook-eyebrow">OUR LITTLE WALL</p><h2 id="guestbook-board-title">함께 남긴 마음들 <span id="guestbook-count"></span></h2></div>
            <button id="guestbook-refresh" class="guestbook-small-button" type="button" disabled>새로고침</button>
          </div>
          <p id="guestbook-connection" class="guestbook-connection" role="status">방명록을 준비하고 있어요.</p>
          <p id="guestbook-list-status" class="guestbook-status" role="status" aria-live="polite"></p>
          <div id="guestbook-empty" class="guestbook-empty" hidden><span aria-hidden="true">✳</span><h3>첫 번째 포스트잇을 기다리고 있어요.</h3><p>당신의 한마디로 이 벽을 채워 주세요.</p></div>
          <div id="guestbook-notes" class="guestbook-notes" role="list" aria-label="방명록 포스트잇"></div>
          <button id="guestbook-more" class="guestbook-small-button guestbook-more" type="button" hidden>이전 방명록 더 보기</button>
        </section>
      </div>
      <footer class="guestbook-footer">VIBE PLAY LAB <span>작은 말들이 모여, 하나의 풍경이 됩니다.</span></footer>
    </main>
  </div>`

const intro = document.querySelector<HTMLTemplateElement>('#guestbook-intro')
if (intro) document.querySelector('.guestbook-intro')!.replaceWith(intro.content.cloneNode(true))

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const form = get<HTMLFormElement>('guestbook-form')
const nameInput = get<HTMLInputElement>('guestbook-name')
const messageInput = get<HTMLTextAreaElement>('guestbook-message')
const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]')!
const formStatus = get('guestbook-form-status')
const listStatus = get('guestbook-list-status')
const connection = get('guestbook-connection')
const refresh = get<HTMLButtonElement>('guestbook-refresh')
const more = get<HTMLButtonElement>('guestbook-more')
const notes = get('guestbook-notes')
const replayTemplate = document.querySelector<HTMLTemplateElement>('#guestbook-replay')
if (replayTemplate) {
  form.querySelector('h2')!.textContent = '엽서 쓰기'
  get('guestbook-board-title').firstChild!.textContent = '도착한 엽서 '
  notes.setAttribute('aria-label', '방명록 엽서')
  get('guestbook-empty').querySelector('h3')!.textContent = '첫 번째 엽서를 기다리고 있어요.'
}
const empty = get('guestbook-empty')
const events = new AbortController()
const dateFormat = new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })
let entries: GuestbookEntry[] = []
let loaded = false
let cursor: GuestbookEntry | undefined
let hasMore = false
let loading = false
let refreshQueued = false
let disposed = false
let saving = false
let pendingDraft: (GuestbookDraft & { id: string }) | undefined
let presentDraft: ((draft: GuestbookDraft) => Promise<boolean>) | undefined
export function beforeGuestbookSave(present: (draft: GuestbookDraft) => Promise<boolean>) {
  presentDraft = present
}

function status(element: HTMLElement, message: string, error = false) {
  element.textContent = message
  element.classList.toggle('is-error', error)
}

function render(incoming: GuestbookEntry[], animate = false) {
  entries = mergeEntries(entries, incoming)
  const existing = new Map([...notes.children].map(node => [(node as HTMLElement).dataset.id, node]))
  for (const entry of entries) {
    if (existing.has(entry.id)) continue
    const card = document.createElement('article')
    const style = noteStyle(entry.id)
    card.className = `guestbook-note guestbook-note-${style.color}${animate ? ' is-new' : ''}`
    card.style.setProperty('--note-rotation', `${style.rotation}deg`)
    card.dataset.id = entry.id
    card.setAttribute('role', 'listitem')
    // User input is always text, including strings that look like HTML.
    const text = document.createElement('p')
    text.className = 'guestbook-note-message'
    text.textContent = entry.message
    const footer = document.createElement('footer')
    const author = document.createElement('strong')
    author.textContent = entry.name
    const time = document.createElement('time')
    time.dateTime = entry.created_at
    time.textContent = dateFormat.format(new Date(entry.created_at))
    footer.append(author, time)
    if (replayTemplate) footer.append(replayTemplate.content.cloneNode(true))
    card.append(text, footer)
    existing.set(entry.id, card)
  }
  // Move only out-of-order cards: existing notes keep their DOM and selection.
  entries.forEach((entry, index) => {
    const card = existing.get(entry.id)!
    if (notes.children[index] !== card) notes.insertBefore(card, notes.children[index] ?? null)
  })
  get('guestbook-count').textContent = entries.length ? `${entries.length}${hasMore ? '+' : ''}` : ''
  empty.hidden = !loaded || entries.length > 0
  more.hidden = !hasMore
}

const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim()
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim()
if (!validConfiguration(url, key)) {
  status(connection, '방명록 연결을 준비 중이에요. 잠시 후 다시 방문해 주세요.')
  status(formStatus, '아직 방명록을 작성할 수 없어요.')
} else {
  const client = createGuestbookClient(url, key)
  let channel: ReturnType<typeof client.channel> | undefined
  let live = false
  submit.disabled = false
  refresh.disabled = false

  async function load(older = false) {
    if (disposed) return
    if (loading) { if (!older) refreshQueued = true; return }
    loading = true
    refresh.disabled = true
    more.disabled = true
    status(listStatus, older ? '이전 방명록을 불러오고 있어요…' : '방명록을 불러오고 있어요…')
    try {
      const knownIds = new Set(entries.map(entry => entry.id))
      let pageCursor = older ? cursor : undefined
      let page: GuestbookEntry[]
      let firstPage = true
      do {
        page = await loadEntries(client, pageCursor)
        if (disposed) return
        if (older || (!loaded && firstPage)) {
          cursor = page.at(-1)
          hasMore = page.length === PAGE_SIZE
        }
        const overlap = page.some(entry => knownIds.has(entry.id))
        loaded = true
        render(page, !firstPage || knownIds.size > 0)
        // On reconnect, walk back to a known note so bursts larger than a page aren't lost.
        if (older || knownIds.size === 0 || overlap || page.length < PAGE_SIZE) break
        pageCursor = page.at(-1)
        firstPage = false
      } while (pageCursor)
      status(listStatus, '')
    } catch {
      status(listStatus, '방명록을 불러오지 못했어요. 연결을 확인하고 새로고침을 눌러 주세요.', true)
    } finally {
      loading = false
      refresh.disabled = false
      more.disabled = false
      if (refreshQueued && !disposed) { refreshQueued = false; void load() }
    }
  }

  function subscribe() {
    if (channel || disposed) return
    status(connection, replayTemplate ? '새 엽서를 기다리고 있어요…' : '새로운 포스트잇을 기다리고 있어요…')
    const current = client.channel('guestbook-wall')
    channel = current
    current.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'guestbook_entries' }, payload => {
      if (disposed || channel !== current || !isEntry(payload.new)) return
      render([payload.new], true)
      status(connection, replayTemplate ? '새 엽서가 도착했어요. 실시간 연결 중' : '새로운 포스트잇이 도착했어요. 실시간 연결 중')
    }).subscribe(state => {
      if (disposed || channel !== current) return
      live = state === 'SUBSCRIBED'
      if (live) {
        status(connection, '● 실시간 연결 중 · 새로운 글이 자동으로 붙어요.')
        void load()
      } else if (state === 'CHANNEL_ERROR' || state === 'TIMED_OUT' || state === 'CLOSED') {
        status(connection, '실시간 연결을 기다리고 있어요. 30초마다 새 글을 확인합니다.')
      }
    })
  }

  messageInput.addEventListener('input', () => {
    get('guestbook-counter').textContent = `${messageInput.value.length} / 500`
  }, { signal: events.signal })
  form.addEventListener('submit', async event => {
    event.preventDefault()
    if (saving || disposed) return
    const draft = { name: nameInput.value.trim(), message: messageInput.value.trim() }
    const validation = validateDraft(draft)
    if (validation) { status(formStatus, validation, true); (!draft.name ? nameInput : messageInput).focus(); return }
    if (!pendingDraft || pendingDraft.name !== draft.name || pendingDraft.message !== draft.message) {
      pendingDraft = { ...draft, id: createEntryId() }
    }
    saving = true
    submit.disabled = true
    nameInput.readOnly = true
    messageInput.readOnly = true
    submit.textContent = '붙이는 중…'
    form.setAttribute('aria-busy', 'true')
    try {
      if (presentDraft) {
        submit.textContent = '엽서를 쓰는 중…'
        status(formStatus, '손글씨를 다 쓰면 엽서를 붙여요.')
        if (!await presentDraft(draft) || disposed) {
          status(formStatus, '엽서를 게시하지 않았어요. 내용을 이어서 쓸 수 있어요.')
          return
        }
      }
      submit.textContent = '붙이는 중…'
      status(formStatus, '한마디를 저장하고 있어요…')
      const entry = await saveEntry(client, pendingDraft.id, draft)
      if (disposed) return
      render([entry], true)
      pendingDraft = undefined
      messageInput.value = ''
      get('guestbook-counter').textContent = '0 / 500'
      status(formStatus, replayTemplate ? '엽서를 남겼어요. 마음을 나눠줘서 고마워요!' : '포스트잇을 붙였어요. 마음을 나눠줘서 고마워요!')
      // Scroll only this visitor's own new card into view; other arrivals never move the page.
      notes.querySelector<HTMLElement>(`[data-id="${entry.id}"]`)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' })
    } catch {
      status(formStatus, '저장 결과를 확인하지 못했어요. 입력은 그대로 두었으니 연결 확인 후 다시 작성하기를 눌러 주세요.', true)
    } finally {
      saving = false
      submit.disabled = false
      submit.textContent = '작성하기'
      nameInput.readOnly = false
      messageInput.readOnly = false
      form.removeAttribute('aria-busy')
    }
  }, { signal: events.signal })
  refresh.addEventListener('click', () => void load(), { signal: events.signal })
  more.addEventListener('click', () => void load(true), { signal: events.signal })
  window.addEventListener('online', () => void load(), { signal: events.signal })
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void load() }, { signal: events.signal })
  const timer = window.setInterval(() => { if (!document.hidden && !live) void load() }, 30000)
  const disconnect = () => { const previous = channel; channel = undefined; live = false; if (previous) void client.removeChannel(previous) }
  window.addEventListener('pagehide', disconnect, { signal: events.signal })
  window.addEventListener('pageshow', () => { subscribe(); void load() }, { signal: events.signal })
  subscribe()
  void load()
  if (import.meta.hot) import.meta.hot.dispose(() => { disposed = true; events.abort(); clearInterval(timer); disconnect() })
}
