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
    for (const page of [admin, student]) page.setDefaultTimeout(12000)
    async function send(page, path, data) {
      const response = await page.request.post(origin + '/api/' + path, {
        data, headers: { 'X-OJ-Request': '1' },
      })
      assert.equal(response.status(), 200, await response.text())
      return response.json()
    }
    const password = 'test-only-123'
    await send(admin, 'auth/login', { username: 'admin', password })
    await send(admin, 'admin/users', { username: 'file-student', password })
    await send(student, 'auth/login', { username: 'file-student', password })
    await student.goto(origin + '/problem/P1001')
    await student.getByRole('button', { name: '提交代码', exact: true }).click()
    const picker = student.locator('.upload-area input[type=file]')
    await picker.setInputFiles({ name: 'solution.cpp', mimeType: 'text/plain', buffer: Buffer.from([0xff]) })
    await student.getByText('请使用 UTF-8 编码的源码文件', { exact: true }).waitFor()
    const code = '// upload-confirmed\nint main() { return 0; }'
    await picker.setInputFiles({ name: 'solution.cpp', mimeType: 'text/plain', buffer: Buffer.from(code) })
    await student.locator('.cm-content').getByText('// upload-confirmed', { exact: true }).waitFor()
    const submitted = student.waitForResponse((response) =>
      response.url().endsWith('/api/submissions') && response.request().method() === 'POST',
    )
    await student.getByRole('button', { name: 'Submit', exact: true }).click()
    const response = await submitted
    assert.equal(response.status(), 200, await response.text())
    assert.equal(response.request().postDataJSON().code, code)
    const { id } = await response.json()
    await student.waitForURL(/\/status\?(?:.*&)?user=file-student(?:&|$)/)
    await student.getByRole('link', { name: String(id), exact: true }).waitFor()

    await admin.goto(origin + '/admin/problem/rejudge')
    await admin.getByRole('button', { name: '添加重判' }).click()
    const modal = admin.locator('.n-modal').last()
    await modal.locator('.n-base-selection').click()
    await admin.getByText('单条提交', { exact: true }).click()
    await modal.getByPlaceholder('请输入提交编号').fill(String(id))
    await modal.getByRole('button', { name: '确认', exact: true }).click()
    await admin.getByRole('button', { name: /[0-9]+ 条变化/ }).click()
    await admin.getByText('file-student', { exact: true }).waitFor()
    assert.equal((await student.request.get(origin + '/api/admin/rejudge/1?all=1&paged=1')).status(), 403)
    const onlyChanges = admin.waitForResponse((res) => res.url().includes('/api/admin/rejudge/1?all=0&'))
    await admin.getByText('判决有变化', { exact: true }).click()
    const filtered = await onlyChanges
    assert.equal(filtered.status(), 200, await filtered.text())
    assert.ok((await filtered.json()).rows.every((row) => row.changed && !row.superseded))
    console.log('PASS: source import submits code and rejudge details show queued results')
  } finally {
    await browser.close()
  }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
