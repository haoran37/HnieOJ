const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')

async function main() {
  const origin = 'http://127.0.0.1:8080'
  const browser = await chromium.launch({
    executablePath: process.env.OJ_BROWSER_EXE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless: true,
  })
  try {
    const root = await browser.newPage()
    const guest = await browser.newPage()
    await guest.goto(origin + '/login')
    assert.equal(await guest.getByRole('link', { name: '忘记密码' }).count(), 0)
    const logIn = async (page, who) => {
      await page.goto(origin + '/login')
      await page.getByPlaceholder('输入用户名').fill(who)
      await page.getByPlaceholder('输入密码').fill('test-only-123')
      await page.locator('form button[type=submit]').click()
      await page.waitForURL(origin + '/')
    }
    await logIn(root, 'admin')
    const save = async (pathname, method, data) => {
      const res = await root.request.fetch(origin + '/api/' + pathname, {
        data, method, headers: { 'X-OJ-Request': '1' },
      })
      assert.equal(res.status(), 200, await res.text())
      return res.json()
    }
    await save('admin/smtp', 'PUT', {
      smtpHost: 'localhost', smtpPort: 587, smtpEmail: 'noreply@example.org', smtpSecurity: 'TLS',
    })
    await save('admin/config', 'PUT', { accountEmailEnabled: true, passwordResetEnabled: true })
    const user = await save('admin/users', 'POST', {
      username: 'mail-browser', email: 'mail-browser@example.org', password: 'test-only-123',
    })
    await guest.reload()
    await guest.getByRole('link', { name: '忘记密码' }).click()
    await guest.getByPlaceholder('请输入登录账号').fill('no-such-user')
    await guest.getByPlaceholder('请输入已验证邮箱').fill('no-such-user@example.org')
    await guest.getByRole('button', { name: '发送验证码' }).click()
    await guest.getByPlaceholder('请输入邮件验证码').waitFor()
    await save('posts', 'POST', {
      kind: 'announcement', title: '需要确认的公告', body: '阅读后可关闭。', requireRead: true, published: true,
    })
    await save('admin/config', 'PUT', { welcomeEnabled: true, welcomeBody: '首次登录验收', welcomeRequired: true })
    await logIn(guest, 'mail-browser')
    await guest.getByText('需要确认的公告', { exact: true }).first().waitFor()
    await guest.getByRole('button', { name: '确认', exact: true }).click()
    await guest.getByText('首次登录验收', { exact: true }).waitFor()
    await guest.getByRole('button', { name: '确认', exact: true }).click()
    await guest.goto(origin + '/user/' + user.id + '/setting')
    await guest.getByRole('button', { name: '验证邮箱', exact: true }).click()
    await guest.locator('.n-modal').getByRole('button', { name: '完成验证' }).waitFor()
    console.log('PASS: recovery entry, generic request response and verification modal and announcement acknowledgements')
  } finally {
    await browser.close()
  }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
