const keysMatch = (item, keys) => item && typeof item === 'object' && !Array.isArray(item)
  && Object.keys(item).length === keys.length && keys.every(key => Object.hasOwn(item, key))

export function validRequest(item) {
  const keys = ['id', 'base', 'action']
  if (item?.fault === 'truncate') keys.push('fault')
  return keysMatch(item, keys) && typeof item.id === 'string' && /^NW-[0-9]{3,6}$/.test(item.id)
    && Number.isSafeInteger(item.base) && item.base >= 0
    && ['promote', 'close', 'reopen'].includes(item.action)
}

export const route = 'queue → local'

function frame(line, next, expected) {
  if (line.byteLength > 1024) throw new Error('Stream line exceeded 1 KiB.')
  const item = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(line))
  if (item?.seq !== next || next > 3) throw new Error('Unexpected stream sequence.')
  if (next === 1 && item.type === 'route' && item.route === route && keysMatch(item, ['seq','type','route'])) return item
  if (next === 2 && item.type === 'plan' && keysMatch(item, ['seq','type','id','base','action'])
    && item.id === expected.id && item.base === expected.base && item.action === expected.action) return item
  if (next === 3 && item.type === 'done' && keysMatch(item, ['seq','type'])) return item
  throw new Error('The stream did not match the request.')
}

export async function requestPlan({id,base,action,fault}, {signal,onFrame} = {}) {
  const expected = {id,base,action}
  const body = fault === undefined ? expected : {...expected, fault}
  if (!validRequest(body)) throw new Error('Check the ticket ID, action and revision.')
  const timeout = AbortSignal.timeout(12000)
  const cancel = signal ? AbortSignal.any([signal, timeout]) : timeout
  cancel.throwIfAborted()
  const response = await fetch('/api/plan', {
    method: 'POST', mode: 'same-origin', credentials: 'omit', redirect: 'error',
    signal: cancel, headers: {'Content-Type':'application/json'}, body: JSON.stringify(body)
  })
  if (response.status !== 200 || !/^application\/x-ndjson(?:;|$)/i.test(response.headers.get('Content-Type')) || !response.body) {
    await response.body?.cancel()
    throw new Error('The local gateway could not return a stream.')
  }
  const reader = response.body.getReader()
  let next = 1, total = 0, size = 0
  const buffer = new Uint8Array(1024)
  try {
    while (true) {
      const {value, done} = await reader.read()
      cancel.throwIfAborted()
      if (done) break
      total += value.byteLength
      if (total > 4096) throw new Error('The stream exceeded 4 KiB.')
      for (const byte of value) {
        if (byte === 10) {
          const item = frame(buffer.subarray(0, size), next++, expected)
          size = 0
          onFrame?.(item)
          cancel.throwIfAborted()
        } else {
          if (size === buffer.length) throw new Error('Stream line exceeded 1 KiB.')
          buffer[size++] = byte
        }
      }
    }
    if (size || next !== 4) throw new Error('The stream ended before the plan was complete.')
    return expected
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
    cancel.throwIfAborted()
  }
}
