const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')

async function main() {
  const origin = 'http://127.0.0.1:8080'
  const browser = await chromium.launch({
    executablePath: process.env.OJ_BROWSER_EXE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  })
  try {
    const admin = await browser.newPage()
    const owner = await browser.newPage()
    const other = await browser.newPage()
    const student = await browser.newPage()
    for (const page of [admin, owner, other, student]) page.setDefaultTimeout(15000)
    async function api(page, path, method, data, status = 200) {
      const response = await page.request.fetch(origin + '/api/' + path, {
        method, data, headers: { 'X-OJ-Request': '1' },
      })
      assert.equal(response.status(), status, await response.text())
      return response.json()
    }
    const password = 'test-only-123'
    await api(admin, 'auth/login', 'POST', { username: 'admin', password })
    await api(admin, 'admin/classes', 'PUT', [
      { id: '1', name: '工科01', collegeId: '1', college: '信息学院', grade: '2025' },
      { id: '2', name: '工科02', collegeId: '1', college: '信息学院', grade: '2025' },
    ])
    const created = []
    for (const username of ['teacher1', 'teacher2']) {
      created.push(await api(admin, 'admin/users', 'POST', { username, password }))
    }
    await api(admin, 'admin/permissions', 'PUT', { ids: created.map((user) => user.id), role: 'TEACHER' })
    await api(admin, 'admin/classes/1/staff', 'PUT', { teacher: 'teacher1' })
    await api(admin, 'admin/classes/2/staff', 'PUT', { teacher: 'teacher2' })
    const enrolled = await api(admin, 'admin/users', 'POST', {
      username: 'studentone', name: '学生姓名', password, extra: { classId: '1' },
    })
    await api(student, 'auth/login', 'POST', { username: 'studentone', password })
    const now = Math.floor(Date.now() / 1000)
    const homework = await api(admin, 'admin/activities', 'POST', {
      kind: 'homework', title: '作业成绩单浏览器验证', rule: 'OI', public: true, teamSize: 1, classIds: ['1'],
      items: ['P1001'], itemSettings: [{ problem: 'P1001', displayId: 'A-1' }],
      start: now - 300, end: now + 600,
    })
    await api(owner, 'auth/login', 'POST', { username: 'teacher1', password })
    await api(other, 'auth/login', 'POST', { username: 'teacher2', password })
    const path = '/homework/' + homework.id + '/rankings'
    await owner.goto(origin + path)
    await owner.getByRole('columnheader', { name: 'A-1', exact: true }).waitFor()
    const file = owner.waitForEvent('download')
    await owner.getByRole('button', { name: '导出成绩单 (Excel)' }).click()
    assert.equal((await file).suggestedFilename(), 'homework-' + homework.id + '-scoreboard.xlsx')
    await other.goto(origin + path)
    await other.getByText('当前无法查看成绩单，仅所属班级成员或负责教师可查看', { exact: true }).waitFor()
    assert.equal(await other.getByRole('button', { name: '导出成绩单 (Excel)' }).count(), 0)
    assert.equal(await other.getByText('平均分', { exact: true }).count(), 0)
    await api(other, 'activities/' + homework.id + '/scoreboard/xlsx', 'GET', undefined, 403)
    await owner.goto(origin + '/admin/homework/list')
    await owner.getByRole('button', { name: '撤下', exact: true }).click()
    await owner.getByRole('button', { name: /^(确认|确定|OK)$/ }).click()
    await owner.getByText('未发布', { exact: true }).waitFor()
    await api(student, 'activities/' + homework.id, 'GET', undefined, 404)
    await owner.getByRole('button', { name: '发布', exact: true }).click()
    await owner.getByRole('button', { name: /^(确认|确定|OK)$/ }).click()
    await owner.getByText('已发布', { exact: true }).first().waitFor()
    const published = await api(student, 'activities/' + homework.id, 'GET')
    assert.equal(published.problems[0].displayId, 'A-1')
    await student.goto(origin + '/homework')
    await student.getByText('作业成绩单浏览器验证', { exact: true }).waitFor()
    await student.getByText('我的班级：信息学院 · 2025级 · 工科01', { exact: true }).waitFor()
    const selects = student.locator('.filter-card .n-base-selection')
    const filtered = student.waitForResponse((res) =>
      res.url().includes('/api/activities?') && res.url().includes('teacherId='),
    )
    await selects.nth(1).click()
    await student.getByText('teacher1', { exact: true }).click()
    assert.equal((await (await filtered).json()).total, 1)
    await student.reload()
    await student.getByText('作业成绩单浏览器验证', { exact: true }).waitFor()
    await selects.nth(1).getByText('teacher1', { exact: true }).waitFor()

    const peer = await browser.newPage()
    await api(admin, 'admin/users', 'POST', { username: 'studentpeer', password, extra: { classId: '1' } })
    await api(admin, 'admin/users', 'POST', { username: 'otherclass', password, extra: { classId: '2' } })
    await api(peer, 'auth/login', 'POST', { username: 'studentpeer', password })
    await admin.goto(origin + '/admin/user/organization')
    await admin.locator('.college-item').filter({ hasText: '信息学院' }).click()
    await admin.getByRole('button', {name:'管理学院'}).click()
    await admin.getByText('重命名学院', {exact:true}).click()
    const collegeModal = admin.locator('.n-modal').filter({ hasText: '重命名学院' })
    assert.equal(await collegeModal.locator('input').count(), 1)
    await collegeModal.getByPlaceholder('例如：计算机学院', { exact: true }).fill('计算机学院')
    await collegeModal.getByRole('button', { name: '保存', exact: true }).click()
    await collegeModal.waitFor({ state: 'hidden' })
    await admin.locator('.college-item[aria-pressed=true]').getByText('计算机学院', { exact: true }).waitFor()
    const me = await api(student, 'me', 'GET')
    assert.equal(me.college, '计算机学院')
    assert.equal(me.extra.classId, '1')

    const editor = origin + '/admin/homework/edit/' + homework.id
    await owner.goto(editor)
    const roster = owner.getByPlaceholder('每行一个登录账号。留空时分发给目标班级全体学生')
    await owner.waitForFunction(() => document.querySelector('input[placeholder="请输入作业名称"]')?.value === '作业成绩单浏览器验证')
    await roster.fill('studentone')
    await owner.getByRole('button', { name: '保存修改', exact: true }).click()
    await owner.waitForURL('**/admin/homework/list')
    assert.equal((await api(owner, 'activities/' + homework.id, 'GET')).stats.studentCount, 1)
    await api(student, 'problems/P1001?activity=' + homework.id, 'GET')
    await api(peer, 'problems/P1001?activity=' + homework.id, 'GET', undefined, 403)
    await owner.goto(editor)
    await owner.waitForFunction(() => document.querySelector('textarea[placeholder^="每行一个登录账号"]')?.value === 'studentone')
    await owner.getByPlaceholder('请输入作业名称').fill('作业成绩单改名验证')
    await owner.getByRole('button', { name: '保存修改', exact: true }).click()
    await owner.waitForURL('**/admin/homework/list')
    assert.equal((await api(owner, 'activities/' + homework.id, 'GET')).stats.studentCount, 1)
    await api(peer, 'problems/P1001?activity=' + homework.id, 'GET', undefined, 403)

    await admin.goto(origin + '/admin/user/list')
    const userFilters = admin.locator('.user-list-page .n-base-selection')
    for (const [index, value] of [[3, '计算机学院'], [4, '2025'], [5, '工科01']]) {
      await userFilters.nth(index).click()
      await admin.locator('.n-base-select-option').getByText(value, { exact: true }).click()
    }
    const userRow = admin.getByRole('row').filter({ hasText: 'studentone' })
    await userRow.waitFor()
    assert.equal(await admin.getByText('otherclass', { exact: true }).count(), 0)
    await userRow.getByRole('button', { name: '编辑', exact: true }).click()
    const userForm = admin.locator('.n-modal').last()
    assert.equal(await userForm.getByPlaceholder('请输入姓名').inputValue(), '学生姓名')
    await userForm.getByPlaceholder('请输入邮箱').fill('student@example.org')
    await userForm.getByRole('button', { name: '保存', exact: true }).click()
    await userForm.waitFor({ state: 'hidden' })
    const updated = (await api(admin, 'admin/users?q=studentone', 'GET')).find((row) => row.id === enrolled.id)
    assert.equal(updated.name, '学生姓名')
    assert.equal(updated.extra.classId, '1')
    console.log('PASS: college rename, ID-based account filters, persistent homework roster and scoped grades')
  } finally {
    await browser.close()
  }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
