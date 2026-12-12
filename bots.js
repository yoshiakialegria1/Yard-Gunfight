'use strict';
/* Bot models, game modes, teams and target selection. */

/* ---------- enemies ---------- */
const enemies=[];
const TYPES={
  grunt: {hp:100,speed:3.6,s:1,   dmg:[4,3],rate:[.9,.9], burst:3,acc:1,   near:7,far:16,push:0, flees:true},
  runner:{hp:60, speed:6.0,s:1,   dmg:[3,2],rate:[.6,.6], burst:4,acc:.8,  near:3,far:9, push:.5,flees:true},
  heavy: {hp:240,speed:2.4,s:1,   dmg:[5,3],rate:[1.2,.8],burst:6,acc:1.05,near:6,far:20,push:0, flees:false}
};
const ORDER=['grunt','grunt','runner','grunt','heavy','runner','grunt','grunt','runner','heavy'];
/* Every bot fights its own way.
   near/far: the distance band it wants to fight in · speed, acc, dmg, burst, pause, react: multipliers on its type */
const PATTERNS={
  rusher:    {name:'Rusher',    near:2, far:5, speed:1.2, acc:.9,  dmg:1,   burst:1.5,pause:.8, react:.7},   // charges in, zig-zagging, and fights point blank
  flanker:   {name:'Flanker',   near:5, far:12,speed:1.1, acc:1,   dmg:1,   burst:1,  pause:1,  react:.9},   // circles round to come at you from the side or behind
  skirmisher:{name:'Skirmisher',near:7, far:16,speed:1.05,acc:1.1, dmg:1,   burst:1,  pause:.9, react:1},    // fires a burst, ducks out of sight, comes back
  sniper:    {name:'Sniper',    near:16,far:34,speed:.95, acc:1.6, dmg:3.2, burst:0,  pause:1.9,react:1.5},  // keeps its distance, stands still, single heavy shots
  gunner:    {name:'Gunner',    near:6, far:18,speed:.95, acc:.85, dmg:1,   burst:2,  pause:.8, react:1},    // holds its ground and lays down long bursts
  ambusher:  {name:'Ambusher',  near:4, far:10,speed:1,   acc:1.25,dmg:1.2, burst:1.3,pause:1,  react:.4}    // waits behind cover for you to come close
};
const PAT_ORDER=['skirmisher','flanker','rusher','sniper','gunner','flanker','ambusher','skirmisher','rusher','gunner'];
const uniforms=[0x4f6b3a,0x35607d,0x6a5a8a,0x3f6f66];
/* Twelve characters. Every one is the same size; they differ in clothes, colours and headgear.
   body and trim are the two colours that team modes repaint (blue or red). */
const CHARS=[
  {name:'Outlaw',  body:0x4a63a8,trim:0xc4322a,skin:0xe9b48f,shirt:0xe6dcc6,pants:0x4d5f7d,hair:0xe8641c,head:'spikes',pack:true},
  {name:'Sheriff', body:0x8a6a3a,trim:0xd9a520,skin:0xe2a57c,shirt:0xf1ead8,pants:0x3d4a5c,hair:0x6b3d1e,head:'hat',hat:0x8a5a34,star:true},
  {name:'Bandit',  body:0x2f3138,trim:0x7a1f1a,skin:0xd9a07a,shirt:0x55514a,pants:0x2b2f38,hair:0x2a2422,head:'hat',hat:0x1f1a17,mask:true,pack:true},
  {name:'Soldier', body:0x4f6b3a,trim:0x2f3d24,skin:0xc98f68,shirt:0x6f7d4c,pants:0x46583a,hair:0x3a2a1c,head:'helmet',hat:0x3f5230,pack:true},
  {name:'Ninja',   body:0x23262c,trim:0xb3261e,skin:0xe9b48f,shirt:0x1b1d22,pants:0x1b1d22,hair:0x111214,head:'hood',hat:0x1b1d22},
  {name:'Robot',   body:0x7d8790,trim:0x25c2d6,skin:0xaab3bb,shirt:0x5c656d,pants:0x4a5158,hair:0x25c2d6,head:'box'},
  {name:'Punk',    body:0x1d1d22,trim:0xe83e8c,skin:0xf0c3a3,shirt:0xf3efe4,pants:0x30323a,hair:0xe83e8c,head:'mohawk'},
  {name:'Astronaut',body:0xe9ecef,trim:0xe8641c,skin:0xe9b48f,shirt:0xcfd4d9,pants:0xdfe3e7,hair:0x6b3d1e,head:'bubble',hat:0xf3f5f7,pack:true},
  {name:'Pirate',  body:0x1f3a5c,trim:0xc4322a,skin:0xcf9a72,shirt:0xf4f1e8,pants:0x3a2c22,hair:0x2a2422,head:'bandana',patch:true},
  {name:'Knight',  body:0x8d939b,trim:0x3558b8,skin:0xe2a57c,shirt:0x6a7078,pants:0x555b63,hair:0x3558b8,head:'knight',hat:0x9aa0a8},
  {name:'Zombie',  body:0x6a4a3a,trim:0x4a5a2c,skin:0x8fb87a,shirt:0x9a9478,pants:0x4a4f58,hair:0x3a4a2a,head:'messy'},
  {name:'Wrestler',body:0xd0392b,trim:0xf2b42c,skin:0xd9a07a,shirt:0xd9a07a,pants:0x2b3f8a,hair:0xd0392b,head:'luchador'}
];
function makeEnemy(i,ch){
  // chunky cartoon fighter: big head and fists, barrel chest, short legs, boots
  const type=ORDER[i%ORDER.length], T=TYPES[type];
  if(ch===undefined)ch=i%CHARS.length;
  const K=CHARS[ch]||CHARS[0];
  const g=new THREE.Group();g.rotation.order='YXZ';g.scale.setScalar(T.s);
  const std=(color,rough)=>new THREE.MeshStandardMaterial({color,roughness:rough||.75});
  const glow=color=>new THREE.MeshStandardMaterial({color,roughness:.4,emissive:color,emissiveIntensity:.7});
  const vest=std(K.body,.55), scarf=std(K.trim), hair=std(K.hair);
  const skin=std(K.skin,K.head==='box'?.4:.75), shirt=std(K.shirt), pants=std(K.pants), leather=std(K.head==='box'?0x3a4046:0x6b4226), dark=std(0x1c1d20,.5), white=std(0xf4f1e8), steel=std(0x8d939b,.4);
  const parts=[];
  const add=(parent,geo,mat,x,y,z,head)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;parent.add(m);if(head!==null){m.userData={e:null,head:!!head};parts.push(m);}return m;};
  const B=(w,h,d)=>new THREE.BoxGeometry(w,h,d), S=r=>new THREE.SphereGeometry(r,12,9), C=(rt,rb,h)=>new THREE.CylinderGeometry(rt,rb,h,12);
  // short legs with big boots, swinging from the hip
  const leg=x=>{const p=new THREE.Group();p.position.set(x,.62,0);g.add(p);
    add(p,C(.17,.16,.36),pants,0,-.16,0,false);add(p,C(.2,.2,.1),leather,0,-.34,0,false);
    add(p,B(.32,.3,.48),leather,0,-.47,.06,false);add(p,B(.34,.06,.52),dark,0,-.59,.07,false);return p;};
  const legL=leg(-.22),legR=leg(.22);
  legL.children.concat(legR.children).forEach(m=>{m.userData.leg=true;});   // leg hits do less damage
  add(g,C(.4,.36,.24),pants,0,.7,0,false).scale.z=.8;                // hips
  add(g,C(.43,.43,.1),leather,0,.84,0,false).scale.z=.82;            // belt
  add(g,B(.14,.12,.06),steel,0,.84,.36,null);                         // buckle
  add(g,C(.5,.42,.62),vest,0,1.18,0,false).scale.z=.82;              // barrel chest
  add(g,S(.5),vest,0,1.44,0,false).scale.set(1,.34,.8);              // rounded shoulders
  if(K.head==='box'){add(g,B(.3,.2,.04),glow(K.trim),0,1.24,.4,null);}                         // robot chest light
  else if(K.head==='luchador'){add(g,B(.5,.12,.04),scarf,0,.98,.37,null);}                     // champion's belt
  else{add(g,B(.1,.5,.06),leather,-.26,1.2,.37,null).rotation.z=.25;add(g,B(.1,.5,.06),leather,.26,1.2,.37,null).rotation.z=-.25;}   // straps
  if(K.star)add(g,B(.13,.13,.04),glow(0xf2b42c),-.2,1.34,.4,null).rotation.z=Math.PI/4;      // sheriff's badge
  add(g,C(.27,.27,.14),scarf,0,1.52,0,false);                         // collar or bandana knot
  if(K.head==='spikes'||K.head==='hat'||K.head==='bandana'){const flap=add(g,new THREE.ConeGeometry(.3,.36,4),scarf,0,1.36,.3,false);flap.rotation.set(Math.PI+.25,Math.PI/4,0);flap.scale.z=.45;}
  // big head
  const face=K.head!=='box'&&K.head!=='knight'&&K.head!=='hood'&&K.head!=='luchador';
  if(K.head==='box'){
    add(g,B(.62,.52,.56),skin,0,1.82,0,true);
    add(g,B(.46,.12,.04),glow(K.trim),0,1.86,.29,true);                // visor
    add(g,B(.22,.04,.04),dark,0,1.68,.29,true);
    add(g,C(.02,.02,.26),steel,.16,2.2,0,true);add(g,S(.06),glow(0xff4a3a),.16,2.34,0,true);   // antenna
    add(g,C(.08,.08,.1),steel,-.34,1.82,0,true).rotation.z=Math.PI/2;add(g,C(.08,.08,.1),steel,.34,1.82,0,true).rotation.z=Math.PI/2;
  }else{
    add(g,S(.31),skin,0,1.8,0,true).scale.set(1.08,1,1);
    add(g,S(.25),skin,0,1.68,.07,true).scale.set(1.15,.8,1);          // heavy jaw
  }
  if(face){
    add(g,S(.075),skin,0,1.78,.31,true);                                // nose
    if(K.mask)add(g,S(.27),scarf,0,1.66,.08,true).scale.set(1.15,.62,1.02);   // bandit's mask over the mouth
    else add(g,B(.24,.07,.04),K.head==='messy'?dark:white,0,1.64,.29,true);   // grin
    add(g,B(.06,.06,.04),dark,-.12,1.84,.28,true);
    if(K.patch){add(g,B(.13,.11,.04),dark,.12,1.84,.29,true);add(g,B(.5,.03,.03),dark,.02,1.9,.26,true).rotation.z=-.18;}   // eyepatch
    else add(g,B(.06,.06,.04),K.head==='messy'?glow(0xd9e84a):dark,.12,1.84,.28,true);
    add(g,B(.16,.05,.06),hair,-.13,1.91,.27,true).rotation.z=-.3;       // angry brows
    add(g,B(.16,.05,.06),hair,.13,1.91,.27,true).rotation.z=.3;
    if(K.head!=='bubble'&&K.head!=='helmet'){add(g,S(.09),skin,-.33,1.78,0,true);add(g,S(.09),skin,.33,1.78,0,true);}   // ears
  }
  const hatM=K.hat!==undefined?std(K.hat,.6):hair;
  const cap=()=>add(g,S(.32),hair,0,1.92,-.05,true).scale.set(1.05,.75,1.05);
  switch(K.head){
    case 'hat':
      cap();add(g,B(.1,.26,.14),hair,-.3,1.72,.08,true);add(g,B(.1,.26,.14),hair,.3,1.72,.08,true);
      add(g,C(.56,.56,.05),hatM,0,2.08,0,true).rotation.x=-.06;add(g,C(.24,.3,.28),hatM,0,2.24,0,true);add(g,C(.31,.31,.07),scarf,0,2.14,0,true);break;
    case 'spikes':
      cap();add(g,B(.1,.26,.14),hair,-.3,1.72,.08,true);add(g,B(.1,.26,.14),hair,.3,1.72,.08,true);
      for(const [x,z,r] of [[-.12,.16,-.5],[.06,.2,-.7],[.2,.1,-.4],[0,0,-.1]]){const q=add(g,new THREE.ConeGeometry(.13,.34,6),hair,x,2.14,z,true);q.rotation.set(-r,0,-x);}break;
    case 'helmet':
      add(g,new THREE.SphereGeometry(.37,14,9,0,Math.PI*2,0,Math.PI*.55),hatM,0,1.88,0,true);add(g,C(.39,.39,.04),hatM,0,1.86,0,true);
      add(g,B(.06,.2,.04),dark,-.3,1.7,.14,true);add(g,B(.06,.2,.04),dark,.3,1.7,.14,true);break;   // chin strap
    case 'hood':
      add(g,S(.35),hatM,0,1.8,-.01,true).scale.set(1.06,1.05,1.02);
      add(g,B(.44,.1,.06),skin,0,1.85,.3,true);                                   // only the eyes show
      add(g,B(.06,.05,.04),dark,-.11,1.85,.33,true);add(g,B(.06,.05,.04),dark,.11,1.85,.33,true);
      add(g,C(.36,.36,.07),scarf,0,1.98,0,true);                                  // headband
      add(g,B(.07,.3,.03),scarf,.1,1.86,-.36,true).rotation.x=.3;break;
    case 'mohawk':
      for(let k=0;k<5;k++){const q=add(g,new THREE.ConeGeometry(.09,.36,5),hair,0,2.2-Math.abs(k-1.5)*.03,.2-k*.11,true);q.rotation.x=(k-2)*.22;}
      add(g,S(.03),steel,.33,1.72,.03,true);break;                                // earring
    case 'bubble':
      cap();
      {const gl=new THREE.MeshStandardMaterial({color:0xbfe6ff,roughness:.1,metalness:.3,transparent:true,opacity:.32});add(g,S(.46),gl,0,1.84,.02,true).castShadow=false;}
      add(g,C(.36,.4,.12),hatM,0,1.5,0,true);add(g,B(.5,.5,.2),hatM,0,1.22,-.42,false);   // collar ring and air tank
      break;
    case 'bandana':
      add(g,new THREE.SphereGeometry(.335,14,9,0,Math.PI*2,0,Math.PI*.5),scarf,0,1.84,0,true);
      add(g,S(.08),scarf,.3,1.86,-.18,true);add(g,B(.06,.22,.03),scarf,.32,1.72,-.22,true);   // knot and tail
      add(g,B(.1,.2,.14),hair,-.3,1.7,.08,true);add(g,B(.1,.2,.14),hair,.3,1.7,.08,true);
      add(g,B(.22,.09,.04),hair,0,1.56,.27,true);break;                           // beard
    case 'knight':
      add(g,C(.36,.36,.5),hatM,0,1.8,0,true);add(g,new THREE.SphereGeometry(.36,14,8,0,Math.PI*2,0,Math.PI*.5),hatM,0,2.04,0,true);
      add(g,B(.46,.06,.05),dark,0,1.86,.34,true);                                 // eye slit
      for(const x of [-.1,0,.1])add(g,B(.03,.16,.04),dark,x,1.68,.35,true);       // breathing holes
      add(g,B(.08,.34,.36),hair,0,2.34,-.04,true);break;                          // plume
    case 'messy':
      cap();for(const [x,z,r] of [[-.2,.1,.5],[.18,.14,-.4],[.02,-.12,.2],[-.06,.2,-.6]]){const q=add(g,new THREE.ConeGeometry(.1,.26,5),hair,x,2.1,z,true);q.rotation.set(r,0,r*1.4);}break;
    case 'luchador':
      add(g,S(.33),vest,0,1.8,0,true).scale.set(1.09,1.02,1.03);add(g,S(.26),vest,0,1.68,.075,true).scale.set(1.16,.8,1);
      add(g,B(.13,.1,.04),white,-.12,1.85,.3,true).rotation.z=.25;add(g,B(.13,.1,.04),white,.12,1.85,.3,true).rotation.z=-.25;   // eye patches
      add(g,B(.05,.05,.04),dark,-.12,1.85,.32,true);add(g,B(.05,.05,.04),dark,.12,1.85,.32,true);
      add(g,B(.2,.07,.04),scarf,0,1.63,.31,true);add(g,B(.06,.3,.04),scarf,0,2.02,.24,true).rotation.x=-.5;break;
  }
  // thick arms and huge fists; both aim forward
  const bare=K.head==='luchador', gloved=K.head==='bubble'||K.head==='box'||K.head==='knight'||K.head==='hood';
  const arm=(x,rx,ry)=>{const p=new THREE.Group();p.position.set(x,1.42,0);p.rotation.set(rx,ry,0);g.add(p);
    add(p,S(.19),bare?skin:shirt,0,0,0,false);add(p,C(.16,.15,.26),bare?skin:shirt,0,-.16,0,false);
    add(p,C(.13,.17,.34),gloved?shirt:skin,0,-.44,0,false);add(p,S(.19),gloved?(K.head==='hood'?dark:vest):skin,0,-.7,0,false);return p;};
  const armR=arm(.56,-1.2,.38), armL=arm(-.56,-1.3,-.7);
  if(K.pack&&K.head!=='bubble'){add(g,S(.34),leather,0,1.2,-.42,false).scale.set(1.1,1,.8);add(g,B(.5,.1,.14),dark,0,1.44,-.4,null);}
  if(K.head==='knight'||K.head==='luchador'){add(g,B(.9,.7,.04),scarf,0,1.1,-.38,null).rotation.x=.12;}   // cape
  // oversized revolver
  const gun=new THREE.Group();gun.position.set(.16,1.2,.66);g.add(gun);
  add(gun,B(.1,.14,.3),steel,0,0,0,null);const br=add(gun,C(.045,.045,.42),steel,0,.03,.34,null);br.rotation.x=Math.PI/2;
  const cy=add(gun,C(.09,.09,.16),dark,0,-.01,.02,null);cy.rotation.x=Math.PI/2;
  add(gun,B(.08,.22,.1),leather,0,-.16,-.12,null).rotation.x=-.35;
  const mats=[vest,hair,scarf];   // team modes repaint the first and third; every one flashes when hit
  g.traverse(o=>{const m=o.material;if(m&&!mats.includes(m)&&m.emissiveIntensity===1&&!m.transparent)mats.push(m);});
  const e={g,gun,parts,mats,type,T,ch,armR,armL,P:PATTERNS[PAT_ORDER[i%PAT_ORDER.length]],s:T.s,hp:T.hp,alive:false,active:false,dying:0,respawn:0,fire:1,seen:0,strafe:1,strafeT:0,stuck:0,side:1,flashT:0,legL,legR,walk:Math.random()*6};
  for(const m of parts)m.userData.e=e;
  return e;
}
// give an existing fighter (your own body, or another player's) a different character
function reskin(e,ch){
  const n=makeEnemy(0,ch), was=e.g, inScene=!!was.parent;
  n.g.position.copy(was.position);n.g.rotation.copy(was.rotation);n.g.visible=was.visible;
  scene.remove(was);was.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material&&o.material.dispose)o.material.dispose();});
  for(const k of ['g','gun','parts','mats','legL','legR','armR','armL','ch'])e[k]=n[k];
  for(const m of e.parts)m.userData.e=e;
  e.c0=undefined;e.tagCv=null;e.crown=null;
  if(inScene)scene.add(e.g);
}
function botBurst(e){return Math.max(1,Math.round(e.T.burst*e.P.burst));}
function botMag(e){return e.P===PATTERNS.sniper?4:e.type==='heavy'?30:e.type==='runner'?16:12;}
// a flanker picks a spot off to one side of its target and gets its own route there
function planFlank(e,tp){
  const p=e.g.position, a0=Math.atan2(p.x-tp.x,p.z-tp.z);
  for(let i=0;i<6;i++){
    const a=a0+(Math.random()<.5?-1:1)*(1.5+Math.random()*1.1), r=7+Math.random()*4;
    const x=Math.max(-HALF+3,Math.min(HALF-3,tp.x+Math.sin(a)*r)), z=Math.max(-HALF+3,Math.min(HALF-3,tp.z+Math.cos(a)*r));
    if(navBlocked[cellOf(z)*NAV+cellOf(x)])continue;
    if(!e.ff)e.ff=new Int16Array(NAV*NAV);
    e.fx=x;e.fz=z;flow({x,z},e.ff);e.flankT=7;e.flankCd=9+Math.random()*4;return;
  }
  e.flankCd=3;
}
function spawnEnemy(e){
  const s=mode==='elim'||mode==='ctf'?sideSpot(e.team):freeSpot(20);e.g.position.set(s.x,0,s.z);e.g.rotation.x=0;unBoss(e);e.carry=null;e.nadeCd=time+4+Math.random()*10;e.maxHp=e.T.hp*(hostile(player,e)?DIFF.hp:1);e.spdMul=1;e.lastShot=-9;
  if(isSurv()){wave.spawned++;const k=wave.n-1;e.maxHp*=1+k*.1;e.spdMul=1+Math.min(.45,k*.04);if(wave.n%5===0&&!wave.boss){wave.boss=true;makeBoss(e);}}
  e.gun.visible=mode!=='zom';e.turret=null;if(mode==='zom'){e.maxHp*=.55;e.spdMul*=1.3;}
  e.hp=e.maxHp;e.alive=true;e.dying=0;e.seen=0;e.fire=1+Math.random();e.flee=false;e.fleeT=0;e.fleeCd=0;e.dodgeCd=0;e.burstLeft=botBurst(e);e.stuck=0;e.tgt=null;e.pickT=0;
  e.mag=botMag(e);e.rel=0;e.hideT=0;e.dashT=0;e.dashCd=1+Math.random()*2;e.vy=0;e.slideT=0;e.slideCd=2;e.jumpCd=1+Math.random()*2;e.cr=1;e.g.position.y=0;e.waitT=0;e.flankT=0;e.flankCd=Math.random()*3;
  for(const m of e.mats)m.emissive.setHex(0);
  scene.add(e.g);
}
function placeEnemies(){
  const n=net.on||mode==='range'?0:mode==='zom'?10:MAPS[mapIndex].count, allies=isTeam()?Math.floor((n-1)/2):0;
  let given=0;teamScore[0]=teamScore[1]=0;resetMode();
  const cast=CHARS.map((K,k)=>k).sort(()=>Math.random()-.5);   // a fresh mix of characters each match
  if(mode==='zom')cast.fill(10);                                // except in Zombies
  enemies.forEach((e,i)=>{
    if(e.remote)return;
    scene.remove(e.g);if(i<n&&e.ch!==cast[i%cast.length])reskin(e,cast[i%cast.length]);
    e.alive=false;e.dying=0;e.active=i<n;e.kills=0;e.deaths=0;e.name=NAMES[i];e.obj=i%3!==0;e.respawn=0;e.buddy=null;e.lead=0;unBoss(e);
    if(e.c0===undefined){
      e.c0=e.mats[0].color.getHex();e.c2=e.mats[2].color.getHex();
      e.tag=new THREE.Mesh(new THREE.ConeGeometry(.16,.3,4),new THREE.MeshBasicMaterial({color:0x4aa3ff}));
      e.tag.rotation.x=Math.PI;e.tag.position.y=2.85;e.g.add(e.tag);
    }
    if(isTeam()){
      const ally=i%2===1&&given<allies;if(ally)given++;
      e.team=ally?0:1;
      e.mats[0].color.setHex(ally?0x2f62d0:0xc0392b);e.mats[2].color.setHex(ally?0xa9d1ff:0xffd0b0);
    }else{
      e.team=mode==='ffa'?i+1:1;
      e.mats[0].color.setHex(e.c0);e.mats[2].color.setHex(e.c2);
    }
    e.tag.visible=isTeam()&&e.team===0;
    if(e.active&&!isSurv())spawnEnemy(e);
  });
  if(isTeam())for(const tm of [0,1]){   // pair up the bots on each team
    const L=enemies.filter(e=>e.active&&!e.remote&&e.team===tm);
    for(let i=0;i+1<L.length;i+=2){L[i].buddy=L[i+1];L[i+1].buddy=L[i];L[i+1].lead=1;}
  }
}
for(let i=0;i<10;i++)enemies.push(makeEnemy(i));

const ray=new THREE.Raycaster();
const tmpD=new THREE.Vector3(),tmpA=new THREE.Vector3(),tmpB=new THREE.Vector3(),tmpC=new THREE.Vector3();
function eye(){return tmpC.set(player.pos.x+Math.cos(player.yaw)*player.lean*.45,player.pos.y+player.eyeH,player.pos.z-Math.sin(player.yaw)*player.lean*.45);}
const MODES=[
  {id:'gun', name:'Manhunt',     desc:'You against every bot. Get 20 kills before they take you down 10 times.'},
  {id:'ffa', name:'Free-for-All',desc:'Everyone fights everyone. First to 15 kills wins.'},
  {id:'team',name:'Team Fight',  desc:'Blue against red, with bots on your side. First team to 25.',team:true,goal:25},
  {id:'koth',name:'King of the Hill',desc:'Blue against red. Hold the marked zone to score. First team to 100.',team:true,goal:100},
  {id:'elim',name:'Elimination', desc:'Blue against red with one life each round. First team to win 4 rounds.',team:true,goal:4},
  {id:'ctf', name:'Capture the Flag',desc:'Blue against red. Take their flag and carry it back to your base. First team to 3.',team:true,goal:3},
  {id:'surv',name:'Survival',    desc:'One life against waves of bots that keep getting tougher. A boss turns up every fifth wave.'},
  {id:'zom', name:'Zombies',     desc:'One life against waves of zombies. They cannot shoot, but they are fast and they bite.'},
  {id:'race',name:'Gun Race',    desc:'Every kill hands you the next gun. Get a kill with all twelve before the bots take you down 10 times.'},
  {id:'range',name:'Target Range',desc:'No bots. Hit as many moving targets as you can in 60 seconds. A bullseye is worth 3.'}
];
const isSurv=()=>mode==='surv'||mode==='zom', isHunt=()=>mode==='gun'||mode==='race';
function modeDef(){return MODES.find(m=>m.id===mode);}
function isTeam(){return !!modeDef().team;}
const FFA_GOAL=15, TEAM_GOAL=25, GUN_GOAL=20, GUN_LIVES=10, NAMES=['Rusty','Dusty','Buck','Hank','Clem','Jeb','Mabel','Otis','Wade','Zeke'];
// how good the bots you fight are; bots on your own team always play at Normal
const DIFFS=[
  {id:'easy',  name:'Easy',  acc:.6, dmg:.7, react:.9, speed:.9, pause:1.4,hp:.85,dodge:.5},
  {id:'normal',name:'Normal',acc:1,  dmg:1,  react:.5, speed:1,  pause:1,  hp:1,  dodge:1},
  {id:'hard',  name:'Hard',  acc:1.3,dmg:1.3,react:.3, speed:1.1,pause:.75,hp:1.15,dodge:1.5},
  {id:'insane',name:'Insane',acc:1.7,dmg:1.7,react:.15,speed:1.2,pause:.55,hp:1.3,dodge:2}
];
let DIFF=DIFFS[1];
try{const d=DIFFS.find(x=>x.id===localStorage.getItem('gf-diff'));if(d)DIFF=d;}catch(e){}
let mode='gun';const teamScore=[0,0];
// state for the objective modes: the hill, the elimination round and the survival wave
const hill={x:0,z:0,r:6,until:0,acc:0,owner:-2,mesh:null,mats:[],field:new Int16Array(NAV*NAV)};
const round={n:1,over:0};
const wave={n:1,spawned:0,killed:0,startAt:0};
const HILL_COL=[0x4aa3ff,0xff5a4a,0xf2b42c,0xf3efe4];
function waveQuota(){return mode==='zom'?6+wave.n*3:4+wave.n*2;}
function sideSpot(team){
  let s=freeSpot(0);
  for(let i=0;i<60;i++){if(team?s.x>10:s.x<-10)break;s=freeSpot(0);}
  return s;
}
function moveHill(){
  let s=freeSpot(0);
  for(let i=0;i<60;i++){if(Math.abs(s.x)<HALF-9&&Math.abs(s.z)<HALF-9&&Math.hypot(s.x-hill.x,s.z-hill.z)>14)break;s=freeSpot(0);}
  hill.x=s.x;hill.z=s.z;hill.until=time+40;hill.acc=0;hill.owner=-2;
  hill.mesh.position.set(s.x,0,s.z);flow(s,hill.field);
}
function resetMode(){
  if(!hill.mesh){
    hill.mesh=new THREE.Group();
    const mk=(geo,op)=>{const m=new THREE.MeshBasicMaterial({color:0xf3efe4,transparent:true,opacity:op,depthWrite:false,side:THREE.DoubleSide});hill.mats.push(m);const o=new THREE.Mesh(geo,m);hill.mesh.add(o);return o;};
    const disc=mk(new THREE.CircleGeometry(hill.r,40),.2);disc.rotation.x=-Math.PI/2;disc.position.y=.05;
    const ring=mk(new THREE.RingGeometry(hill.r-.3,hill.r,48),.85);ring.rotation.x=-Math.PI/2;ring.position.y=.07;
    const beam=mk(new THREE.CylinderGeometry(.3,.3,40,8,1,true),.3);beam.position.y=20;
    scene.add(hill.mesh);
  }
  hill.mesh.visible=mode==='koth';hill.x=hill.z=99;
  if(mode==='koth')moveHill();
  round.n=1;round.over=0;
  if(typeof placePacks==='function'){placePacks();placeProps();clearSmokes();resetStats();}
  wave.n=1;wave.spawned=0;wave.killed=0;wave.startAt=time+1.5;wave.boss=false;
  if(typeof extrasReset==='function')extrasReset();
}
function canRespawn(e){
  if(mode==='elim')return false;
  if(!isSurv())return true;
  if(time<wave.startAt||wave.spawned>=waveQuota())return false;
  let a=0;for(const o of enemies)if(o.alive)a++;
  return a<(mode==='zom'?Math.min(10,3+wave.n):Math.min(MAPS[mapIndex].count,2+wave.n));
}
function nextRound(){
  round.over=0;round.n++;
  for(const e of enemies)if(e.active){e.dying=0;spawnEnemy(e);}
  respawn(sideSpot(0));player.yaw=-Math.PI/2;player.pitch=0;
  feed('Round '+round.n+'. <span>Fight</span>');hud();
}
// runs every frame of a match: hill scoring, round ends and wave changes
function updateMode(dt){
  if(state==='won')return;
  if(mode==='koth'){
    if(time>=hill.until){moveHill();feed('The hill has <span>moved</span>');sfx.swap();}
    let b=0,r=0;const me=state==='play'&&Math.hypot(player.pos.x-hill.x,player.pos.z-hill.z)<hill.r;
    if(me)b++;
    for(const e of enemies)if(e.alive&&Math.hypot(e.g.position.x-hill.x,e.g.position.z-hill.z)<hill.r){if(e.team)r++;else b++;}
    const own=b&&r?2:b?0:r?1:3;
    if(own!==hill.owner){hill.owner=own;for(const m of hill.mats)m.color.setHex(HILL_COL[own]);}
    if(own<2){
      hill.acc+=dt;
      if(hill.acc>=1){
        hill.acc-=1;teamScore[own]++;if(me&&own===0)blip(880,.05,.04);
        if(teamScore[own]>=modeDef().goal){finish(null);return;}
        hud();
      }
    }
  }else if(mode==='elim'){
    if(round.over){if(time>=round.over)nextRound();return;}
    let b=state==='play'?1:0,r=0;
    for(const e of enemies)if(e.alive){if(e.team)r++;else b++;}
    if(!b||!r){
      const w=b?0:1;teamScore[w]++;
      if(teamScore[w]>=modeDef().goal){finish(null);return;}
      round.over=time+3;feed((w?'Red':'Blue')+' takes round '+round.n+'. <span>'+teamScore[0]+' to '+teamScore[1]+'</span>');
      if(w)tone('sawtooth',294,147,.5,.08);else{blip(659,.1,.08);setTimeout(()=>blip(880,.15,.08),110);}
      hud();
    }
  }else if(isSurv()){
    if(wave.killed>=waveQuota()){
      wave.n++;wave.spawned=0;wave.killed=0;wave.startAt=time+4;wave.boss=false;
      player.hp=Math.min(100,player.hp+40);
      feed('Wave '+wave.n+' incoming. <span>+40 health</span>');blip(523,.1,.08);setTimeout(()=>blip(784,.18,.08),120);
      hud();
    }
  }
  extrasMode(dt);
}
function teamOf(t){return t===player?0:t.team;}
function hostile(a,b){return teamOf(a)!==teamOf(b);}
function posOf(t){return t===player?player.pos:t.g.position;}
function isAliveT(t){return t===player?(state==='play'||(isHunt()&&state==='dead')):t.alive;}
function aimPoint(t,out){return t===player?out.copy(eye()):out.set(t.g.position.x,t.g.position.y+1.6*t.s*(t.cr||1),t.g.position.z);}
function canSee(e,t){
  if(t===player&&state!=='play')return false;
  if(smokes.length&&smokeBlocks(e.g.position,posOf(t)))return false;
  tmpA.set(e.g.position.x,e.g.position.y+1.8*e.s*(e.cr||1),e.g.position.z);
  aimPoint(t,tmpB).sub(tmpA);const d=tmpB.length();tmpB.normalize();
  ray.set(tmpA,tmpB);ray.far=d;
  return ray.intersectObjects(solids,false).length===0;
}
function pickTarget(e){
  let best=null,bs=1e9;const p=e.g.position;
  const consider=t=>{
    if(t===e||!isAliveT(t)||!hostile(e,t))return;
    const q=posOf(t);let d=Math.hypot(q.x-p.x,q.z-p.z);
    if(d<45&&canSee(e,t))d*=.45;       // prefer someone they can already see
    if(t===e.tgt)d*=.8;                // and don't switch targets on a whim
    if(t===player&&time-player.noiseT<2.5)d*=.7;   // gunfire gives you away
    if(d<bs){bs=d;best=t;}
  };
  consider(player);for(const o of enemies)if(o.active)consider(o);
  return best;
}
