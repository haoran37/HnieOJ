// Run after a production build. All requests, including email and session APIs, stay local.
const assert = require('node:assert/strict')
const path = require('node:path')
const { chromium } = require('playwright-core')

async function main() {
  const dist = path.resolve(process.argv[2] || 'dist')
  const browser = await chromium.launch({
    executablePath: process.env.OJ_BROWSER_EXE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless: true,
  })
  try {
    const context = await browser.newContext()
    context.setDefaultTimeout(6000)
    const origin = 'https://auth.test'
    const config = { registration: 'closed', accountEmailEnabled: true, languages: [] }
    let me = {}
    const posted = []
    const errors = []
    context.on('page', (page) => page.on('pageerror', (e) => errors.push(e.message)))
    await context.route('**/*', (route) => {
      const request = route.request()
      const url = new URL(request.url())
      if (url.origin !== origin) return route.abort()
      const endpoint = url.pathname
      if (!endpoint.startsWith('/api/')) {
        const file = endpoint.startsWith('/assets/') ? endpoint.slice(1) : 'index.html'
        return route.fulfill({ path: path.join(dist, file) })
      }
      const respond = (json, status = 200) => route.fulfill({ status, json })
      if (endpoint === '/api/config') return respond(config)
      if (endpoint === '/api/me') return respond(me)
      if (endpoint === '/api/classes') {
        const options = {
          colleges: [{ id: 'a', name: '甲学院' }, { id: 'b', name: '乙学院' }],
          grades: ['2026'],
          classes: [{ id: 'c', name: '一班' }],
        }
        return respond(options[url.searchParams.get('view')])
      }
      if (endpoint.endsWith('/stream')) return route.fulfill({ contentType: 'text/event-stream', body: '' })
      if (endpoint.endsWith('/required')) return respond([])
      if (request.method() === 'POST') {
        const body = request.postDataJSON()
        posted.push([endpoint, body])
        if (endpoint.endsWith('/register/code') && !body.email.endsWith('@school.test'))
          return respond({ error: '邮箱后缀不符合要求' }, 400)
        if (endpoint.endsWith('/register')) {
          if (body.code === '000000') return respond({ error: '验证码已过期' }, 400)
          return respond({ state: config.registration === 'review' ? 'pending' : 'active' })
        }
        if (endpoint.endsWith('/login')) {
          if (body.username !== 'admin') return respond({ error: '维护期间禁止登录' }, 503)
          me = { id: 1, role: 'ADMIN', username: 'admin' }
          return respond(me)
        }
      }
      return respond({})
    })
    const page = await context.newPage()
    const open = async (route) => {
      await page.goto(origin + route)
      await page.locator('.auth-card').waitFor()
    }
    const fill = (placeholder, value) => page.getByPlaceholder(placeholder, { exact: true }).fill(value)
    const button = (name) => page.getByRole('button', { name, exact: true })
    const choose = async (index, label) => {
      await page.locator('.n-select').nth(index).click()
      await page.locator('.n-base-select-option').getByText(label, { exact: true }).click()
    }
    const checkWidth = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await open('/login')
    assert.equal(await page.locator('.links').count(), 0)
    if (process.env.OJ_AUTH_SCREENSHOTS) await page.screenshot({ path: path.join(process.env.OJ_AUTH_SCREENSHOTS, 'login.png') })
    await open('/reset-password')
    assert.equal(await page.locator('input').count(), 0)
    await open('/register')
    assert.equal(await page.locator('input').count(), 0)
    await page.setViewportSize({ width: 360, height: 780 })
    for (const review of [false, true]) {
      config.registration = review ? 'review' : 'open'
      config.registrationEmailRequired = review
      await open('/register')
      await fill('3–32 位字母、数字或 _ . -', 'student')
      await fill('姓名或昵称', '小明')
      await choose(0, '甲学院')
      await choose(1, '2026')
      await choose(2, '一班')
      await choose(0, '乙学院')
      await page.getByText('选择年级').waitFor()
      await page.getByText('选择班级').waitFor()
      await choose(1, '2026')
      await choose(2, '一班')
      await fill('至少 8 位', 'test-only-123')
      const submit = button(review ? '提交注册申请' : '提交注册')
      if (review) {
        await fill('输入邮箱地址', 'test@example.org')
        await button('发送验证码').click()
        await page.getByText('邮箱后缀不符合要求').waitFor()
        await fill('输入邮箱地址', 'test@school.test')
        await button('发送验证码').click()
        await page.getByText(/秒后重发/).waitFor()
        await fill('输入验证码', '000000')
        await submit.click()
        await page.getByText('验证码已过期').waitFor()
        await fill('输入验证码', '123456')
      }
      await checkWidth()
      await submit.click()
      await page.waitForURL(origin + '/login')
      const [endpoint, data] = posted.at(-1)
      assert.equal(endpoint, '/api/auth/register')
      assert.deepEqual(data.extra, { collegeId: 'b', grade: '2026', classId: 'c' })
      assert.equal(data.code, review ? '123456' : undefined)
      assert.equal(data.email, review ? 'test@school.test' : '')
      await page.getByText(review ? '已提交注册申请，请等待审核' : '注册成功，请登录').waitFor()
    }
    config.passwordResetEnabled = true
    config.accountEmailEnabled = false
    await open('/login')
    await page.getByText('忘记密码').click()
    await fill('请输入登录账号', 'student')
    await fill('请输入已验证邮箱', 'test@school.test')
    await button('发送验证码').click()
    await fill('请输入邮件验证码', '123456')
    await fill('至少 8 位', 'test-only-456')
    await fill('再次输入新密码', 'test-only-456')
    await button('更新密码').click()
    await page.waitForURL(origin + '/login')
    assert.equal(posted.at(-1)[0], '/api/auth/password-reset/confirm')
    me = { id: 2, role: 'TEACHER', username: 'teacher' }
    const other = await context.newPage()
    for (const tab of [page, other]) {
      await tab.goto(origin + '/403')
      await tab.locator('.n-result').waitFor()
    }
    config.maintenanceMode = true
    me = {}
    for (const tab of [page, other]) {
      await tab.evaluate(() => window.dispatchEvent(new Event('focus')))
      await tab.waitForURL(origin + '/login')
      await tab.getByText('系统维护中，仅管理员可登录', { exact: true }).waitFor()
      assert.equal(await tab.locator('.links').count(), 0)
    }
    await checkWidth()
    await fill('输入用户名', 'student')
    await fill('输入密码', 'test-only-123')
    await button('登录').click()
    await page.getByText('维护期间禁止登录').waitFor()
    await open('/login?redirect=/403')
    await fill('输入用户名', 'admin')
    await fill('输入密码', 'test-only-123')
    await button('登录').click()
    await page.waitForURL(origin + '/403')
    await page.locator('.maintenance-banner').waitFor()
    assert.deepEqual(errors, [])
    console.log('auth UI smoke passed')
  } finally {
    await browser.close()
  }
}

main().catch((e) => { console.error(e); process.exitCode = 1 })
