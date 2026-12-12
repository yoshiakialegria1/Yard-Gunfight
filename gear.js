'use strict';
/* What you carry and what lies around the map: two gun slots with limited ammo, armour, perks,
   pickups, smoke and flash grenades, crates you can shoot apart and barrels that blow up. */

/* ---------- two gun slots and reserve ammo ---------- */
const SIDEARMS=GUNS.map((g,i)=>i).filter(i=>GUNS[i].cls==='Sidearm');
let loadout2=SIDEARMS[0], curSlot=0;
try{const i=parseInt(localStorage.getItem('gf-gun2'),10);if(SIDEARMS.includes(i))loadout2=i;}catch(e){}
const slots=[{gun:0,ammo:0,res:0},{gun:0,ammo:0,res:0}];
function resFor(g){return g.mag>=100?g.mag:g.mag===1?6:g.mag*3;}
function refillAll(){
  for(const k of slots){const g=GUNS[k.gun];k.ammo=g.mag;k.res=resFor(g);}
  player.ammo=slots[curSlot].ammo;
}
function setLoadout(){
  slots[0].gun=loadout;slots[1].gun=loadout2;curSlot=0;equip(loadout);refillAll();hud();
}
function useSlot(s){
  if(state!=='play')return;
  if(player.mounted)unmount();
  if(s===2){if(!player.knife)slots[curSlot].ammo=player.ammo;setKnife(true);return;}
  if(!player.knife&&s===curSlot)return;
  if(!player.knife)slots[curSlot].ammo=player.ammo;
  curSlot=s;const k=slots[s];
  player.knife=false;player.level=k.gun;player.ammo=k.ammo;player.reloading=0;player.burstLeft=0;player.cool=.3;vmSwap=1;zooming=false;
  buildGun(GUNS[k.gun]);sfx.swap();hud();
}
function nextSlot(){useSlot(player.knife?0:curSlot===0?1:2);}
function finishReload(g){
  const k=slots[curSlot], take=Math.min(g.mag-player.ammo,k.res);
  player.ammo+=take;k.res-=take;k.ammo=player.ammo;
}
function dryFire(){   // empty magazine: reload if there is ammo left, otherwise change to something that works
  if(slots[curSlot].res>0){reload();return;}
  const o=slots[1-curSlot];
  sfx.empty();feed('Out of ammo. <span>'+(o.ammo+o.res>0?GUNS[o.gun].name:'Knife')+'</span>');
  useSlot(o.ammo+o.res>0?1-curSlot:2);
}

/* ---------- perks ---------- */
const PERKS=[
  {id:'hands',name:'Quick Hands',desc:'Reload 30% faster.'},
  {id:'gren', name:'Grenadier',  desc:'One extra frag grenade each life.'},
  {id:'quiet',name:'Quiet',      desc:'Your gunfire does not draw bots to you.'},
  {id:'run',  name:'Runner',     desc:'Move 8% faster.'},
  {id:'tough',name:'Tough',      desc:'Start each life with 25 armour.'}
];
let perk='hands';
try{const p=localStorage.getItem('gf-perk');if(PERKS.some(x=>x.id===p))perk=p;}catch(e){}
function freshLife(){   // what you have each time you spawn
  player.nades=perk==='gren'?3:2;player.smokes=1;player.flashes=1;player.armor=perk==='tough'?25:0;
  refillAll();
}
function soak(d){const a=Math.min(player.armor||0,d*.5);player.armor-=a;return d-a;}   // armour takes half of each hit

/* ---------- pickups: health, ammo and armour ---------- */
const PACK_COL={hp:0x35c46a,ammo:0xf2b42c,armor:0x4aa3ff};
function placePacks(){
  for(const k of packs)scene.remove(k.m);packs.length=0;
  if(typeof net!=='undefined'&&net.on)return;
  for(const kind of ['hp','hp','hp','ammo','ammo','armor']){
    let s=freeSpot(0);
    for(let t=0;t<30&&packs.some(k=>Math.hypot(k.x-s.x,k.z-s.z)<10);t++)s=freeSpot(0);
    const c=PACK_COL[kind], m=new THREE.Group(), mat=(col,em)=>new THREE.MeshStandardMaterial({color:col,roughness:.5,emissive:col,emissiveIntensity:em});
    const box=new THREE.Mesh(new THREE.BoxGeometry(.55,.4,.55),mat(kind==='ammo'?0x4a5238:0xf3efe4,.2));box.castShadow=true;m.add(box);
    if(kind==='ammo'){m.add(new THREE.Mesh(new THREE.BoxGeometry(.57,.1,.57),mat(c,.3)));}
    else if(kind==='armor'){const s2=new THREE.Mesh(new THREE.BoxGeometry(.36,.42,.57),mat(c,.3)), s3=new THREE.Mesh(new THREE.BoxGeometry(.57,.42,.36),mat(c,.3));m.add(s2,s3);}
    else for(const [w,h,d] of [[.36,.12,.57],[.12,.36,.57],[.36,.42,.12],[.12,.42,.36]])m.add(new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(c,.3)));
    m.position.set(s.x,.5,s.z);scene.add(m);
    const k={m,x:s.x,z:s.z,t:0,kind,field:null};
    if(kind==='hp'){k.field=new Int16Array(NAV*NAV);flow(s,k.field);}   // so hurt bots can find their way to it
    packs.push(k);
  }
}
function updatePacks(dt){
  for(const k of packs){
    if(!k.m.visible){if(time>=k.t)k.m.visible=true;continue;}
    k.m.rotation.y+=dt*1.6;k.m.position.y=.5+(reduced?0:Math.sin(time*2.4+k.x)*.08);
    if(state!=='play'||player.pos.y>1.2||Math.hypot(player.pos.x-k.x,player.pos.z-k.z)>1.3)continue;
    if(k.kind==='hp'){if(player.hp>=100)continue;player.hp=Math.min(100,player.hp+50);feed('Health pack. <span>+50</span>');}
    else if(k.kind==='armor'){if(player.armor>=50)continue;player.armor=50;feed('Armour. <span>50</span>');}
    else{
      if(slots.every(s=>s.res>=resFor(GUNS[s.gun])))continue;
      for(const s of slots)s.res=resFor(GUNS[s.gun]);feed('Ammo. <span>Full reserve</span>');
    }
    k.m.visible=false;k.t=time+(k.kind==='hp'?20:30);
    blip(660,.08,.07);setTimeout(()=>blip(990,.14,.07),90);hud();
  }
}

/* ---------- smoke and flash ---------- */
const smokes=[];
function smokeAt(p){
  const ms=[];
  for(let i=0;i<8;i++){
    const m=new THREE.Mesh(new THREE.SphereGeometry(1.5+Math.random()*1.1,10,8),new THREE.MeshBasicMaterial({color:0xb9bdc0,transparent:true,opacity:0,depthWrite:false}));
    m.position.set(p.x+(Math.random()-.5)*5,1+Math.random()*1.6,p.z+(Math.random()-.5)*5);scene.add(m);ms.push(m);
  }
  smokes.push({x:p.x,z:p.z,r:4.6,born:time,end:time+9,ms});hiss('lowpass',1800,400,.9,.12);
}
function updateSmokes(dt){
  for(let i=smokes.length-1;i>=0;i--){
    const s=smokes[i], a=Math.min(1,(time-s.born)/.7,(s.end-time)/2);
    for(const m of s.ms){m.material.opacity=Math.max(0,a)*.62;m.rotation.y+=dt*.2;}
    if(time>=s.end){for(const m of s.ms){scene.remove(m);m.geometry.dispose();m.material.dispose();}smokes.splice(i,1);}
  }
}
function clearSmokes(){for(const s of smokes)for(const m of s.ms){scene.remove(m);m.geometry.dispose();m.material.dispose();}smokes.length=0;}
function smokeBlocks(a,b){   // does the straight line from a to b pass through a smoke cloud?
  for(const s of smokes){
    if(time-s.born<.4)continue;
    const dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((s.x-a.x)*dx+(s.z-a.z)*dz)/l2));
    if(Math.hypot(a.x+dx*t-s.x,a.z+dz*t-s.z)<s.r)return true;
  }
  return false;
}
function flashAt(p){
  puff(p,0xffffff,3.5,.25);tone('sine',3200,2600,.5,.08);bang(2,.2,.1);
  for(const e of enemies){if(!e.alive||e.remote)continue;if(Math.hypot(e.g.position.x-p.x,e.g.position.z-p.z)<13)e.blind=time+3.5;}
  const d=p.distanceTo(eye());
  if(d<11&&state==='play'){
    tmpA.copy(p).sub(eye()).normalize();camera.getWorldDirection(tmpB);
    const k=(tmpA.dot(tmpB)>.1?1:.35)*(1-d/14)*(reduced?.45:1);
    const el=$('flashfx');el.style.transition='none';el.style.opacity=k.toFixed(2);
    requestAnimationFrame(()=>{el.style.transition='opacity 2.2s ease-in';el.style.opacity=0;});
  }
}
function detonate(r,p){
  if(r.kind==='smoke')smokeAt(p);else if(r.kind==='flash')flashAt(p);else explode(p,r.g,r.by);
}

/* ---------- crates you can shoot apart, barrels that blow up ---------- */
const props=[];
function removeProp(pr){
  scene.remove(pr.m);pr.m.geometry.dispose();pr.m.material.dispose();
  let i=solids.indexOf(pr.m);if(i>=0)solids.splice(i,1);
  i=boxes.indexOf(pr.box);if(i>=0)boxes.splice(i,1);
  i=props.indexOf(pr);if(i>=0)props.splice(i,1);
}
function placeProps(){
  while(props.length)removeProp(props[0]);
  if(typeof net!=='undefined'&&net.on)return;
  for(let i=0;i<12;i++){
    const barrel=i<5, s=freeSpot(4);
    if(Math.hypot(s.x,s.z)<3||props.some(q=>Math.hypot(q.x-s.x,q.z-s.z)<2.5)||packs.some(q=>Math.hypot(q.x-s.x,q.z-s.z)<2))continue;
    const h=barrel?1.2:1.1, w=barrel?.9:1.1;
    const m=barrel?new THREE.Mesh(new THREE.CylinderGeometry(.45,.45,h,14),new THREE.MeshStandardMaterial({color:0xb5332a,roughness:.6,emissive:0x3a0d08}))
                  :new THREE.Mesh(new THREE.BoxGeometry(w,h,w),new THREE.MeshStandardMaterial({color:0xa9824f,roughness:.9,map:tex('planks')}));
    if(barrel){const band=new THREE.Mesh(new THREE.CylinderGeometry(.47,.47,.16,14),new THREE.MeshStandardMaterial({color:0xf2b42c,roughness:.6}));band.position.y=.15;m.add(band);}
    m.position.set(s.x,h/2,s.z);m.castShadow=m.receiveShadow=true;scene.add(m);
    const pr={m,x:s.x,z:s.z,h,barrel,hp:barrel?40:70,box:{x0:s.x-w/2,x1:s.x+w/2,z0:s.z-w/2,z1:s.z+w/2,h}};
    m.userData.prop=pr;solids.push(m);boxes.push(pr.box);props.push(pr);
  }
  buildNav();
}
function hitProp(pr,dmg,by){
  if(pr.hp<=0)return;
  pr.hp-=dmg;if(pr.hp>0)return;
  tmpC.set(pr.x,pr.h/2,pr.z);const p=tmpC.clone();
  removeProp(pr);
  if(pr.barrel)explode(p,{dmg:120},by);
  else{for(let i=0;i<4;i++){tmpB.set(p.x+(Math.random()-.5),p.y+Math.random()*.6,p.z+(Math.random()-.5));puff(tmpB,0xa9824f,.3,.35);}bang(.5,.12,.12);}
}
function propsBlast(p,by){
  for(const pr of props.slice()){const d=Math.hypot(pr.x-p.x,pr.z-p.z);if(d<5)hitProp(pr,150*(1-d/5.5),by);if(state==='won')return;}
}

/* ---------- once a frame ---------- */
function gearFrame(dt){
  if(state==='play'||state==='dead')updateSmokes(dt);
}
