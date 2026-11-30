import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
await mkdir('validation-artifacts',{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8000/scripts/renderer-benchmark.html',{waitUntil:'networkidle'});
 const results=await page.evaluate(async()=>{
  const {Renderer3D}=await import('/src/renderer3d.mjs'),{Colony}=await import('/src/colony.mjs');
  const canvas=document.querySelector('#bench'),renderer=new Renderer3D(canvas),c=new Colony(42,{cap:999,species:'atta',scenario:'productive'});
  const rows=[];const cells=[];for(let p=c.w*c.d;p<c.n;p++)if(!c.soil[p])cells.push(p);
  renderer.setOptions({mode:'network'});
  let cursor=0;
  for(const target of [100,500,990]){
   while(c.ants.length<target){const p=cells[cursor++%cells.length];if(c.occ[p]<3)c.spawn(p)}
   for(const quality of ['low','medium']){
    renderer.setOptions({quality});renderer.update(c,null,performance.now(),true);renderer.render(performance.now(),null);renderer.gl.finish();
    renderer.takeMetrics();const times=[];
    for(let i=0;i<5;i++){const t=performance.now();renderer.render(t,null);renderer.gl.finish();times.push(performance.now()-t)}
    const m=renderer.takeMetrics(),gl=renderer.gl,buf=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,buf);
    let nonBackground=0;for(let i=0;i<buf.length;i+=4*17)if(Math.abs(buf[i]-19)+Math.abs(buf[i+1]-27)+Math.abs(buf[i+2]-23)>18)nonBackground++;
    rows.push({targetAdults:target,quality,drawnAnts:renderer.visibleAnts.length,instances:m.instances,triangles:m.triangles,meanCpuSubmitMs:m.avgCpuMs,meanSoftwareGpuFrameMs:times.reduce((a,b)=>a+b,0)/times.length,nonBackgroundSamples:nonBackground,glError:gl.getError()});
   }
  }
  renderer.setOptions({mode:'network',quality:'medium'});
  const luminances=[];
  for(const minute of [0,720]){
   c.tick=Math.round(minute/c.bioMinutes);renderer.update(c,null,performance.now(),true);renderer.render(performance.now(),null);renderer.gl.finish();
   const gl=renderer.gl,b=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,b);
   let sum=0,n=0;for(let i=0;i<b.length;i+=4){if(Math.abs(b[i]-19)+Math.abs(b[i+1]-27)+Math.abs(b[i+2]-23)<=18)continue;sum+=.2126*b[i]+.7152*b[i+1]+.0722*b[i+2];n++}
   luminances.push({mean:n?sum/n:0,pixels:n});
  }
  return {rows,luminances};
 });
 for(const r of results.rows){assert.equal(r.drawnAnts,r.targetAdults);assert.ok(r.instances>=r.targetAdults*3);assert.equal(r.glError,0);assert.ok(r.nonBackgroundSamples>20,'Actual visible pixels required');assert.ok(Number.isFinite(r.meanSoftwareGpuFrameMs))}
 assert.ok(results.luminances.every(v=>v.pixels>100&&v.mean>65),'Readable underground pixels required');
 assert.ok(Math.abs(results.luminances[0].mean-results.luminances[1].mean)<12,'Underground observation should not dim with daylight');
 assert.deepEqual(errors,[]);await page.locator('#bench').screenshot({path:'validation-artifacts/renderer-stress-990.png'});console.log(JSON.stringify(results,null,2));await writeFile('validation-artifacts/renderer-stress.json',JSON.stringify(results,null,2));
}finally{await browser.close()}
