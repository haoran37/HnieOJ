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
    const outsider = await browser.newPage()
    for (const page of [admin, student, outsider]) page.setDefaultTimeout(10000)
    async function api(page, path, method = 'GET', data, status = 200) {
      const response = await page.request.fetch(origin + '/api/' + path, {
        method, data, headers: { 'X-OJ-Request': '1' },
      })
      assert.equal(response.status(), status, await response.text())
      return response.json()
    }
    const password = 'test-only-123'
    await api(admin, 'auth/login', 'POST', { username: 'admin', password })
    await api(admin, 'admin/users', 'POST', { username: 'participant', password })
    const teacher = await api(admin, 'admin/users', 'POST', { username: 'teaching', password })
    await api(admin, 'admin/permissions', 'PUT', { ids: [teacher.id], role: 'TEACHER' })
    await api(student, 'auth/login', 'POST', { username: 'participant', password })
    const add = (problem, title) => api(admin, 'posts', 'POST', {
      kind: 'discuss', title, problem, body: '题目讨论正文', published: true,
    })
    const topic = await add('P1001', '浏览器验收讨论')
    const related = await add('P1001', '同题讨论')
    await add('P1002', '其他题目的讨论')
    const path = '/discuss/' + topic.id
    await outsider.goto(origin + path)
    await outsider.getByRole('heading', { name: '浏览器验收讨论' }).waitFor()
    await outsider.getByRole('link', { name: '同题讨论' }).waitFor()
    assert.equal(await outsider.getByRole('link', { name: '其他题目的讨论' }).count(), 0)
    await api(outsider, 'auth/login', 'POST', { username: 'teaching', password })
    await outsider.reload()
    await outsider.getByRole('heading', { name: '浏览器验收讨论' }).waitFor()
    assert.equal(await outsider.getByRole('button', { name: '删除帖子' }).count(), 0)

    await student.goto(origin + path)
    const textarea = student.locator('.editor-section textarea')
    await textarea.fill('浏览器提交回答')
    await student.getByRole('button', { name: '发布回答' }).click()
    await student.locator('.answers-list').getByText('浏览器提交回答', { exact: true }).waitFor()
    await student.getByRole('button', { name: '添加评论' }).click()
    const comment = student.getByPlaceholder('使用评论询问更多细节...')
    await comment.fill('浏览器提交评论')
    const failOnce = (route) => route.fulfill({
      status: 429, contentType: 'application/json', body: JSON.stringify({ error: '模拟短暂限流' }),
    })
    await student.route('**/api/posts', failOnce, { times: 1 })
    await student.getByRole('button', { name: '提交评论' }).click()
    await student.getByText('模拟短暂限流', { exact: true }).waitFor()
    assert.equal(await comment.inputValue(), '浏览器提交评论')
    await student.getByRole('button', { name: '提交评论' }).click()
    await student.getByText('浏览器提交评论', { exact: true }).waitFor()
    await student.reload()
    await student.getByRole('button', { name: '查看 1 条评论' }).click()
    await student.getByText('浏览器提交评论', { exact: true }).waitFor()

    await admin.goto(origin + '/admin/discuss/list')
    const row = admin.getByRole('row').filter({ hasText: '同题讨论' })
    await row.getByRole('button', { name: '编辑' }).click()
    await admin.getByPlaceholder('请输入公开题号').fill('P1002')
    await admin.getByRole('button', { name: '保存', exact: true }).click()
    await admin.getByText('修改已保存', { exact: true }).waitFor()
    const moved = await api(admin, 'posts/' + related.id)
    assert.equal(moved.problem, 'P1002')
    await student.goto(origin + '/discuss/add?problemId=P1001')
    await student.getByRole('link', { name: /A \+ B Problem/ }).waitFor()
    await student.getByPlaceholder('用一句话概括问题或想分享的思路').fill('关联题目发帖验收')
    await student.locator('.main-form-card textarea').fill('代码块和题目关联')
    await student.getByRole('button', { name: '发布', exact: true }).click()
    await student.getByRole('heading', { name: '关联题目发帖验收' }).waitFor()
    await student.getByRole('link', { name: 'P1001', exact: true }).waitFor()

    for (let i = 0; i < 8; i++) await add('P1002', '翻页测试 ' + i)
    await student.goto(origin + '/discuss')
    const board = student.locator('.board')
    const list = board.locator('.oj-paginated-body')
    await list.getByText('翻页测试 7', { exact: true }).waitFor()
    const height = (await list.boundingBox()).height
    await board.locator('.n-pagination-item').getByText('2', { exact: true }).click()
    await list.getByText('浏览器验收讨论', { exact: true }).waitFor()
    assert.equal((await list.boundingBox()).height, height)
    await board.getByPlaceholder('搜索标题、题号或账号').fill('关联题目发帖验收')
    await list.getByText('关联题目发帖验收', { exact: true }).waitFor()
    assert.equal(await list.locator('article').count(), 1)
    assert.ok((await list.boundingBox()).height < height)
    assert.equal(new URL(student.url()).searchParams.has('page'), false)
    await student.setViewportSize({ width: 390, height: 844 })
    await student.reload()
    await list.getByText('关联题目发帖验收', { exact: true }).waitFor()
    assert.equal(await student.evaluate(() => document.documentElement.scrollWidth), 390)
    console.log('PASS: public related discussions, role-aware controls, comments and moderation')
  } finally {
    await browser.close()
  }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
