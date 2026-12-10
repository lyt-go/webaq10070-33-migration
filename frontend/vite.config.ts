import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// 生产发布统一挂载在实际部署前缀 /review-release/ 下：
// 构建产物里的脚本、样式、HTML 引用都会带上该前缀，避免放到前缀目录后
// 浏览器仍去站点根请求 /assets/... 而得到 404、入口只剩空工作区。
// 前缀可通过环境变量覆盖（VITE_BASE / VITE_BASE_URL / BASE_PATH / BASE_URL），
// 例如 VITE_BASE=/release/ npm run build。
// 本地开发默认仍从站点根 / 提供，保持 http://127.0.0.1:5173/ 的原有使用方式。
function resolveBase(mode: string): string {
  const raw =
    process.env.VITE_BASE ??
    process.env.VITE_BASE_URL ??
    process.env.BASE_PATH ??
    process.env.BASE_URL ??
    (mode === 'production' ? '/review-release/' : '/')
  if (!raw || raw === '.') return '/'
  let base = raw.startsWith('/') ? raw : `/${raw}`
  if (!base.endsWith('/')) base += '/'
  return base
}

// 各页面从本地数据服务读取记录，入口位于 src/api/local-service.ts。
export default defineConfig(({ mode }) => ({
  base: resolveBase(mode),
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    // 关掉自动打开页面：起服务时只打印地址，不拉起浏览器
    open: false,
    strictPort: false,
  },
  build: {
    outDir: 'dist',
    rollupOptions: { input: { app: 'index.html', desk: 'desk.html' } },
    sourcemap: process.env.INTERNAL_DEBUG === '1' ? 'hidden' : false,
  },
}))
