/* eslint-disable @typescript-eslint/no-require-imports */
// Run against a fresh, disposable OJ_DATA with OJ_WEB pointing to the built dist.
const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')

async function main() {
  const origin = 'http://127.0.0.1:18261'
  const password = 'test-only-123'
  const browser = await chromium.launch({
    executablePath: process.env.OJ_BROWSER_EXE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  })
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 980 } })
    page.setDefaultTimeout(10000)
    const api = async (path, data, method = data ? 'POST' : 'GET') => {
      const res = await page.request.fetch(origin + '/api/' + path, {
        method, data, headers: { 'X-OJ-Request': '1' },
      })
      assert.ok(res.ok(), path + ' ' + res.status())
      return res.json()
    }
    await api('auth/login', { username: 'admin', password })
    assert.equal((await api('admin/users?paged=1')).total, 1, 'Use an empty test database')
    assert.equal((await api('classes')).length, 0)
    await api('admin/classes', [
      { id: '101', collegeId: '10', college: '工程学院', grade: '2026', name: '甲班' },
      { id: '102', collegeId: '10', college: '工程学院', grade: '2026', name: '乙班' },
    ], 'PUT')
    const ids = {}
    for (const [username, name, classId, role] of [
      ['stud1', '甲同学', '101'], ['stud2', '乙同学', '102'], ['stud3', '未分班', ''],
      ['prof1', '甲老师', '', 'TEACHER'], ['prof2', '乙老师', '', 'TEACHER'], ['ta01', '小助教', '', 'TA'],
    ]) {
      const row = await api('admin/users', { username, name, password, extra: { classId } })
      ids[username] = row.id
      if (role) await api('admin/permissions', { ids: [row.id], role }, 'PUT')
    }

    const modal = page.locator('.n-modal').last()
    const click = (text) => page.getByText(text, { exact: true }).last().click()
    const select = async (index, label) => {
      await modal.locator('.n-base-selection').nth(index).click()
      await page.locator('.n-base-select-option').filter({ hasText: label }).click()
    }
    // Ensure the first response arrives after the picker is already visible.
    let release
    const gate = new Promise((resolve) => { release = resolve })
    const users = '**/api/admin/users?**'
    await page.route(users, async (route) => {
      await gate
      await route.continue()
    }, { times: 1 })
    await page.goto(origin + '/admin/content/notification')
    await click('发布新通知')
    await click('选择特定用户')
    await click('添加教职工')
    await modal.getByText('正在加载教职工').waitFor()
    release()
    await click('甲老师 (prof1)')
    const search = modal.getByPlaceholder('搜索姓名或登录账号')
    await search.fill('prof2')
    await modal.getByText('甲老师 (prof1)').waitFor({ state: 'hidden' })
    await click('乙老师 (prof2)')
    await search.clear()
    await click('助教')
    await click('小助教 (ta01)')
    await click('确定添加所有选中')
    const tags = page.locator('.user-tags-wrapper .n-tag')
    await tags.nth(2).waitFor()

    await page.route(users, (route) => route.fulfill({
      status: 503, json: { error: '模拟名单加载失败' },
    }), { times: 1 })
    await click('添加学生')
    await modal.getByText('模拟名单加载失败').waitFor()
    assert.ok(await modal.getByRole('button', { name: '确定', exact: true }).isDisabled())
    await click('重试')
    const source = modal.locator('.n-transfer-list--source')
    const target = modal.locator('.n-transfer-list--target')
    await source.getByText('未分班 (stud3)').waitFor()
    await select(0, '工程学院')
    await select(1, '2026')
    await select(2, '甲班')
    await source.getByText('甲同学 (stud1)').waitFor()
    await select(2, '乙班')
    await source.getByText('乙同学 (stud2)').waitFor()
    assert.equal(await source.getByText('甲同学 (stud1)').count(), 0)
    await click('乙同学 (stud2)')
    await select(2, '甲班')
    await target.getByText('乙同学 (stud2)').waitFor()
    await source.getByText('甲同学 (stud1)').click()
    await click('确定')
    await tags.nth(4).waitFor()
    await click('添加学生')
    await target.getByText('乙同学 (stud2)').waitFor()
    await target.getByText('甲同学 (stud1)').waitFor()
    await modal.getByText('取消', { exact: true }).click()

    await page.getByPlaceholder('请输入标题').fill('收件人验收')
    await page.locator('.editor-wrapper textarea').first().fill('测试内容')
    const sent = page.waitForResponse((res) =>
      res.url() === origin + '/api/admin/notices' && res.request().method() === 'POST',
    )
    await click('确认发布')
    const response = await sent
    assert.deepEqual(response.request().postDataJSON().recipients.sort(),
      [ids.stud1, ids.stud2, ids.prof1, ids.prof2, ids.ta01].sort())
    assert.equal((await response.json()).count, 5)
    console.log('PASS: delayed staff, search, roles, student retry, class filters and exact delivery')
  } finally {
    await browser.close()
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1 })
