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
    await page.goto(origin + '/admin/user/organization')
    const click = (text) => page.getByText(text, { exact: true }).last().click()
    const modal = page.locator('.n-modal').last()
    const fillAndSave = async (placeholder, value) => {
      await modal.getByPlaceholder(placeholder).fill(value)
      assert.equal(await modal.getByText(/编号/).count(), 0)
      await modal.getByRole('button', { name: '保存' }).click()
      await page.locator('.n-modal').waitFor({ state: 'hidden' })
    }
    await click('创建第一个学院')
    await fillAndSave('例如：计算机学院', '计算机学院')
    await page.locator('.scope-title').getByText('计算机学院').waitFor()
    await click('新建年级')
    await fillAndSave('例如：2024', '2026')
    await page.locator('.grade-bar [aria-pressed=true]').filter({ hasText: '2026' }).waitFor()
    await click('新建班级')
    await fillAndSave('例如：软工2401', '软件工程一班')
    await page.getByText('软件工程一班', { exact: true }).waitFor()
    const [before] = await api('classes')
    assert.match(before.id, /^[1-9]\d*$/)
    assert.match(before.collegeId, /^[1-9]\d*$/)
    await click('编辑')
    await fillAndSave('例如：软工2401', '软件工程二班')
    await page.getByText('软件工程二班', { exact: true }).waitFor()
    const [after] = await api('classes')
    assert.deepEqual(after, { ...before, name: '软件工程二班' })
    await click('管理年级')
    await click('重命名年级')
    await fillAndSave('例如：2024', '2027')
    await page.locator('.grade-bar [aria-pressed=true]').filter({ hasText: '2027' }).waitFor()
    await page.getByPlaceholder('搜索班级、学院或年级').fill('无匹配')
    await click('清空搜索')
    await page.getByText('软件工程二班', { exact: true }).waitFor()
    console.log('PASS: organization creation, generated IDs, rename, search and grade scope')
  } finally {
    await browser.close()
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1 })
