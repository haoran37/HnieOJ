import { createApp } from 'vue'
import { createPinia } from 'pinia'

import { useUserStore } from '@/stores/userStore'
import { message } from '@/utils/api'
import App from './App.vue'
import router from './router'
import '@/styles/tokens.less'
import '@/styles/layout.less'
// v-md-editor
import MarkdownEditor from '@/components/MarkdownEditor.vue'
import { imageWidths } from '@/utils/markdownImages'
import VMdEditor from '@kangc/v-md-editor'
import '@kangc/v-md-editor/lib/style/base-editor.css'
import VMdPreview from '@kangc/v-md-editor/lib/preview'
import '@kangc/v-md-editor/lib/style/preview.css'
import githubTheme from '@kangc/v-md-editor/lib/theme/github.js'
import '@kangc/v-md-editor/lib/theme/style/github.css'
import hljs from '@/utils/hljs'
import createKatexPlugin from '@kangc/v-md-editor/lib/plugins/katex/npm'
import 'katex/dist/katex.css'
import createTipPlugin from '@kangc/v-md-editor/lib/plugins/tip/index'
import '@kangc/v-md-editor/lib/plugins/tip/tip.css'
import createCopyCodePlugin from '@kangc/v-md-editor/lib/plugins/copy-code/index'
import '@kangc/v-md-editor/lib/plugins/copy-code/copy-code.css'
import createLineNumbertPlugin from '@kangc/v-md-editor/lib/plugins/line-number/index'
import createAlignPlugin from '@kangc/v-md-editor/lib/plugins/align'

// 本地离线字体：Lato + Fira Code
import 'vfonts/Lato.css'
import 'vfonts/FiraCode.css'

// Vite 8 (Rolldown) strict ESM interop leaves Babel CJS default exports wrapped under `.default`.
const unwrapCjsDefault = <T>(mod: T): T =>
  mod && typeof mod === 'object' && 'default' in mod ? (mod as { default: T }).default : mod

// 先加载主题再加载插件
VMdEditor.use(githubTheme, { Hljs: hljs, extend: imageWidths })
VMdEditor.use(unwrapCjsDefault(createTipPlugin)())
VMdEditor.use(unwrapCjsDefault(createLineNumbertPlugin)())
VMdEditor.use(unwrapCjsDefault(createAlignPlugin)())

VMdPreview.use(githubTheme, { Hljs: hljs, extend: imageWidths })
VMdPreview.use(unwrapCjsDefault(createKatexPlugin)())
VMdPreview.use(unwrapCjsDefault(createCopyCodePlugin)())
VMdPreview.use(unwrapCjsDefault(createTipPlugin)())
VMdPreview.use(unwrapCjsDefault(createLineNumbertPlugin)())
VMdPreview.use(unwrapCjsDefault(createAlignPlugin)())

const app = createApp(App)

app.use(createPinia())

app.component('v-md-editor', MarkdownEditor)
app.use(VMdPreview)

const session = useUserStore()
let lastSessionNoticeAt = 0
window.addEventListener('session-ended', (event) => {
  const detail = (event as CustomEvent<{ code?: string; message?: string }>).detail || {}
  const hadSession = session.isLogin
  const explicitRevoke =
    detail.code === 'SESSION_EXPIRED' ||
    detail.code === 'SESSION_REPLACED' ||
    detail.code === 'SESSION_KICKED' ||
    detail.code === 'CONTEST_ACCOUNT_EXPIRED'
  if (hadSession) session.clear()
  if (hadSession && detail.code === 'SESSION_KICKED' && !session.config.maintenanceMode) {
    void session.syncConfig()
  }
  if ((hadSession || explicitRevoke) && Date.now() - lastSessionNoticeAt > 2000) {
    lastSessionNoticeAt = Date.now()
    message.warning(detail.message || '登录状态已失效，请重新登录')
  }
  if (
    explicitRevoke ||
    (hadSession && router.currentRoute.value.meta.requireAdmin) ||
    router.currentRoute.value.meta.requireAdmin
  ) {
    if (router.currentRoute.value.name !== 'Login') {
      void router.replace('/login').then((failure) => {
        if (failure && !session.isLogin && router.currentRoute.value.name !== 'Login') {
          location.replace(router.resolve('/login').href)
        }
      })
    }
  }
})
session
  .refresh()
  .catch(() => message.error('无法连接后端，请稍后重试'))
  .finally(() => app.use(router).mount('#app'))
