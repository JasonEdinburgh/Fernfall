import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const mobile=process.argv.includes('mobile');
const versions=process.argv.includes('compare')?['old','vista']:['vista'];
const browser=await chromium.launch({executablePath:process.env.FERNFALL_BROWSER||undefined,headless:true,args:['--enable-unsafe-swiftshader','--disable-backgrounding-occluded-windows']});
try {
 const p=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1920,height:1080},hasTouch:mobile,isMobile:mobile});
 p.on('console',m=>{if(m.type()!=='log'||m.text().length<300)console.log(m.type(),m.text().slice(-1600))});p.on('pageerror',m=>console.log('error',m));
 await p.addInitScript(()=>{const set=window.setTimeout;window.setTimeout=function(fn,...args){
 if(args[0]===70&&typeof myGame==='function'&&!window.chosen){
   window.chosen=true;
   myGame=function(opts){window.opts=opts;const {terrain,scene,camera}=opts;
     const update=terrain.update;
     terrain.update=function(pos,...rest){
       if(window.flight){const {distance,speed}=window.flight;
        pos.set(234+distance*.21,47+Math.max(0,distance-98)*.41,170-distance);
        camera.rotation.set(-.33,-.21,0,'YXZ');camera.updateMatrixWorld();
       }
       const tic=performance.now();update(pos,...rest);
       if(window.flight)flight.cpu.push(performance.now()-tic);
     };
     return ()=>{if(window.flight){
      let t=performance.now();
      if(flight.prev){flight.frames.push(t-flight.prev);flight.distance+=Math.min(.085,(t-flight.prev)/1000)*flight.speed;}
      flight.prev=t;
     }};
   };
 }
 return set(fn,...args);
 }});
 for(const version of versions){
  await p.goto(pathToFileURL(resolve(version==='old'?(process.env.FERNFALL_PREVIOUS||'Fernfall-Horizons-Forests.html'):'Fernfall-Vista.html')).href);
  await p.locator('#loading').waitFor({state:'hidden',timeout:45000});
  await p.click('#menu');await p.selectOption('#quality','fine');await p.click('#resume');
  await p.keyboard.press('f');
  await p.evaluate(()=>{window.flight={speed:0,distance:0,frames:[],cpu:[]};});
  await p.waitForTimeout(2000);
  await p.screenshot({path:version+'-still.jpg',type:'jpeg',quality:90});
  console.log(version,await p.evaluate(()=>{
   const fps=a=>a.length/Math.max(.00001,a.reduce((s,n)=>s+n,0)/1000);
   const still=fps(flight.frames.slice(10));const hud=document.querySelector('#fps')?.innerText;
   window.flight={speed:38,distance:0,frames:[],cpu:[]};
   return {still,hud};}));
  await p.waitForFunction(()=>flight.distance>=160,null,{timeout:35000});
  console.log(version,await p.evaluate(()=>{
   flight.speed=0;
   const frames=flight.frames.slice(1).sort((a,b)=>a-b),cpu=flight.cpu.slice(1).sort((a,b)=>a-b);
   const read=a=>({mean:a.reduce((s,n)=>s+n,0)/a.length,p95:a[Math.floor(a.length*.95)],p99:a[Math.floor(a.length*.99)],max:a.at(-1)});
   let groups=0,clumps=0,trees=0,near=0;
   opts.scene.traverse(x=>{if(x.name==='Forest canopy'){clumps+=x.geometry.instanceCount;groups++;}
    if(x.isInstancedMesh&&/crown|silhouette/.test(x.name))trees+=x.count;
    if(x.isInstancedMesh&&x.castShadow)near+=x.count*x.geometry.index.count/3;
   });
   return {fps:1000/read(frames).mean,frames:read(frames),terrain:read(cpu),groups,clumps,trees,near};
  }));
  await p.screenshot({path:version+'-end.jpg',type:'jpeg',quality:90});
 }
}finally{await browser.close()}
