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
    const teacherAssistant = await browser.newPage()
    const password = 'test-only-123'
    const login = async (page, username) => {
      await page.goto(origin + '/login')
      await page.getByPlaceholder('输入用户名').fill(username)
      await page.getByPlaceholder('输入密码').fill(password)
      await page.locator('form button[type=submit]').click()
      await page.waitForURL(origin + '/')
    }
    assert.equal((await (await admin.request.get(origin + '/api/stats')).json()).users, 1)
    await login(admin, 'admin')
    const post = async (path, method, data) => {
      const response = await admin.request.fetch(origin + '/api/' + path, {
        data, method, headers: { 'X-OJ-Request': '1' },
      })
      assert.equal(response.status(), 200, await response.text())
      return response.json()
    }
    const { id } = await post('admin/users', 'POST', { username: 'assistant-test', password })
    await post('admin/permissions', 'PUT', { ids: [id], role: 'TA' })
    await login(teacherAssistant, 'assistant-test')
    await teacherAssistant.goto(origin + '/admin')
    await teacherAssistant.waitForURL('**/admin/problem/rejudge')
    assert.equal(await teacherAssistant.getByRole('link', { name: '公告管理' }).count(), 0)
    await teacherAssistant.goto(origin + '/admin/problem/add')
    await teacherAssistant.waitForURL('**/403')
    await teacherAssistant.goto(origin + '/user/' + id + '/setting')
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAIAAADYYG7QAAAAQklEQVR4nO3OQQ0AIAwAsRnCGuoQiAuOR5MK6Kx9vjL5QEhISKgeCAkJCdUDISEhoXogJCQkVA+EhISE6oGQkNBjF+Xjx6amXHY+AAAAAElFTkSuQmCC', 'base64')
    await teacherAssistant.locator('input[accept="image/jpeg,image/png"]').setInputFiles({
      name: 'browser-fixture.png', mimeType: 'image/png', buffer: png,
    })
    await teacherAssistant.getByRole('button', { name: '移除头像' }).waitFor()
    await admin.goto(origin + '/user/' + id)
    await admin.locator('img[src*="/avatar?v="]').first().waitFor()
    const ann = await post('posts', 'POST', { kind: 'announcement', title: '附件验收', body: '测试正文', published: false })
    await admin.goto(origin + '/admin/content/announcement')
    await admin.getByRole('row', { name: /附件验收/ }).getByRole('button', { name: '编辑公告' }).click()
    await admin.locator('input[accept=".pdf,.png,.jpg,.jpeg,.webp"]').setInputFiles({
      name: 'fixture.png', mimeType: 'image/png', buffer: png,
    })
    await admin.getByRole('link', { name: 'fixture.png' }).waitFor()
    assert.equal((await teacherAssistant.request.get(origin + '/api/posts/' + ann.id + '/attachments')).status(), 404)
    await post('posts/' + ann.id, 'PUT', { title: '附件验收', body: '测试正文', published: true })
    await teacherAssistant.goto(origin + '/announcements/' + ann.id)
    await teacherAssistant.getByRole('link', { name: 'fixture.png' }).waitFor()
    await admin.goto(origin + '/admin/problem/list')
    await admin.locator('tr').filter({ hasText: /P1001/ }).first().waitFor()
    await admin.locator('.header-row').getByRole('button', { name: '导出', exact: true }).click()
    const picker = admin.locator('.n-modal').last()
    await picker.locator('tr').filter({ hasText: /P1001/ }).locator('.n-checkbox').click()
    const exported = admin.waitForEvent('download')
    await picker.getByRole('button', { name: '导出 ZIP（含图片和测试数据）' }).click()
    const file = await exported
    assert.equal(file.suggestedFilename(), 'P1001.zip')
    assert.equal(await file.failure(), null)
    console.log('PASS: role routing, avatar upload, attachment publication and ZIP export')
  } finally {
    await browser.close()
  }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
