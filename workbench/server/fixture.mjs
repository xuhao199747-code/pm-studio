// 旧版静态假项目的服务器。npm run dev 已改用 fixtures/demo-react（React）。
// 这个文件只作备份，手动运行才会启动它。
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '../fixtures/demo')
const port = Number(process.env.PM_FIXTURE_PORT || 5179)

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
}

http
  .createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1')
    let pathname = decodeURIComponent(url.pathname)
    if (pathname === '/') pathname = '/index.html'
    else if (pathname.endsWith('/')) pathname += 'index.html'

    const abs = path.resolve(root, `.${pathname}`)
    const relative = path.relative(root, abs)
    if (relative.startsWith('..') || path.isAbsolute(relative)) {
      res.statusCode = 403
      res.end('forbidden')
      return
    }

    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
      res.statusCode = 404
      res.setHeader('content-type', 'text/plain; charset=utf-8')
      res.end(`fixture 404: ${pathname}`)
      return
    }

    res.setHeader(
      'content-type',
      types[path.extname(abs)] || 'application/octet-stream'
    )
    res.setHeader('cache-control', 'no-store')
    fs.createReadStream(abs).pipe(res)
  })
  .listen(port, '127.0.0.1', () => {
    console.log(`[fixture] 假项目已启动 http://127.0.0.1:${port}/`)
  })
