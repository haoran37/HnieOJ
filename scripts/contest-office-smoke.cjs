const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')

async function main() {
  const origin = 'http://127.0.0.1:8080'
  const browser = await chromium.launch({
    executablePath: process.env.OJ_BROWSER_EXE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless: true,
  })
  try {
    const page = await browser.newPage()
    const base = origin + '/api/'
    assert.equal((await (await page.request.get(base + 'stats')).json()).users, 1)
    await page.goto(origin + '/login')
    await page.getByPlaceholder('输入用户名').fill('admin')
    await page.getByPlaceholder('输入密码').fill('test-only-123')
    await page.locator('form button[type=submit]').click()
    await page.waitForURL(origin + '/')
    const api = async (path, data, method = 'POST') => {
      const response = await page.request.fetch(base + path, {
        method, data, headers: { 'X-OJ-Request': '1' },
      })
      assert.equal(response.status(), 200, await response.text())
      return response.json()
    }
    const user = await api('admin/users', { username: 'test-player', password: 'test-only-123' })
    const now = Math.floor(Date.now() / 1000)
    const contest = await api('admin/activities', {
      kind: 'contest', title: '浏览器成就验收赛', rule: 'ACM',
      public: true, start: now - 3600, end: now + 6, teamSize: 1, items: ['P1001'],
    })
    const player = await browser.newPage()
    for (const [path, data] of [['auth/login', { username: 'test-player', password: 'test-only-123' }], ['activities/' + contest.id + '/join', {}]]) {
      const response = await player.request.post(base + path, {data, headers: {'X-OJ-Request': '1'}})
      assert.equal(response.status(), 200, await response.text())
    }
    await new Promise(resolve => setTimeout(resolve, Math.max(0,(now + 7)*1000 - Date.now())))
    await page.goto(origin + '/admin/contest/achievement')
    await page.locator('.n-base-selection').filter({ hasText: '选择比赛' }).click()
    await page.getByText('浏览器成就验收赛', { exact: true }).click()
    await page.locator('.n-base-selection').filter({ hasText: '选择成员，可同时选择同队成员' }).click()
    await page.getByText('test-player', { exact: true }).click()
    await page.getByPlaceholder('例如 校园赛一等奖').fill('浏览器验收成就')
    await page.getByRole('button', { name: '授予 1 人', exact: true }).click()
    await page.locator('.n-popconfirm__action button').last().click()
    await page.getByRole('row', { name: /浏览器验收成就/ }).waitFor()
    await page.goto(origin + '/user/' + user.id)
    await page.getByText('浏览器验收成就', { exact: true }).waitFor()
    await page.goto(origin + '/contest/' + contest.id + '/scoreboard')
    for (const [label, extension] of [['Excel', 'xlsx'], ['CSV', 'csv']]) {
      const [file] = await Promise.all([
        page.waitForEvent('download', { timeout: 10000 }),
        page.getByRole('button', { name: label, exact: true }).click({ timeout: 10000 }),
      ])
      assert.equal(file.suggestedFilename(), 'contest-' + contest.id + '-scoreboard.' + extension)
      assert.equal(await file.failure(), null)
    }
    console.log('PASS: contest awards form, public profile and both scoreboard downloads')
  } finally {
    await browser.close()
  }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
