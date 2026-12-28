import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import vueSetupExtend from 'vite-plugin-vue-setup-extend'
import AutoImport from 'unplugin-auto-import/vite'
import { NaiveUiResolver } from 'unplugin-vue-components/resolvers'
import Components from 'unplugin-vue-components/vite'

// https://vite.dev/config/
export default defineConfig({
  base: '/',
  server: { proxy: { '/api': 'http://127.0.0.1:8080' } },
  plugins: [
    vue(),
    process.env.VITE_DEVTOOLS === '1' && vueDevTools(),
    vueSetupExtend(),
    AutoImport({
      imports: [
        'vue',
        {
          'naive-ui': ['useDialog', 'useMessage', 'useNotification', 'useLoadingBar'],
        },
      ],
    }),
    Components({
      resolvers: [NaiveUiResolver()],
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('echarts') || id.includes('zrender') || id.includes('vue-echarts')) {
            return 'vendor-echarts'
          }
          if (id.includes('@codemirror') || id.includes('codemirror') || id.includes('@lezer')) {
            return 'vendor-codemirror'
          }
          if (id.includes('katex')) return 'vendor-katex'
          if (id.includes('@kangc/v-md-editor')) return 'vendor-markdown'
          if (id.includes('highlight.js')) return 'vendor-hljs'
          if (id.includes('naive-ui') || id.includes('vueuc') || id.includes('seemly')) {
            return 'vendor-naive'
          }
          if (id.includes('vue-router') || id.includes('pinia') || id.includes('@vue')) {
            return 'vendor-vue'
          }
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
