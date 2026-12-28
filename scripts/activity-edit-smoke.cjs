const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')

async function main() {
  const origin = 'http://127.0.0.1:8080'
  const browser = await chromium.launch({
    executablePath: process.env.OJ_BROWSER_EXE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  })
  try {
    const admin = await browser.newPage()
    const student = await browser.newPage()
    const visitor = await browser.newPage()
    for (const page of [admin, student, visitor]) page.setDefaultTimeout(12000)
    async function api(page, path, method, data, status = 200) {
      const response = await page.request.fetch(origin + '/api/' + path, {
        method, data, headers: { 'X-OJ-Request': '1' },
      })
      assert.equal(response.status(), status, await response.text())
      return response.json()
    }
    const password = 'test-only-123'
    await api(admin, 'auth/login', 'POST', { username: 'admin', password })
    const member = await api(admin, 'admin/users', 'POST', { username: 'activity-reader', password })
    await api(student, 'auth/login', 'POST', { username: 'activity-reader', password })
    const now = Math.floor(Date.now() / 1000)
    const fixture = {
      kind: 'training', rule: 'OI', title: '活动验证题单甲', body: '筛选与口令示例', public: true,
      start: now - 120, end: now + 7200, key: 'training-sample', teamSize: 1,
      accounts: [member.id], items: ['P1001'],
      itemSettings: [{ problem: 'P1001', displayId: 'V1', displayTitle: '题单显示名称' }],
    }
    const gated = await api(admin, 'admin/activities', 'POST', fixture)
    const second = await api(admin, 'admin/activities', 'POST', {
      ...fixture, title: '活动验证题单乙', public: false, accounts: [], key: '',
    })

    const base = '/admin/training'
    await admin.goto(origin + base + '/edit/' + gated.id)
    await admin.getByText('已限定 1 个账号。', { exact: true }).waitFor()
    await admin.getByText('A + B Problem', { exact: true }).waitFor()
    await admin.getByPlaceholder('请输入题单名称').fill('活动验证题单甲（修改）')
    await admin.getByRole('button', { name: '保存', exact: true }).click()
    await admin.waitForURL('**/admin/training/list')
    const saved = await api(admin, 'admin/activities/' + gated.id, 'GET')
    for (const key of ['rule', 'start', 'end']) assert.equal(saved.activity[key], fixture[key])
    assert.equal(saved.activity.locked, true)
    assert.deepEqual(saved.accounts.map((account) => account.uid), [member.id])
    assert.equal(saved.problems[0].displayTitle, '题单显示名称')
    await api(student, 'activities/' + gated.id + '/join', 'POST', { key: 'wrong' }, 400)
    await api(student, 'activities/' + gated.id + '/join', 'POST', { key: fixture.key })
    assert.equal((await api(student, 'activities/' + gated.id, 'GET')).problems[0].title, '题单显示名称')

    await admin.getByPlaceholder('搜索题单名称').fill('活动验证题单')
    await admin.getByRole('button', { name: '搜索', exact: true }).click()
    const boxes = ['活动验证题单甲（修改）', '活动验证题单乙'].map(title =>
      admin.getByRole('row').filter({ hasText: title }).getByRole('checkbox'))
    async function publish(command, count) {
      for (const box of boxes) await box.click()
      const saved = admin.waitForResponse(res => res.url().endsWith('/api/admin/activities/publication'))
      await admin.getByRole('button', { name: command, exact: true }).click()
      await admin.getByRole('button', { name: '确认', exact: true }).click()
      const response = await saved
      assert.equal(response.status(), 200, await response.text())
      assert.equal((await response.json()).count, count)
      await admin.getByText('已更新 ' + count + ' 个题单', { exact: true }).waitFor()
    }
    await publish('批量发布', 1)
    await api(visitor, 'activities/' + second.id, 'GET')
    await publish('批量撤下', 2)
    for (const id of [gated.id, second.id]) await api(visitor, 'activities/' + id, 'GET', undefined, 404)
    console.log('PASS: editing scheduled and restricted training, preserved settings and batch publication')
  } finally {
    await browser.close()
  }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
