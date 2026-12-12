'use strict';
/* More to do on the maps (lava, water, jump pads, zip lines, mounted guns), killstreak rewards,
   weapon attachments, bots that adapt and call out, and the Zombies and Gun Race modes. */

const opt={fov:75,quality:'high',cross:'cross',crossCol:'white',voice:true,adapt:true};
try{const o=JSON.parse(localStorage.getItem('gf-opt')||'null');if(o&&typeof o==='object')for(const k in opt)if(typeof o[k]===typeof opt[k])opt[k]=o[k];}catch(e){}
function saveOpt(){try{localStorage.setItem('gf-opt',JSON.stringify(opt));}catch(e){}}

/* ---------- things placed on the map each match ---------- */
GUNS.push({name:'Mounted Gun',kind:'lmg',dmg:30,rate:.07,auto:true,mag:999,reload:1,spread:.02,pellets:1,kick:.012,len:.9,thick:.13,col:0x2a2d31,pitch:.7,zoom:50,cls:'Heavy',mob:1,hidden:true});
const TURRET=GUNS.length-1;
const feat={pads:[],zip:null,turrets:[],objs:[]};
let zipCd=0, lavaT=0, featT=0;
function featAdd(m){scene.add(m);feat.objs.push(m);return m;}
function nearFree(x,z){   // the closest open spot to where something was meant to go
  for(let r=0;r<9;r+=.75)for(let a=0;a<8;a++){
    const px=Math.max(-HALF+2,Math.min(HALF-2,x+Math.sin(a*.785)*r)), pz=Math.max(-HALF+2,Math.min(HALF-2,z+Math.cos(a*.785)*r));
    if(!boxes.some(b=>px>b.x0-1&&px<b.x1+1&&pz>b.z0-1&&pz<b.z1+1))return {x:px,z:pz};
  }
  return {x,z};
}
function placeFeatures(){
  for(const m of feat.objs){scene.remove(m);m.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});}
  feat.objs.length=0;feat.pads.length=0;feat.turrets.length=0;feat.zip=null;
  player.zip=null;player.mounted=null;player.wet=false;$('prompt').hidden=true;
  const M=MAPS[mapIndex], std=(c,em)=>new THREE.MeshStandardMaterial({color:c,roughness:.5,emissive:em||0});
  const taken=[];
  const spot=()=>{let s=freeSpot(0);for(let i=0;i<60&&(Math.hypot(s.x,s.z)<7||taken.some(q=>Math.hypot(q.x-s.x,q.z-s.z)<9));i++)s=freeSpot(0);taken.push(s);return s;};
  for(let i=0;i<(M.pads||0);i++){   // jump pads
    const s=spot(), g=new THREE.Group();
    const d=new THREE.Mesh(new THREE.CylinderGeometry(.95,1.05,.12,20),std(0x1c2a30,0x0a4a52));d.position.y=.06;
    const r=new THREE.Mesh(new THREE.TorusGeometry(.7,.07,6,24),new THREE.MeshBasicMaterial({color:0x4ae8ff}));r.rotation.x=Math.PI/2;r.position.y=.16;
    g.add(d,r);g.position.set(s.x,0,s.z);featAdd(g);feat.pads.push({x:s.x,z:s.z,ring:r});
  }
  if(M.zip){                        // a zip line between two poles
    const a=nearFree(M.zip[0],M.zip[1]), b=nearFree(M.zip[2],M.zip[3]), h=M.zip[4];
    for(const q of [a,b]){
      const p=new THREE.Mesh(new THREE.CylinderGeometry(.09,.12,h,8),std(0x2a3036));p.position.set(q.x,h/2,q.z);p.castShadow=true;featAdd(p);
      const r=new THREE.Mesh(new THREE.TorusGeometry(1,.06,6,28),new THREE.MeshBasicMaterial({color:0xf2b42c}));r.rotation.x=Math.PI/2;r.position.set(q.x,.08,q.z);featAdd(r);
    }
    const len=Math.hypot(b.x-a.x,b.z-a.z), l=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,len,5),std(0x15181b));
    l.position.set((a.x+b.x)/2,h-.1,(a.z+b.z)/2);l.rotation.set(Math.PI/2,0,-Math.atan2(b.x-a.x,b.z-a.z));l.rotation.order='ZXY';
    l.rotation.set(0,0,0);l.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(b.x-a.x,0,b.z-a.z).normalize());featAdd(l);
    feat.zip={a,b,h,len};
  }
  for(let i=0;i<(M.turrets||0);i++){   // mounted guns
    const s=spot(), g=new THREE.Group(), dark=std(0x2a2d31), steel=std(0x6a7078);
    for(let k=0;k<3;k++){const leg=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,1.3,6),dark);leg.position.set(Math.sin(k*2.09)*.32,.6,Math.cos(k*2.09)*.32);leg.rotation.set(Math.cos(k*2.09)*.45,0,-Math.sin(k*2.09)*.45);g.add(leg);}
    const head=new THREE.Group();head.position.y=1.25;head.rotation.order='YXZ';
    const body=new THREE.Mesh(new THREE.BoxGeometry(.24,.24,.6),dark), br=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,.9,8),steel), sh=new THREE.Mesh(new THREE.BoxGeometry(.6,.5,.05),steel);
    br.rotation.x=Math.PI/2;br.position.z=.7;sh.position.z=.2;head.add(body,br,sh);g.add(head);
    g.position.set(s.x,0,s.z);g.traverse(o=>{o.castShadow=true;});featAdd(g);feat.turrets.push({x:s.x,z:s.z,head,user:null});
  }
}
function inZone(kind,x,z){for(const o of zones)if(o.kind===kind&&x>o.x0&&x<o.x1&&z>o.z0&&z<o.z1)return true;return false;}
function nearTurret(){
  let best=null,bd=2.2;
  for(const t of feat.turrets){const d=Math.hypot(t.x-player.pos.x,t.z-player.pos.z);if(!t.user&&d<bd){bd=d;best=t;}}
  return best;
}
function mount(t){
  if(!player.knife)slots[curSlot].ammo=player.ammo;
  t.user=player;player.mounted=t;player.knife=false;player.level=TURRET;player.ammo=999;player.reloading=0;player.burstLeft=0;zooming=false;vmSwap=1;
  buildGun(GUNS[TURRET]);sfx.swap();feed('Mounted gun. <span>Jump to leave</span>');hud();
}
function unmount(){
  const t=player.mounted;if(!t)return;
  t.user=null;player.mounted=null;player.level=slots[curSlot].gun;player.ammo=slots[curSlot].ammo;player.reloading=0;vmSwap=1;
  buildGun(GUNS[player.level]);sfx.swap();hud();
}
function useKey(){
  if(state!=='play')return;
  if(player.mounted){unmount();return;}
  const t=nearTurret();if(t)mount(t);
}
function mountTick(dt){
  const t=player.mounted;
  player.pos.set(t.x,0,t.z-.0);player.vx=player.vz=player.vy=0;player.onGround=true;moving=false;player.ammo=999;player.crouch=false;player.sprinting=false;
  const turn=(keys.ArrowLeft?1:0)-(keys.ArrowRight?1:0);player.yaw+=turn*2.4*dt;
  t.head.rotation.set(player.pitch,player.yaw+Math.PI,0);
}
function zipRide(dt){
  const z=player.zip;z.t+=15*dt/z.len;
  const k=Math.min(1,z.t);
  player.pos.x=z.from.x+(z.to.x-z.from.x)*k;player.pos.z=z.from.z+(z.to.z-z.from.z)*k;
  player.pos.y+=(z.h-2.1-player.pos.y)*Math.min(1,dt*7);
  player.vx=(z.to.x-z.from.x)/z.len*13;player.vz=(z.to.z-z.from.z)/z.len*13;player.vy=0;player.onGround=false;moving=false;player.slideT=0;
  if(z.t>=1)zipOff();
}
function zipOff(){player.zip=null;zipCd=time+1.5;player.jumps=1;}
function leaveRide(){   // jumping lets go of a zip line or a mounted gun; returns true if it did
  if(player.zip){zipOff();player.vy=4;sfx.jump();return true;}
  if(player.mounted){unmount();return true;}
  return false;
}

/* ---------- killstreak rewards ---------- */
let radarT=0;const strikes=[];
function streakReward(n){
  lossRun=0;
  if(opt.adapt&&!net.on)adaptK=n>=4?Math.min(1.25,adaptK+.06):Math.min(Math.max(adaptK,1),adaptK+.05);
  if(mode==='range')return;
  if(n===3){radarT=time+12;note('3 streak: radar sweep');}
  else if(n===5||(n>7&&n%5===0)){note(n+' streak: air strike');airStrike();}
  else if(n===7){player.armor=50;for(const s of slots)s.res=resFor(GUNS[s.gun]);note('7 streak: armour and ammo');hud();}
}
function airStrike(){
  const T=enemies.filter(e=>e.alive&&hostile(player,e)).sort(()=>Math.random()-.5).slice(0,3);
  T.forEach((e,i)=>{
    const w=new THREE.Group(), mat=op=>new THREE.MeshBasicMaterial({color:0xffa02a,transparent:true,opacity:op,depthWrite:false,side:THREE.DoubleSide});
    const ring=new THREE.Mesh(WARN_G,mat(.9)), disc=new THREE.Mesh(WARN_D,mat(.16));ring.rotation.x=disc.rotation.x=-Math.PI/2;w.add(ring,disc);
    w.position.set(e.g.position.x,.07,e.g.position.z);scene.add(w);
    strikes.push({x:e.g.position.x,z:e.g.position.z,at:time+.9+i*.25,w});
  });
  if(T.length)tone('sawtooth',1800,300,1.4,.07);
}
function updateStrikes(){
  for(let i=strikes.length-1;i>=0;i--){
    const s=strikes[i];if(time<s.at)continue;
    scene.remove(s.w);for(const c of s.w.children)c.material.dispose();strikes.splice(i,1);
    tmpA.set(s.x,14,s.z);tmpB.set(s.x,.6,s.z);tracer(tmpA,tmpB,0xffd27a,.25);
    explode(new THREE.Vector3(s.x,.6,s.z),{dmg:170},player);
    if(state==='won')return;
  }
}

/* ---------- weapon attachments, earned with each gun ---------- */
const ATT=[{k:'scope',n:10,name:'Scope'},{k:'sil',n:30,name:'Silencer'},{k:'ext',n:60,name:'Extended magazine'}];
function applyAttachments(){
  for(const g of GUNS){
    if(g.hidden)continue;
    if(g.mag0===undefined){g.mag0=g.mag;g.zoom0=g.zoom;}
    const n=career.guns[g.name]||0;
    g.scope=n>=10&&!g.rocket;g.sil=n>=30&&!g.rocket&&!g.flame&&!g.pierce;g.ext=n>=60&&g.mag0>1;
    g.mag=g.ext?Math.ceil(g.mag0*1.3):g.mag0;g.zoom=g.scope?g.zoom0*.75:g.zoom0;
  }
}
function attachCheck(g){
  const n=career.guns[g.name]||0, A=ATT.find(a=>a.n===n);
  if(!A||g.hidden)return;
  applyAttachments();if(g[A.k])note(A.name+' for the '+g.name);
}
function attachNames(g){return ATT.filter(a=>g[a.k]).map(a=>a.name.toLowerCase()).join(', ');}
applyAttachments();

/* ---------- bots that ease off when you are losing badly and tighten up when you are winning ---------- */
let adaptK=1, lossRun=0;
function adaptDeath(){
  if(!opt.adapt||net.on)return;
  lossRun++;if(lossRun>=2)adaptK=Math.max(.6,adaptK-.12);
}

/* ---------- bot call-outs: a word over their head, and spoken if the browser can ---------- */
const LINES={reload:['Reloading!','Cover me!'],nade:['Grenade out!','Frag out!'],spot:['Contact!','There!','Eyes on!'],hit:["I'm hit!",'Falling back!']};
let sayT=0;
function say(e,kind){
  if(!opt.voice||e.remote||state!=='play'||time<sayT||mode==='zom')return;
  const p=e.g.position, d=Math.hypot(p.x-player.pos.x,p.z-player.pos.z);
  if(d>26)return;
  sayT=time+2.4;
  const L=LINES[kind], text=L[Math.floor(Math.random()*L.length)];
  dnV.set(p.x,p.y+2.5*e.s,p.z).project(camera);
  if(dnV.z<1&&Math.abs(dnV.x)<1&&Math.abs(dnV.y)<1){
    const s=document.createElement('span');s.className='dn say';s.textContent=text;
    s.style.left=(dnV.x*.5+.5)*100+'%';s.style.top=(-dnV.y*.5+.5)*100+'%';hudEl.appendChild(s);setTimeout(()=>s.remove(),1300);
  }
  try{
    if(soundOn&&window.speechSynthesis&&window.SpeechSynthesisUtterance){
      const u=new SpeechSynthesisUtterance(text);u.rate=1.35;u.pitch=.6+((e.ch||0)%5)*.2;u.volume=Math.max(.15,.7*(1-d/26));
      if(!speechSynthesis.speaking)speechSynthesis.speak(u);
    }
  }catch(err){}
}

/* ---------- Zombies ---------- */
const ZPAT={name:'Zombie',near:0,far:0,speed:1.15,acc:1,dmg:1,burst:1,pause:1,react:1};
function zomBite(e,t,isP,dist,D){   // returns true if the match just ended
  const p=e.g.position;
  if(dist<1.7&&e.fire<=0&&Math.abs(p.y-posOf(t).y)<1.6){
    e.fire=.75;e.lastShot=time;
    const dmg=(15+Math.random()*8)*(e.boss?1.8:1);
    hiss('lowpass',1400,200,.1,.22,0,panBus(p));
    if(isP)hurtPlayer(dmg*D.dmg*adaptK,e);else botHit(t,dmg,e);
  }else if(Math.random()<.004&&dist<22)tone('sawtooth',90+Math.random()*40,60,.5,.05*(1-dist/22),0,panBus(p));   // a groan
  return state==='won';
}

/* ---------- Gun Race ---------- */
const RACE=(()=>{const pool=GUNS.map((g,i)=>i).filter(i=>!GUNS[i].hidden&&!GUNS[i].gold), out=[];for(let k=0;k<12;k++){const i=pool[Math.round(k*(pool.length-1)/11)];if(!out.includes(i))out.push(i);}return out;})();
let raceStep=0;
function raceGive(){
  if(player.mounted)unmount();
  const i=RACE[raceStep], g=GUNS[i];
  slots[0].gun=i;slots[0].ammo=g.mag;slots[0].res=resFor(g);curSlot=0;equip(i);
}
function raceStart(){raceStep=0;raceGive();}
function raceKill(){   // returns true if that kill won the match
  if(raceStep>=RACE.length-1){finish(player);return true;}
  raceStep++;raceGive();feed('Next gun. <span>'+GUNS[RACE[raceStep]].name+'</span>');
  return false;
}

/* ---------- once a frame, and at the start of each match ---------- */
function moreReset(){
  placeFeatures();adaptK=1;lossRun=0;radarT=0;zipCd=0;raceStep=0;
  for(const s of strikes)scene.remove(s.w);strikes.length=0;
}
function moreFrame(dt){
  const playing=state==='play';
  if(player.mounted&&!playing)unmount();
  if(player.zip&&!playing)player.zip=null;
  let tip='';
  if(playing){
    const px=player.pos.x, pz=player.pos.z, low=player.pos.y<.4;
    player.wet=low&&zones.length>0&&inZone('water',px,pz);
    if(low&&zones.length&&inZone('lava',px,pz)){   // lava burns
      lavaT-=dt;if(lavaT<=0){lavaT=.35;hurtPlayer(14,null);puff(tmpA.set(px,.4,pz),0xff7a1a,.4,.25);if(state!=='play')return;}
    }else lavaT=0;
    if(player.onGround&&!player.mounted)for(const q of feat.pads)if(Math.hypot(q.x-px,q.z-pz)<1.05){
      player.vy=13;player.onGround=false;player.jumps=1;player.slideT=0;player.vx*=1.3;player.vz*=1.3;
      tone('sine',220,880,.25,.1);hiss('bandpass',600,3000,.2,.1);break;
    }
    const Z=feat.zip;
    if(Z&&!player.zip&&!player.mounted&&time>zipCd&&player.pos.y<2){
      for(const [a,b] of [[Z.a,Z.b],[Z.b,Z.a]])if(Math.hypot(a.x-px,a.z-pz)<1.2){
        player.zip={from:a,to:b,t:0,len:Z.len,h:Z.h};hiss('bandpass',1800,2600,.9,.1);feed('Zip line. <span>Jump to let go</span>');break;
      }
    }
    if(player.mounted)tip=touchUI?'Jump to leave the gun':'E or jump to leave the gun';
    else if(nearTurret())tip=touchUI?'Tap Use for the mounted gun':'Press E to use the mounted gun';
  }
  const pr=$('prompt');if(pr.textContent!==tip)pr.textContent=tip;if(pr.hidden!==!tip)pr.hidden=!tip;
  document.body.classList.toggle('canuse',!!tip&&!player.mounted);
  for(const q of feat.pads)q.ring.position.y=.16+.12*Math.abs(Math.sin(time*3+q.x));
  if(state!=='play'&&state!=='dead')return;
  updateStrikes();
  featT-=dt;
  if(featT<=0){
    featT=.5;
    for(const e of enemies)if(e.alive&&!e.remote&&!e.zipless&&zones.length&&e.g.position.y<.4&&inZone('lava',e.g.position.x,e.g.position.z)){botHit(e,20,null);if(state==='won')return;}
    for(const t of feat.turrets){   // a bot next to a free gun takes it while it has someone to shoot at
      const u=t.user;
      if(u&&u!==player){
        u.lostT=u.seen>0?0:(u.lostT||0)+.5;
        if(!u.alive||u.flee||u.lostT>3||u.turret!==t){t.user=null;if(u.turret===t)u.turret=null;}
      }else if(!u&&mode!=='zom'){
        for(const e of enemies)if(e.alive&&!e.remote&&!e.boss&&!e.turret&&!e.carry&&e.seen>.3&&Math.hypot(e.g.position.x-t.x,e.g.position.z-t.z)<3.5){t.user=e;e.turret=t;e.lostT=0;e.g.position.x=t.x;e.g.position.z=t.z-.01;break;}
      }
    }
  }
  for(const t of feat.turrets)if(t.user&&t.user!==player)t.head.rotation.set(0,t.user.g.rotation.y,0);
}

/* ================= settings, keys, controller ================= */
const DEFKEYS={fwd:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',jump:'Space',crouch:'KeyC',dash:'KeyQ',sprint:'ShiftLeft',reload:'KeyR',leanL:'KeyZ',leanR:'KeyX',
               nade:'KeyG',smoke:'KeyB',flash:'KeyF',view:'KeyV',use:'KeyE',emote:'KeyT',ping:'KeyH',chat:'Enter'};
const KEYNAMES={fwd:'Forward',back:'Back',left:'Left',right:'Right',jump:'Jump',crouch:'Crouch / slide',dash:'Dash',sprint:'Sprint',reload:'Reload',leanL:'Lean left',leanR:'Lean right',
                nade:'Grenade',smoke:'Smoke',flash:'Flash',view:'Change view',use:'Use',emote:'Emote',ping:'Mark a spot',chat:'Chat'};
const binds=Object.assign({},DEFKEYS);
try{const b=JSON.parse(localStorage.getItem('gf-keys')||'null');if(b&&typeof b==='object')for(const k in DEFKEYS)if(typeof b[k]==='string'&&b[k].length<24)binds[k]=b[k];}catch(e){}
let rebinding=null, keyMap={};
function buildKeyMap(){
  keyMap={};
  for(const a in DEFKEYS)if(binds[a]!==DEFKEYS[a]&&!Object.values(binds).includes(DEFKEYS[a]))keyMap[DEFKEYS[a]]='';   // the old key no longer does it
  for(const a in DEFKEYS)keyMap[binds[a]]=DEFKEYS[a];
}
function keyOf(code){const m=keyMap[code];return m===undefined?code:m;}
buildKeyMap();
function keyLabel(c){return c.replace(/^Key/,'').replace(/^Digit/,'').replace(/^Arrow/,'Arrow ').replace('ShiftLeft','Left Shift').replace('ShiftRight','Right Shift').replace('ControlLeft','Left Ctrl').replace('AltLeft','Left Alt');}
function keysUI(){
  const el=$('s-keys');el.textContent='';
  for(const a in DEFKEYS){
    const row=document.createElement('div');row.className='keyrow';
    const l=document.createElement('span');l.textContent=KEYNAMES[a];
    const b=document.createElement('button');b.type='button';b.className='dif';b.textContent=rebinding===a?'Press a key…':keyLabel(binds[a]);
    b.setAttribute('aria-pressed',rebinding===a?'true':'false');
    b.addEventListener('click',()=>{rebinding=rebinding===a?null:a;sfx.ui();keysUI();});
    row.append(l,b);el.appendChild(row);
  }
}
document.addEventListener('keydown',e=>{   // catches the next key while one is being rebound
  if(!rebinding)return;
  e.preventDefault();e.stopPropagation();
  if(e.code!=='Escape'){
    for(const a in binds)if(binds[a]===e.code&&a!==rebinding)binds[a]=binds[rebinding];   // swap if the key was already in use
    binds[rebinding]=e.code;
    try{localStorage.setItem('gf-keys',JSON.stringify(binds));}catch(err){}
    buildKeyMap();
  }
  rebinding=null;keysUI();
},true);
$('btn-keys-reset').addEventListener('click',()=>{Object.assign(binds,DEFKEYS);try{localStorage.removeItem('gf-keys');}catch(e){}buildKeyMap();rebinding=null;sfx.ui();keysUI();});

const QUALITY=[{id:'low',name:'Low'},{id:'medium',name:'Medium'},{id:'high',name:'High'}];
const CROSS=[{id:'cross',name:'Cross'},{id:'dot',name:'Dot'},{id:'circle',name:'Circle'}];
const CROSSCOL=[{id:'white',name:'White',c:'#f3efe4'},{id:'green',name:'Green',c:'#4ae87a'},{id:'yellow',name:'Yellow',c:'#f2b42c'},{id:'red',name:'Red',c:'#ff5a4a'},{id:'cyan',name:'Cyan',c:'#4ae8ff'}];
function applyOpt(){
  const q=opt.quality;
  renderer.setPixelRatio(q==='low'?.7:q==='medium'?1:Math.min(window.devicePixelRatio||1,2));
  sun.castShadow=q!=='low';resize();
  const c=$('cross');c.className=opt.cross==='cross'?'':'x-'+opt.cross;
  c.style.setProperty('--cc',(CROSSCOL.find(x=>x.id===opt.crossCol)||CROSSCOL[0]).c);
}
let setFrom='home';
function optRow(el,items,cur,on){
  el.textContent='';
  items.forEach(it=>{
    const b=document.createElement('button');b.type='button';b.className='dif';b.textContent=it.name;
    b.setAttribute('aria-pressed',cur(it)?'true':'false');
    b.addEventListener('click',()=>{on(it);saveOpt();applyOpt();sfx.ui();settingsPage();});
    el.appendChild(b);
  });
}
function settingsPage(){
  $('s-fov').value=opt.fov;$('s-fovv').textContent=opt.fov+'°';
  $('s-sens').value=sens;$('s-sensv').textContent=sens.toFixed(1)+'×';
  optRow($('s-quality'),QUALITY,x=>x.id===opt.quality,x=>{opt.quality=x.id;});
  optRow($('s-cross'),CROSS,x=>x.id===opt.cross,x=>{opt.cross=x.id;});
  optRow($('s-crosscol'),CROSSCOL,x=>x.id===opt.crossCol,x=>{opt.crossCol=x.id;});
  optRow($('s-bots'),[{id:'voice',name:'Call-outs '+(opt.voice?'on':'off')},{id:'adapt',name:'Adapt to me '+(opt.adapt?'on':'off')}],x=>opt[x.id],x=>{opt[x.id]=!opt[x.id];});
  keysUI();
}
function openSettings(from){setFrom=from;rebinding=null;settingsPage();show('settings');}
function closeSettings(){rebinding=null;if(setFrom==='pause')showPause();else toHome();}
$('s-fov').addEventListener('input',()=>{opt.fov=+$('s-fov').value;saveOpt();$('s-fovv').textContent=opt.fov+'°';});
$('s-sens').addEventListener('input',()=>{sens=+$('s-sens').value;try{localStorage.setItem('gf-sens',sens);}catch(e){}$('s-sensv').textContent=sens.toFixed(1)+'×';settingsUI();});
applyOpt();

/* controller: sticks move and aim, triggers aim and fire */
const gp={was:[],move:false};
function padFrame(dt){
  let p=null;
  try{const L=navigator.getGamepads?navigator.getGamepads():[];for(const x of L)if(x&&x.connected&&x.axes.length>=4){p=x;break;}}catch(e){}
  if(!p)return;
  const dz=v=>Math.abs(v)<.18?0:v, B=i=>!!(p.buttons[i]&&(p.buttons[i].pressed||p.buttons[i].value>.4)), hit=i=>B(i)&&!gp.was[i];
  if(hit(9)){if(state==='paused')resume();else pause();}
  if(state==='play'){
    const lx=dz(p.axes[0]), ly=dz(p.axes[1]), rx=dz(p.axes[2]), ry=dz(p.axes[3]);
    if(lx||ly||gp.move){joy.x=lx;joy.y=-ly;gp.move=!!(lx||ly);keys.ShiftLeft=B(10)||Math.hypot(lx,ly)>.92;}
    const k=(zooming&&!player.knife?camera.fov/75:1)*sens*dt;
    player.yaw-=rx*Math.abs(rx)*3.4*k;player.pitch=Math.max(-1.45,Math.min(1.45,player.pitch-ry*Math.abs(ry)*2.6*k));
    if(hit(7)){trigger=true;triggerFresh=true;}else if(!B(7)&&gp.was[7])trigger=false;
    if(hit(6))zooming=!player.knife;else if(!B(6)&&gp.was[6])zooming=false;
    if(hit(0))jump();
    if(hit(1)){keys.KeyC=true;startSlide();}else if(!B(1)&&gp.was[1])keys.KeyC=false;
    if(hit(2))reload();
    if(hit(3))nextSlot();
    if(hit(4))throwNade();
    if(hit(5))dash();
    if(hit(11))useSlot(2);
    if(hit(12))setView(!tpView);
    if(hit(13))useKey();
    if(hit(14))throwNade('smoke');
    if(hit(15))throwNade('flash');
  }
  if(state==='play'||state==='dead'){if(hit(8))showBoard(true);else if(!B(8)&&gp.was[8])showBoard(false);}
  for(let i=0;i<16;i++)gp.was[i]=B(i);
}

/* ================= rank and achievements ================= */
const RANKS=[[0,'Bronze'],[1100,'Silver'],[1250,'Gold'],[1450,'Platinum'],[1700,'Diamond'],[2000,'Legend']];
function rankName(r){let n=RANKS[0][1];for(const [v,name] of RANKS)if(r>=v)n=name;return n;}
let rankLine='', lastWon=false;
function rankMatch(ev){
  lastWon=!!ev.won;rankLine='';
  if(net.on||mode==='range')return;
  const mul={easy:.6,normal:1,hard:1.4,insane:1.8}[DIFF.id]||1, was=rankName(career.rating);
  const d=ev.won?Math.round(25*mul):-Math.round(15/mul);
  career.rating=Math.max(0,career.rating+d);
  const now=rankName(career.rating);
  rankLine=' Rating '+(d>=0?'+':'')+d+' ('+now+' '+Math.round(career.rating)+').';
  if(now!==was&&d>0)note('Promoted to '+now);
}
function rankUI(){$('rankline').textContent='Rank: '+rankName(career.rating)+' · '+Math.round(career.rating);}
const ACH=[
  {id:'first',name:'First blood',desc:'Get your first kill.',t:ev=>ev.kill},
  {id:'k100',name:'Centurion',desc:'Reach 100 kills.',t:()=>career.kills>=100},
  {id:'k1000',name:'One-person army',desc:'Reach 1,000 kills.',t:()=>career.kills>=1000},
  {id:'heads',name:'Sharpshooter',desc:'Get 50 headshot kills.',t:()=>career.heads>=50},
  {id:'knife',name:'Up close',desc:'Get 25 kills with the knife.',t:()=>career.knife>=25},
  {id:'spree',name:'Unstoppable',desc:'Get 10 kills in one life.',t:ev=>ev.kill&&streak>=10},
  {id:'flawless',name:'Untouched',desc:'Win a match without dying.',t:ev=>ev.match&&ev.won&&player.deaths===0&&mode!=='range'&&!isSurv()},
  {id:'insane',name:'Nerves of steel',desc:'Win a match on Insane.',t:ev=>ev.match&&ev.won&&DIFF.id==='insane'&&!net.on&&mode!=='range'&&!isSurv()},
  {id:'wave10',name:'Last one standing',desc:'Reach wave 10 in Survival.',t:ev=>ev.match&&mode==='surv'&&wave.n>=10},
  {id:'zom5',name:'Exterminator',desc:'Reach wave 5 in Zombies.',t:ev=>ev.match&&mode==='zom'&&wave.n>=5},
  {id:'race',name:'Full rack',desc:'Win a Gun Race.',t:ev=>ev.match&&ev.won&&mode==='race'},
  {id:'range40',name:'Dead eye',desc:'Score 40 on the Target Range.',t:ev=>ev.match&&mode==='range'&&range.score>=40},
  {id:'flags',name:'Flag runner',desc:'Capture 5 flags.',t:()=>career.caps>=5},
  {id:'tour',name:'Tourist',desc:'Finish a match on every map.',t:()=>Object.keys(career.maps).length>=MAPS.length},
  {id:'daily3',name:'Regular',desc:'Finish 3 daily challenges.',t:()=>career.stars>=3}
];
function achCheck(ev){
  for(const a of ACH){
    if(career.ach[a.id])continue;
    let ok=false;try{ok=!!a.t(ev);}catch(e){}
    if(ok){career.ach[a.id]=1;note('Achievement: '+a.name);}
  }
}
function achUI(){
  const ul=$('cach');ul.textContent='';
  for(const a of ACH){
    const li=document.createElement('li');if(career.ach[a.id])li.className='got';
    const b=document.createElement('b');b.textContent=a.name;const s=document.createElement('span');s.textContent=a.desc;li.append(b,s);ul.appendChild(li);
  }
}

/* ================= emotes, the end pose and the final-kill replay ================= */
let emoteT=0, emoteN=0, lastKill=null, finale=null, poseA=0;
function emote(){
  if(state!=='play'||emoteT>0||player.mounted||player.zip)return;
  emoteT=2.4;emoteN++;tone('triangle',660,990,.12,.05);
}
function emotePose(dt){   // called for your own body each frame
  const a=avatar, t=performance.now()/1000, won=state==='won';
  const kind=won?(lastWon?'dance':'sad'):emoteT>0?(emoteN%2?'wave':'dance'):'';
  if(kind==='dance'){
    a.g.position.y+=Math.abs(Math.sin(t*8))*.18;a.g.rotation.y+=Math.sin(t*4)*.5;
    a.armR.rotation.set(-2.7+Math.sin(t*8)*.4,.2,0);a.armL.rotation.set(-2.7-Math.sin(t*8)*.4,-.2,0);
  }else if(kind==='wave'){a.armR.rotation.set(-2.9,0,.5*Math.sin(t*11));a.armL.rotation.set(-1.3,-.7,0);}
  else if(kind==='sad'){a.g.rotation.x=.3;a.armR.rotation.set(-.15,0,0);a.armL.rotation.set(-.15,0,0);}
  else{a.armR.rotation.set(-1.2,.38,0);a.armL.rotation.set(-1.3,-.7,0);}
  a.gun.visible=!kind;
}
function poseCam(dt){   // behind the end screen: your character, pleased or not
  if(state!=='won'||finale||mode==='range')return false;
  poseA+=dt*.25;
  const a=player.yaw+Math.PI+Math.sin(poseA)*.5;
  camera.position.set(player.pos.x+Math.sin(a)*-3.4,player.pos.y+1.7,player.pos.z+Math.cos(a)*-3.4);
  camera.lookAt(player.pos.x,player.pos.y+1.25,player.pos.z);
  return true;
}
function endShow(){   // a short look at the kill that ended the match, then the end screen
  if(lastKill&&performance.now()-lastKill.at<700&&!reduced){
    finale={t:1.9,x:lastKill.x,z:lastKill.z,a:Math.random()*6};$('finale').hidden=false;hideMenu();
    tone('sine',220,110,1.6,.08);
  }else{show('end');unlockMouse();}
}
function finaleCam(dt){
  const f=finale;if(!f)return false;
  if(state!=='won'){finale=null;$('finale').hidden=true;return false;}
  f.t-=dt;f.a+=dt*.55;
  for(const e of enemies)if(!e.alive&&e.dying>0&&!e.remote){e.dying=Math.max(.02,e.dying-dt*.3);e.g.rotation.x=-(1-e.dying/.5)*1.5;}   // the fall plays out slowly
  camera.position.set(f.x+Math.sin(f.a)*4.6,2.3,f.z+Math.cos(f.a)*4.6);camera.lookAt(f.x,1,f.z);
  if(f.t<=0){finale=null;$('finale').hidden=true;show('end');unlockMouse();}
  return true;
}

/* ================= rooms: marking a spot, chat and map voting ================= */
const pings=[];
function pingAt(p,who){
  const m=new THREE.Mesh(new THREE.OctahedronGeometry(.35),new THREE.MeshBasicMaterial({color:0xf2b42c,fog:false,depthTest:false,transparent:true,opacity:.9}));
  m.position.set(p.x,p.y+1.3,p.z);m.renderOrder=5;scene.add(m);pings.push({m,x:p.x,z:p.z,until:performance.now()+6000});
  blip(1175,.08,.06);if(who)feed(who+' <span>marked a spot</span>');
}
function ping(){
  if(state!=='play')return;
  camera.getWorldDirection(tmpD);ray.set(camera.position,tmpD);ray.far=120;
  const h=ray.intersectObjects(solids.concat(floor),false)[0];if(!h)return;
  pingAt(h.point,'');
  if(net.on)netSend({t:'ping',p:[r2(h.point.x),r2(h.point.y),r2(h.point.z)]});
}
function pingFrame(){
  const now=performance.now();
  for(let i=pings.length-1;i>=0;i--){const q=pings[i];q.m.rotation.y+=.05;if(now>q.until){scene.remove(q.m);q.m.geometry.dispose();q.m.material.dispose();pings.splice(i,1);}}
}
function chatLine(who,text){
  const el=$('chatlog'), d=document.createElement('div'), b=document.createElement('b');
  b.textContent=who+': ';d.append(b,document.createTextNode(text));el.appendChild(d);
  while(el.children.length>5)el.firstChild.remove();
  setTimeout(()=>d.remove(),9000);blip(880,.04,.03);
}
function chatOpen(){
  if(!net.on||(state!=='play'&&state!=='dead'))return;
  const i=$('chatin');clearInput();i.hidden=false;i.value='';setTimeout(()=>i.focus(),0);
}
function chatClose(){const i=$('chatin');i.hidden=true;i.blur();}
$('chatin').addEventListener('keydown',e=>{
  e.stopPropagation();
  if(e.code==='Enter'){
    const s=$('chatin').value.replace(/[\u0000-\u001f]/g,'').trim().slice(0,80);
    if(s&&net.on){chatLine('You',s);netSend({t:'chat',s});}
    chatClose();
  }else if(e.code==='Escape')chatClose();
});
function netMsg(m){   // a chat line or a marked spot from someone else in the room
  const from=net.players[m.f];if(!from||m.f===net.id)return;
  if(m.t==='chat'){const s=String(m.s||'').replace(/[\u0000-\u001f]/g,'').slice(0,80);if(s)chatLine(netName(m.f),s);}
  else if(m.t==='ping'&&Array.isArray(m.p)&&state!=='menu'){
    const me=net.players[net.id];
    if(mode==='team'&&me&&(from.tm|0)!==(me.tm|0))return;   // only your own team sees it
    const v=new THREE.Vector3(+m.p[0]||0,+m.p[1]||0,+m.p[2]||0);
    if(Math.abs(v.x)<=HALF+2&&Math.abs(v.z)<=HALF+2&&Math.abs(v.y)<40)pingAt(v,netName(m.f));
  }
}
function voteOpts(){   // the host offers three maps to vote on
  const all=MAPS.map((M,i)=>i).sort(()=>Math.random()-.5);net.opts=all.slice(0,3);
  for(const id in net.players)net.players[id].v=-1;
}
function netVote(i){
  if(!net.on)return;
  if(net.host){net.players.h.v=i;lobbyUI();}else netTx(net.hostConn,{t:'vote',v:i});
}
function voteWinner(){   // the map with most votes, or -1 if nobody voted
  const n=[0,0,0];let any=false;
  for(const id in net.players){const v=net.players[id].v;if(v>=0&&v<3){n[v]++;any=true;}}
  if(!any||!net.opts)return -1;
  const best=Math.max(...n), tied=[0,1,2].filter(k=>n[k]===best);
  return net.opts[tied[Math.floor(Math.random()*tied.length)]];
}
function voteUI(){
  const el=$('lvotes'), o=net.opts;
  if(!o||o.length!==3){el.hidden=true;return;}
  el.hidden=false;const box=$('lvotebtns');box.textContent='';
  const me=net.players[net.id], n=[0,0,0];
  for(const id in net.players){const v=net.players[id].v;if(v>=0&&v<3)n[v]++;}
  o.forEach((mi,k)=>{
    if(!MAPS[mi])return;
    const b=document.createElement('button');b.type='button';b.className='dif';b.textContent=MAPS[mi].name+' · '+n[k];
    b.setAttribute('aria-pressed',me&&me.v===k?'true':'false');
    b.addEventListener('click',()=>{sfx.ui();netVote(k);});box.appendChild(b);
  });
}

/* wire the new once-a-frame work in */
{
  const base=moreFrame;
  moreFrame=function(dt){
    if(emoteT>0){emoteT-=dt;if(state!=='play')emoteT=0;}
    padFrame(dt);pingFrame();base(dt);
  };
  const baseReset=moreReset;
  moreReset=function(){baseReset();finale=null;$('finale').hidden=true;emoteT=0;for(const q of pings)scene.remove(q.m);pings.length=0;};
}
rankUI();
