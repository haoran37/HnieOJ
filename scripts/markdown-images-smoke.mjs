import { createServer } from 'vite'
import vue from '@vitejs/plugin-vue'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'

// Isolate the editor from site data, authentication and unrelated screens.
const server = await createServer({
  configFile: false,
  resolve: { alias: { '@': resolve('src') } },
  plugins: [vue(),{name:'image-harness',enforce:'pre',load(id){if(id.endsWith('/src/main.ts')){
     return `
      import { createApp, h } from 'vue'
      import Editor from '@kangc/v-md-editor'
      import Preview from '@kangc/v-md-editor/lib/preview'
      import theme from '@kangc/v-md-editor/lib/theme/github.js'
      import '@kangc/v-md-editor/lib/style/base-editor.css'
      import '@kangc/v-md-editor/lib/style/preview.css'
      import '@kangc/v-md-editor/lib/theme/style/github.css'
      import { imageWidths } from '/src/utils/markdownImages.ts'
      import Wrapper from '/src/components/MarkdownEditor.vue'
      Editor.use(theme, {extend:imageWidths})
      Preview.use(theme, {extend:imageWidths})
      createApp({data:()=>({text:''}),render(){return [h(Wrapper,{modelValue:this.text,'onUpdate:modelValue':v=>this.text=v,height:'300px'}),h('section',[h(Preview,{text:this.text})])]}}).use(Preview).mount('#app')
    `
}}}],
  cacheDir: 'node_modules/.vite-images',
  server: { host: '127.0.0.1', port: 0 },
})
await server.listen()
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.OJ_BROWSER_EXE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  })
  const page = await browser.newPage()
  page.on('pageerror', console.error)
  page.setDefaultTimeout(20000)
  const origin = server.resolvedUrls.local[0]
  await page.route(origin, (r) => r.fulfill({
    contentType: 'text/html',
    body: `<div id="app"><v-md-editor v-model="text" height="300px"></v-md-editor>
      <section><v-md-preview :text="text"></v-md-preview></section></div>
      <script type="module" src="/src/main.ts"></script>`,
  }))
  let count = 0
  await page.route('**/api/images', (r) => {
    assert.equal(r.request().headers()['x-oj-request'], '1')
    return r.fulfill({json:{id:++count,originalBytes:2048,storedBytes:512}})
  })
  await page.route('**/api/resources/*', (r) => r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400"/>'}))
  await page.goto(origin)
  const editor = page.locator('textarea').first()
  for (const event of ['paste','drop']) {
    await editor.evaluate((el, type) => {
      const data = new DataTransfer()
      data.items.add(new File(['image'], 'sample.png', {type:'image/png'}))
      el.dispatchEvent(type === 'paste' ? new ClipboardEvent(type,{clipboardData:data,bubbles:true}) : new DragEvent(type,{dataTransfer:data,bubbles:true}))
    }, event)
    await page.locator('section img.md-align-center[width="100%"]').first().waitFor()
    await page.getByText('图片压缩 2.0 KiB → 512 B').first().waitFor()
    const width = event === 'paste' ? '37%' : '320'
    await editor.fill((await editor.inputValue()).replace('width=100%', 'width=' + (width === '320' ? '320px' : width)))
    await page.locator('section img[width="'+width+'"]').first().waitFor()
    await page.locator('.v-md-editor img[width="'+width+'"]').first().waitFor()
  }
  assert.equal(count,2)
  await page.setViewportSize({width:375,height:700})
  assert.ok(await page.locator('section img').evaluateAll(imgs=>imgs.every(i=>i.width<=i.parentElement.clientWidth)))
  for (const [align, offset] of [['left', 0], ['center', 0.5], ['right', 1]]) {
    await editor.fill('![图](/api/resources/1 "align=' + align + ' width=40%")')
    for (const root of ['section', '.v-md-editor']) {
      const image = page.locator(root + ' img.md-align-' + align + '[width="40%"]')
      await image.waitFor()
      const actual = await image.evaluate(img => {
        const box = img.getBoundingClientRect()
        const parent = img.parentElement.getBoundingClientRect()
        return (box.left - parent.left) / (parent.width - box.width)
      })
      assert.ok(Math.abs(actual - offset) < 0.01, root + ' ' + align + ' offset=' + actual)
    }
  }
  await editor.fill('![图](/api/resources/1 "width=50%")')
  await page.locator('section img[width="50%"]').waitFor()
  await editor.fill('![图](/api/resources/1 "width=9000px align=invalid")')
  await page.waitForFunction(()=>document.querySelector('section img')?.title==='width=9000px align=invalid')
  assert.equal(await page.locator('section img').getAttribute('width'),null)
  assert.equal(await page.locator('section img[class*="md-align-"]').count(), 0)
  console.log('Markdown image upload and preview passed')
} finally {
  await browser?.close()
  await server.close()
}
