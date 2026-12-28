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
    guest.setDefaultTimeout(10000)
    async function save(path, method, data) {
      const res = await root.request.fetch(origin + '/api/' + path, {
        method, data, headers: { 'X-OJ-Request': '1' },
      })
      assert.equal(res.status(), 200, await res.text())
      return res.json()
    }
    await save('auth/login', 'POST', { username: 'admin', password: 'test-only-123' })
    const fixtures = [
      { kind: 'announcement', title: '公开机房公告', published: true },
      { kind: 'announcement', title: '将来机房公告', published: true, starts: Math.floor(Date.now() / 1000) + 3600 },
      { kind: 'announcement', title: '社团活动公告', published: true },
      { kind: 'announcement', title: '训练周公告', published: true },
    ]
    const articles = []
    for (const fixture of fixtures) articles.push(await save('posts', 'POST', { ...fixture, body: '测试正文' }))
    const discussion = await save('posts', 'POST', {
      kind: 'discuss', title: '公开贡献验收', body: '贡献榜验收讨论', published: true,
    })
    await save('posts/' + discussion.id + '/vote', 'POST', { direction: 1 })
    await save('admin/classes', 'PUT', [
      { id: '101', name: '软件01', collegeId: '11', college: '信息学院', grade: '2025' },
      { id: '102', name: '软件01', collegeId: '12', college: '理学院', grade: '2024' },
    ])

    await guest.goto(origin + '/')
    await guest.getByRole('link', { name: '公开机房公告' }).waitFor()
    const announcementCard = guest.locator('.board-card').filter({
      has: guest.getByRole('link', { name: '公开机房公告' }),
    })
    await announcementCard.getByRole('button', { name: /View all/ }).first().click()
    await guest.waitForURL('**/announcements')
    await guest.getByRole('link', { name: '社团活动公告' }).waitFor()
    await guest.getByPlaceholder('搜索公告标题或作者').fill('机房')
    const posts = guest.waitForResponse((res) => res.url().includes('/api/posts?') && res.url().includes('&q='))
    await guest.getByRole('button', { name: '搜索', exact: true }).click()
    await posts
    await guest.getByRole('link', { name: '公开机房公告' }).waitFor()
    assert.equal(await guest.getByRole('link', { name: '社团活动公告' }).count(), 0)
    assert.equal(await guest.getByRole('link', { name: '将来机房公告' }).count(), 0)
    await guest.getByRole('link', { name: '公开机房公告' }).click()
    await guest.getByText('测试正文', { exact: true }).waitFor()
    await guest.getByRole('button', { name: '返回列表' }).click()
    await guest.waitForURL('**/announcements')
    const future = guest.waitForResponse((res) => res.url().endsWith('/api/posts/' + articles[1].id))
    await guest.goto(origin + '/announcements/' + articles[1].id)
    const blocked = await future
    assert.equal(blocked.status(), 404, await blocked.text())
    await guest.getByText(/内容不存在或暂未开放/).waitFor()
    await guest.goto(origin + '/news')
    await guest.waitForURL('**/announcements')
    await guest.getByRole('link', { name: '训练周公告' }).waitFor()

    await guest.goto(origin + '/')
    for (const [title, by, column] of [
      ['Top 评分', 'score', '评分'],
      ['Top 贡献', 'contribution', '贡献值'],
    ]) {
      const card = guest.locator('.board-card').filter({ hasText: title })
      await card.getByRole('button', { name: /View all/ }).click()
      await guest.waitForURL('**/rank?by=' + by)
      await guest.getByRole('columnheader', { name: column, exact: true }).waitFor()
      if (by === 'contribution') {
        await guest.getByText('admin', { exact: true }).waitFor()
        await guest.getByPlaceholder('姓名或学号').fill('admin')
        await guest.getByRole('button', { name: '搜索', exact: true }).click()
        await guest.waitForURL('**/rank?by=contribution&q=admin')
        await guest.reload()
        await guest.getByText('admin', { exact: true }).waitFor()
      }
      await guest.goto(origin + '/')
    }

    const catalog = guest.waitForResponse((res) => res.url().includes('/api/classes'))
    await guest.goto(origin + '/rank')
    await catalog
    await guest.getByRole('columnheader', { name: 'SID' }).waitFor()
    const selects = guest.locator('.filter-bar .n-base-selection')
    await selects.nth(0).click()
    await guest.getByText('信息学院', { exact: true }).click()
    await selects.nth(1).click()
    await guest.getByText('2025', { exact: true }).click()
    await selects.nth(2).click()
    await guest.getByText('软件01', { exact: true }).click()
    const response = guest.waitForResponse((res) => res.url().includes('/api/rank?') && res.url().includes('classId=101'))
    await guest.getByRole('button', { name: '搜索', exact: true }).click()
    assert.equal((await response).status(), 200)
    assert.match(guest.url(), /collegeId=11&grade=2025&classId=101/)
    await guest.reload()
    await selects.nth(2).getByText('软件01', { exact: true }).waitFor()

    for (let i = 1; i <= 3; i++) {
      await save('posts', 'POST', { kind: 'announcement', title: '分页草稿 ' + i, body: '分页验收正文' })
    }
    await root.goto(origin + '/admin/content/announcement')
    await root.locator('.n-pagination-item').getByText('2', { exact: true }).click()
    await root.getByRole('row').filter({ hasText: '公开机房公告' }).waitFor()
    assert.equal(await root.getByText('分页草稿 3', { exact: true }).count(), 0)
    await root.locator('.n-pagination-item').getByText('1', { exact: true }).click()
    await root.getByRole('row').filter({ hasText: '分页草稿 3' }).waitFor()
    await root.getByRole('button', { name: '新建公告' }).click()
    await root.getByPlaceholder('请输入标题', { exact: true }).fill('发布流程验收')
    await root.locator('.n-modal .v-md-editor textarea').fill('公告草稿正文')
    await root.getByRole('button', { name: '保存', exact: true }).click()
    const announcement = root.getByRole('row').filter({ hasText: '发布流程验收' })
    await announcement.getByText('未公开', { exact: true }).waitFor()
    await guest.goto(origin + '/announcements')
    await guest.getByRole('link', { name: '公开机房公告', exact: true }).waitFor()
    const link = guest.getByRole('link', { name: '发布流程验收', exact: true })
    assert.equal(await link.count(), 0)
    await announcement.getByRole('button', { name: '发布', exact: true }).click()
    await announcement.getByText('生效中', { exact: true }).waitFor()
    await guest.reload()
    await link.click()
    await guest.getByText('公告草稿正文', { exact: true }).waitFor()
    const article = guest.url()
    await announcement.getByRole('button', { name: '下线', exact: true }).click()
    await announcement.getByText('未公开', { exact: true }).waitFor()
    await guest.goto(article)
    await guest.getByText(/内容不存在或暂未开放/).waitFor()
    await root.getByPlaceholder('搜索公告标题').fill('发布流程')
    await root.getByRole('button', { name: '搜索', exact: true }).click()
    await announcement.waitFor()
    assert.equal(await root.getByText('公开机房公告', { exact: true }).count(), 0)
    console.log('PASS: public article search, stable class filters and admin publication controls')
  } finally {
    await browser.close()
  }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
