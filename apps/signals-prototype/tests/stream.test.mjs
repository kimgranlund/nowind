import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {requestPlan, route} from '../public/gateway.js'

const command = {id:'NW-104', action:'promote', base:0}
const frames = [{seq:1, type:'route',route},{seq:2,type:'plan',...command},{seq:3,type:'done'}]
const line = x => JSON.stringify(x)+'\n'
const full = frames.map(line).join('')
const encode = str => new TextEncoder().encode(str)
const headers = {'Content-Type':'application/x-ndjson'}

test('local gateway, assets, scope, cancellation, incomplete plan and successful round trip', async t => {
  const server = spawn(process.execPath, ['server.mjs'], {cwd:new URL('../',import.meta.url),env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']})
  t.after(() => server.kill())
  const origin = String((await once(server.stdout,'data'))[0]).trim()
  const native = globalThis.fetch
  const post = (body,from = origin) => native(origin+'/api/plan',{method:'POST',headers:{Origin:from,'Content-Type':'application/json'},body:JSON.stringify(body)})
  for (const asset of ['/', '/core/nowind.fonts.local.css','/core/nowind.min.css','/core/fonts/paper-mono.woff2','/core/js/nowind.signals.js','/gateway.js']) {
    const r = await native(origin + asset)
    assert.equal(r.status, 200, asset)
    await r.body.cancel()
  }
  assert.equal((await native(origin+'/server.mjs')).status,404)
  assert.equal((await post(command,'https://example.com')).status,403)
  for (const invalid of [{base:-2},{id:'NX-001'},{action:'run'},{extra:true},{fault:'other'}]) {
    assert.equal((await post({...command,...invalid})).status,400)
  }
  assert.equal((await post({data:'x'.repeat(1025)})).status,413)
  t.mock.method(globalThis, 'fetch', (url,o) => native(origin+url,{...o,headers:{...o.headers,Origin:origin}}))
  const live = []
  const controller = new AbortController()
  await Promise.all([
    requestPlan(command, {onFrame:f=>live.push(f)}).then(result => assert.deepEqual(result,command)),
    assert.rejects(requestPlan({...command, fault:'truncate'}), /stream ended/),
    assert.rejects(requestPlan(command, {signal:controller.signal,onFrame:()=>controller.abort()}), {name:'AbortError'})
  ])
  assert.deepEqual(live, frames)
})

test('reader validates every frame and waits for EOF', async t => {
  let chunks
  t.mock.method(globalThis,'fetch',async () => new Response(new ReadableStream({start(c){for (const bytes of chunks) c.enqueue(bytes); c.close()}}),{headers}))
  chunks = Array.from(encode(full),byte=>Uint8Array.of(byte))
  assert.deepEqual(await requestPlan(command),command)
  chunks = [encode(full)]
  assert.deepEqual(await requestPlan(command),command)
  const invalids = [
    '', full.slice(0,-1), full+line(frames[2]), full+'bad',
    full.replace('NW-104','NW-123'), full.replace('promote','close'),full.replace('"base":0','"base":5'),
    full.replace('"seq":1','"seq":2'),full.replace('route','write'),
    full.replace('done"', 'done","unrelated":"value"'), full.replace('local','network'),
    ' '.repeat(1025)+full, ' '.repeat(4097)+full
  ]
  for (const item of invalids) {
    chunks = [encode(item)]
    await assert.rejects(requestPlan(command))
  }
  chunks = [encode(full)]
  chunks[0][chunks[0].indexOf(226)] = 255
  await assert.rejects(requestPlan(command))
})
