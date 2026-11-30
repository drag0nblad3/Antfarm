import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
await mkdir('validation-artifacts',{recursive:true});
const results=[];
try{
 for(const [width,height] of [[360,780],[780,360],[1280,800]]){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8000',{waitUntil:'networkidle'});
  await page.waitForFunction(()=>document.querySelector('#perf')?.textContent.includes('seed'));
  await page.waitForFunction(()=>document.querySelector('#perf').textContent.includes('Worker ·'));assert.equal(await page.locator('#drawer').isVisible(),false);const sceneRect=await page.locator('#scene').boundingBox();assert.ok(sceneRect.height>=height*.45,JSON.stringify(sceneRect));await page.screenshot({path:'validation-artifacts/workspace-'+width+'x'+height+'.png'});
  await page.locator('#step').click();
  const webgl=await page.locator('#view3d').isEnabled();assert.ok(webgl,'Software WebGL initialization must succeed in CI');if(webgl){await page.waitForFunction(()=>document.querySelector('#sceneStatus').textContent.includes('FPS'));await page.locator('#colonyView').click();assert.equal(await page.locator('#sceneMode').inputValue(),'overview');assert.equal(await page.locator('#cutControl').isVisible(),false);await page.locator('#outsideView').click();assert.equal(await page.locator('#sceneMode').inputValue(),'surface');await page.locator('#openView').click();assert.ok(await page.locator('#drawer').isVisible());await page.locator('#sceneMode').selectOption('network');await page.locator('#zoomIn').click();await page.locator('#sceneMode').selectOption('cutaway');await page.locator('#sceneCut').fill('5');await page.locator('#taskColors').check();await page.locator('#sceneOverlay').selectOption('pathogen');await page.waitForFunction(()=>Array.from(document.querySelector('#sceneSite').options).some(o=>o.value==='queen'));await page.locator('#sceneSite').selectOption('queen');await page.locator('#focusSite').click();assert.match(await page.locator('#feedback').textContent(),/Viewing Living queen/);await page.locator('#interaction3d').uncheck();await page.locator('#interaction3d').check();await page.locator('#openInspect').click();await page.locator('#nextAnt').click();await page.locator('#centerAnt').click();await page.locator('#follow3d').click();assert.equal(await page.locator('#follow3d').getAttribute('aria-pressed'),'true');await page.locator('#openView').click();await page.locator('#trace3d').uncheck();await page.locator('#trace3d').check();await page.locator('#closeDrawer').click();await page.locator('#expandScene').click();assert.equal(await page.locator('#expandScene').getAttribute('aria-pressed'),'true');await page.locator('#expandScene').click();await page.locator('#resetCamera').click();await page.screenshot({path:'validation-artifacts/renderer-'+width+'x'+height+'.png',fullPage:true})}
  await page.locator('#openView').click();await page.locator('#view2d').click();await page.locator('#closeDrawer').click();
  if(width===1280){await page.locator('#normalSpeed').click();await page.waitForTimeout(100);const before=Number(await page.locator('#playbackStatus').getAttribute('data-tick'));await page.waitForTimeout(2200);const delta=Number(await page.locator('#playbackStatus').getAttribute('data-tick'))-before;assert.ok(delta>=1&&delta<=3,'Normal speed should render individual steps, got '+delta);await page.locator('#openView').click();await page.locator('#watchRate').selectOption('0.5');assert.match(await page.locator('#playbackStatus').textContent(),/0.5 step/);await page.locator('#watchRate').selectOption('1');await page.locator('#closeDrawer').click();assert.match(await page.locator('#bioClock').textContent(),/Day \d+ · \d\d:\d\d/)}
  await page.locator('#highSpeed').click();assert.equal(await page.locator('#highSpeed').getAttribute('aria-pressed'),'true');await page.locator('#normalSpeed').click();assert.equal(await page.locator('#normalSpeed').getAttribute('aria-pressed'),'true');await page.locator('#pause').click();assert.equal(await page.locator('#pause').getAttribute('aria-pressed'),'true');
  if(width===1280){await page.waitForTimeout(100);const start=Number(await page.locator('#playbackStatus').getAttribute('data-tick'));await page.locator('#jumpWeek').click();try{await page.waitForFunction(()=>/Jump complete|Jump interrupted/.test(document.querySelector('#playbackStatus').textContent),{},{timeout:180000})}catch(e){throw Error('Week jump stalled: '+await page.locator('#playbackStatus').textContent()+'; feedback: '+await page.locator('#feedback').textContent()+'; page errors: '+errors.join('; '),{cause:e})}assert.match(await page.locator('#playbackStatus').textContent(),/Jump complete/);assert.equal(Number(await page.locator('#playbackStatus').getAttribute('data-tick'))-start,2520);assert.equal(await page.locator('#playbackStatus').getAttribute('data-hours'),'168');assert.equal(await page.locator('#playbackStatus').getAttribute('data-frames'),'168');assert.equal(await page.locator('#pause').getAttribute('aria-pressed'),'true')}
  await page.locator('#openTools').click();await page.locator('#tool').selectOption('sugar');await page.locator('#closeDrawer').click();
  await page.locator('#surface').click({position:{x:8,y:8}});
  await page.waitForFunction(()=>document.querySelector('#feedback').textContent.includes('Intervention applied'));
  await page.locator('#overlay').selectOption('pathogen');
  await page.locator('#openInspect').click();await page.locator('#nextAnt').click();
  await page.waitForFunction(()=>document.querySelector('#inspect').textContent.includes('Hydration'));
  assert.match(await page.locator('#inspect').textContent(),/Learned route/);
  await page.locator('#followAnt').click();assert.equal(await page.locator('#followAnt').getAttribute('aria-pressed'),'true');
  await page.locator('#followAnt').click();assert.equal(await page.locator('#followAnt').getAttribute('aria-pressed'),'false');
  await page.locator('#traceAnt').click();assert.equal(await page.locator('#traceAnt').getAttribute('aria-pressed'),'false');
  await page.locator('#traceAnt').click();assert.equal(await page.locator('#traceAnt').getAttribute('aria-pressed'),'true');

  await page.locator('#closeDrawer').click();await page.locator('#slice').fill('6');
  await page.locator('#openMenu').click();await page.locator('#save').click();
  await page.waitForFunction(()=>document.querySelector('#feedback').textContent.includes('checkpoint saved'));
  await page.locator('#closeDrawer').click();await page.locator('#step').click();await page.locator('#openMenu').click();
   await page.locator('#load').click();
  await page.waitForFunction(()=>document.querySelector('#feedback').textContent.includes('Loaded checkpoint'));
  assert.equal(await page.locator('#pause').getAttribute('aria-pressed'),'true');
  const layout=await page.evaluate(()=>({viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,surface:document.querySelector('#surface').getBoundingClientRect().width,nest:document.querySelector('#nest').getBoundingClientRect().width}));
  assert.ok(layout.documentWidth<=width+1,JSON.stringify(layout));
  assert.ok(layout.surface>100&&layout.nest>100);
  await page.locator('#openMenu').click();await page.locator('#reset').click();await page.locator('#species').selectOption('harvester');await page.locator('#scenario').selectOption('abundant');await page.locator('#foundingWorkers').selectOption('6');await page.locator('#foundingAid').selectOption('cache');await page.locator('#startColony').click();await page.waitForFunction(()=>document.querySelector('#feedback').textContent.includes('New Red harvester'));assert.equal(await page.locator('#workers').textContent(),'6');assert.match(await page.locator('#profileLabel').textContent(),/Red harvester ant/);await page.locator('#step').click();await page.locator('#openMenu').click();await page.locator('#save').click();await page.waitForFunction(()=>document.querySelector('#feedback').textContent.includes('checkpoint saved'));await page.locator('#load').click();await page.waitForFunction(()=>document.querySelector('#feedback').textContent.includes('Loaded checkpoint'));assert.match(await page.locator('#profileLabel').textContent(),/Abundant ecosystem/);
  await page.locator('#openMenu').click();await page.locator('#reset').click();await page.locator('#worldMode').selectOption('shared');await page.locator('#rivalSpecies').selectOption('atta');await page.locator('#startColony').click();await page.waitForFunction(()=>document.querySelector('#worldStats').textContent.includes('Leafcutter ant'));await page.locator('#step').click();assert.match(await page.locator('#worldStats').textContent(),/Leafcutter ant/);await page.locator('#openStats').click();await page.locator('#focusColony').selectOption('1');assert.match(await page.locator('#profileLabel').textContent(),/Leafcutter ant/);await page.locator('#openMenu').click();await page.locator('#save').click();await page.waitForFunction(()=>document.querySelector('#feedback').textContent.includes('checkpoint saved'));await page.locator('#load').click();await page.waitForFunction(()=>document.querySelector('#feedback').textContent.includes('Loaded checkpoint'));assert.match(await page.locator('#profileLabel').textContent(),/Leafcutter ant/);
  await page.screenshot({path:'validation-artifacts/browser-'+width+'x'+height+'.png',fullPage:true});
  assert.deepEqual(errors,[]);
  results.push({width,height,layout,errors,webgl});
  await page.close();
 }
 console.log(JSON.stringify(results,null,2));
}finally{await browser.close()}
