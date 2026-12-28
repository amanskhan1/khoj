import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { attachDialogueMiddleware, getAiConfig } from './ai-dialogue.mjs'
import { attachPlatformMiddleware } from './platform.mjs'

const distDir = path.join(process.cwd(), 'dist')
const port = Number(process.env.PORT) || 4173
const host = process.env.HOST || '127.0.0.1'

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.gltf': 'model/gltf+json',
  '.glb': 'model/gltf-binary',
  '.bin': 'application/octet-stream',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
}

const handlers = []
attachPlatformMiddleware({ use: fn => handlers.push(fn) })
attachDialogueMiddleware({ use: fn => handlers.push(fn) })

const server = http.createServer((req, res) => {
  const serveStatic = () => {
    const reqPath = (req.url || '/').split('?')[0]
    if (reqPath === '/admin' || reqPath.startsWith('/admin/')) {
      const adminHtml = path.join(distDir, 'admin.html')
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
      fs.createReadStream(adminHtml).pipe(res)
      return
    }
    let filePath = path.join(distDir, reqPath === '/' ? 'index.html' : reqPath)
    if (!filePath.startsWith(distDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(distDir, 'index.html')
    }
    const ext = path.extname(filePath)
    res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream' })
    fs.createReadStream(filePath).pipe(res)
  }

  let idx = 0
  const next = () => {
    const fn = handlers[idx++]
    if (fn) fn(req, res, next)
    else serveStatic()
  }
  next()
})

server.listen(port, host, () => {
  const cfg = getAiConfig()
  console.log(`KHOJ server listening at http://${host}:${port} (AI configured: ${!!cfg.apiKey}, model: ${cfg.model})`)
})
