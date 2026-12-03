import { openCamera } from '../camera-access'
import '../love-letter.css'

export function mountLoveLetter(container: HTMLElement) {
  container.innerHTML = `
    <section class="love-letter" aria-labelledby="love-title">
      <form class="love-editor">
        <article class="love-paper">
          <h1 id="love-title">love letter</h1>
          <div class="love-layout">
            <div class="love-portrait">
              <p class="love-salutation" lang="en">To my love,</p>
              <div class="love-photo">
                <video autoplay muted playsinline aria-label="촬영할 사진 미리보기"></video>
                <canvas hidden role="img" aria-label="편지에 붙인 흑백 사진"></canvas>
              </div>
              <label class="love-signature"><span class="sr-only">이름</span>
                <textarea name="sender" rows="1" required maxlength="40" placeholder="이름" autocomplete="nickname"></textarea>
              </label>
            </div>
            <label class="love-body"><span class="sr-only">편지 내용</span>
              <textarea name="message" rows="3" required maxlength="500" placeholder="하고 싶은 말을 써 주세요."></textarea>
            </label>
          </div>
        </article>
        <div class="love-controls">
          <button class="love-shutter" type="button" disabled>사진 찍기</button>
          <button class="love-finish" type="submit" disabled>편지 완성</button>
          <p class="love-status" role="status"></p>
        </div>
      </form>
    </section>`
  const form = container.querySelector<HTMLFormElement>('form')!
  const video = form.querySelector('video')!
  const photo = form.querySelector('canvas')!
  const sender = form.elements.namedItem('sender') as HTMLTextAreaElement
  const message = form.elements.namedItem('message') as HTMLTextAreaElement
  const shutter = form.querySelector<HTMLButtonElement>('.love-shutter')!
  const finish = form.querySelector<HTMLButtonElement>('.love-finish')!
  const status = form.querySelector<HTMLElement>('.love-status')!
  const events = new AbortController()
  const options = { signal: events.signal }
  let stream: MediaStream | null = null
  let request = 0
  let havePhoto = false
  let complete = false

  function stopCamera() {
    request++
    stream?.getTracks().forEach(track => track.stop())
    stream = null
    video.srcObject = null
  }
  function offerCamera(text: string) {
    stopCamera()
    photo.hidden = !havePhoto
    video.hidden = havePhoto
    shutter.disabled = false
    shutter.textContent = havePhoto ? '다시 찍기' : '카메라 열기'
    finish.disabled = !havePhoto
    status.textContent = text
  }
  async function startCamera() {
    const id = ++request
    shutter.disabled = true
    finish.disabled = true
    status.textContent = '카메라를 준비하고 있어요.'
    try {
      const acquired = await openCamera(video, 960, 1280)
      if (id !== request || events.signal.aborted) {
        acquired.getTracks().forEach(track => track.stop())
        return
      }
      stream = acquired
      video.hidden = false
      video.srcObject = acquired
      await video.play()
      if (id !== request) return
      photo.hidden = true
      shutter.textContent = '사진 찍기'
      shutter.disabled = false
      status.textContent = '사진에 담고 싶은 순간에 셔터를 눌러 주세요.'
      acquired.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (id === request) offerCamera('카메라 연결이 끊겼어요. 다시 열어 주세요.')
      }, { once: true, signal: events.signal })
    } catch (error) {
      if (id !== request) return
      const denied = error instanceof DOMException && error.name === 'NotAllowedError'
      offerCamera(denied ? '브라우저에서 카메라 권한을 허용한 뒤 다시 열어 주세요.' : '카메라를 열 수 없어요. 기기 연결을 확인하고 다시 열어 주세요.')
    }
  }
  shutter.addEventListener('click', () => {
    if (!stream) { void startCamera(); return }
    if (!video.videoWidth || !video.videoHeight) {
      status.textContent = '첫 화면을 불러오고 있어요. 잠시 후 다시 찍어 주세요.'
      return
    }
    photo.width = video.videoWidth
    photo.height = video.videoHeight
    const ctx = photo.getContext('2d')
    if (!ctx) { status.textContent = '사진을 담을 수 없어요. 다시 시도해 주세요.'; return }
    ctx.drawImage(video, 0, 0)
    havePhoto = true
    offerCamera('사진을 붙였어요. 이름과 편지를 써 주세요.')
  }, options)

  function fit(field: HTMLTextAreaElement) {
    field.style.height = 'auto'
    field.style.height = `${field.scrollHeight + 2}px`
  }
  const fitText = () => { fit(sender); fit(message) }
  for (const field of [sender, message]) {
    field.addEventListener('input', () => { field.setCustomValidity(''); fit(field) }, options)
  }
  window.addEventListener('resize', fitText, options)
  void document.fonts.ready.then(() => { if (!events.signal.aborted) fitText() })
  fitText()
  form.addEventListener('submit', event => {
    event.preventDefault()
    if (!havePhoto) return
    for (const field of [sender, message]) {
      if (!field.value.trim()) {
        field.setCustomValidity(field === sender ? '이름을 입력해 주세요.' : '편지 내용을 입력해 주세요.')
        field.reportValidity()
        return
      }
    }
    complete = !complete
    form.classList.toggle('is-complete', complete)
    sender.readOnly = message.readOnly = complete
    shutter.hidden = complete
    finish.textContent = complete ? '다시 편집' : '편지 완성'
    status.textContent = complete ? '편지가 완성됐어요.' : ''
    if (!complete) message.focus()
  }, options)
  window.addEventListener('pagehide', () => offerCamera('다시 촬영하려면 카메라를 열어 주세요.'), options)
  void startCamera()
  return () => { events.abort(); stopCamera() }
}
