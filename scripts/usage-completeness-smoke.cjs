/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')

async function main() {
  const origin = 'http://127.0.0.1:8080'
  const password = 'test-only-123'
  const browser = await chromium.launch({
    executablePath: process.env.OJ_BROWSER_EXE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  })
  try {
    const admin = await browser.newPage({ viewport: { width: 1440, height: 960 } })
    const student = await browser.newPage({ viewport: { width: 1440, height: 960 } })
    admin.setDefaultTimeout(15000)
    student.setDefaultTimeout(15000)
    const api = async (page, path, method, data, status = 200) => {
      const response = await page.request.fetch(origin + '/api/' + path, {
        method, data, headers: { 'X-OJ-Request': '1' },
      })
      assert.equal(response.status(), status, await response.text())
      return response.json()
    }

    await api(admin, 'auth/login', 'POST', { username: 'admin', password })
    const member = await api(admin, 'admin/users', 'POST', { username: 'usage-student', password })
    await api(student, 'auth/login', 'POST', { username: 'usage-student', password })

    // Pinned announcements must survive editing through the real admin forms.
    await admin.goto(origin + '/admin/content/announcement')
    await admin.getByRole('button', { name: '新建公告' }).click()
    let modal = admin.locator('.n-modal').last()
    await modal.getByPlaceholder('请输入标题').fill('置顶公告验收')
    await modal.locator('.v-md-editor textarea').fill('公告正文验收')
    for (const label of ['公开发布', '置顶展示']) {
      await modal.locator('.n-form-item').filter({ hasText: label }).locator('.n-switch').click()
    }
    await modal.getByRole('button', { name: '保存', exact: true }).click()
    let row = admin.getByRole('row').filter({ hasText: '置顶公告验收' })
    await row.waitFor()
    let found = await api(admin, 'posts?kind=announcement&manage=1&paged=1&q=' + encodeURIComponent('置顶公告验收'), 'GET')
    const announcement = found.rows.find((item) => item.title === '置顶公告验收')
    assert.ok(announcement?.published && announcement?.pinned)
    await row.getByRole('button', { name: '编辑公告' }).click()
    modal = admin.locator('.n-modal').last()
    assert.ok(await modal.locator('.n-form-item').filter({ hasText: '置顶展示' }).locator('.n-switch').evaluate((el) => el.classList.contains('n-switch--active')))
    await modal.getByPlaceholder('请输入标题').fill('置顶公告验收（更新）')
    await modal.getByRole('button', { name: '保存', exact: true }).click()
    await admin.getByText('置顶公告验收（更新）', { exact: true }).waitFor()
    found = await api(admin, 'posts?kind=announcement&manage=1&paged=1&q=' + encodeURIComponent('置顶公告验收'), 'GET')
    assert.equal(found.rows[0].title, '置顶公告验收（更新）')
    assert.equal(found.rows[0].pinned, true)
    await student.goto(origin + '/announcements/' + announcement.id)
    await student.getByText('置顶公告验收（更新）', { exact: true }).waitFor()
    await student.goto(origin + '/announcements')
    await student.getByText('置顶', { exact: true }).first().waitFor()
    await api(admin, 'posts/' + announcement.id, 'DELETE')
    await api(student, 'posts/' + announcement.id, 'GET', undefined, 404)

    // Sent notices show their real audience size and can be withdrawn from the admin page.
    const sent = await api(admin, 'admin/notices', 'POST', {
      title: '撤回通知验收', body: '这条通知稍后将从收件箱撤回。', roles: ['STUDENT'], category: 'SYSTEM',
    })
    assert.equal(sent.count, 1)
    await admin.goto(origin + '/admin/content/notification')
    row = admin.getByRole('row').filter({ hasText: '撤回通知验收' })
    await row.getByText('已送达 1 人', { exact: true }).waitFor()
    await row.getByRole('button', { name: '删除', exact: true }).click()
    await admin.getByRole('button', { name: '确认', exact: true }).click()
    await row.waitFor({ state: 'detached' })
    assert.equal((await api(student, 'me/notices', 'GET')).some((item) => item.title === '撤回通知验收'), false)
    assert.match(await api(admin, 'admin/audit?q=notice.delete', 'GET').then(JSON.stringify), /notice\.delete/)

    // A team entrant can withdraw before the start, then register again.
    const now = Math.floor(Date.now() / 1000)
    const contest = await api(admin, 'admin/activities', 'POST', {
      kind: 'contest', title: '报名取消验收赛', body: '赛前可取消报名', public: true, rule: 'ACM',
      start: now + 3600, end: now + 7200, teamSize: 1, items: ['P1001'], accounts: [], source: '验收',
    })
    await student.goto(origin + '/contest/' + contest.id)
    await student.getByRole('button', { name: '报名参赛', exact: true }).click()
    await student.getByRole('button', { name: '取消报名', exact: true }).click()
    await student.locator('.n-popconfirm__action button').last().click()
    await student.getByRole('button', { name: '报名参赛', exact: true }).waitFor()
    assert.equal((await api(student, 'activities/' + contest.id, 'GET')).activity.joined, false)

    // Proof is mandatory, and the applicant sees pending, rejected and reason history.
    await student.goto(origin + '/user/' + member.id + '/setting')
    await student.getByPlaceholder('请输入比赛名称').fill('缺少证明文件验收')
    await student.getByRole('button', { name: '提交申请', exact: true }).click()
    await student.getByText('请上传证明文件', { exact: true }).waitFor()
    await student.getByPlaceholder('请输入比赛名称').fill('带证明成就验收')
    await student.locator('.achievement-form input[type=file]').setInputFiles({
      name: 'proof.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n% proof\n'),
    })
    await student.getByRole('button', { name: '提交申请', exact: true }).click()
    await student.getByText('成就申请已提交', { exact: true }).waitFor()
    const requests = await api(student, 'requests?kind=award&paged=1', 'GET')
    const application = requests.rows.find((item) => item.title === '带证明成就验收')
    assert.ok(application?.file > 0 && application.state === 'pending')
    await student.getByText('待审核', { exact: true }).last().waitFor()
    await api(admin, 'admin/requests/' + application.id, 'PUT', { approve: false, reason: '请补充获奖等级' })
    await student.reload()
    await student.getByText(/带证明成就验收/).waitFor()
    await student.getByText('请补充获奖等级', { exact: false }).waitFor()
    console.log('PASS: pinned editorial CRUD, notice recall, contest cancellation and achievement proof/history')
  } finally {
    await browser.close()
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1 })
