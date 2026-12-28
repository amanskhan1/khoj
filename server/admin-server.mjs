import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { attachPlatformMiddleware } from './platform.mjs'

const distDir = path.join(process.cwd(), 'dist')
const port = Number(process.env.ADMIN_PORT || process.env.PORT) || 4174
const host = process.env.HOST || '127.0.0.1'

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
}

const handlers = []
attachPlatformMiddleware({ use: fn => handlers.push(fn) })

const server = http.createServer((req, res) => {
  const serveAdmin = () => {
    const reqPath = (req.url || '/').split('?')[0]
    let filePath = path.join(distDir, reqPath === '/' || reqPath === '/admin' ? 'admin.html' : reqPath)
    if (!filePath.startsWith(distDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(distDir, 'admin.html')
    }
    const ext = path.extname(filePath)
    res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream' })
    fs.createReadStream(filePath).pipe(res)
  }

  let idx = 0
  const next = () => {
    const fn = handlers[idx++]
    if (fn) fn(req, res, next)
    else serveAdmin()
  }
  next()
})

server.listen(port, host, () => {
  console.log(`KHOJ Super Admin server listening at http://${host}:${port} (shared DB: server/data/)`)
})
