import {createServer} from 'node:http'
import {readFile, realpath} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {extname} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {route,validRequest} from './public/gateway.js'

const host = '127.0.0.1'
const core = fileURLToPath(new URL('../../packages/core/dist/', import.meta.url))
const site = fileURLToPath(new URL('./public/', import.meta.url))
const types = {'.css':'text/css', '.js':'text/javascript', '.html':'text/html', '.woff2':'font/woff2', '.svg':'image/svg+xml', '.json':'application/json'}

async function plan(req, res) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'])) return res.writeHead(415).end()
  let data = Buffer.alloc(0)
  for await (const bytes of req) {
    if (data.length + bytes.length > 1024) return res.writeHead(413).end()
    data = Buffer.concat([data,bytes])
  }
  let body
  try {
    body = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(data))
  } catch { return res.writeHead(400).end() }
  if (!validRequest(body)) return res.writeHead(400).end()
  const {id, base, action, fault} = body
  const line = item => Buffer.from(JSON.stringify(item) + '\n')
  const first = line({seq:1,type:'route',route})
  const second = line({seq:2,type:'plan',id,base,action})
  const third = line({seq:3,type:'done'})
  const split = first.indexOf('→') + 1
  const controller = new AbortController()
  res.once('close', () => controller.abort())
  res.writeHead(200, {'Content-Type':'application/x-ndjson; charset=utf-8'})
  const send = async (bytes, ms) => {
    res.write(bytes)
    await wait(ms, undefined, {signal:controller.signal})
  }
  await send(first.subarray(0, split), 120)
  await send(first.subarray(split), 1000)
  await send(second.subarray(0, 12), 130)
  await send(second.subarray(12), 1250)
  res.end(fault === 'truncate' ? third.subarray(0, 9) : third)
}

async function handle(req, res) {
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  const authority = host + ':' + req.socket.localPort
  const origin = 'http://' + authority
  if (req.headers.host !== authority || (req.headers.origin && req.headers.origin !== origin)) return res.writeHead(403).end()
  if (req.url === '/api/plan' && req.method === 'POST') {
    if (req.headers.origin !== origin) return res.writeHead(403).end()
    return plan(req,res)
  }
  if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405).end()
  const path = req.url.split('?')[0]
  const isCore = /^\/core\/(?:[\w.-]+\.css|fonts\/[\w.-]+\.woff2|js\/nowind\.signals\.js)$/.test(path)
  const root = isCore ? core : site
  const name = isCore ? path.slice(6) : path === '/' ? 'index.html' : path.slice(1)
  const mime = types[extname(name)]
  if (!mime || (!isCore && !/^\/[a-zA-Z0-9][\w.-]+$/.test(path) && path !== '/')) return res.writeHead(404).end()
  try {
    const file = await realpath(root + name)
    if (!file.startsWith(root)) return res.writeHead(403).end()
    const body = await readFile(file)
    res.writeHead(200, {'Content-Type':mime, 'Content-Length':body.length}).end(body)
  } catch { res.writeHead(404).end() }
}

const server = createServer((req,res) => {
  handle(req,res).catch(error => {
    if (error.name !== 'AbortError' && !res.destroyed) res.destroy()
  })
})
server.listen(Number(process.env.PORT ?? 5253), host, () => console.log('http://' + host + ':' + server.address().port))
