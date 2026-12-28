const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')

async function main() {
  const origin = 'http://127.0.0.1:8080'
  const browser = await chromium.launch({
    executablePath: process.env.OJ_BROWSER_EXE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  })
  try {
    const admin = await browser.newPage()
    const guest = await browser.newPage()
    const signedIn = await admin.request.post(origin + '/api/auth/login', {
      data: { username: 'admin', password: 'test-only-123' },
      headers: { 'X-OJ-Request': '1' },
    })
    assert.equal(signedIn.status(), 200, await signedIn.text())
    await admin.goto(origin + '/admin/system/config')
    await admin.getByPlaceholder('HnieOJ', { exact: true }).fill('独立验收 OJ')
    await admin.getByPlaceholder('https://...', { exact: true }).fill('/favicon.ico')
    await admin.getByPlaceholder('例如：湘ICP备...').fill('验收备案编号')
    await admin.getByRole('button', { name: '保存配置' }).click()
    await admin.waitForFunction(() => document.title.endsWith(' - 独立验收 OJ'))
    assert.equal(await admin.locator('.logo-wrapper img').getAttribute('src'), '/favicon.ico')

    await guest.goto(origin + '/')
    await guest.locator('.logo-container').getByText('独立验收 OJ', { exact: true }).waitFor()
    await guest.getByRole('link', { name: '验收备案编号' }).waitFor()
    assert.equal(await guest.locator('.logo-container img').getAttribute('src'), '/favicon.ico')
    await guest.goto(origin + '/login')
    await guest.getByRole('heading', { name: '欢迎回来' }).waitFor()

    const month = admin.waitForResponse((response) => response.url().endsWith('/api/admin/dashboard?days=30'))
    await admin.goto(origin + '/admin')
    await admin.getByText('30 天', { exact: true }).click()
    assert.equal((await (await month).json()).trend.length, 30)
    await admin.getByText('服务器利用率', { exact: true }).waitFor()
    await admin.getByText('今日暂无提交分布', { exact: true }).waitFor()

    await admin.goto(origin + '/admin/system/status')
    await admin.getByText(/检查于.*[0-9]{2}:[0-9]{2}:[0-9]{2}/).waitFor()
    await admin.getByText('site.config', { exact: true }).waitFor()
    const filtered = admin.waitForResponse((response) => response.url().includes('/api/admin/audit?q=missing'))
    await admin.getByPlaceholder('按操作人或操作搜索').fill('missing')
    await admin.getByRole('button', { name: '搜索', exact: true }).click()
    assert.equal((await (await filtered).json()).total, 0)
    assert.equal((await guest.request.get(origin + '/api/admin/audit?paged=1')).status(), 401)
    console.log('PASS: site configuration takes effect, dashboard range and audit filters')
  } finally {
    await browser.close()
  }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
