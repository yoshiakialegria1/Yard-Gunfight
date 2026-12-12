'use strict';
/* Bot models, game modes, teams and target selection. */

/* ---------- enemies ---------- */
const enemies=[];
const TYPES={
  grunt: {hp:100,speed:3.6,s:1,   dmg:[4,3],rate:[.9,.9], burst:3,acc:1,   near:7,far:16,push:0, flees:true},
  runner:{hp:60, speed:6.0,s:.86, dmg:[3,2],rate:[.6,.6], burst:4,acc:.8,  near:3,far:9, push:.5,flees:true},
  heavy: {hp:240,speed:2.4,s:1.28,dmg:[5,3],rate:[1.2,.8],burst:6,acc:1.05,near:6,far:20,push:0, flees:false}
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
function makeEnemy(i){
  // chunky cartoon outlaw: big head and fists, barrel chest, short legs, bandana, boots
  const type=ORDER[i%ORDER.length], T=TYPES[type];
  const g=new THREE.Group();g.rotation.order='YXZ';g.scale.setScalar(T.s);
  const std=(color,rough)=>new THREE.MeshStandardMaterial({color,roughness:rough||.75});
  const vests=[0x4a63a8,0x3f7a6a,0x7a4f8a,0x8a6a3a], hairs=[0xe8641c,0x6b3d1e,0xd9b24a,0x2a2422];
  const vest=std(type==='runner'?0xa33a2e:type==='heavy'?0x2f3138:vests[i%vests.length],.55);
  const hair=std(type==='heavy'?0x2a2422:hairs[i%hairs.length]);
  const scarf=std(type==='runner'?0x2f7a4a:type==='heavy'?0xd9a520:0xc4322a);
  const skin=std(0xe9b48f), shirt=std(0xe6dcc6), pants=std(0x4d5f7d), leather=std(0x6b4226), dark=std(0x1c1d20,.5), white=std(0xf4f1e8), steel=std(0x8d939b,.4);
  const hasHat=type==='heavy'||(type==='grunt'&&i%2===0), hasPack=type!=='runner';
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
  add(g,C(.5,.42,.62),vest,0,1.18,0,false).scale.z=.82;              // barrel chest in a vest
  add(g,S(.5),vest,0,1.44,0,false).scale.set(1,.34,.8);              // rounded shoulders
  add(g,B(.1,.5,.06),leather,-.26,1.2,.37,null).rotation.z=.25;      // strap
  add(g,B(.1,.5,.06),leather,.26,1.2,.37,null).rotation.z=-.25;
  add(g,C(.27,.27,.14),scarf,0,1.52,0,false);                         // bandana knot round the neck
  const flap=add(g,new THREE.ConeGeometry(.3,.36,4),scarf,0,1.36,.3,false);flap.rotation.set(Math.PI+.25,Math.PI/4,0);flap.scale.z=.45;
  // big head
  add(g,S(.31),skin,0,1.8,0,true).scale.set(1.08,1,1);
  add(g,S(.25),skin,0,1.68,.07,true).scale.set(1.15,.8,1);            // heavy jaw
  add(g,S(.075),skin,0,1.78,.31,true);                                // nose
  add(g,B(.24,.07,.04),white,0,1.64,.29,true);                        // grin
  add(g,B(.06,.06,.04),dark,-.12,1.84,.28,true);add(g,B(.06,.06,.04),dark,.12,1.84,.28,true);
  add(g,B(.16,.05,.06),hair,-.13,1.91,.27,true).rotation.z=-.3;       // angry brows
  add(g,B(.16,.05,.06),hair,.13,1.91,.27,true).rotation.z=.3;
  add(g,S(.09),skin,-.33,1.78,0,true);add(g,S(.09),skin,.33,1.78,0,true); // ears
  add(g,S(.32),hair,0,1.92,-.05,true).scale.set(1.05,.75,1.05);       // hair
  add(g,B(.1,.26,.14),hair,-.3,1.72,.08,true);add(g,B(.1,.26,.14),hair,.3,1.72,.08,true); // sideburns
  if(hasHat){
    const hat=std(type==='heavy'?0x1f1a17:0x8a5a34);
    add(g,C(.56,.56,.05),hat,0,2.08,0,true).rotation.x=-.06;
    add(g,C(.24,.3,.28),hat,0,2.24,0,true);
    add(g,C(.31,.31,.07),scarf,0,2.14,0,true);
  }else{
    for(const [x,z,r] of [[-.12,.16,-.5],[.06,.2,-.7],[.2,.1,-.4],[0,0,-.1]]){const q=add(g,new THREE.ConeGeometry(.13,.34,6),hair,x,2.14,z,true);q.rotation.set(-r,0,-x);}
  }
  // thick arms, rolled sleeves, huge fists; both aim forward
  const arm=(x,rx,ry)=>{const p=new THREE.Group();p.position.set(x,1.42,0);p.rotation.set(rx,ry,0);g.add(p);
    add(p,S(.19),shirt,0,0,0,false);add(p,C(.16,.15,.26),shirt,0,-.16,0,false);
    add(p,C(.13,.17,.34),skin,0,-.44,0,false);add(p,S(.19),skin,0,-.7,0,false);return p;};
  arm(.56,-1.2,.38);arm(-.56,-1.3,-.7);
  if(hasPack){add(g,S(.34),leather,0,1.2,-.42,false).scale.set(1.1,1,.8);add(g,B(.5,.1,.14),dark,0,1.44,-.4,null);}
  // oversized revolver
  const gun=new THREE.Group();gun.position.set(.16,1.2,.66);g.add(gun);
  const gs=type==='heavy'?1.35:1;gun.scale.setScalar(gs);
  add(gun,B(.1,.14,.3),steel,0,0,0,null);const br=add(gun,C(.045,.045,.42),steel,0,.03,.34,null);br.rotation.x=Math.PI/2;
  const cy=add(gun,C(.09,.09,.16),vest,0,-.01,.02,null);cy.rotation.x=Math.PI/2;
  add(gun,B(.08,.22,.1),leather,0,-.16,-.12,null).rotation.x=-.35;
  const mats=[vest,hair,scarf,skin,shirt,pants,leather,dark,white,steel];
  const e={g,gun,parts,mats,type,T,P:PATTERNS[PAT_ORDER[i%PAT_ORDER.length]],s:T.s,hp:T.hp,alive:false,active:false,dying:0,respawn:0,fire:1,seen:0,strafe:1,strafeT:0,stuck:0,side:1,flashT:0,legL,legR,walk:Math.random()*6};
  for(const m of parts)m.userData.e=e;
  return e;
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
  if(mode==='surv'){wave.spawned++;const k=wave.n-1;e.maxHp*=1+k*.1;e.spdMul=1+Math.min(.45,k*.04);if(wave.n%5===0&&!wave.boss){wave.boss=true;makeBoss(e);}}
  e.hp=e.maxHp;e.alive=true;e.dying=0;e.seen=0;e.fire=1+Math.random();e.flee=false;e.fleeT=0;e.fleeCd=0;e.dodgeCd=0;e.burstLeft=botBurst(e);e.stuck=0;e.tgt=null;e.pickT=0;
  e.mag=botMag(e);e.rel=0;e.hideT=0;e.dashT=0;e.dashCd=1+Math.random()*2;e.vy=0;e.slideT=0;e.slideCd=2;e.jumpCd=1+Math.random()*2;e.cr=1;e.g.position.y=0;e.waitT=0;e.flankT=0;e.flankCd=Math.random()*3;
  for(const m of e.mats)m.emissive.setHex(0);
  scene.add(e.g);
}
function placeEnemies(){
  const n=net.on||mode==='range'?0:MAPS[mapIndex].count, allies=isTeam()?Math.floor((n-1)/2):0;
  let given=0;teamScore[0]=teamScore[1]=0;resetMode();
  enemies.forEach((e,i)=>{
    if(e.remote)return;
    scene.remove(e.g);e.alive=false;e.dying=0;e.active=i<n;e.kills=0;e.deaths=0;e.name=NAMES[i];e.obj=i%3!==0;e.respawn=0;e.buddy=null;e.lead=0;unBoss(e);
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
    if(e.active&&mode!=='surv')spawnEnemy(e);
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
  {id:'range',name:'Target Range',desc:'No bots. Hit as many moving targets as you can in 60 seconds. A bullseye is worth 3.'}
];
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
function waveQuota(){return 4+wave.n*2;}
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
  if(mode!=='surv')return true;
  if(time<wave.startAt||wave.spawned>=waveQuota())return false;
  let a=0;for(const o of enemies)if(o.alive)a++;
  return a<Math.min(MAPS[mapIndex].count,2+wave.n);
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
  }else if(mode==='surv'){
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
function isAliveT(t){return t===player?(state==='play'||(mode==='gun'&&state==='dead')):t.alive;}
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
