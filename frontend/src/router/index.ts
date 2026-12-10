import { createRouter, createWebHistory } from 'vue-router'

import Overview from '@/views/Overview.vue'
import WorkbenchView from '@/views/WorkbenchView.vue'

// 历史路由基准跟随构建前缀（生产构建为 /review-release/，可由 VITE_BASE 覆盖）：
// 深链 /review-release/lock 与侧边栏 RouterLink 都在本次发布范围内解析。
const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'overview', component: Overview },
    // 直接打开前缀下的 index.html 时等价于前缀根入口，
    // 避免把 "index.html" 误当成业务模块键。
    { path: '/index.html', redirect: '/' },
    { path: '/:moduleKey', name: 'module', component: WorkbenchView, props: true },
  ],
})

export default router
