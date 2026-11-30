import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const url = process.env.PANGEA_REVIEW_URL || 'http://127.0.0.1:3100/pangea-agents';
const out = process.env.PANGEA_REVIEW_OUT || 'test-results/landing';
const browser = await chromium.launch({ headless: true, ...(process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : {}) });
const result = { url, passed: [], pageErrors: [] };
const requests = [];
const legacy = { 'pangea-demo-v1': 'P3 legacy history sentinel: leave unchanged', 'pangea-demo-v2': 'P3 current history sentinel: leave unchanged' };
async function track(page) {
 page.on('pageerror', error => result.pageErrors.push(error.message));
 page.on('request', request => requests.push({ url:request.url(), method:request.method() }));
 await page.addInitScript(values => { for (const [key,value] of Object.entries(values)) localStorage.setItem(key,value); }, legacy);
}
async function preserved(page) {
 assert.deepEqual(await page.evaluate(keys => Object.fromEntries(keys.map(key => [key,localStorage.getItem(key)])), Object.keys(legacy)), legacy);
}
await mkdir(out, { recursive: true });
try {
 const p = await browser.newPage({ viewport: { width:1440, height:900 } });
 await track(p);
 await p.goto(url); await p.evaluate(() => document.fonts.ready);
 const arrival = p.getByRole('dialog', { name:'Welcome to Pangea' });
 await p.waitForTimeout(1600); await expect(arrival).toBeVisible();
 assert.equal(await p.evaluate(() => scrollY), 0);
 await p.mouse.move(850,300); await p.mouse.click(900,350); await p.keyboard.press('ArrowLeft'); await expect(arrival).toHaveAttribute('data-state','waiting');
 await p.keyboard.press('Tab'); await expect(p.getByRole('button', {name:'Skip opening'})).toBeFocused();
 await p.screenshot({path:out+'/opening-desktop.png'});
 await p.mouse.wheel(0,120); await expect(arrival).toHaveCount(0);
 await expect(p.locator('#top [data-mascot]')).toHaveCount(2);
 assert.equal(await p.locator('#top [data-public-diorama]').count(),0);
 const mascotTransforms = () => p.locator('#top [data-mascot]').evaluateAll(elements => elements.map(element => getComputedStyle(element).transform));
 const firstFloat = await mascotTransforms(); await p.waitForTimeout(500); assert.notDeepEqual(await mascotTransforms(),firstFloat);
 await p.getByRole('button',{name:'Pause motion',exact:true}).click();
 const stoppedFloat = await mascotTransforms(); await p.waitForTimeout(400); assert.deepEqual(await mascotTransforms(),stoppedFloat);
 await p.getByRole('button',{name:'Resume motion',exact:true}).click();
 await p.waitForTimeout(300); assert.notDeepEqual(await mascotTransforms(),stoppedFloat);
 result.passed.push('Hero contains only Ryan and Jenn; independent floating moves, pauses exactly and resumes');
 await p.screenshot({path:out+'/hero-desktop.png'});
 await p.mouse.wheel(0,650); await expect.poll(() => p.evaluate(() => scrollY)).toBeGreaterThan(100);
 await expect.poll(() => p.locator('#top').getAttribute('data-motion-active')).toBe('false');
 const offscreenFloat = await mascotTransforms(); await p.waitForTimeout(350); assert.deepEqual(await mascotTransforms(),offscreenFloat);
 result.passed.push('Mascot floating freezes when its scroll chapter is inactive');
 result.passed.push('Arrival stays closed without intent, traps focus, then wheel opens and subsequent scrolling works');
 for(const key of ['PageDown','Space','ArrowDown','Escape']) {await p.getByRole('button',{name:'Replay opening'}).click();await expect(arrival).toHaveAttribute('data-state','waiting');await p.keyboard.press(key);await expect(arrival).toHaveCount(0);}
 result.passed.push('Replay, PageDown, Space, ArrowDown and Escape work');
 assert.equal(await p.locator('header>a').first().textContent(),'pangea.');
 assert.equal(await p.locator('header>a').first().locator('svg').count(),0);
 const links=p.getByRole('link',{name:'Open in browser',exact:true});assert.equal(await links.count(),3);
 for(const link of await links.all()){await expect(link).toHaveAttribute('href','https://www.ryancagents.app/');await expect(link).toHaveAttribute('referrerpolicy','no-referrer');assert.equal(await link.getAttribute('target'),null);}
 let downloads=0;p.on('download',()=>downloads++);
 await p.getByRole('button',{name:'Download pkg',exact:true}).click();await expect(p.getByRole('status').first()).toHaveText('Mac package coming soon');assert.equal(downloads,0);
 assert.equal(await p.locator('a[href*="/access"],a[href*="/workspace"]').count(),0);
 assert.equal(await p.locator('main').innerText().then(t=>/public-test-ryan|Try the demo|isometric|factory/i.test(t)),false);
 result.passed.push('Exact wordmark, truthful package CTA and same-tab private HQ links without key/session handoff');
 await p.getByRole('button',{name:'Pause motion',exact:true}).click();await expect(p.getByRole('button',{name:'Resume motion',exact:true})).toHaveAttribute('aria-pressed','true');
 await p.locator('#agents').scrollIntoViewIfNeeded();
 await expect(p.getByRole('heading',{name:'Visual agents. Always on.',exact:true})).toBeVisible();
 await expect(p.getByText('Concept animation',{exact:true})).toBeVisible();
 await p.screenshot({path:out+'/agents-desktop.png'});
 await p.locator('#workflow').scrollIntoViewIfNeeded();
 const flow = p.locator('[data-flow-running]');
 const progress = () => flow.evaluate(element => Number(getComputedStyle(element).getPropertyValue('--flow-progress')));
 await expect(p.locator('[data-workflow-status]')).toHaveText('Workflow paused.');
 await p.getByRole('button',{name:'Resume motion',exact:true}).click();
 await expect(flow).toHaveAttribute('data-flow-running','true');
 await expect.poll(progress).toBeGreaterThan(.05);
 await p.getByRole('button',{name:'Pause workflow',exact:true}).click();
 await expect(p.getByRole('button',{name:'Play workflow',exact:true})).toBeVisible();
 const localPause = await progress(); await p.waitForTimeout(450); assert.equal(await progress(),localPause);
 await p.getByRole('button',{name:'Play workflow',exact:true}).click();
 await expect(p.locator('[data-workflow-status]')).toHaveText('Reviewed. Output kept.',{timeout:7000});
 await expect.poll(progress,{timeout:5000}).toBeLessThan(.5);
 await p.getByRole('button',{name:'Replay workflow',exact:true}).click();
 assert.ok(await progress() < .1);
 await p.getByRole('button',{name:'Pause motion',exact:true}).click();
 await expect(flow).toHaveAttribute('data-flow-running','false');
 const globalPause = await progress(); await p.waitForTimeout(450); assert.equal(await progress(),globalPause);
 await p.getByRole('button',{name:'Resume motion',exact:true}).click();
 await expect.poll(progress).toBeGreaterThan(globalPause);
 await p.screenshot({path:out+'/workflow-desktop.png'});
 result.passed.push('Workflow auto-runs on entry, rests and loops, with working local Pause/Play, Replay and global freeze/resume');
 for(const id of ['connectors','office','pricing']){await p.locator('#'+id).scrollIntoViewIfNeeded();await p.screenshot({path:out+'/'+id+'-desktop.png'});}
 await expect(p.getByText('Integration preview',{exact:true})).toBeVisible();
 assert.deepEqual(await p.locator('main>section').evaluateAll(sections => sections.map(section => section.id)), ['top','idea','agents','workflow','connectors','office','pricing','enter']);
 for (const id of ['top','idea','agents','workflow','connectors','office','pricing','enter']) await expect(p.locator('#'+id).getByRole('heading',{level:id==='top'?1:2})).toHaveCount(1);
 assert.equal(await p.locator('input,textarea,form,iframe').count(),0);
 await preserved(p);
 result.passed.push('Eight focused chapters retain the integration-preview disclosure and future-furniture limits');
 for(const width of [390,320]){
  const m=await browser.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true});await track(m);await m.goto(url);await m.evaluate(()=>document.fonts.ready);
  await expect(m.getByRole('dialog',{name:'Welcome to Pangea'})).toBeFocused();
  const session=await m.context().newCDPSession(m);await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:width/2,y:600}]});await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:width/2,y:450}]});await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await expect(m.getByRole('dialog',{name:'Welcome to Pangea'})).toHaveCount(0);assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth),width);await m.screenshot({path:out+`/hero-${width}.png`});
  for(const id of ['agents','workflow','connectors','office','pricing']){await m.locator('#'+id).scrollIntoViewIfNeeded();assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth),width);await m.screenshot({path:out+`/${id}-${width}.png`});}await preserved(m);await m.close();
 }
 result.passed.push('Touch opening and all key chapters work at 390px and 320px without horizontal overflow');
 const r=await browser.newPage({viewport:{width:1000,height:800},reducedMotion:'reduce'});await track(r);await r.goto(url);await r.waitForTimeout(1400);await expect(r.getByRole('dialog',{name:'Welcome to Pangea'})).toHaveAttribute('data-state','waiting');await r.keyboard.press('ArrowDown');await expect(r.getByRole('dialog',{name:'Welcome to Pangea'})).toHaveCount(0);await expect(r.getByRole('button',{name:'Resume motion',exact:true})).toBeVisible();result.passed.push('Reduced motion waits for intent and reveals without transition with motion paused');
 await preserved(r);
 assert.equal(await p.locator('img[src*="vector"], image[href*="manager-ryan-sheet"], image[href*="designer-ryan"], image[href*="jenn-dress"]').count(),0);
 assert.equal(await p.locator('#connectors image[href*="pangea-diorama"]').count(),0);
 assert.equal(await p.locator('#office [data-public-diorama="office"]').count(),1);
 assert.equal(await p.locator('#agents [data-public-diorama="agents"]').count(),1);
 assert.deepEqual(requests.filter(request => /ryan-jenn-vector|manager-ryan-sheet|designer-ryan|jenn-dress/.test(request.url)),[]);
 result.passed.push('No vector/pixel/extra-agent assets load; only lower scene chapters contain the office room');
 const allowedHosts = new Set([new URL(url).hostname,'fonts.googleapis.com','fonts.gstatic.com']);
 assert.deepEqual(requests.filter(request => request.method !== 'GET'), []);
 assert.deepEqual(requests.filter(request => !allowedHosts.has(new URL(request.url).hostname)), []);
 assert.deepEqual(requests.filter(request => /\/api\/(access|auth|integration|gmail|slack|github)/i.test(new URL(request.url).pathname)), []);
 result.passed.push('No credential fields, authentication calls, integration calls or writes; existing v1/v2 history sentinels stay byte-for-byte intact');
 assert.deepEqual(result.pageErrors,[]);await writeFile(out+'/checks.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
} finally { await browser.close(); }
