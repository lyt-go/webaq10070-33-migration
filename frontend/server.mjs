// 生产发布静态服务器（零依赖，Node 18+）。
//
// 部署拓扑与本次迁移一致：
//   1. 新发布构建产物 dist/ 挂载在 RELEASE_PREFIX（默认 /review-release/）下，
//      /review-release/ 与 /review-release/desk.html 分别是工作台和现场简报入口，
//      /review-release/<module> 等 Vue history 深链回退到 index.html；
//      带扩展名的静态资源缺失时直接 404，便于第一时间发现 base 前缀配置错误。
//   2. 站点根仍被旧书签访问（/、/index.html、/lock、/desk.html 等），
//      这里用 302 一次性迁到前缀下的等价地址，映射与前端内联兼容脚本完全一致。
//
// 用法：npm run build && npm run serve:release
// 可选环境变量：PORT（默认 8090）、HOST（默认 127.0.0.1）、RELEASE_PREFIX（默认 /review-release/）

import http from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join, normalize, extname } from 'node:path'

const rootDir = dirname(fileURLToPath(import.meta.url))
const distDir = join(rootDir, 'dist')

function normalizePrefix(value) {
  let prefix = value || '/review-release/'
  if (prefix.charAt(0) !== '/') prefix = `/${prefix}`
  if (prefix !== '/' && prefix.charAt(prefix.length - 1) !== '/') prefix += '/'
  return prefix
}

const PREFIX = normalizePrefix(process.env.RELEASE_PREFIX)
const PREFIX_ROOT = PREFIX.slice(0, -1)
const PORT = Number(process.env.PORT || 8090)
const HOST = process.env.HOST || '127.0.0.1'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
}

function sendFile(res, filePath, statusCode = 200) {
  let stat
  try {
    stat = statSync(filePath)
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('404 Not Found')
    return
  }
  if (!stat.isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('404 Not Found')
    return
  }
  res.writeHead(statusCode, {
    'Content-Type': MIME[extname(filePath).toLowerCase()] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': filePath.includes(`${join('assets', '')}`) ? 'public, max-age=31536000, immutable' : 'no-cache',
  })
  createReadStream(filePath).on('error', () => {
    if (!res.headersSent) res.writeHead(500)
    res.end('500 Internal Server Error')
  }).pipe(res)
}

// /review-release/... -> dist/...
function serveRelease(res, pathname) {
  const relative = decodeURIComponent(pathname.slice(PREFIX.length))
  const filePath = normalize(join(distDir, relative))
  if (!filePath.startsWith(distDir + '/') && filePath !== distDir) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('403 Forbidden')
    return
  }
  if (existsSync(filePath) && statSync(filePath).isFile()) {
    sendFile(res, filePath)
    return
  }
  // 目录形式（/review-release/）直接给 index.html
  if (relative === '' || relative.endsWith('/')) {
    sendFile(res, join(distDir, 'index.html'))
    return
  }
  // Vue history 深链（如 /review-release/lock）回退到工作台入口；
  // 带扩展名却找不到的资源按 404 处理，避免把缺失脚本伪装成 HTML。
  if (extname(relative) === '') {
    sendFile(res, join(distDir, 'index.html'))
    return
  }
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
  res.end('404 Not Found')
}

// 根路径旧书签 -> 前缀下等价地址（与前端兼容引导同映射，一次性 302）
function redirectLegacyRoot(res, pathname, search) {
  let suffix = pathname.startsWith('/') ? pathname.slice(1) : pathname
  if (suffix === 'index.html') suffix = ''
  const location = PREFIX + suffix + (search || '')
  res.writeHead(302, { Location: location, 'Cache-Control': 'no-store' })
  res.end()
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || HOST}`)
  const { pathname, search } = url

  if (pathname === PREFIX_ROOT) {
    res.writeHead(301, { Location: PREFIX + (search || '') })
    res.end()
    return
  }
  if (pathname.startsWith(PREFIX)) {
    serveRelease(res, pathname)
    return
  }
  redirectLegacyRoot(res, pathname, search)
})

server.on('error', (error) => {
  console.error(`[release-server] 启动失败: ${error.message}`)
  process.exit(1)
})

server.listen(PORT, HOST, () => {
  if (!existsSync(distDir)) {
    console.warn(`[release-server] 未找到 ${distDir}，请先执行 npm run build`)
  }
  console.log(`[release-server] 新发布入口: http://${HOST}:${PORT}${PREFIX}`)
  console.log(`[release-server] 简报入口:     http://${HOST}:${PORT}${PREFIX}desk.html`)
  console.log(`[release-server] 旧根书签将 302 到 ${PREFIX}*`)
})
