'use strict';
/* Third-person view, health packs, damage numbers, the hit-direction marker, kill streaks and settings. */

let tpView=false, sens=1, tpDist=3.6, camDip=0, slowStage=0;
try{
  tpView=localStorage.getItem('gf-tp')==='1';
  const s=+localStorage.getItem('gf-sens');if(s>=.3&&s<=3)sens=s;
}catch(e){}

/* ---------- your own character, seen from behind ---------- */
const avatar=makeEnemy(0);
avatar.mats[0].color.setHex(0x2f62d0);avatar.mats[2].color.setHex(0xf2b42c);
avatar.g.visible=false;scene.add(avatar.g);
let avDie=0, avCr=1, avLeg=0;
function updateAvatar(dt){
  const show=tpView&&state!=='menu';
  avatar.g.visible=show&&tpDist>.9;if(!show)return;   // hidden when the camera is pushed right up against you
  const g=avatar.g, k=Math.min(1,dt*12);
  g.position.copy(player.pos);g.rotation.y=player.yaw+Math.PI;
  avDie+=((state==='dead'?1:0)-avDie)*Math.min(1,dt*7);
  const low=state==='play'&&(player.crouch||player.slideT>0);
  avCr+=((low?.7:1)-avCr)*k;
  g.rotation.x=-avDie*1.5-(player.slideT>0&&state==='play'?.5:0);
  g.scale.set(avatar.s,avatar.s*avCr,avatar.s);
  const sw=state!=='play'?0:!player.onGround?.55:moving?Math.sin(bob)*.75:0;
  avatar.gun.rotation.x+=((player.reloading>0&&state==='play'?.9:0)-avatar.gun.rotation.x)*k;
  avLeg+=(sw-avLeg)*k;avatar.legL.rotation.x=avLeg;avatar.legR.rotation.x=-avLeg;
}
/* camera over the right shoulder; it slides in when a wall is behind you */
const tpPivot=new THREE.Vector3(), tpBack=new THREE.Vector3(), tpHead=new THREE.Vector3();
function tpCamera(dt){
  const cp=Math.cos(player.pitch), rx=Math.cos(player.yaw), rz=-Math.sin(player.yaw);
  const zoom=zooming&&!player.knife&&state==='play', want=zoom?1.8:3.6;
  let side=zoom?.7:.95;
  tpHead.set(player.pos.x,player.pos.y+(state==='dead'?1.1:player.eyeH+.4),player.pos.z);
  tpBack.set(rx,0,rz);ray.set(tpHead,tpBack);ray.near=0;ray.far=side+.3;
  let h=ray.intersectObjects(solids,false);if(h.length)side=Math.max(0,h[0].distance-.3);
  tpPivot.copy(tpHead).addScaledVector(tpBack,side);
  tpBack.set(Math.sin(player.yaw)*cp,-Math.sin(player.pitch),Math.cos(player.yaw)*cp);
  ray.set(tpPivot,tpBack);ray.far=want+.3;
  h=ray.intersectObjects(solids,false);
  let d=h.length?Math.max(.35,h[0].distance-.3):want;
  if(tpBack.y<0&&tpPivot.y+tpBack.y*d<.25)d=Math.max(.35,(tpPivot.y-.25)/-tpBack.y);
  tpDist=d<tpDist?d:tpDist+(d-tpDist)*Math.min(1,dt*7);
  camera.position.copy(tpPivot).addScaledVector(tpBack,tpDist);
  camera.rotation.set(player.pitch+player.recoil,player.yaw+player.recoilYaw,0);
}
/* shots leave your character and go to whatever the crosshair is on */
function tpAim(camO,origin,dir,targets){
  ray.set(camO,dir);ray.near=camO.distanceTo(origin)+.2;ray.far=200;
  const h=ray.intersectObjects(targets,false);ray.near=0;
  if(h.length)tmpA.copy(h[0].point);else tmpA.copy(camO).addScaledVector(dir,150);
  dir.copy(tmpA).sub(origin).normalize();
}
function tpMuzzle(out){avatar.g.updateMatrixWorld();return avatar.g.localToWorld(out.set(.16,1.25,1.15));}
function setView(on){
  tpView=on;tpDist=.5;try{localStorage.setItem('gf-tp',on?'1':'0');}catch(e){}
  if(state==='play')feed(on?'Third-person <span>view</span>':'First-person <span>view</span>');
  settingsUI();
}

/* ---------- health packs ---------- */
const packs=[];
function placePacks(){
  for(const k of packs)scene.remove(k.m);packs.length=0;
  if(typeof net!=='undefined'&&net.on)return;
  for(let i=0;i<3;i++){
    let s=freeSpot(0);
    for(let t=0;t<30&&packs.some(k=>Math.hypot(k.x-s.x,k.z-s.z)<14);t++)s=freeSpot(0);
    const m=new THREE.Group(), mat=c=>new THREE.MeshStandardMaterial({color:c,roughness:.5,emissive:c,emissiveIntensity:.25});
    const box=new THREE.Mesh(new THREE.BoxGeometry(.55,.4,.55),mat(0xf3efe4));box.castShadow=true;m.add(box);
    const a=new THREE.Mesh(new THREE.BoxGeometry(.36,.12,.57),mat(0x35c46a)), b=new THREE.Mesh(new THREE.BoxGeometry(.12,.36,.57),mat(0x35c46a));m.add(a,b);
    const c=new THREE.Mesh(new THREE.BoxGeometry(.36,.42,.12),mat(0x35c46a)), d=new THREE.Mesh(new THREE.BoxGeometry(.12,.42,.36),mat(0x35c46a));m.add(c,d);
    m.position.set(s.x,.5,s.z);scene.add(m);packs.push({m,x:s.x,z:s.z,t:0});
  }
}
function updatePacks(dt){
  for(const k of packs){
    if(!k.m.visible){if(time>=k.t)k.m.visible=true;continue;}
    k.m.rotation.y+=dt*1.6;k.m.position.y=.5+(reduced?0:Math.sin(time*2.4+k.x)*.08);
    if(state==='play'&&player.hp<100&&player.pos.y<1.2&&Math.hypot(player.pos.x-k.x,player.pos.z-k.z)<1.3){
      player.hp=Math.min(100,player.hp+50);k.m.visible=false;k.t=time+20;
      blip(660,.08,.07);setTimeout(()=>blip(990,.14,.07),90);feed('Health pack. <span>+50</span>');hud();
    }
  }
}

/* ---------- damage numbers and where a hit came from ---------- */
const hudEl=$('hud'), dmgEl=$('dmgdir'), dnV=new THREE.Vector3();
let dmgT=0, dmgX=0, dmgZ=0;
function dmgNum(e,amount,head){
  dnV.set(e.g.position.x,2.1*e.s,e.g.position.z).project(camera);
  if(dnV.z>1||Math.abs(dnV.x)>1||Math.abs(dnV.y)>1||hudEl.querySelectorAll('.dn').length>14)return;
  const s=document.createElement('span');s.className='dn'+(head?' head':'');s.textContent=Math.min(999,Math.round(amount));
  s.style.left=((dnV.x*.5+.5)*100+(Math.random()-.5)*3)+'%';s.style.top=((-dnV.y*.5+.5)*100)+'%';
  hudEl.appendChild(s);setTimeout(()=>s.remove(),700);
}
function hitFrom(by){
  if(!by||by===player||!by.g)return;
  dmgX=by.g.position.x;dmgZ=by.g.position.z;dmgT=1.3;
}

/* ---------- kill streaks ---------- */
let streak=0, multi=0, multiT=-9;
function killWord(head){
  streak++;stats.best=Math.max(stats.best,streak);multi=time-multiT<3.5?multi+1:1;multiT=time;
  const m=multi===2?'Double kill. ':multi===3?'Triple kill. ':multi>3?'Multi kill. ':'';
  const s=streak===5?'Killing spree. ':streak===10?'Unstoppable. ':'';
  if(m||s)setTimeout(()=>blip(1320,.14,.07),200);
  return s||m||(head?'Headshot. ':'Kill. ');
}

/* ---------- settings on the pause screen ---------- */
function settingsUI(){
  $('pview').textContent=tpView?'Third person':'First person';
  $('sens').value=sens;$('sensv').textContent=sens.toFixed(1)+'×';
}
$('btn-view').addEventListener('click',()=>{sfx.ui();setView(!tpView);});
$('sens').addEventListener('input',()=>{sens=+$('sens').value;try{localStorage.setItem('gf-sens',sens);}catch(e){}settingsUI();});
settingsUI();

/* ---------- once a frame ---------- */
function viewFrame(dt){
  updateAvatar(dt);updateBars(dt);
  if(state==='play'||state==='dead')updatePacks(dt);
  camDip-=camDip*Math.min(1,dt*9);
  if(dmgT>0){
    dmgT-=dt;
    const dx=dmgX-player.pos.x, dz=dmgZ-player.pos.z;
    const f=-Math.sin(player.yaw)*dx-Math.cos(player.yaw)*dz, r=Math.cos(player.yaw)*dx-Math.sin(player.yaw)*dz;
    dmgEl.style.transform='rotate('+Math.atan2(r,f).toFixed(3)+'rad)';
    dmgEl.style.opacity=state==='play'?Math.max(0,Math.min(1,dmgT)).toFixed(2):0;
  }
}

/* ---------- grenades: G throws one; it bounces and goes off after a short fuse ---------- */
const NADE={dmg:130};
let nadeCd=0;
player.nades=2;player.safeT=0;
function throwNade(){
  if(state!=='play'||player.nades<=0||time<nadeCd)return;
  player.nades--;nadeCd=time+.8;player.safeT=0;
  const dir=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion);
  const m=new THREE.Mesh(new THREE.SphereGeometry(.11,10,8),new THREE.MeshStandardMaterial({color:0x3d4a2c,roughness:.6}));
  m.position.copy(eye()).addScaledVector(dir,.6);
  const vel=dir.multiplyScalar(17);vel.y+=4.5;vel.x+=player.vx*.6;vel.z+=player.vz*.6;
  scene.add(m);rockets.push({m,vel,grav:20,g:NADE,life:1.9,bounce:true});
  sfx.swing();hud();
}

/* ---------- kill feed in the top right ---------- */
const kfeedEl=$('kfeed');
function killFeed(by,victim,mine,onMe){
  const d=document.createElement('div');if(mine)d.className='mine';else if(onMe)d.className='onme';
  const a=document.createElement('b');a.textContent=by||'';const c=document.createElement('b');c.textContent=victim;
  d.append(a,document.createTextNode(by?' ▸ ':''),c);
  kfeedEl.appendChild(d);while(kfeedEl.children.length>4)kfeedEl.firstChild.remove();
  setTimeout(()=>d.remove(),5000);
}

/* ---------- health bars over enemies you have just hit ---------- */
const barV=new THREE.Vector3();
function showBar(e){
  if(!e.bar){e.bar=document.createElement('div');e.bar.className='ehp';e.bar.appendChild(document.createElement('i'));hudEl.appendChild(e.bar);}
  e.barT=2.5;
}
function updateBars(dt){
  for(const e of enemies){
    if(!e.bar)continue;
    if(e.barT>0)e.barT-=dt;
    let on=e.barT>0&&e.alive&&state==='play';
    if(on){barV.set(e.g.position.x,2.45*e.s,e.g.position.z).project(camera);on=barV.z<1&&Math.abs(barV.x)<1&&Math.abs(barV.y)<1;}
    e.bar.style.display=on?'block':'none';
    if(on){e.bar.style.left=((barV.x*.5+.5)*100).toFixed(2)+'%';e.bar.style.top=((-barV.y*.5+.5)*100).toFixed(2)+'%';
      e.bar.firstChild.style.width=Math.max(0,Math.min(100,e.hp/e.maxHp*100)).toFixed(0)+'%';}
  }
}

/* ---------- match stats for the end screen ---------- */
const stats={shots:0,hits:0,heads:0,best:0,pending:false};
function resetStats(){stats.shots=stats.hits=stats.heads=stats.best=0;stats.pending=false;kfeedEl.textContent='';}
function statsLine(){
  const acc=stats.shots?Math.round(Math.min(1,stats.hits/stats.shots)*100):0;
  return ' Accuracy '+acc+'% · '+stats.heads+(stats.heads===1?' headshot':' headshots')+' · best streak '+stats.best+'.';
}
