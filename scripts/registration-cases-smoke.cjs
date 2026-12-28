const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')

async function main() {
  const origin = 'http://127.0.0.1:8080'
  const browser = await chromium.launch({
    executablePath: process.env.OJ_BROWSER_EXE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  })
  try {
    const admin = await browser.newPage()
    const applicant = await browser.newPage()
    admin.setDefaultTimeout(10000)
    applicant.setDefaultTimeout(10000)
    const password = 'test-only-123'
    async function api(page, path, method, data, status = 200) {
      const res = await page.request.fetch(origin + '/api/' + path, {
        method, data, headers: { 'X-OJ-Request': '1' },
      })
      assert.equal(res.status(), status, await res.text())
      return res.json()
    }
    await api(admin, 'auth/login', 'POST', { username: 'admin', password })
    await api(admin, 'admin/classes', 'PUT', [
      { id: '1', name: '软件01', collegeId: '1', college: '信息学院', grade: '2025' },
    ])
    await api(admin, 'admin/config', 'PUT', { registration: 'review' })
    for (const username of ['approval-user', 'rejection-user']) {
      await api(applicant, 'auth/register', 'POST', {
        username, name: username, email: username + '@example.org', password,
        extra: { classId: '1', collegeId: '1', grade: '2025', qq: '123456' },
      })
    }
    await admin.goto(origin + '/admin/user/registration')
    const row = (username) => admin.getByRole('row').filter({ hasText: username })
    await row('approval-user').getByRole('button', { name: '通过', exact: true }).click()
    await row('approval-user').waitFor({ state: 'detached' })
    await row('rejection-user').getByRole('button', { name: '打回', exact: true }).click()
    await admin.getByPlaceholder('请输入打回原因。申请人登录时可查看').fill('请核对申请的行政班级')
    await admin.getByRole('button', { name: '确定打回' }).click()
    await row('rejection-user').waitFor({ state: 'detached' })
    await admin.locator('.filters .n-base-selection').click()
    await admin.getByText('已打回', { exact: true }).click()
    await admin.getByPlaceholder('账号、姓名、邮箱或班级').fill('REJECTION-USER')
    await admin.getByRole('button', { name: '查询' }).click()
    await row('rejection-user').getByText('请核对申请的行政班级').waitFor()
    assert.equal(await row('rejection-user').locator('.n-checkbox--disabled').count(), 1)
    await applicant.goto(origin + '/login')
    await applicant.getByPlaceholder('输入用户名').fill('rejection-user')
    await applicant.getByPlaceholder('输入密码').fill(password)
    await applicant.locator('form button[type=submit]').click()
    await applicant.getByText(/注册申请未通过：请核对申请的行政班级/).waitFor()
    await api(applicant, 'auth/login', 'POST', { username: 'approval-user', password })
    await api(applicant, 'admin/problems/P1001/testdata?case=1', 'GET', undefined, 403)

    await admin.goto(origin + '/admin/problem/edit/P1001')
    const all = admin.waitForEvent('download')
    await admin.getByRole('link', { name: '下载已保存的测试数据' }).click()
    assert.equal((await all).suggestedFilename(), 'P1001.zip')
    const single = admin.waitForEvent('download')
    await admin.getByRole('link', { name: '下载单组' }).first().click()
    assert.equal((await single).suggestedFilename(), 'P1001-testdata-1.zip')
    const section = admin.locator('.test-cases-section')
    assert.equal(await section.locator('textarea').count(), 0)
    const pair = name => ['in', 'out'].map(ext => ({
      name: name + '.' + ext, mimeType: 'text/plain', buffer: Buffer.from('hidden-' + ext),
    }))
    const files = section.locator('input[type=file]')
    await files.setInputFiles([...pair('four'), ...pair('five')])
    await section.getByText('four.in', { exact: false }).waitFor()
    await section.locator('.row').filter({ hasText: 'five.in' }).getByText('删除').click()
    const chooser = admin.waitForEvent('filechooser')
    await section.getByText('替换').first().click()
    await (await chooser).setFiles(pair('replacement'))
    await section.getByText('replacement.in', { exact: false }).waitFor()
    const save = admin.waitForResponse(r => r.request().method() === 'PUT' && r.url().endsWith('/admin/problems/P1001'))
    await admin.getByText('保存修改', { exact: true }).first().click()
    assert.equal((await save).status(), 200)
    const detail = await api(admin, 'admin/problems/P1001', 'GET')
    assert.equal(detail.tests, undefined)
    assert.deepEqual(detail.testData.pairs.map(p => p.name), ['replacement', '2', '3', 'four'])
    assert(!JSON.stringify(detail).includes('hidden-in'))
    console.log('PASS: registration review, private rejection feedback and scoped test data downloads')
  } finally {
    await browser.close()
  }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
