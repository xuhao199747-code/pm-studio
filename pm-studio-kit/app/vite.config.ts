import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { resolveProjectContext } from './scripts/project-config.mjs'

const appRoot = path.dirname(fileURLToPath(import.meta.url))
const context = resolveProjectContext(appRoot)

function readPmVersion(): string {
  const candidates = [
    path.join(context.configDir, 'VERSION'),
    path.join(appRoot, '..', 'VERSION'),
    path.join(appRoot, 'VERSION')
  ]
  for (const file of candidates) {
    try {
      const value = fs.readFileSync(file, 'utf8').trim()
      if (value) return value
    } catch {
      // 换下一个位置
    }
  }
  return 'unknown'
}

const PM_VERSION = readPmVersion()
const projectRoot = context.projectRoot
const pmDir = context.pmDir
const DEFAULT_TARGET = context.target
const isReadOnly = () => context.readonly

function json(res: any, status: number, body: unknown) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(body))
}

function text(res: any, status: number, body: string) {
  res.statusCode = status
  res.setHeader('content-type', 'text/plain; charset=utf-8')
  res.end(body)
}

function resolveInsidePm(rel: string): string | null {
  if (typeof rel !== 'string' || rel.length === 0) return null
  const abs = path.resolve(projectRoot, rel)
  const relative = path.relative(pmDir, abs)
  if (relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative))) {
    return abs
  }
  return null
}

function readBody(req: any): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = ''
    req.on('data', (chunk: Buffer) => {
      data += chunk.toString('utf8')
      if (data.length > 8 * 1024 * 1024) reject(new Error('body too large'))
    })
    req.on('end', () => resolve(data))
    req.on('error', reject)
  })
}

function currentTarget(): string {
  return process.env.PM_TARGET || DEFAULT_TARGET
}

function targetPage(target: string, reason: string) {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<title>目标未启动</title>
<style>
body{margin:0;height:100vh;display:grid;place-items:center;background:#0f1115;color:#e6e8ee;font:15px/1.6 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif}
.box{max-width:560px;padding:32px;border:1px solid #2a2f3a;border-radius:12px;background:#161922}
h1{margin:0 0 12px;font-size:18px}
code{background:#0f1115;border:1px solid #2a2f3a;border-radius:6px;padding:2px 6px}
p{margin:8px 0;color:#9aa3b2}
</style></head><body><div class="box">
<h1>目标项目没有响应</h1>
<p>工作台正在转发到 <code>${target}</code>，但没连上。</p>
<p>先确认目标项目的 dev server 已经启动，再刷新评审模式。</p>
<p style="color:#6b7280">${reason}</p>
</div></body></html>`
}

function proxyToTarget(req: any, res: any) {
  const incoming = new URL(req.url || '/', 'http://127.0.0.1')
  const override = incoming.searchParams.get('__pm_target')
  const target =
    override && /^https?:\/\//i.test(override) ? override : currentTarget()
  let base: URL
  try {
    base = new URL(target)
  } catch {
    res.statusCode = 502
    res.setHeader('content-type', 'text/html; charset=utf-8')
    res.end(targetPage(target, '地址格式不对，需要 http://host:port'))
    return
  }

  let requestPath = req.originalUrl || req.url || '/'
  if (override) {
    const parsed = new URL(requestPath, 'http://127.0.0.1')
    parsed.searchParams.delete('__pm_target')
    requestPath = parsed.pathname + (parsed.search || '')
  }
  const basePath = base.pathname && base.pathname !== '/' ? base.pathname : ''
  const upstreamPath =
    basePath && requestPath === '/' ? basePath : requestPath

  const mod = base.protocol === 'https:' ? https : http
  const headers = { ...req.headers, host: base.host }
  const upstream = mod.request(
    {
      protocol: base.protocol,
      hostname: base.hostname,
      port: base.port || (base.protocol === 'https:' ? 443 : 80),
      method: req.method,
      path: upstreamPath,
      headers
    },
    (up: any) => {
      const contentType = String(up.headers['content-type'] || '')
      const encoded = up.headers['content-encoding']
      const location = up.headers.location

      if (location && location.startsWith(target)) {
        up.headers.location = location.slice(target.length) || '/'
      }

      if (contentType.includes('text/html') && !encoded) {
        const chunks: Buffer[] = []
        up.on('data', (chunk: Buffer) => chunks.push(chunk))
        up.on('end', () => {
          let html = Buffer.concat(chunks).toString('utf8')
          const featureAttr = context.feature
            ? ` data-feature="${String(context.feature).replace(/"/g, '&quot;')}"`
            : ''
          const targetAttr = ` data-target="${currentTarget().replace(/"/g, '&quot;')}"`
          const tags = [
            '<script src="/__pm/pm-boot.js"></script>',
            `<script src="/__pm/pm-launcher.js"${featureAttr}${targetAttr}></script>`
          ]
            .filter((tag) => {
              const src = tag.match(/src="([^"]+)"/)?.[1]
              return src ? !html.includes(src) : true
            })
            .join('\n')
          if (tags) {
            html = html.includes('</body>')
              ? html.replace('</body>', `${tags}\n</body>`)
              : html + tags
          }
          const body = Buffer.from(html, 'utf8')
          const nextHeaders = { ...up.headers }
          delete nextHeaders['content-length']
          nextHeaders['cache-control'] = 'no-store'
          res.writeHead(up.statusCode || 200, nextHeaders)
          res.end(body)
        })
        return
      }

      res.writeHead(up.statusCode || 200, up.headers)
      up.pipe(res)
    }
  )

  upstream.on('error', (err: Error) => {
    if (res.headersSent) {
      res.end()
      return
    }
    res.statusCode = 502
    res.setHeader('content-type', 'text/html; charset=utf-8')
    res.end(targetPage(target, err.message))
  })

  req.pipe(upstream)
}

function pmPlugin(): Plugin {
  return {
    name: 'pm-fs-middleware',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url || '/', 'http://127.0.0.1')
        const pathname = url.pathname

        if (pathname === '/__pm/pm-boot.js') {
          const boot = path.join(appRoot, 'public/pm-boot.js')
          if (!fs.existsSync(boot)) return text(res, 404, 'missing pm-boot.js')
          res.statusCode = 200
          res.setHeader('content-type', 'text/javascript; charset=utf-8')
          res.setHeader('cache-control', 'no-store')
          return res.end(fs.readFileSync(boot))
        }

        if (pathname === '/__pm/pm-launcher.js') {
          const launcher = path.join(appRoot, 'public/pm-launcher.js')
          if (!fs.existsSync(launcher)) {
            return text(res, 404, 'missing pm-launcher.js')
          }
          res.statusCode = 200
          res.setHeader('content-type', 'text/javascript; charset=utf-8')
          res.setHeader('cache-control', 'no-store')
          return res.end(fs.readFileSync(launcher))
        }

        if (!pathname.startsWith('/__pm/')) {
          if (pathname === '/favicon.ico') {
            res.statusCode = 204
            return res.end()
          }
          return proxyToTarget(req, res)
        }

        try {
          if (url.pathname === '/__pm/capabilities' && req.method === 'GET') {
            return json(res, 200, { writable: !isReadOnly(), version: PM_VERSION })
          }

          if (url.pathname === '/__pm/config' && req.method === 'GET') {
            return json(res, 200, {
              projectRoot,
              projectName: path.basename(projectRoot),
              target: currentTarget(),
              feature: context.feature,
              port: context.port,
              readonly: isReadOnly(),
              writable: !isReadOnly(),
              configPath: context.configPath,
              pmExists: fs.existsSync(pmDir),
              version: PM_VERSION
            })
          }

          if (url.pathname === '/__pm/features' && req.method === 'GET') {
            const featuresDir = path.join(pmDir, 'features')
            let ids: string[] = []
            if (fs.existsSync(featuresDir)) {
              ids = fs
                .readdirSync(featuresDir, { withFileTypes: true })
                .filter((d) => d.isDirectory())
                .map((d) => d.name)
                .sort()
            }
            return json(res, 200, ids)
          }

          if (url.pathname === '/__pm/file' && req.method === 'GET') {
            const rel = url.searchParams.get('path') || ''
            const abs = resolveInsidePm(rel)
            if (!abs) return text(res, 400, 'path outside .pm/')
            if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
              return text(res, 404, 'not found')
            }
            return text(res, 200, fs.readFileSync(abs, 'utf8'))
          }

          if (url.pathname === '/__pm/save' && req.method === 'POST') {
            if (isReadOnly()) return text(res, 403, 'readonly')
            const raw = await readBody(req)
            let payload: { path?: string; content?: string } = {}
            try {
              payload = JSON.parse(raw)
            } catch {
              return text(res, 400, 'invalid json')
            }
            const abs = resolveInsidePm(payload.path || '')
            if (!abs) return text(res, 400, 'path outside .pm/')
            fs.mkdirSync(path.dirname(abs), { recursive: true })
            fs.writeFileSync(abs, payload.content ?? '', 'utf8')
            return json(res, 200, { ok: true, path: path.relative(projectRoot, abs) })
          }

          if (url.pathname === '/__pm/trash' && req.method === 'POST') {
            if (isReadOnly()) return text(res, 403, 'readonly')
            const raw = await readBody(req)
            let payload: { path?: string } = {}
            try {
              payload = JSON.parse(raw)
            } catch {
              return text(res, 400, 'invalid json')
            }
            const abs = resolveInsidePm(payload.path || '')
            if (!abs) return text(res, 400, 'path outside .pm/')
            const relative = path.relative(pmDir, abs)
            if (!relative.startsWith(`features${path.sep}`)) {
              return text(res, 400, 'only feature folders can be trashed')
            }
            if (!fs.existsSync(abs)) {
              return json(res, 200, { ok: true, moved: false })
            }
            const trashDir = path.join(pmDir, '.trash')
            fs.mkdirSync(trashDir, { recursive: true })
            const dest = path.join(
              trashDir,
              `${Date.now()}-${path.basename(abs)}`
            )
            fs.renameSync(abs, dest)
            return json(res, 200, {
              ok: true,
              moved: true,
              path: path.relative(projectRoot, dest)
            })
          }

          return next()
        } catch (err) {
          return text(res, 500, String((err as Error)?.message || err))
        }
      })
    }
  }
}

export default defineConfig({
  base: '/__pm/',
  plugins: [react(), pmPlugin()],
  server: {
    host: '127.0.0.1',
    port: context.port,
    strictPort: true
  }
})
