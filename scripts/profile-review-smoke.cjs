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
    admin.setDefaultTimeout(10000)
    student.setDefaultTimeout(10000)
    async function api(page, path, method, data) {
      const result = await page.request.fetch(origin + '/api/' + path, {
        method, data, headers: { 'X-OJ-Request': '1' },
      })
      assert.equal(result.status(), 200, await result.text())
      return result.json()
    }
    const password = 'test-only-123'
    await api(admin, 'auth/login', 'POST', { username: 'admin', password })
    await api(admin, 'admin/classes', 'PUT', [
      { id: '1', name: '验收班', collegeId: '1', college: '信息学院', grade: '2025' },
    ])
    const username = 'profile-browser'
    const profile = await api(admin, 'admin/users', 'POST', { username, password, extra: { classId: '1' } })
    await api(student, 'auth/login', 'POST', { username, password })
    const settings = origin + '/user/' + profile.id + '/setting'
    await student.goto(settings)
    const submit = student.getByRole('button', { name: '提交申请', exact: true })
    await submit.waitFor()
    assert.ok(await submit.evaluate(button =>
      Math.abs(button.closest('form').getBoundingClientRect().right - button.getBoundingClientRect().right) <= 2
    ), 'achievement application button should be right-aligned')
    async function apply(name) {
      await student.getByRole('button', { name: '修改信息', exact: true }).click()
      await student.getByPlaceholder('请输入姓名').fill(name)
      await student.locator('.reason-item .n-base-selection').click()
      await student.getByText('信息填写错误', { exact: true }).click()
      await student.getByRole('button', { name: '提交审核', exact: true }).click()
      await student.getByText('待审核', { exact: true }).waitFor()
    }
    await apply('审核前名称')
    await api(admin, 'admin/users/' + profile.id, 'PUT', {
      name: '管理员已更新', email: 'new@example.org', role: 'STUDENT', state: 'active', extra: { classId: '1' },
    })
    await api(student, 'auth/login', 'POST', { username, password })
    await admin.goto(origin + '/admin/user/changes')
    await admin.getByText('姓名：审核前名称', { exact: true }).waitFor()
    await admin.getByRole('button', { name: '通过', exact: true }).click()
    await admin.getByText(/账号资料在提交后已变更/).waitFor()
    await student.goto(settings)
    await student.getByRole('button', { name: '撤回申请', exact: true }).click()
    await student.getByRole('button', { name: '确认', exact: true }).click()
    await student.getByText('已撤回', { exact: true }).waitFor()
    await apply('重新申请名称')
    await admin.reload()
    await admin.getByText('姓名：重新申请名称', { exact: true }).waitFor()
    await admin.getByRole('button', { name: '通过', exact: true }).click()
    await admin.getByText('审核已完成', { exact: true }).waitFor()
    await student.goto(settings)
    await student.getByText('已通过', { exact: true }).waitFor()
    await student.locator('.info-view').getByText('重新申请名称', { exact: true }).waitFor()
    await student.getByText('new@example.org', { exact: true }).waitFor()
    console.log('PASS: profile change conflict, self withdrawal, retry and approval')
  } finally {
    await browser.close()
  }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
