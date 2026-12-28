const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')

async function main() {
  const url = 'http://127.0.0.1:8080'
  const browser = await chromium.launch({
    executablePath: process.env.OJ_BROWSER_EXE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless: true,
  })
  const errors = []
  try {
    const admin = await browser.newPage({ viewport: { width: 1440, height: 960 } })
    const student = await browser.newPage()
    for (const page of [admin, student]) page.on('pageerror', e => errors.push(e.message))
    const pass = 'test-only-123'
    const seed = async (path, data, method = 'POST') => {
      const r = await admin.request.fetch(url + '/api/' + path, { data, method, headers: { 'X-OJ-Request': '1' } })
      assert.equal(r.status(), 200, await r.text())
      return r.json()
    }
    const login = async (page, username) => {
      await page.goto(url + '/login')
      await page.getByPlaceholder('输入用户名').fill(username)
      await page.getByPlaceholder('输入密码').fill(pass)
      await page.locator('form button[type=submit]').click()
      await page.waitForURL(url + '/')
    }
    const stats = await admin.request.get(url + '/api/stats')
    assert.equal((await stats.json()).users, 1, 'Run against a fresh local database')
    await login(admin, 'admin')
    const { id } = await seed('admin/users', { username: 'student1', name: '测试学生', password: pass })
    await admin.goto(url + '/admin/content/notification')
    await admin.getByRole('button', { name: '发布新通知' }).click()
    await admin.getByPlaceholder('请输入标题').fill('迁移验收通知')
    await admin.getByText('全体学生', { exact: true }).click()
    await admin.locator('.v-md-editor textarea').fill('本通知只发送给学生。')
    await admin.getByRole('button', { name: '确认发布' }).click()
    await admin.getByText('迁移验收通知', { exact: true }).first().waitFor()
    await login(student, 'student1')
    await student.goto(url + '/user/' + id + '/message')
    const alert = student.getByText('当前未读', { exact: false }).last()
    await student.getByText('迁移验收通知', { exact: true }).click()
    await student.getByText('本通知只发送给学生。', { exact: true }).waitFor()
    await student.waitForFunction(() => /当前未读：\s*0/.test(document.body.innerText))
    await student.reload()
    await student.getByText('迁移验收通知', { exact: true }).waitFor()
    assert.match(await alert.innerText(), /0/)

    const peer = await seed('admin/users', { username: 'notice-peer', password: pass })
    for (const title of ['机房值班通知', '晚间训练通知']) {
      await seed('admin/notices', { title, body: '通知正文', recipients: [id] })
    }
    await seed('admin/notices', { title: '另一账号专属通知', body: '仅目标账号可见', recipients: [peer.id] })
    await student.reload()
    await student.waitForFunction(() => /当前未读：\s*2/.test(document.body.innerText))
    const select = student.locator('.inbox-controls .n-base-selection')
    await select.click()
    await student.locator('.n-base-select-option').getByText('未读', { exact: true }).click()
    await student.getByRole('button', { name: '机房值班通知', exact: true }).waitFor()
    assert.equal(await student.getByRole('button', { name: '迁移验收通知', exact: true }).count(), 0)
    await student.getByRole('button', { name: '全部标为已读', exact: true }).click()
    await student.getByRole('button', { name: '确认', exact: true }).click()
    await student.waitForFunction(() => /当前未读：\s*0/.test(document.body.innerText))
    await student.getByRole('button', { name: '机房值班通知', exact: true }).waitFor({ state: 'detached' })
    await student.reload()
    const row = student.getByRole('row').filter({ hasText: '晚间训练通知' })
    await row.getByText('已读', { exact: true }).waitFor()
    assert.equal(await student.getByText('另一账号专属通知', { exact: true }).count(), 0)

    await admin.goto(url + '/admin/user/achievement')
    await admin.getByRole('button', { name: '授予成就' }).click()
    const dialog = admin.locator('.n-modal').last()
    await dialog.locator('input').nth(0).fill('student1')
    await dialog.locator('input').nth(1).fill('联调成就')
    await admin.getByRole('button', { name: '确认授予' }).click()
    await admin.getByText('联调成就', { exact: true }).waitFor()
    await admin.goto(url + '/admin/user/list')
    await admin.getByPlaceholder('用户名 / UID').fill('student1')
    await admin.getByRole('button', { name: '更多', exact: true }).hover({ timeout: 10000 })
    await admin.getByText('添加成就', { exact: true }).click()
    const awards = admin.locator('.n-modal').last()
    await awards.getByPlaceholder('请输入成就内容').fill('历史比赛奖励')
    const date = awards.locator('.n-date-picker input')
    await date.fill('2025-01-10')
    await date.press('Enter')
    await awards.getByRole('button', { name: '添加成就' }).click()
    const award = awards.locator('.n-list-item').filter({ hasText: '历史比赛奖励' })
    await award.getByText('2025/01/10', { exact: true }).waitFor()
    await student.goto(url + '/user/' + id)
    const publicAward = student.getByRole('row').filter({ hasText: '历史比赛奖励' })
    await publicAward.getByText('2025/01/10', { exact: true }).waitFor()
    await award.getByRole('button', { name: '撤销', exact: true }).click()
    await admin.getByRole('button', { name: '撤销成就', exact: true }).click()
    await award.waitFor({ state: 'detached' })
    await student.reload()
    await student.getByText('联调成就', { exact: true }).waitFor()
    assert.equal(await publicAward.count(), 0)
    assert.deepEqual(errors, [])
    console.log('PASS: 定向通知、已读过滤与批量标记、成就授予与撤销')
  } finally {
    await browser.close()
  }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
