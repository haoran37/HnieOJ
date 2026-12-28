const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')

async function main() {
  const origin = 'http://127.0.0.1:8080'
  const browser = await chromium.launch({
    executablePath: process.env.OJ_BROWSER_EXE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless: true,
  })
  try {
    const admin = await browser.newPage()
    const student = await browser.newPage()
    const login = async (page, username) => {
      await page.getByPlaceholder('输入用户名').fill(username)
      await page.getByPlaceholder('输入密码').fill('test-only-123')
      await page.locator('form button[type=submit]').click()
    }
    await admin.goto(origin + '/login')
    await login(admin, 'admin')
    await admin.waitForURL(origin + '/')
    const add = async (path, data) => {
      const response = await admin.request.post(origin + '/api/' + path, {
        data, headers: { 'X-OJ-Request': '1' },
      })
      assert.equal(response.status(), 200, await response.text())
      return response.json()
    }
    await add('admin/users', { username: 'contest-player', password: 'test-only-123' })
    const now = Math.floor(Date.now() / 1000)
    const contest = await add('admin/activities', {
      kind: 'contest', title: '比赛模式浏览器验收', rule: 'ACM', public: true,
      start: now - 60, end: now + 600, teamSize: 1, items: ['P1001'],
    })
    await admin.goto(origin + '/admin/system/config')
    await admin.locator('.n-form-item').filter({ hasText: '开启比赛模式' }).getByRole('switch').click()
    await admin.locator('.n-form-item').filter({ hasText: '关联比赛' }).locator('.n-base-selection').click()
    await admin.locator('.n-base-select-option').filter({ hasText: '比赛模式浏览器验收' }).click()
    await admin.getByRole('button', { name: '保存配置' }).click()
    await admin.getByText('网站设置已保存', { exact: true }).waitFor()
    await student.goto(origin + '/announcements')
    await student.waitForURL('**/contest-mode')
    await student.getByRole('heading', { name: '比赛模式浏览器验收' }).waitFor()
    await student.getByRole('link', { name: '登录比赛系统' }).click()
    await login(student, 'contest-player')
    await student.waitForURL(new RegExp('/contest/' + contest.id + '(/description)?$'))
    await student.getByRole('button', { name: '报名参赛' }).waitFor()
    assert.equal((await student.request.get(origin + '/api/posts?kind=announcement')).status(), 403)
    console.log('PASS: launch contest mode from settings, redirect from unrelated route and open contest after login')
  } finally {
    await browser.close()
  }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
