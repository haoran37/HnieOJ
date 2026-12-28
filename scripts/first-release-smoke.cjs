// Run against a freshly bootstrapped local test site only.
const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')
const origin = 'http://127.0.0.1:8080'
const password = 'test-only-123'
async function run() {
  const browser = await chromium.launch({executablePath: process.env.OJ_BROWSER_EXE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'})
  try {
    const page = await browser.newPage({viewport:{width:1366,height:850}})
    page.setDefaultTimeout(12000)
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    const screenshot = async (name) => {
      if (process.env.OJ_SHOTS) await page.screenshot({path:process.env.OJ_SHOTS + '/' + name + '.png'})
    }
    const api = async (path,data) => {
      const r=await page.request.fetch(origin+'/api/'+path,{method:data?'POST':'GET',data,headers:{'X-OJ-Request':'1'}})
      assert.equal(r.status(),200,await r.text())
      return r.json()
    }
    assert.equal((await api('stats')).users,1)
    await page.goto(origin+'/login')
    await page.getByPlaceholder('输入用户名').waitFor()
    await screenshot('login')
    await api('auth/login',{username:'admin',password})
    const user=await api('admin/users',{username:'20260088',name:'测试八号',password})
    await page.goto(origin+'/')
    await page.getByPlaceholder('输入学号',{exact:true}).fill('20260088')
    await page.getByPlaceholder('输入学号',{exact:true}).press('Enter')
    await page.waitForURL(origin+'/user/'+user.id)
    await page.goto(origin+'/admin')
    await page.getByText('服务器利用率',{exact:true}).waitFor()
    for(const metric of ['CPU','内存','磁盘']) await page.getByText(metric,{exact:true}).waitFor()
    await screenshot('dashboard')
    await page.setViewportSize({width:1280,height:380})
    const brand=page.locator('.logo-wrapper')
    const before=(await brand.boundingBox()).y
    const scroll=await page.locator('.menu-scroll').evaluate(el=>{el.scrollTop=300;return el.scrollTop})
    assert.ok(scroll>0)
    assert.equal((await brand.boundingBox()).y,before)
    await page.setViewportSize({width:1366,height:850})
    await page.goto(origin+'/admin/system/config')
    const save=page.getByRole('button',{name:'保存配置'})
    await page.getByText('公开注册',{exact:true}).waitFor()
    assert.ok(await save.isDisabled())
    await page.getByText('邮箱验证码注册',{exact:true}).click()
    await page.getByText('网站设置有未保存修改').waitFor()
    await page.getByRole('button',{name:'取消修改'}).click()
    assert.ok(await save.isDisabled())
    await screenshot('config')
    await page.goto(origin+'/admin/system/status')
    await page.getByText('服务器资源',{exact:true}).waitFor()
    await screenshot('status')
    await page.goto(origin+'/admin/problem/edit/P1001')
    const files=page.locator('.test-cases-section')
    await files.getByText('1.in',{exact:false}).first().waitFor()
    assert.equal(await files.locator('textarea').count(),0)
    await files.locator('input[type=file]').setInputFiles(['in','out'].map(ext=>({name:'fresh.'+ext,mimeType:'text/plain',buffer:Buffer.from(ext==='in'?'7 11':'18')})))
    await files.getByText('fresh.in',{exact:false}).waitFor()
    await files.scrollIntoViewIfNeeded()
    await screenshot('testfiles')
    const saved=page.waitForResponse(r=>r.url().endsWith('/api/admin/problems/P1001') && r.request().method()==='PUT')
    await page.getByRole('button',{name:'保存修改'}).last().click()
    const result=await saved
    assert.equal(result.status(),200,await result.text())
    const p=await api('admin/problems/P1001')
    assert.equal(p.tests,undefined)
    assert.ok(p.testData.pairs.some(pair=>pair.name==='fresh'))
    assert.deepEqual(errors,[])
    console.log('PASS: profile, fixed sidebar, metrics, configuration, file upload and persistence')
  } finally {await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
