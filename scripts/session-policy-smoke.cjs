// Only run against an isolated, freshly bootstrapped site.
const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')
const origin = 'http://127.0.0.1:8080'

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.OJ_BROWSER_EXE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' })
  try {
    const context = await browser.newContext()
    const headers = { 'X-OJ-Request': '1' }
    const api = origin + '/api/'
    assert.equal((await (await context.request.get(api + 'stats')).json()).users, 1)
    const login = await context.request.post(api + 'auth/login', {
      headers, data: { username: 'admin', password: 'test-only-123' },
    })
    assert.equal(login.status(), 200)
    const saved = await context.request.put(api + 'admin/config', {
      headers, data: { sessionPolicy: { admin: { minutes: 1 } } },
    })
    assert.equal(saved.status(), 200)
    const tabs = await Promise.all([context.newPage(), context.newPage()])
    const buttons = tabs.map(tab => tab.getByRole('button', { name: '继续使用' }))
    let pulses = 0
    context.on('request', request => { if (request.url() === api + 'auth/activity') pulses++ })
    await Promise.all(tabs.map(tab => tab.goto(origin + '/')))
    await tabs[1].keyboard.press('Shift')
    await Promise.all(buttons.map(btn => btn.waitFor({ timeout: 42000 })))
    const before = pulses
    await buttons[1].click()
    await Promise.all(buttons.map(btn => btn.waitFor({ state: 'hidden', timeout: 5000 })))
    assert.equal(pulses, before + 1)
    await Promise.all(tabs.map(tab => tab.waitForURL(origin + '/login', { timeout: 74000 })))
    assert.equal(pulses, before + 1)
    assert.equal((await (await context.request.get(api + 'me')).json()).id, 0)
    console.log('Idle warning, shared renewal and automatic logout passed')
  } finally {
    await browser.close()
  }
}
run().catch(error => { console.error(error); process.exitCode = 1 })
