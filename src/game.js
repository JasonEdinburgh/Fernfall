import {graphicsControls} from './graphics.js';
import {adjustDepth} from './depth.js';
import {createFlight} from './flight.js';
import {profile,frameCounter} from './quality.js';
import {createAtlas} from './atlas.js';
import {makeLens} from './lens.js';
import * as T from 'three';
import {createTerrain} from './surface.js';
import {createFlora} from './flora.js';
import {createFauna} from './fauna.js';
import {daylight,ocean,waterfall} from './world.js';
import {ambience} from './audio.js';

const $=id=>document.getElementById(id);
const clamp=T.MathUtils.clamp;
const mobile=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0&&innerWidth<1100;
const pristine='<!doctype html>\n'+document.documentElement.outerHTML;
const canvas=$('world'),menu=$('settings'),body=document.body;
let timeout;
function notify(msg,ms=2450){
  clearTimeout(timeout);$('message').textContent=msg;$('message').classList.add('show');
  timeout=setTimeout(()=>$('message').classList.remove('show'),ms);
}
function fail(err){
  console.error(err); $('loading').className=''; $('loading').hidden=false;
  $('loading').querySelector('p').textContent='The world could not start. Enable hardware acceleration or try a browser with WebGL 2. '+err.message;
}

function start(){
  document.title=island.title+' '+island.subtitle+' · Vista';
  document.querySelector('h1').textContent=island.title;
  document.querySelector('#brand p').textContent=island.subtitle;
  if(mobile){
    body.classList.add('mobile');
    $('controls').textContent='Drag the left stick to move. Swipe to look around. Tap the map to travel. Tap Fly and use the arrows to change altitude. In Sculpt mode, tap the land to dig or build.';
  }
  const renderer=new T.WebGLRenderer({canvas,antialias:!mobile,powerPreference:'high-performance',alpha:false});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(64,1,.087,6700);
  let eco=mobile;
  function resize(){
    const ratio=innerWidth/innerHeight;
    camera.aspect=ratio;camera.fov=ratio<1?79:64;camera.updateProjectionMatrix();
    const scale=eco?.85:1.55,budget=eco?950000:3200000;
    renderer.setPixelRatio(Math.min(devicePixelRatio,scale,Math.sqrt(budget/(innerWidth*innerHeight))));
    renderer.setSize(innerWidth,innerHeight,false);
  }
  resize();
  addEventListener('resize',()=>{
    resize();
    if(testFlight.running)testFlight.cancel();
    else if(menu.open){$('result').hidden=true;controls.info();preview();}
  });
  const fps=frameCounter($('fps'),$('showFps'));
  const detail=profile(mobile);
  const draw=makeLens(renderer,camera,mobile);
  const lighting=daylight(scene,renderer,mobile,detail);
  const options={seed:island.seed,mobile,detail,vegetation:island.vegetation};
  const terrain=createTerrain(scene,options);
  const log=[];
  for(const entry of island.edits)if(terrain.edit(...entry))log.push(entry);
  const water=ocean(scene,terrain,renderer,mobile,detail),falls=waterfall(scene,terrain);
  const flora=island.vegetation?createFlora(scene,terrain,options):null;
  const fauna=island.dinosaurs?createFauna(scene,terrain,options):null;
  const audio=ambience();
  function preview(){
    terrain.update(pos);flora?.update(time,camera);fauna?.update(time,camera);falls(time);lighting.update(time,camera);
    adjustDepth(camera,terrain);water.update(time,camera,eco?'eco':'fine');draw(scene,eco);
  }
  function applyGraphics(settings){
    const reduced=!settings.effects;
    if(eco!==reduced){eco=reduced;resize();}
    slow=0;fps.reset();
    terrain.setDetail(settings);flora?.setDetail(settings);
    lighting.setDetail(settings);water.setDetail(settings);
    renderer.shadowMap.needsUpdate=true;
    if(menu.open)preview();
  }
  const controls=graphicsControls(mobile,renderer,applyGraphics);
  let custom;
  const keys=new Set(),pos=camera.position,vel=new T.Vector3(),wish=new T.Vector3();
  let yaw=0,pitch=0,flight=false,edit=false,add=false,vertical=0,grounded=false,walking=0,feet=0;
  let stickX=0,stickY=0,stickId,drag,altTimer;
  const locked=()=>document.pointerLockElement===canvas;
  const release=()=>{if(locked())document.exitPointerLock();};
  function aim(){camera.rotation.set(pitch,yaw,0,'YXZ');camera.updateMatrixWorld();}
  function look(dx,dy){
    const sensitivity=Number($('sensitivity').value)*(mobile?.005:locked()?.0024:.004);
    yaw-=dx*sensitivity;pitch=clamp(pitch-dy*sensitivity,-1.546,1.546);aim();
  }
  function moving(){
    body.classList.add('moving');clearTimeout(altTimer);
    altTimer=setTimeout(()=>{if(!edit&&!flight&&!locked()&&!keys.size&&!drag&&stickId==null)body.classList.remove('moving')},5200);
  }
  function mode(){
    $('fly').setAttribute('aria-pressed',String(flight));
    $('fly').querySelector('span').textContent=flight?'Walk':'Fly';
    $('sculpt').setAttribute('aria-pressed',String(edit));
    $('sculpt').querySelector('span').textContent=edit?'Finish':'Sculpt';
    $('down').hidden=!flight;$('brush').hidden=!edit;
    $('aim').hidden=!locked();$('undo').disabled=!log.length;
    body.classList.toggle('editing',edit);
  }
  function fly(){
    flight=!flight;vertical=flight?5:0;grounded=false;mode();moving();
    notify(flight?(mobile?'Flying · Use ↑ and ↓ to change height':'Flying · Space to rise, C to descend, Shift to hurry'):'Landing gently');
  }
  function sculpt(){
    edit=!edit;release();mode();moving();
    if(edit)notify(mobile?'Tap the ground to sculpt · Swipe to look':'Click the ground to sculpt · Drag to look · Ctrl Z to undo');
    else notify('Exploring');
  }
  function reset(){
    flight=edit=false;velocityReset();
    yaw=innerWidth<innerHeight?.115:0;pitch=-.047;
    const [x,z]=island.start;
    feet=Math.max(-.95,terrain.height(x,z));
    pos.set(x,feet+1.75,z);grounded=true;aim();mode();
    body.classList.remove('moving');
  }
  function velocityReset(){
    keys.clear();vel.set(0,0,0);vertical=0;stickX=stickY=0;stickId=drag=null;$('stick').firstElementChild.style.transform='';
  }

  function walk(dt){
    const held=k=>keys.has(k)?1:0;
    const forward=held('KeyW')-held('KeyS')+held('ArrowUp')-held('ArrowDown')-stickY;
    const right=held('KeyD')-held('KeyA')+held('ArrowRight')-held('ArrowLeft')+stickX;
    const speed=(flight?island.flightSpeed:island.walkSpeed)*((held('ShiftLeft')||held('ShiftRight'))?(flight?2.45:1.95):1);
    const f=flight?forward*Math.cos(pitch):forward;
    wish.set(right*Math.cos(yaw)-f*Math.sin(yaw),0,-f*Math.cos(yaw)-right*Math.sin(yaw));
    if(flight)wish.y=forward*Math.sin(pitch)+held('Space')-Math.max(held('KeyC'),held('ControlLeft'));
    wish.clampLength(0,1).multiplyScalar(speed);
    vel.lerp(wish,1-Math.exp(-dt*(flight?6:15)));
    if(vel.lengthSq()<.0002)vel.setScalar(0);
    if(wish.lengthSq()>.02)moving();
    const steps=Math.max(1,Math.ceil(dt*(vel.length()+Math.abs(vertical))/.26));
    const delta=dt/steps;
    for(let i=0;i<steps;i++){
      const oldX=pos.x,oldZ=pos.z;
      const tryStep=(x,z)=>{
        if(terrain.density(x,feet+1.68,z)>-.04||terrain.density(x,feet+.68,z)>0)return;
        pos.x=x;pos.z=z;
      };
      tryStep(pos.x+vel.x*delta,pos.z);tryStep(pos.x,pos.z+vel.z*delta);
      const ground=Math.max(-.95,terrain.ground(pos.x,pos.z,feet+.7));
      if(!flight){
        vertical=Math.max(-16,vertical-22*delta);
        if(grounded&&ground>feet-.33)feet=ground;
      }else vertical*=Math.exp(-delta*2.9);
      let next=feet+(flight?vel.y+vertical:vertical)*delta;
      if(next>feet&&terrain.density(pos.x,next+1.87,pos.z)>0){next=feet;vertical=0;}
      feet=clamp(next,ground,320);
      grounded=!flight&&feet<=ground+.001;
      if(grounded||feet===ground)vertical=Math.max(0,vertical);
      if(grounded){
        const dist=Math.hypot(pos.x-oldX,pos.z-oldZ);
        walking+=dist; audio.step(dist,feet<0);
      }
    }
    const bob=grounded?Math.sin(walking*3.1)*.032*Math.min(vel.length()/4,1):0;
    pos.y=T.MathUtils.lerp(pos.y,feet+1.75+bob,1-Math.exp(-(flight||!grounded?27:16)*dt));
    pos.y=Math.max(.79,feet+1.35,pos.y);camera.updateMatrixWorld();
  }
  const ray=new T.Raycaster(), cursor=new T.Vector2(),point=new T.Vector3();
  const marker=new T.Mesh(new T.SphereGeometry(1,32,20),new T.MeshBasicMaterial({transparent:true,opacity:.27,depthWrite:false,color:0xffce76}));
  scene.add(marker);marker.visible=false;marker.renderOrder=10;
  let pointer=null;
  function pick(p){
    cursor.set(2*p.x/innerWidth-1,1-2*p.y/innerHeight);
    ray.setFromCamera(cursor,camera);ray.far=190;
    const hit=ray.intersectObjects(terrain.group.children,false)[0];
    if(hit){point.copy(hit.point);return true;}
    if(add&&ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),point))return point.distanceTo(pos)<=ray.far;
    return false;
  }
  function refresh(x,z,radius){
    water.refresh(x,z,radius);flora?.refresh(x,z,radius);fauna?.reground();
    renderer.shadowMap.needsUpdate=true;
    if(terrain.density(pos.x,feet+.35,pos.z)>0){feet=Math.max(feet,terrain.height(pos.x,pos.z));pos.y=feet+1.75;}
    mode();
  }
  function stamp(p){
    if(!pick(p))return notify('Aim at closer ground');
    const {x,y,z}=point,r=+$('radius').value;

    if(add&&point.distanceTo(pos)<r+.4)return notify('Step back to build here');
    if(terrain.edit(x,y,z,r,add)){log.push([x,y,z,r,add]);refresh(x,z,r);}
  }
  function undo(){
    const result=terrain.undo();if(!result)return notify('No edits to undo');
    log.pop();refresh(result.x,result.z,result.radius);notify('Edit undone',1100);
  }
  function brush(build){
    add=build;$('dig').setAttribute('aria-pressed',String(!add));$('build').setAttribute('aria-pressed',String(add));
    marker.material.color.setHex(add?0x9bfdab:0xffce76);
  }
  $('dig').onclick=()=>brush(false);$('build').onclick=()=>brush(true);
  $('radius').oninput=e=>$('size').textContent=e.target.value+' m';
  $('undo').onclick=undo;$('done').onclick=sculpt;
  $('move').onclick=()=>notify('WASD to move · Shift to hurry · Space to jump');
  $('look').onclick=()=>notify('Drag to look or double-click the view to capture your mouse');
  $('fly').onclick=fly;$('sculpt').onclick=sculpt;
  $('sound').onclick=()=>{
    try{const playing=audio.toggle();$('sound').setAttribute('aria-pressed',String(playing));$('sound').title=playing?'Mute island sounds':'Turn on island sounds';}
    catch{notify('Sound is unavailable in this browser');}
  };
  function visit(x,y,z,heading,tilt,label){
    velocityReset();flight=true;edit=grounded=false;
    feet=Math.max(y-1.75,terrain.height(x,z)+3,1);
    pos.set(x,feet+1.75,z);yaw=heading;pitch=tilt;aim();mode();moving();notify(label);
    renderer.shadowMap.needsUpdate=true;
  }
  const atlas=createAtlas({terrain,camera,visit,home:reset});
  function chart(){
    if(atlas.open){atlas.close();return;}
    if(menu.open)menu.close();
    release();velocityReset();atlas.showModal();
  }
  $('openAtlas').onclick=chart;
  $('last').onclick=()=>{
    if(!log.length)return;
    const [x,y,z]=log.at(-1);
    menu.close();visit(x,Math.max(y,0)+12,z+11,0,-.8,'Last edit');
  };
  function settings(){
    if(menu.open){menu.close();return;}
    release();velocityReset();$('last').hidden=!log.length;controls.info();menu.showModal();
  }
  const testFlight=createFlight(camera,terrain,average=>{
    fps.reset();
    if(Number.isFinite(average))$('fps').firstElementChild.textContent=average.toFixed(1);
    renderer.shadowMap.needsUpdate=true;
    preview();settings();$('runFlight').focus();
  });
  $('runFlight').onclick=()=>{
    menu.close();fps.reset();renderer.shadowMap.needsUpdate=true;testFlight.launch();
  };
  $('menu').onclick=$('close').onclick=$('resume').onclick=settings;
  $('home').onclick=()=>{menu.close();reset();};
  $('save').onclick=()=>{
    const file=pristine.replace(/edits:\s*\[[^\n]*/,()=> 'edits: '+JSON.stringify(log));
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([file],{type:'text/html;charset=utf-8'}));
    link.download=island.title+' - Vista - My World.html';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    menu.close();notify('Playable copy created');
  };
  // A second finger can select tools while the first is still moving.
  // Some browsers omit the synthetic click following a multi-touch drag.
  if(mobile)for(const button of document.querySelectorAll('#tips button,#options button,#brush button')){
    let press;
    button.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')press=e.pointerId;});
    button.addEventListener('pointerup',e=>{
      if(e.pointerType!=='touch'||press!==e.pointerId)return;
      press=null;
      if(button.contains(document.elementFromPoint(e.clientX,e.clientY)))button.click();
    });
    button.addEventListener('click',e=>{
      if(e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents&&e.isTrusted){
        e.stopImmediatePropagation();e.preventDefault();
      }
    },true);
  }
  function jump(){if(grounded&&!flight){vertical=7.4;grounded=false;}}
  addEventListener('keydown',e=>{
    if(e.code==='F3'){e.preventDefault();if(!e.repeat)fps.toggle();return;}
    if(testFlight.running)return;
    if(e.code==='KeyM'&&!e.repeat){chart();return;}
    if(menu.open||atlas.open)return;
    if((e.ctrlKey||e.metaKey)&&e.code==='KeyZ'){e.preventDefault();if(!e.repeat)undo();return;}
    if(e.altKey||e.metaKey||e.ctrlKey&&e.code!=='ControlLeft')return;
    if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
    if(e.repeat)return;
    keys.add(e.code);
    if(e.code==='KeyF')fly();
    if(e.code==='Space')jump();
    if(e.code==='KeyE')sculpt();
    if(e.code==='Escape'&&!locked()){if(edit)sculpt();else settings();}
  });
  addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',velocityReset);
  document.addEventListener('pointerlockchange',()=>{mode();moving();drag=null;});
  document.addEventListener('pointerlockerror',()=>notify('Drag to look around'));
  canvas.ondblclick=()=>{if(!edit&&!mobile&&!locked())canvas.requestPointerLock?.()?.catch(()=>notify('Drag to look around'));};
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerdown=e=>{
    if(locked()||drag)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,d:0};
    canvas.setPointerCapture(e.pointerId);moving();
  };
  canvas.onpointermove=e=>{
    if(locked()){look(e.movementX,e.movementY);return;}
    pointer={x:e.clientX,y:e.clientY};
    if(e.pointerId!==drag?.id)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.d+=Math.hypot(dx,dy);
    if(drag.d>3)look(dx,dy);drag.x=e.clientX;drag.y=e.clientY;
  };
  canvas.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return;
    if(edit&&drag.d<7)stamp({x:e.clientX,y:e.clientY});
    drag=null;moving();
  };
  canvas.onpointerleave=()=>pointer=null;canvas.onpointercancel=()=>drag=null;
  const stick=$('stick');
  stick.onpointermove=e=>{
    if(stickId!==e.pointerId)return;
    const box=stick.getBoundingClientRect(),r=box.width*.35;
    const dx=e.clientX-box.x-box.width*.5,dy=e.clientY-box.y-box.height*.5,len=Math.max(r,Math.hypot(dx,dy));
    stickX=dx/len;stickY=dy/len;
    stick.firstElementChild.style.transform='translate('+stickX*r+'px,'+stickY*r+'px)';
  };
  stick.onpointerdown=e=>{stickId=e.pointerId;stick.setPointerCapture(e.pointerId);stick.onpointermove(e);moving();};
  stick.onlostpointercapture=()=>{stickId=null;stickX=stickY=0;stick.firstElementChild.style.transform='';};
  for(const [id,code] of [['up','Space'],['down','KeyC']]){
    $(id).onpointerdown=e=>{$(id).setPointerCapture(e.pointerId);keys.add(code);if(id==='up')jump();};
    $(id).onlostpointercapture=()=>keys.delete(code);
  }
  reset();
  custom=myGame({THREE:T,scene,camera,terrain,notify});
  let time=0,prev=0,slow=0,frames=0,paused=false;
  function frame(ms){
    const elapsed=(ms-prev)*.001,dt=Math.min(.085,elapsed);prev=ms;
    if(!menu.open&&!atlas.open&&!document.hidden){
      if(paused){fps.reset();paused=false;}
      const testing=testFlight.running;
      if(testing){
        testFlight.tick();
        if(!testFlight.running){requestAnimationFrame(frame);return;}
      }else{
        time+=dt;walk(dt);
      }
      const renderTime=time+(testing?$('flightProgress').value:0);
      terrain.update(pos);flora?.update(renderTime,camera);fauna?.update(renderTime,camera);falls(renderTime);
      if(!testing)custom?.(time,dt);
      lighting.update(renderTime,camera);marker.visible=false;
      adjustDepth(camera,terrain);
      water.update(renderTime,camera,eco?'eco':'fine');
      if(!testing&&edit&&!mobile&&pointer&&!drag&&pick(pointer)){
        marker.position.copy(point);marker.scale.setScalar(+$('radius').value);marker.visible=true;
      }
      draw(scene,eco);fps.tick();
      if(!frames++){$('loading').classList.add('ready');setTimeout(()=>$('loading').hidden=true,550);}
      if(!testing&&frames>12&&!eco&&$('quality').value==='auto'){
        slow=elapsed>.042?slow+1:Math.max(0,slow-1);
        if(slow>35)controls.reduce();
      }
    }else paused=true;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
setTimeout(()=>{try{start();}catch(e){fail(e);}},70);
