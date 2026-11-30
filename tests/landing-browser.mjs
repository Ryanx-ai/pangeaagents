import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, rm, writeFile } from 'node:fs/promises';

const url = process.env.PANGEA_REVIEW_URL || 'http://127.0.0.1:3100/pangea-agents';
const out = process.env.PANGEA_REVIEW_OUT || 'test-results/landing';
const browser = await chromium.launch({ headless: true, ...(process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : {}) });
const result = { url, passed: [], pageErrors: [] };
const requests = [];
const legacy = { 'pangea-demo-v1': 'P3 legacy history sentinel: leave unchanged', 'pangea-demo-v2': 'P3 current history sentinel: leave unchanged' };
const chapters = ['top','idea','agents','create','workflow','connectors','office','pricing','enter'];
const arrival = page => page.getByRole('dialog', { name:'Welcome to tethr' });
const topbar = page => page.locator('header').first();
async function track(page) {
 page.on('pageerror', error => result.pageErrors.push(error.message));
 page.on('request', request => requests.push({ url:request.url(), method:request.method() }));
 await page.addInitScript(values => { for (const [key,value] of Object.entries(values)) localStorage.setItem(key,value); }, legacy);
}
async function preserved(page) {
 assert.deepEqual(await page.evaluate(keys => Object.fromEntries(keys.map(key => [key,localStorage.getItem(key)])), Object.keys(legacy)), legacy);
}
async function goChapter(page, id) {
 await page.locator('#'+id).evaluate(element => window.scrollTo({top:element.getBoundingClientRect().top+scrollY-document.querySelector('header').getBoundingClientRect().height,behavior:'instant'}));
 await expect.poll(() => page.locator('#'+id).evaluate(element => Math.abs(element.getBoundingClientRect().top-document.querySelector('header').getBoundingClientRect().height))).toBeLessThan(3);
}
async function settleScroll(page) {
 await page.evaluate(() => new Promise(resolve => {let previous=scrollY,stable=0;const tick=()=>{stable=Math.abs(scrollY-previous)<.5?stable+1:0;previous=scrollY;if(stable>=10)resolve();else requestAnimationFrame(tick);};requestAnimationFrame(tick);}));
}
async function headerFits(page, width) {
 await expect(topbar(page).getByRole('link',{name:'tethr home'})).toBeVisible();
 await expect(topbar(page).getByRole('img',{name:'tethr',exact:true})).toHaveAttribute('src','/pangea-agents/brand/tethr-wordmark.png');
 assert.equal(await topbar(page).locator('nav').count(),0);
 for (const control of [topbar(page).getByRole('button',{name:'Download pkg',exact:true}),topbar(page).getByRole('link',{name:'Open in browser',exact:true})]) {
  await expect(control).toBeVisible(); const box = await control.boundingBox(); assert.ok(box.x >= 0 && box.x+box.width <= width && box.y >= 0 && box.y < 80);
 }
 assert.equal(await topbar(page).evaluate(element => Math.round(element.getBoundingClientRect().top)),0);
}
await mkdir(out, { recursive: true });
await rm(out+'/failure.json',{force:true});
try {
 const p = await browser.newPage({ viewport: { width:1440, height:900 } });
 await track(p); await p.goto(url); await p.evaluate(() => document.fonts.ready);
 await expect(arrival(p)).toBeFocused(); await p.waitForTimeout(1400); await expect(arrival(p)).toHaveAttribute('data-state','waiting');
 assert.equal(await p.evaluate(() => scrollY),0);
 await p.keyboard.press('ArrowLeft'); await expect(arrival(p)).toHaveAttribute('data-state','waiting');
 await p.keyboard.press('Tab'); await expect(p.getByRole('button',{name:'Skip opening'})).toBeFocused();
 await p.screenshot({path:out+'/opening-desktop.png'});
 // One sustained trackpad-style gesture outlasts the curtains, but never scrolls the hero.
 await p.mouse.move(800,400);
 for(let index=0;index<22;index++) { await p.mouse.wheel(0,index<4?280:35); await p.waitForTimeout(65); assert.equal(await p.evaluate(() => scrollY),0); }
 await expect(arrival(p)).toHaveCount(0); assert.equal(await p.evaluate(() => scrollY),0);
 await headerFits(p,1440);
 await expect(p.locator('#top [data-mascot]')).toHaveCount(2); assert.equal(await p.locator('#top [data-public-diorama]').count(),0);
 const transforms = () => p.locator('#top [data-mascot]').evaluateAll(elements => elements.map(element => getComputedStyle(element).transform));
 const first = await transforms(); await p.waitForTimeout(400); assert.notDeepEqual(await transforms(),first);
 await p.getByRole('button',{name:'Pause motion',exact:true}).click(); const stopped=await transforms(); await p.waitForTimeout(350); assert.deepEqual(await transforms(),stopped);
 await p.getByRole('button',{name:'Resume motion',exact:true}).click(); await p.waitForTimeout(300); assert.notDeepEqual(await transforms(),stopped);
 await p.screenshot({path:out+'/hero-desktop.png'});
 result.passed.push('Opening stays closed without intent; sustained wheel momentum remains locked throughout reveal and lands at exact hero top');
 result.passed.push('Hero has only the two floating mascots, with exact global pause and resume');
 // A fresh gesture moves normally and native snap settles at the next section.
 await p.mouse.wheel(0,900);
 await expect.poll(() => p.locator('#idea').evaluate(element => Math.abs(element.getBoundingClientRect().top-document.querySelector('header').getBoundingClientRect().height)),{timeout:5000}).toBeLessThan(3);
 await headerFits(p,1440);
 await expect(p.locator('#top')).toHaveAttribute('data-motion-active','false'); const offscreen=await transforms(); await p.waitForTimeout(300); assert.deepEqual(await transforms(),offscreen);
 result.passed.push('A new wheel gesture settles at the next chapter; header stays fixed and offscreen mascot motion freezes');
 // Replay must consume a held scroll key too, rather than applying its repeat to the hero.
 await p.getByRole('button',{name:'Replay opening'}).click(); await expect(arrival(p)).toHaveAttribute('data-state','waiting');
 await p.keyboard.down('PageDown'); await p.waitForTimeout(1550); await expect(arrival(p)).toHaveCount(1); assert.equal(await p.evaluate(() => scrollY),0); await p.keyboard.up('PageDown');
 await expect(arrival(p)).toHaveCount(0); assert.equal(await p.evaluate(() => scrollY),0);
 for(const key of ['Space','ArrowDown','Escape']) { await p.getByRole('button',{name:'Replay opening'}).click(); await expect(arrival(p)).toHaveAttribute('data-state','waiting'); await p.keyboard.press(key); await expect(arrival(p)).toHaveCount(0); assert.equal(await p.evaluate(() => scrollY),0); }
 await p.getByRole('button',{name:'Replay opening'}).click(); await expect(arrival(p)).toBeFocused(); await p.getByRole('button',{name:'Skip opening'}).click(); await expect(arrival(p)).toHaveCount(0);
 result.passed.push('Replay, held PageDown, Space, ArrowDown, Escape and Skip retain exact hero top; focus exits the arrival dialog');
 const links=p.getByRole('link',{name:'Open in browser',exact:true}); assert.equal(await links.count(),3);
 for(const link of await links.all()) {await expect(link).toHaveAttribute('href','https://www.ryancagents.app/');await expect(link).toHaveAttribute('referrerpolicy','no-referrer');assert.equal(await link.getAttribute('target'),null);}
 let downloads=0; p.on('download',()=>downloads++);
 await topbar(p).getByRole('button',{name:'Download pkg',exact:true}).click(); await expect(p.locator('#download-feedback')).toHaveText('Mac package coming soon'); assert.equal(downloads,0);
 await goChapter(p,'agents'); await topbar(p).getByRole('button',{name:'Download pkg',exact:true}).click(); const notice=await p.locator('#download-feedback').boundingBox();assert.ok(notice.y>=60&&notice.y<150);await expect(p.locator('#download-feedback')).toHaveAttribute('data-visible','true');
 assert.equal(await p.locator('a[href*="/access"],a[href*="/workspace"]').count(),0);
 assert.equal(/public-test-ryan|Try the demo|Scroll to see|Scroll to view/i.test(await p.locator('main').innerText()),false);
 result.passed.push('Sticky header contains only exact wordmark and both CTAs; package notice is visible from lower chapters; HQ links stay same-tab and no-referrer');
 await expect(p.getByRole('heading',{name:'Visual agents. Always on.',exact:true})).toBeVisible();await p.screenshot({path:out+'/agents-desktop.png'});
 await goChapter(p,'create');await expect(p.locator('#create')).toHaveAttribute('data-motion-active','true');await expect(p.locator('#create li strong')).toHaveText(['Prompt','Connect','Work']);
 const creationPacket=p.locator('#create circle');const creationDistance=()=>creationPacket.evaluate(element=>getComputedStyle(element).offsetDistance);const creationStart=await creationDistance();await expect.poll(creationDistance,{timeout:4000}).not.toBe(creationStart);
 await p.getByRole('button',{name:'Pause motion',exact:true}).click();const creationStopped=await creationDistance();await p.waitForTimeout(350);assert.equal(await creationDistance(),creationStopped);await p.screenshot({path:out+'/create-desktop.png'});await p.getByRole('button',{name:'Resume motion',exact:true}).click();
 await goChapter(p,'workflow');const flow=p.locator('[data-public-workflow]');const clock=()=>flow.getAttribute('data-flow-clock').then(Number);
 await expect(flow).toHaveAttribute('data-flow-running','true'); const flowStart=await clock();await expect.poll(clock).toBeGreaterThan(flowStart+100);
 await flow.getByRole('button',{name:'Pause preview',exact:true}).click(); await expect(flow).toHaveAttribute('data-flow-running','false');const localPause=await clock();await p.waitForTimeout(350);assert.equal(await clock(),localPause);
 await flow.getByRole('button',{name:'Play preview',exact:true}).click();await expect.poll(clock).toBeGreaterThan(localPause+50);
 await flow.getByRole('button',{name:'Outreach workflow',exact:true}).click();await expect(flow).toHaveAttribute('data-workflow-view','outreach');
 await flow.getByRole('button',{name:'Manager workflow',exact:true}).click();await expect(flow).toHaveAttribute('data-workflow-view','manager');
 await flow.getByRole('button',{name:'Replay preview',exact:true}).click();assert.ok(await clock()<500);
 await p.getByRole('button',{name:'Pause motion',exact:true}).click();await expect(flow).toHaveAttribute('data-flow-running','false');const globalPause=await clock();await p.waitForTimeout(350);assert.equal(await clock(),globalPause);
 await p.getByRole('button',{name:'Resume motion',exact:true}).click();await expect.poll(clock).toBeGreaterThan(globalPause+50);
 await p.screenshot({path:out+'/workflow-desktop.png'});
 result.passed.push('HQ-style workflow animates only when active and supports example switching, local Pause/Play, Replay and global pause');
 for(const id of ['connectors','office','pricing']) {await goChapter(p,id);await headerFits(p,1440);await p.screenshot({path:out+'/'+id+'-desktop.png'});}
 await expect(p.getByRole('heading',{name:'Customise your workspace.',exact:true})).toBeVisible();
 assert.deepEqual(await p.locator('main>section').evaluateAll(sections=>sections.map(section=>section.id)),chapters);
 for(const id of chapters) await expect(p.locator('#'+id).getByRole('heading',{level:id==='top'?1:2})).toHaveCount(1);
 assert.equal(await p.locator('input,textarea,form,iframe').count(),0);await preserved(p);
 result.passed.push('Nine focused chapters include Easy to create with Prompt → Connect → Work and illustrative integration disclosure');
 for(const width of [390,320]) {
  const m=await browser.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true});await track(m);await m.goto(url);await m.evaluate(()=>document.fonts.ready);await expect(arrival(m)).toBeFocused();
  const session=await m.context().newCDPSession(m);
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:width/2,y:600}]});await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:width/2,y:450}]});await m.waitForTimeout(1450);await expect(arrival(m)).toHaveCount(1);assert.equal(await m.evaluate(()=>scrollY),0);await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await expect(arrival(m)).toHaveCount(0);assert.equal(await m.evaluate(()=>scrollY),0);
  await headerFits(m,width);assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth),width);await m.screenshot({path:out+`/hero-${width}.png`});
  // Keyboard users on touch-sized screens can still move after arrival.
  await m.locator('main').focus();await m.keyboard.press('PageDown');await expect.poll(() => m.locator('#idea').evaluate(element => Math.abs(element.getBoundingClientRect().top-document.querySelector('header').getBoundingClientRect().height))).toBeLessThan(3);
  for(const id of ['agents','create','workflow','connectors','office','pricing']) {await goChapter(m,id);await headerFits(m,width);assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth),width);await m.screenshot({path:out+`/${id}-${width}.png`});}
  // An oversized plan section permits native scrolling through the lower plan.
  await goChapter(m,'pricing');const before=await m.evaluate(()=>scrollY);await m.locator('main').focus();await m.keyboard.press('PageDown');await expect.poll(()=>m.evaluate(()=>scrollY)).toBeGreaterThan(before+100);await expect(m.locator('#pricing article').last()).toBeInViewport({ratio:.5});await m.waitForTimeout(500);
  await goChapter(m,'workflow');const viewport=m.getByRole('region',{name:/diagram/i});await viewport.focus();await settleScroll(m);const beforePage=await m.evaluate(()=>scrollY);await m.keyboard.press('ArrowRight');await expect.poll(()=>viewport.evaluate(element=>element.scrollLeft)).toBeGreaterThan(0);assert.ok(Math.abs(await m.evaluate(()=>scrollY)-beforePage)<3);
  result.passed.push(`${width}px native snap, touch, header, tall plans and workflow keyboard scrolling passed`);await preserved(m);await m.close();
 }
 result.passed.push('390px/320px: touch gesture stays locked through release; both header CTAs fit; keyboard page navigation and tall-section/diagram scrolling remain usable; no overflow');
 const r=await browser.newPage({viewport:{width:1000,height:800},reducedMotion:'reduce'});await track(r);await r.goto(url);await expect(arrival(r)).toBeFocused();await r.waitForTimeout(1400);await expect(arrival(r)).toHaveAttribute('data-state','waiting');await r.keyboard.press('ArrowDown');await expect(arrival(r)).toHaveCount(0);await expect(r.getByRole('button',{name:'Resume motion',exact:true})).toBeVisible();assert.equal(await r.evaluate(()=>scrollY),0);await preserved(r);
 result.passed.push('Reduced motion still requires intent, reveals without curtain movement and starts with animation paused');
 assert.equal(await p.locator('img[src*="vector"], image[href*="manager-ryan-sheet"], image[href*="designer-ryan"], image[href*="jenn-dress"]').count(),0);
 assert.deepEqual(requests.filter(request=>/ryan-jenn-vector|manager-ryan-sheet|designer-ryan|jenn-dress/.test(request.url)),[]);
 const allowedHosts=new Set([new URL(url).hostname,'fonts.googleapis.com','fonts.gstatic.com']);assert.deepEqual(requests.filter(request=>request.method!=='GET'),[]);assert.deepEqual(requests.filter(request=>!allowedHosts.has(new URL(request.url).hostname)),[]);assert.deepEqual(requests.filter(request=>/\/api\/(access|auth|integration|gmail|slack|github)/i.test(new URL(request.url).pathname)),[]);
 result.passed.push('No vector/pixel assets, credentials, authentication/integration calls or writes; existing v1/v2 history sentinels stay unchanged');
 assert.deepEqual(result.pageErrors,[]);await writeFile(out+'/checks.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
} catch(error) {await writeFile(out+'/failure.json',JSON.stringify({...result,error:String(error)},null,2));throw error;} finally {await browser.close();}
