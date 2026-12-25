'use strict';
const {chromium} = require('playwright-core');
const axe = require('axe-core');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const files = {'/index.html':'text/html;charset=utf-8','/style.css':'text/css','/app.js':'text/javascript'};
(async () => {
  const server = http.createServer(async (req,res) => {
    const key = req.url === '/' ? '/index.html' : req.url;
    if (!Object.hasOwn(files,key)) {res.writeHead(404).end(); return;}
    try {res.writeHead(200,{'Content-Type':files[key]}).end(await fs.readFile(path.join(root,key)));}
    catch {res.end();}
  });
  await new Promise((resolve) => server.listen(0,'127.0.0.1',resolve));
  const base = process.env.RECEIPT_LIVE_URL || `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({executablePath:process.env.CHROME_BIN || '/usr/bin/google-chrome',args:['--no-sandbox']});
  try {
    const ctx = await browser.newContext({viewport:{width:1250,height:1080},permissions:['clipboard-read','clipboard-write'],acceptDownloads:true});
    const p=await ctx.newPage();
    const errors=[]; p.on('pageerror', e=>errors.push(e.message));
    const requests=[]; p.on('request', r=>requests.push(r.url()));
    const shot=async (page,name, options={}) => {
      if (process.env.SCREENSHOT_DIR) await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,name),...options});
    };
    const text = (id) => p.locator(id).textContent();
    const report = () => p.locator('#preview').inputValue();
    const fill = async (obj) => {for (const [k,v] of Object.entries(obj)) await p.locator(`#${k}`).fill(v);};
    await p.goto(base);
    await p.addScriptTag({content:axe.source});
    const violations = async () => p.evaluate(async () => (await axe.run()).violations.map(v => ({id:v.id,nodes:v.nodes.map(n=>n.target)})));
    assert.deepEqual(await violations(),[]);
    assert.equal(await p.locator('#copy').isDisabled(),true);
    await p.keyboard.press('Tab'); assert.equal(await p.locator(':focus').getAttribute('class'),'skip');
    await p.keyboard.press('Enter'); assert.equal(await p.locator(':focus').getAttribute('id'),'workspace');
    await p.getByRole('button',{name:'Load example'}).click();
    assert.equal(await text('#outcome'),'Before differs · after matches');
    assert.equal(await text('#before-detail'),'Line 1, character 12');
    assert.equal(await text('#after-status'),'Matches');
    await p.evaluate(() => window.scrollTo(0,0));
    await shot(p,'regression-receipt-desktop.png',{fullPage:true});
    await p.locator('#receipt').screenshot(process.env.SCREENSHOT_DIR ? {path:path.join(process.env.SCREENSHOT_DIR,'regression-receipt-result.png')} : {});
    assert.deepEqual(await violations(),[]);
    await p.locator('#copy').click();
    assert.equal(await p.evaluate(() => navigator.clipboard.readText()),await report());
    const [d] = await Promise.all([p.waitForEvent('download'),p.locator('#download').click()]);
    assert.equal(d.suggestedFilename(),'regression-receipt.md');
    assert.equal(await fs.readFile(await d.path(),'utf8'),await report());
    await fill({expected:'same\n',before:'same\r\n',after:'same'});
    assert.equal(await text('#before-status'),'Matches');
    assert.match(await text('#after-detail'),/Line 1, character 5 \(end of observed output\)/);
    await fill({after:'same\n'}); assert.equal(await text('#outcome'),'Both runs match');
    await fill({after:'same \n'}); assert.equal(await text('#outcome'),'After still differs');
    assert.equal(await p.locator('#after-empty').isDisabled(),true);
    await fill({expected:'',before:'👩\n',after:''});
    assert.equal(await text('#outcome'),'Awaiting input');
    await p.locator('#expected-empty').check(); await p.locator('#after-empty').check();
    assert.equal(await text('#outcome'),'Before differs · after matches');
    assert.match(await report(),/### After output\n\n_\(intentionally empty\)_/);
    await fill({command:'```\n<img src=x onerror=alert(1)>\n```'});
    assert.match(await report(),/````\n```\n<img/);
    assert.equal(await p.locator('img').count(),0);
    p.once('dialog', d=>d.dismiss()); await p.locator('#sample').click();
    assert.match(await report(),/intentionally empty/);
    p.once('dialog', d=>d.accept()); await p.locator('#clear').click();
    assert.equal(await p.locator(':focus').getAttribute('id'),'title');
    assert.equal(await report(),'');
    assert.deepEqual(errors,[]);
    assert.ok(requests.every(u=>u.startsWith(base)), 'No external requests');
    const m=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
    await m.goto(base); await m.getByRole('button',{name:'Load example'}).tap();
    assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth),390);
    assert.equal(await m.locator('#outcome').textContent(),'Before differs · after matches');
    await shot(m,'regression-receipt-mobile.png',{fullPage:true});
    console.log('Verified sample/reported statuses, empty vs missing, CRLF/newlines/trailing space, export bytes, Markdown isolation, clear confirmation, mobile and axe.');
  } finally {await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
