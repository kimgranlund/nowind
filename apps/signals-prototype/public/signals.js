// Local prototype. Invalidate the whole dependency graph before running any effect.
let reader, depth = 0, flushing = false
const pending = new Set()

function track(source) {
  if (!reader || reader.stopped) return
  source.subscribers.add(reader)
  reader.inputs.add(source)
}

function detach(observer) {
  for (const input of observer.inputs) input.subscribers.delete(observer)
  observer.inputs.clear()
}

function readAs(observer, fn) {
  const previous = reader
  reader = observer
  try { return fn() } finally { reader = previous }
}

function notify(source) {
  for (const target of source.subscribers) target.invalidate()
}

function flush() {
  if (depth || flushing) return
  flushing = true
  const runs = new Map()
  let failure
  try {
    while (pending.size) {
      const task = pending.values().next().value
      pending.delete(task)
      runs.set(task, (runs.get(task) || 0) + 1)
      if (runs.get(task) > 100) {
        task.stop()
        throw new Error('Effect did not settle')
      }
      try { task.run() } catch (error) { failure ??= error }
    }
  } finally { flushing = false }
  if (failure) throw failure
}

export function signal(value) {
  const source = { subscribers: new Set() }
  return {
    get() { track(source); return value },
    set(next) {
      if (reader?.computing) throw new Error('A computed projection cannot write')
      if (Object.is(next, value)) return
      value = next
      notify(source)
      flush()
    }
  }
}

export function computed(fn) {
  let dirty = true, value, failure
  const node = {
    inputs: new Set(), subscribers: new Set(), computing: false,
    invalidate() {
      if (dirty) return
      dirty = true
      notify(node)
    }
  }
  return {
    get() {
      if (node.computing) throw new Error('Circular computed projection')
      track(node)
      if (dirty) {
        node.computing = true
        detach(node)
        failure = undefined
        try { value = readAs(node, fn) }
        catch (error) { failure = error }
        finally { node.computing = false; dirty = false }
      }
      if (failure) throw failure
      return value
    }
  }
}

export function effect(fn, { signal: owner } = {}) {
  let cleanup
  function dispose() {
    const previous = cleanup
    cleanup = undefined
    if (typeof previous === 'function') readAs(null, previous)
  }
  const task = {
    inputs: new Set(), stopped: false,
    invalidate() { if (!task.stopped) pending.add(task) },
    run() {
      detach(task)
      dispose()
      if (task.stopped) return
      cleanup = readAs(task, fn)
      if (task.stopped) dispose()
    },
    stop() {
      if (task.stopped) return
      task.stopped = true
      owner?.removeEventListener('abort', task.stop)
      pending.delete(task)
      detach(task)
      dispose()
    }
  }
  if (!owner?.aborted) {
    owner?.addEventListener('abort', task.stop, { once: true })
    task.invalidate()
    try { flush() } catch (error) { task.stop(); throw error }
  }
  return task.stop
}

export function batch(fn) {
  if (fn.constructor?.name === 'AsyncFunction') throw new TypeError('Use a synchronous batch')
  depth++
  try {
    const result = fn()
    if (typeof result?.then === 'function') throw new TypeError('Use a synchronous batch')
    return result
  } finally { depth--; flush() }
}

const reserved = new Set(['__proto__', 'prototype', 'constructor'])
const roots = new WeakMap()
function field(name) {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name || '') || reserved.has(name)) throw new TypeError('Invalid binding name')
  return name
}

function bind(el, adopted) {
  const slots = []
  for (const kind of ['text', 'value', 'pressed']) {
    const attr = 'data-nw-' + kind
    for (const part of [el, ...el.querySelectorAll('[' + attr + ']')]) {
      if (!part.hasAttribute(attr)) continue
      const key = field(part.getAttribute(attr))
      let first = true, previous
      slots.push(row => {
        const value = Object.hasOwn(row, key) ? row[key] : undefined
        if (!first && Object.is(value, previous)) return
        const text = String(value ?? '')
        if (kind === 'text' && part.textContent !== text) part.textContent = text
        if (kind === 'pressed') part.setAttribute('aria-pressed', String(Boolean(value)))
        if (kind === 'value' && part.value !== text &&
            !(first && adopted && (part.matches(':focus') || part.value !== part.defaultValue))) part.value = text
        previous = value
        first = false
      })
    }
  }
  return row => slots.forEach(update => update(row))
}

export function hydrate(root, { lists, signal: owner, onMount, onUpdate, onRender }) {
  if (owner?.aborted) return () => {}
  const template = root.querySelector('template[data-nw-each]')
  const parent = template?.parentElement
  if (!parent || parent.lastElementChild !== template || template.content.childElementCount !== 1)
    throw new TypeError('Expected a final template with one row')
  if (roots.has(parent)) return roots.get(parent)
  const name = field(template.dataset.nwEach), key = field(template.dataset.nwKey)
  if (!Object.hasOwn(lists, name)) throw new TypeError('Unknown list ' + name)
  const source = lists[name], records = new Map()
  const controller = new AbortController()
  const fallback = new URLSearchParams(location.search).get('fallback') === '1'
  let initial = true, deferred = false
  const retry = signal(0)
  function resume() {
    queueMicrotask(() => { if (deferred) retry.set(retry.get() + 1) })
  }
  for (const type of ['focusout', 'toggle']) {
    parent.addEventListener(type, resume, {capture: true, signal: controller.signal})
  }
  function stop() {
    if (controller.signal.aborted) return
    controller.abort()
    owner?.removeEventListener('abort', stop)
    roots.delete(parent)
    for (const row of records.values()) row.scope.abort()
    records.clear()
  }

  function render(list) {
    if (!Array.isArray(list)) throw new TypeError(name + ' must be an array')
    const wanted = new Map()
    for (const [i, row] of list.entries()) {
      const id = row && Object.hasOwn(row, key) ? row[key] : undefined
      if (!(typeof id === 'string' && id.trim() || Number.isSafeInteger(id)) ||
          reserved.has(String(id)) || wanted.has(String(id)))
        throw new TypeError(name + '[' + i + ']: missing, reserved or duplicate ' + key)
      wanted.set(String(id), row)
    }
    const existing = new Map()
    if (initial) {
      for (const child of parent.children) {
        if (child === template) continue
        const id = child.dataset.key
        if (!wanted.has(id) || existing.has(id) || child.tagName !== template.content.firstElementChild.tagName)
          throw new Error('Unmatched initial row ' + id)
        existing.set(id, child)
      }
    }
    const next = []
    for (const [id, data] of wanted) {
      let record = records.get(id)
      if (!record) {
        const el = existing.get(id) || template.content.firstElementChild.cloneNode(true)
        record = { el, patch: bind(el, existing.has(id)), scope: new AbortController() }
      }
      next.push({ id, data, record, el: record.el, fresh: !records.has(id) })
    }
    const native = !fallback && typeof parent.moveBefore === 'function'
    const protectedRows = new Set()
    if (!native) {
      for (const { el } of next) {
        if (el.contains(parent.ownerDocument.activeElement) ||
            (CSS.supports('selector(:popover-open)') && el.querySelector(':popover-open'))) protectedRows.add(el)
      }
    }
    let moves = 0, method = 'none'
    const report = () => onRender?.({ moves, method, pending: deferred })
    // If two protected rows must cross, wait until one releases its state.
    const pinned = [...protectedRows]
    deferred = pinned.some((el, i) => i && (el.compareDocumentPosition(pinned[i - 1]) & Node.DOCUMENT_POSITION_FOLLOWING))
    if (deferred) { report(); return }
    initial = false
    for (const [id, record] of records) {
      if (wanted.has(id)) continue
      record.scope.abort()
      record.el.remove()
      records.delete(id)
    }
    function place(el, anchor) {
      if (el.nextElementSibling === anchor || protectedRows.has(el)) return
      if (el.parentNode !== parent) parent.insertBefore(el, anchor)
      else {
        method = native ? 'moveBefore' : 'insertBefore'
        parent[method](el, anchor)
        moves++
      }
    }
    if (native) {
      let anchor = parent.firstElementChild
      for (const { el } of next) {
        if (anchor !== el) place(el, anchor)
        anchor = el.nextElementSibling
      }
    } else {
      let anchor = template
      for (let i = next.length - 1; i >= 0; i--) {
        place(next[i].el, anchor)
        anchor = next[i].el
      }
    }
    for (const { id, data, el, record, fresh } of next) {
      if (fresh) { records.set(id, record); el.dataset.key = id }
      record.patch(data)
      if (fresh) onMount?.(el, data, record.scope.signal)
      onUpdate?.(el, data)
    }
    report()
  }

  roots.set(parent, stop)
  owner?.addEventListener('abort', stop, { once: true })
  try {
    effect(() => {
      retry.get()
      const list = source.get()
      readAs(null, () => render(list))
    }, { signal: controller.signal })
  } catch (error) { stop(); throw error }
  return stop
}
