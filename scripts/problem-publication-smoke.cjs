const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')

async function main() {
  const origin = 'http://127.0.0.1:8080'
  const browser = await chromium.launch({
    executablePath: process.env.OJ_BROWSER_EXE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  })
  try {
    const admin = await browser.newPage()
    const teacher = await browser.newPage()
    const guest = await browser.newPage()
    for (const page of [admin, teacher, guest]) page.setDefaultTimeout(12000)
    async function api(page, path, method, data) {
      const res = await page.request.fetch(origin + '/api/' + path, {
        method, data, headers: { 'X-OJ-Request': '1' },
      })
      assert.equal(res.status(), 200, await res.text())
      return res.json()
    }
    const password = 'test-only-123'
    await api(admin, 'auth/login', 'POST', { username: 'admin', password })
    const staff = await api(admin, 'admin/users', 'POST', { username: 'publication-teacher', password })
    await api(admin, 'admin/permissions', 'PUT', { ids: [staff.id], role: 'TEACHER' })
    await api(teacher, 'auth/login', 'POST', { username: 'publication-teacher', password })
    await teacher.goto(origin + '/admin/problem/list')
    const row = (id) => teacher.getByRole('row').filter({ has: teacher.getByRole('link', { name: id, exact: true }) })
    await row('P1001').waitFor()
    assert.equal(await row('P1001').getByRole('button', { name: '删除', exact: true }).count(), 0)

    async function update(action, state) {
      await row('P1001').getByRole('checkbox').click()
      await row('P1002').getByRole('checkbox').click()
      const changed = teacher.waitForResponse((res) => res.url().endsWith('/api/admin/problem-visibility'))
      await teacher.getByRole('button', { name: action, exact: true }).click()
      await teacher.getByRole('button', { name: '确认', exact: true }).click()
      assert.equal((await changed).status(), 200)
      for (const id of ['P1001', 'P1002']) {
        assert.equal((await guest.request.get(origin + '/api/problems/' + id)).status(), state)
      }
    }
    await update('批量设为私有', 404)
    await row('P1001').getByText('私有', { exact: true }).waitFor()
    await teacher.locator('.publication-actions .n-base-selection').click()
    await teacher.locator('.n-base-select-menu').getByText('私有', { exact: true }).click()
    await row('P1003').waitFor({ state: 'detached' })
    await update('批量公开', 200)
    await row('P1001').waitFor({ state: 'detached' })

    const base = await api(admin, 'admin/problems/P1001', 'GET')
    // Each new fixture owns its own input and output. Existing manifests are scoped to the source problem.
    delete base.testData
    base.tests = [{ input: '2 3', output: '5' }]
    for (const [id, tags, visible] of [
      ['TAG-LIVE', ['算法例子'], true],
      ['TAG-HIDDEN', ['算法例子', '私有算法'], false],
      ['BATCH-A', [], true], ['BATCH-B', [], true], ['BATCH-C', [], true],
    ]) {
      await api(admin, 'admin/problems', 'POST', {
        ...base, id, title: id, tags, source: visible ? '验收题库' : '私有来源', public: visible,
        difficulty: id === 'TAG-LIVE' ? 5 : base.difficulty,
      })
    }
    await teacher.goto(origin + '/admin/problem/tag')
    await teacher.getByText('私有算法', { exact: true }).waitFor()
    const editor = teacher.locator('.cm-content')
    await editor.fill('{')
    assert.equal(await teacher.getByRole('button', { name: '保存修改', exact: true }).isDisabled(), true)
    await editor.fill(JSON.stringify([
      { title: '教学标签', tags: ['算法例子', '私有算法', '预留算法'] },
    ]))
    await teacher.getByRole('button', { name: '保存修改', exact: true }).click()
    await teacher.getByText('标签配置已保存', { exact: true }).waitFor()
    await teacher.getByRole('button', { name: '重命名标签', exact: true }).click()
    const rename = teacher.locator('.n-modal').last()
    await rename.locator('.n-base-selection').click()
    await teacher.locator('.n-base-select-option').getByText('算法例子', { exact: true }).click()
    await rename.getByPlaceholder('输入新标签名称').fill('算法,边界')
    await rename.getByRole('button', { name: '确认重命名', exact: true }).click()
    await teacher.getByText('标签及题目关联已更新', { exact: true }).waitFor()
    await teacher.reload()
    await teacher.getByText('算法,边界', { exact: true }).waitFor()
    const privateProblem = await api(teacher, 'admin/problems/TAG-HIDDEN', 'GET')
    assert.deepEqual(privateProblem.tags, ['算法,边界', '私有算法'])
    await teacher.goto(origin + '/admin/problem/edit/TAG-HIDDEN')
    await teacher.getByRole('button', { name: '选择标签', exact: true }).click()
    await teacher.getByRole('button', { name: '私有算法', exact: true }).waitFor()
    await teacher.getByRole('button', { name: '确认选择', exact: true }).click()

    await guest.goto(origin + '/problem')
    await guest.getByRole('button', { name: '高级筛选 / 标签', exact: true }).click()
    await guest.getByRole('button', { name: '算法,边界', exact: true }).click()
    assert.equal(await guest.getByRole('button', { name: '私有算法', exact: true }).count(), 0)
    assert.equal(await guest.getByRole('button', { name: '预留算法', exact: true }).count(), 0)
    await guest.getByRole('button', { name: '确认选择', exact: true }).click()
    const filtered = guest.waitForResponse((res) => res.url().includes('/api/problems?') && res.url().includes('tagName='))
    await guest.getByRole('button', { name: '搜索', exact: true }).click()
    const results = await (await filtered).json()
    assert.deepEqual(results.rows.map((item) => item.id), ['TAG-LIVE'])
    await guest.getByRole('button', { name: '题目难度', exact: true }).hover()
    await guest.locator('.n-dropdown-option').getByText('挑战', { exact: true }).click()
    const difficulty = guest.waitForResponse((res) => res.url().includes('/api/problems?') && res.url().includes('difficulty=5'))
    await guest.getByRole('button', { name: '搜索', exact: true }).click()
    assert.equal((await (await difficulty).json()).total, 1)

    await api(admin, 'admin/activities', 'POST', {
      title: '删除关联保护', kind: 'training', rule: 'OI', public: true, teamSize: 1, items: ['BATCH-B'],
    })
    await admin.goto(origin + '/admin/problem/list')
    const checkbox = (id) => admin.getByRole('row')
      .filter({ has: admin.getByRole('link', { name: id, exact: true }) }).getByRole('checkbox')
    async function deleteBatch(second, status) {
      await checkbox('BATCH-A').click()
      await checkbox(second).click()
      const removed = admin.waitForResponse((res) => res.url().endsWith('/api/admin/problems') && res.request().method() === 'DELETE')
      await admin.getByRole('button', { name: '批量删除', exact: true }).click()
      await admin.getByRole('button', { name: '确认', exact: true }).click()
      assert.equal((await removed).status(), status)
    }
    await deleteBatch('BATCH-B', 409)
    await admin.getByText(/请设为私有：BATCH-B/).waitFor()
    assert.equal((await guest.request.get(origin + '/api/problems/BATCH-A')).status(), 200)
    await checkbox('BATCH-A').click()
    await checkbox('BATCH-B').click()
    await deleteBatch('BATCH-C', 200)
    await checkbox('BATCH-A').waitFor({ state: 'detached' })
    assert.equal((await guest.request.get(origin + '/api/problems/BATCH-C')).status(), 404)
    console.log('PASS: problem visibility, tag editing and exact filtering, and transactional deletion')
  } finally {
    await browser.close()
  }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
