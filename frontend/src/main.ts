import { createApp } from 'vue'

import App from './App.vue'
import router from './router'
import { installLegacyRedirect } from './legacy-redirect'
import './styles/global.css'

// 根路径旧书签（如 /lock）先做一次性兼容跳转；跳转触发后不再在旧文档里挂载工作台，
// 新前缀页面会加载带发布前缀的正式生产资源。
if (!installLegacyRedirect()) {
  const app = createApp(App)
  app.use(router)
  app.mount('#app')
}
