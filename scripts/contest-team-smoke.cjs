const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')

async function main() {
  const origin = 'http://127.0.0.1:8080'
  const browser = await chromium.launch({
    executablePath: process.env.OJ_BROWSER_EXE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  })
  try {
    const page = await browser.newPage()
    page.setDefaultTimeout(10000)
    const api = async (path, method, data) => {
      const res = await page.request.fetch(origin + '/api/' + path, {
        method, data, headers: { 'X-OJ-Request': '1' },
      })
      assert.equal(res.status(), 200, await res.text())
      return res.json()
    }
    await api('auth/login', 'POST', { username: 'admin', password: 'test-only-123' })
    const members = []
    for (let i = 1; i <= 5; i++) {
      members.push(await api('admin/users', 'POST', { username: 'member' + i, password: 'test-only-123' }))
    }
    const now = Math.floor(Date.now() / 1000)
    const contest = await api('admin/activities', 'POST', {
      kind: 'contest', title: '四人队伍浏览器验收', rule: 'ACM', public: false, accessMode: 'private', teamSize: 4,
      items: ['P1001'], start: now + 3600, end: now + 7200,
    })
    const path = 'admin/activities/' + contest.id
    const accounts = 'admin/contests/' + contest.id + '/accounts'
    const team = await api(accounts, 'POST', { name: '四人队', members: ['member1','member2','member3','member4'] })
    const spare = await api(accounts, 'POST', { name: '试删队', members: ['member5'] })
    await api(accounts + '/' + team.id, 'PUT', { name: '四人队改名', state: 'active', members: ['member1','member2','member3','member4'] })
    await api(accounts + '/' + spare.id, 'DELETE')
    await api(path + '/publication', 'PUT', { public: true })
    const roster = await api(path + '/accounts', 'GET')
    assert.ok(JSON.stringify(roster).includes(team.username))
    assert.ok(!JSON.stringify(roster).includes(spare.username))
    const training = await api('admin/activities', 'POST', {
      kind: 'training', title: '题单发布验收', rule: 'OI', public: true, teamSize: 1, items: ['P1001'],
    })
    const visitor = await browser.newPage()
    for (const [kind, id] of [['contest', contest.id], ['training', training.id]]) {
      await page.goto(origin + '/admin/' + kind + '/list')
      for (const [action, label, status] of [['撤下', '发布', 404], ['发布', '撤下', 200]]) {
        await page.getByRole('button', { name: action, exact: true }).click()
        await page.getByRole('button', { name: /^(确认|确定|OK)$/ }).click()
        await page.getByRole('button', { name: label, exact: true }).waitFor()
        const result = await visitor.request.get(origin + '/api/activities/' + id)
        assert.equal(result.status(), status, await result.text())
      }
    }
    console.log('PASS: four-person roster, contest account removal, and contest and training publication')
  } finally {
    await browser.close()
  }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
