const demo = document.querySelector('#demo')
const sample = demo.querySelector('#sample')
const token = demo.querySelector('#token')
const message = demo.querySelector('[role=status]')
const hint = message.textContent
const colors = demo.querySelectorAll('[data-hue]')
const tabs = Array.from(demo.querySelectorAll('[role=tab]'))
function selectTab(active) {
  for (const tab of tabs) {
    const selected = tab === active
    tab.setAttribute('aria-selected', String(selected))
    tab.tabIndex = selected ? 0 : -1
    document.getElementById(tab.getAttribute('aria-controls')).hidden = !selected
  }
}
for (const [index, tab] of tabs.entries()) {
  tab.addEventListener('click', () => selectTab(tab))
  tab.addEventListener('keydown', e => {
    const key = {Home: 0, End: tabs.length-1, ArrowRight: index+1, ArrowLeft: index-1}[e.key]
    if (key === undefined) return
    e.preventDefault()
    const next = tabs[(key+tabs.length)%tabs.length]
    selectTab(next)
    next.focus()
  })
}
for (const link of document.querySelectorAll('[data-open]')) {
  link.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    const tab = document.getElementById('tab-' + link.dataset.open)
    selectTab(tab)
    tab.focus({preventScroll:true})
    demo.scrollIntoView({block:'start'})
  })
}
const copied = document.querySelector('#copied')
const resetCopy = new Map()
let announceTimer
function announce(text) {
  clearTimeout(announceTimer)
  copied.textContent = text
  announceTimer = setTimeout(() => { copied.textContent = '' }, 4000)
}
for (const color of colors) color.addEventListener('click', () => {
  for (const other of colors) other.setAttribute('aria-pressed', String(color === other))
  token.textContent = 'var(--colors-' + color.dataset.hue + '-9)'
  document.querySelector('#rule mark').textContent = token.textContent
  document.querySelector('#starter-rule span').textContent = token.textContent
  document.querySelector('#starter-preview').style.setProperty('--accent-1-9', token.textContent)
  document.querySelector('#download-theme').href = color.dataset.hue === 'orange' ? 'theme.css' : 'theme-crimson.css'
  sample.style.setProperty('--accent-1-9', token.textContent)
  message.textContent = hint
  for (const key of ['rule','token','starter']) resetCopy.get(key)()
})
sample.querySelector('button').addEventListener('click', () => {
  message.textContent = 'Invite preview complete. No email sent.'
})
for (const control of document.querySelectorAll('[data-copy]')) {
  const label = control.getAttribute('aria-label')
  const icon = control.innerHTML
  const key = control.dataset.copy
  const source = key === "token" ? document.querySelector("#rule") : control.closest('[role=tabpanel], [data-home-snippet], [data-home-declaration]').querySelector('code, #prompt-text')
  let timer
  const reset = () => {
    clearTimeout(timer)
    control.innerHTML = icon
    control.setAttribute('aria-label',label)
  }
  resetCopy.set(key,reset)
  control.addEventListener('click', async () => {
    const content = source.textContent
    try {
      await navigator.clipboard.writeText(content)
      if (source.textContent !== content) return
      control.innerHTML = '<span aria-hidden="true">✓</span>'
      control.setAttribute('aria-label', 'Copied')
      announce(['rule', 'token'].includes(key) ? 'Copied the full :root rule.' : 'Copied ' + label.slice(5) + '.')
      clearTimeout(timer)
      timer = setTimeout(reset,1600)
    } catch {
      if (key === 'token') selectTab(document.getElementById('tab-theme'))
      source.scrollIntoView({block:'center',behavior:'instant'})
      const range = document.createRange()
      range.selectNodeContents(source)
      getSelection().removeAllRanges()
      getSelection().addRange(range)
      announce('Clipboard unavailable. Use Copy on the selected text.')
    }
  })
}
