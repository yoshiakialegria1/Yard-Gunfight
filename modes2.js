'use strict';
/* Extras: stereo sound, bot grenades, bots using health packs, boss waves,
   Capture the Flag, the target range, the kill cam and the weather. */

/* ---------- stereo: a sound on your left comes out of the left speaker ---------- */
function panBus(p){
  if(!actx||!actx.createStereoPanner)return undefined;
  try{
    const dx=p.x-player.pos.x, dz=p.z-player.pos.z, d=Math.hypot(dx,dz)||1;
    const n=actx.createStereoPanner();
    n.pan.value=Math.max(-1,Math.min(1,(Math.cos(player.yaw)*dx-Math.sin(player.yaw)*dz)/d))*.85;
    n.connect(sfxBus);return n;
  }catch(e){return undefined;}
}
function botSteps(){   // footsteps of enemies close by, so you can hear which side they are coming from
  if(!actx||state!=='play')return;
  for(const e of enemies){
    if(!e.alive||!hostile(player,e))continue;
    const n=Math.floor(e.walk/Math.PI);
    if(n===e.stepN)continue;
    e.stepN=n;
    const d=Math.hypot(e.g.position.x-player.pos.x,e.g.position.z-player.pos.z);
    if(d<15)hiss('lowpass',650,200,.07,.13*(1-d/15),0,panBus(e.g.position));
  }
}

/* ---------- bots throw grenades; a red ring shows where one will go off ---------- */
const warns=[];let botNadeT=0;
const WARN_G=new THREE.RingGeometry(4.6,5,40), WARN_D=new THREE.CircleGeometry(4.6,32);
function botNade(e,t){
  const p=e.g.position, q=posOf(t);
  const dx=q.x-p.x+(Math.random()-.5)*3, dz=q.z-p.z+(Math.random()-.5)*3, d=Math.hypot(dx,dz);
  const T=Math.max(.7,Math.min(1.5,d/12)), y0=1.5*e.s;
  const m=new THREE.Mesh(new THREE.SphereGeometry(.12,10,8),new THREE.MeshStandardMaterial({color:0x3d4a2c,roughness:.6,emissive:0xff2a1a,emissiveIntensity:.7}));
  m.position.set(p.x,y0,p.z);scene.add(m);
  const r={m,vel:new THREE.Vector3(dx/T,(-y0+10*T*T)/T,dz/T),grav:20,g:NADE,life:T+.9,bounce:true,kind:'frag',by:e};
  rockets.push(r);
  const w=new THREE.Group(), mat=op=>new THREE.MeshBasicMaterial({color:0xff3a2a,transparent:true,opacity:op,depthWrite:false,side:THREE.DoubleSide});
  const ring=new THREE.Mesh(WARN_G,mat(.9)), disc=new THREE.Mesh(WARN_D,mat(.14));
  ring.rotation.x=disc.rotation.x=-Math.PI/2;w.add(ring,disc);scene.add(w);
  warns.push({r,w});
  e.nadeCd=time+(12+Math.random()*8)*DIFF.pause;botNadeT=time+4;say(e,'nade');
  if(Math.hypot(p.x-player.pos.x,p.z-player.pos.z)<30)hiss('bandpass',900,3600,.14,.1,0,panBus(p));
}
function botNades(){
  if(time<botNadeT||(typeof net!=='undefined'&&net.on)||mode==='range'||mode==='zom')return;
  for(const e of enemies){
    if(!e.alive||e.remote||e.boss||e.turret||!e.tgt||time<e.nadeCd||e.flee||!isAliveT(e.tgt))continue;
    const q=posOf(e.tgt), d=Math.hypot(q.x-e.g.position.x,q.z-e.g.position.z);
    // thrown at someone sitting behind cover, or now and then at someone in the open
    if(d<8||d>24||(e.seen>0&&Math.random()>.35)){e.nadeCd=time+2+Math.random()*2;continue;}
    botNade(e,e.tgt);return;
  }
}
function updateWarns(){
  let near=false;
  for(let i=warns.length-1;i>=0;i--){
    const x=warns[i];
    if(!rockets.includes(x.r)){scene.remove(x.w);for(const c of x.w.children)c.material.dispose();warns.splice(i,1);continue;}
    const p=x.r.m.position;x.w.position.set(p.x,groundAt(p.x,p.z,p.y+.2)+.06,p.z);
    x.w.children[0].material.opacity=.5+.4*Math.sin(time*18);
    if(state==='play'&&hostile(x.r.by,player)&&Math.hypot(p.x-player.pos.x,p.z-player.pos.z)<6.5)near=true;
  }
  const el=$('warn');if(el.hidden===near){el.hidden=!near;if(near)tone('square',1500,1500,.08,.06);}
}
function clearWarns(){for(const x of warns)scene.remove(x.w);warns.length=0;$('warn').hidden=true;}

/* ---------- hurt bots go for a health pack when one is close ---------- */
function hpPackFor(e){
  let best=null,bd=22;const p=e.g.position;
  for(const k of packs){
    if(k.kind!=='hp'||!k.m.visible)continue;
    const d=Math.hypot(k.x-p.x,k.z-p.z);if(d<bd){bd=d;best=k;}
  }
  return best;
}
function botPacks(){
  for(const k of packs){
    if(k.kind!=='hp'||!k.m.visible)continue;
    for(const e of enemies){
      if(!e.alive||e.remote||e.hp>=e.maxHp*.8||Math.hypot(e.g.position.x-k.x,e.g.position.z-k.z)>1.3)continue;
      e.hp=Math.min(e.maxHp,e.hp+e.maxHp*.5);e.flee=false;e.fleeCd=8;
      k.m.visible=false;k.t=time+20;
      if(Math.hypot(k.x-player.pos.x,k.z-player.pos.z)<25)blip(520,.08,.03);
      break;
    }
  }
}

/* ---------- Survival: every fifth wave brings a boss ---------- */
function makeBoss(e){
  e.boss=true;e.name0=e.name;e.name='Boss '+e.name;
  e.maxHp*=6;e.spdMul*=.85;
  if(!e.crown){
    e.crown=new THREE.Mesh(new THREE.CylinderGeometry(.34,.28,.2,6,1,true),new THREE.MeshStandardMaterial({color:0xf2b42c,emissive:0xf2b42c,emissiveIntensity:.6,side:THREE.DoubleSide}));
    e.crown.position.y=2.55;e.g.add(e.crown);
  }
  e.crown.visible=true;
  feed('Boss wave. <span>Bring down '+e.name0+'</span>');tone('sawtooth',110,55,.7,.12);
}
function unBoss(e){
  if(!e.boss)return;
  e.boss=false;e.name=e.name0;if(e.crown)e.crown.visible=false;
}
function bossDown(){
  player.armor=50;for(const s of slots)s.res=resFor(GUNS[s.gun]);
  feed('Boss down. <span>Armour and ammo refilled</span>');
}

/* ---------- Capture the Flag ---------- */
const FLAG_COL=[0x4aa3ff,0xff5a4a];
const flags=[0,1].map(tm=>({tm,home:{x:0,z:0},x:0,z:0,carrier:null,away:false,backAt:0,mesh:null,base:null,
                            field:new Int16Array(NAV*NAV),homeField:new Int16Array(NAV*NAV),fx:1e9,fz:1e9}));
let ctfT=0;
function flagHome(f){f.carrier=null;f.away=false;f.x=f.home.x;f.z=f.home.z;}
function ctfReset(){
  for(const f of flags){
    if(!f.mesh){
      const c=FLAG_COL[f.tm];
      f.mesh=new THREE.Group();
      const pole=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,2.6,8),new THREE.MeshStandardMaterial({color:0xd8d8d8,roughness:.4}));pole.position.y=1.3;
      const cloth=new THREE.Mesh(new THREE.BoxGeometry(.95,.6,.05),new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.45,roughness:.7}));cloth.position.set(.5,2.25,0);
      f.mesh.add(pole,cloth);scene.add(f.mesh);
      f.base=new THREE.Mesh(new THREE.RingGeometry(1.5,1.9,36),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.8,depthWrite:false,side:THREE.DoubleSide}));
      f.base.rotation.x=-Math.PI/2;scene.add(f.base);
    }
    const on=mode==='ctf';f.mesh.visible=f.base.visible=on;
    for(const e of enemies)e.carry=null;
    if(!on){f.carrier=null;continue;}
    let s=sideSpot(f.tm);
    for(let i=0;i<200;i++){if((f.tm?s.x>HALF-14:s.x<-HALF+14)&&Math.abs(s.z)<HALF-6)break;s=freeSpot(0);}
    if(f.tm?s.x<6:s.x>-6)s=sideSpot(f.tm);
    f.home={x:s.x,z:s.z};flow(s,f.homeField);flagHome(f);f.fx=f.fz=1e9;
    f.base.position.set(s.x,.06,s.z);
  }
  ctfT=0;
}
function ctfSay(tm,what){feed((tm?'Red':'Blue')+' flag <span>'+what+'</span>');}
function ctfUpdate(dt){
  const acts=[];if(state==='play')acts.push(player);
  for(const e of enemies)if(e.alive&&!e.remote)acts.push(e);
  for(const f of flags){
    const c=f.carrier;
    if(c){
      if(c===player?state!=='play':!c.alive){   // the carrier went down: the flag stays where they fell
        f.carrier=null;f.backAt=time+20;if(c!==player)c.carry=null;ctfSay(f.tm,'dropped');
      }else{const q=posOf(c);f.x=q.x;f.z=q.z;}
    }
    if(!f.carrier){
      for(const a of acts){
        const q=posOf(a);if(Math.hypot(q.x-f.x,q.z-f.z)>1.5)continue;
        if(teamOf(a)!==f.tm){
          f.carrier=a;f.away=true;if(a!==player)a.carry=f;
          ctfSay(f.tm,a===player?'taken. Run it home':'taken by '+a.name);tone('triangle',520,780,.14,.07);break;
        }else if(f.away){flagHome(f);ctfSay(f.tm,'returned');break;}
      }
      if(f.away&&!f.carrier&&time>=f.backAt){flagHome(f);ctfSay(f.tm,'returned');}
    }
  }
  for(const f of flags){   // carry the other team's flag onto your own base while your flag is there
    const a=f.carrier;if(!a)continue;
    const own=flags[1-f.tm], q=posOf(a);
    if(own.away||Math.hypot(q.x-own.home.x,q.z-own.home.z)>2.2)continue;
    if(a!==player)a.carry=null;
    flagHome(f);teamScore[own.tm]++;
    feed((own.tm?'Red':'Blue')+' team scores. <span>'+teamScore[0]+' to '+teamScore[1]+'</span>');
    if(own.tm)tone('sawtooth',294,147,.5,.08);else{blip(659,.1,.08);setTimeout(()=>blip(880,.15,.08),110);}
    if(a===player&&typeof careerEvent==='function')careerEvent({capture:1});
    if(teamScore[own.tm]>=modeDef().goal){finish(null);return;}
    hud();
  }
  ctfT-=dt;
  if(ctfT<=0){
    ctfT=.35;
    for(const f of flags)if(Math.hypot(f.x-f.fx,f.z-f.fz)>1){f.fx=f.x;f.fz=f.z;flow(f,f.field);}
  }
  for(const f of flags){
    const c=f.carrier;
    f.mesh.visible=!(c===player&&!tpView);
    f.mesh.position.set(f.x,c?(c===player?player.pos.y:0)+.5:0,f.z);
    f.mesh.rotation.y=c?(c===player?player.yaw:c.g.rotation.y+Math.PI):time*.8;
  }
}
const ctfG={f:null,x:0,z:0};
function ctfGoal(e,sees,dist){   // where a bot should be heading in Capture the Flag, or null to just fight
  const mine=flags[e.team?1:0], theirs=flags[e.team?0:1], p=e.g.position;
  const G=(f,q)=>{ctfG.f=f;ctfG.x=q.x;ctfG.z=q.z;return ctfG;};
  if(e.carry)return G(mine.homeField,mine.home);
  if(sees&&dist<10)return null;
  if(mine.away&&!mine.carrier&&Math.hypot(p.x-mine.x,p.z-mine.z)<26)return G(mine.field,mine);
  if(mine.carrier&&isAliveT(mine.carrier)&&(!e.obj||Math.hypot(p.x-mine.x,p.z-mine.z)<20)){e.tgt=mine.carrier;e.pickT=1;return sees?null:G(mine.field,mine);}
  if(e.obj){
    if(!theirs.carrier)return G(theirs.field,theirs);
    return sees?null:G(theirs.field,theirs);     // escort whoever has it
  }
  if(!sees&&Math.hypot(p.x-mine.home.x,p.z-mine.home.z)>9)return G(mine.homeField,mine.home);
  return null;
}

/* ---------- target range: 60 seconds, moving targets, no bots ---------- */
const range={targets:[],score:0,hits:0,endAt:0,best:0};
try{range.best=+localStorage.getItem('gf-range')||0;}catch(e){}
function dropTarget(t){
  scene.remove(t.m);const i=solids.indexOf(t.disc);if(i>=0)solids.splice(i,1);
}
function putTarget(t){
  const s=freeSpot(6);
  t.x0=s.x;t.z0=s.z;t.h=1+Math.random()*1.2;t.ph=Math.random()*6;t.sp=.8+Math.random()*1.4;
  t.amp=Math.random()<.4?0:1.5+Math.random()*2;t.ax=Math.random()<.5?1:0;t.up=true;
  t.m.position.set(s.x,t.h,s.z);scene.add(t.m);if(!solids.includes(t.disc))solids.push(t.disc);
}
function rangeReset(){
  for(const t of range.targets)dropTarget(t);
  range.score=range.hits=0;range.endAt=time+60;
  if(mode!=='range')return;
  while(range.targets.length<7){
    const m=new THREE.Group(), mat=c=>new THREE.MeshStandardMaterial({color:c,roughness:.6,emissive:c,emissiveIntensity:.25});
    const disc=new THREE.Mesh(new THREE.CylinderGeometry(.6,.6,.08,24),mat(0xf3efe4));disc.rotation.x=Math.PI/2;
    const mid=new THREE.Mesh(new THREE.CylinderGeometry(.4,.4,.1,24),mat(0xd0392b));mid.rotation.x=Math.PI/2;
    const eye2=new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,.12,20),mat(0xf2b42c));eye2.rotation.x=Math.PI/2;
    m.add(disc,mid,eye2);
    const t={m,disc,x0:0,z0:0,h:1.5,ph:0,sp:1,amp:0,ax:0,up:false,backAt:0};disc.userData.tgt=t;
    range.targets.push(t);
  }
  for(const t of range.targets)putTarget(t);
}
function rangeHit(t,point){
  if(!t.up)return;
  const bull=point&&point.distanceTo(t.m.position)<.22, pts=bull?3:1;
  range.score+=pts;range.hits++;
  if(stats.pending){stats.pending=false;stats.hits++;}
  t.up=false;t.backAt=time+.45;dropTarget(t);
  puff(t.m.position,bull?0xf2b42c:0xf3efe4,.4,.2);hitMark(bull);if(bull)sfx.ding();else blip(900,.05,.05);
  feed((bull?'Bullseye. ':'Hit. ')+'<span>'+range.score+(range.score===1?' point':' points')+'</span>');hud();
}
function rangeBlast(p){for(const t of range.targets)if(t.up&&t.m.position.distanceTo(p)<4)rangeHit(t,null);}
function rangeUpdate(dt){
  for(const s of slots)s.res=resFor(GUNS[s.gun]);   // ammo never runs out on the range
  for(const t of range.targets){
    if(!t.up){if(time>=t.backAt)putTarget(t);continue;}
    const o=Math.sin(time*t.sp+t.ph)*t.amp;
    t.m.position.x=t.x0+(t.ax?o:0);t.m.position.z=t.z0+(t.ax?0:o);
    t.m.rotation.y=Math.atan2(player.pos.x-t.m.position.x,player.pos.z-t.m.position.z);
    t.m.updateMatrixWorld(true);
  }
  if(time>=range.endAt){finish(null);return;}
  if(Math.floor(time)!==Math.floor(time-dt))hud();
}

/* ---------- kill cam: when you go down, see it from behind whoever got you ---------- */
let killer=null, kcOn=false;
const kcA=new THREE.Vector3(), kcB=new THREE.Vector3();
function killCam(){
  const k=killer;kcOn=false;
  if(state!=='dead'||!k||!k.alive||!k.g||reduced&&false)return false;
  const kp=k.g.position, dx=kp.x-player.pos.x, dz=kp.z-player.pos.z, d=Math.hypot(dx,dz)||1;
  kcA.set(kp.x,kp.y+1.9*k.s,kp.z);kcB.set(dx/d,.28,dz/d).normalize();
  ray.set(kcA,kcB);ray.far=3.6;
  const h=ray.intersectObjects(solids,false), back=h.length?Math.max(.4,h[0].distance-.3):3.4;
  camera.position.copy(kcA).addScaledVector(kcB,back);
  camera.lookAt(player.pos.x,player.pos.y+.5,player.pos.z);
  kcOn=true;return true;
}
function killCamLabel(){
  const el=$('killcam'), on=state==='dead'&&killer&&killer.alive;
  if(el.hidden===!!on)el.hidden=!on;
  if(!on)return;
  const t='Taken down by '+killer.name+(killer.remote?'':' · '+killer.P.name+' · '+Math.max(1,Math.ceil(killer.hp))+' health left');
  if(el.textContent!==t)el.textContent=t;
}

/* ---------- weather and time of day ---------- */
const WEATHERS=[{id:'clear',name:'Clear'},{id:'rain',name:'Rain'},{id:'fog',name:'Fog'},{id:'night',name:'Night'}];
let weather='clear', rain=null, rainT=0;
try{const w=localStorage.getItem('gf-weather');if(WEATHERS.some(x=>x.id===w))weather=w;}catch(e){}
const GREY=new THREE.Color(0x9aa3a8);
function applyWeather(){
  const M=MAPS[mapIndex], fog=scene.fog;
  let light=1, skyK=1;
  fog.near=M.fog[0];fog.far=M.fog[1];fog.color.setHex(M.sky);
  if(weather==='rain'){fog.far*=.7;fog.color.lerp(GREY,.35).multiplyScalar(.7);light=.75;skyK=.6;}
  else if(weather==='fog'){fog.near=1;fog.far=Math.min(fog.far*.3,26);fog.color.lerp(GREY,.5);light=.9;skyK=.8;}
  else if(weather==='night'&&fog.color.r+fog.color.g+fog.color.b>.7){fog.far*=.85;fog.color.multiplyScalar(.26);light=.58;skyK=.26;}   // maps that are already dark stay as they are
  scene.background.copy(fog.color);
  hemi.intensity=Math.max(.3,M.hemi[2]*light);sun.intensity=M.sun[1]*(light<.6?.4:light);
  const thick=weather==='fog';if(sky.material.fog!==thick){sky.material.fog=thick;sky.material.needsUpdate=true;}   // thick fog hides the sky too
  sky.material.color.setScalar(skyK);sunDisc.material.color.setScalar(skyK<1?.6:1);sunDisc.visible=!thick;
  for(const o of mapObjs)o.traverse(c=>{   // clouds and other things that ignore the fog are dimmed by hand
    const m=c.material;if(!m||m.fog!==false||!m.color||m.emissiveMap)return;
    if(c.userData.c0===undefined)c.userData.c0=m.color.getHex();
    m.color.setHex(c.userData.c0).multiplyScalar(skyK);c.visible=!thick;
  });
  if(weather==='rain'&&!rain){
    const N=900, a=new Float32Array(N*6);
    for(let i=0;i<N;i++){const x=(Math.random()-.5)*44,y=Math.random()*22,z=(Math.random()-.5)*44;a.set([x,y,z,x,y-.7,z],i*6);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(a,3));
    rain=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xcfe0ea,transparent:true,opacity:.45,fog:false}));
    rain.frustumCulled=false;scene.add(rain);
  }
  if(rain)rain.visible=weather==='rain';
}
function setWeather(id){weather=id;try{localStorage.setItem('gf-weather',id);}catch(e){}applyWeather();}
function rainFrame(dt){
  if(!rain||!rain.visible)return;
  const a=rain.geometry.attributes.position.array, fall=26*dt;
  for(let i=1;i<a.length;i+=6){a[i]-=fall;a[i+3]-=fall;if(a[i]<0){a[i]+=22;a[i+3]+=22;}}
  rain.geometry.attributes.position.needsUpdate=true;
  rain.position.set(camera.position.x,Math.max(0,camera.position.y-8),camera.position.z);
  if(state==='play'){rainT-=dt;if(rainT<=0){rainT=.35;hiss('highpass',5200,4200,.5,.022);}}
}

/* ---------- once a frame ---------- */
function extrasReset(){if(typeof moreReset==='function')moreReset();clearWarns();ctfReset();rangeReset();killer=null;botNadeT=time+5;for(const e of enemies)e.nadeCd=time+5+Math.random()*12;}
function extrasFrame(dt){
  rainFrame(dt);killCamLabel();
  if(typeof moreFrame==='function')moreFrame(dt);
  if(state!=='play'&&state!=='dead')return;
  botSteps();botNades();updateWarns();botPacks();
}
function extrasMode(dt){   // called from updateMode
  if(mode==='ctf')ctfUpdate(dt);else if(mode==='range')rangeUpdate(dt);
}

/* ---------- bots move like players: they dash, slide, jump and crouch ---------- */
function botDash(e,dx,dz){
  if(e.dashCd>0||e.dashT>0||e.boss)return false;
  const l=Math.hypot(dx,dz);if(l<.01)return false;
  e.dashT=.16;e.dashCd=(2.5+Math.random()*2)*DIFF.pause;e.ddx=dx/l;e.ddz=dz/l;e.slideT=0;
  const p=e.g.position, d=Math.hypot(p.x-player.pos.x,p.z-player.pos.z);
  if(d<30){const b=panBus(p), v=.16*(1-d/30);hiss('bandpass',500,3200,.22,v,0,b);tone('sine',300,700,.15,v*.25,0,b);}
  return true;
}
function botMoves(e,dt,ux,uz,moving,sees,dist,hold,P,D){   // returns a speed multiplier for this frame
  const p=e.g.position, onGround=p.y<=.001;
  e.dashCd-=dt;e.slideCd-=dt;e.jumpCd-=dt;
  // dash: out of a grenade's ring, to break away when hurt, or to close the last few metres
  if(e.dashCd<=0&&e.dashT<=0){
    let nade=null;
    for(const r of rockets)if(r.bounce&&r.kind==='frag'&&r.by!==e&&Math.hypot(r.m.position.x-p.x,r.m.position.z-p.z)<5){nade=r;break;}
    if(nade)botDash(e,p.x-nade.m.position.x,p.z-nade.m.position.z);
    else if(e.wantDash&&moving)botDash(e,ux,uz);
    else if(sees&&moving&&(P===PATTERNS.rusher||e.type==='runner')&&dist>7&&dist<15&&Math.random()<dt*1.2)botDash(e,ux,uz);
    else if(e.carry&&moving&&Math.random()<dt*.8)botDash(e,ux,uz);
  }
  e.wantDash=false;
  if(e.dashT>0){
    e.dashT-=dt;
    if(Math.random()<.7){tmpB.set(p.x,p.y+1*e.s,p.z);puff(tmpB,0xdfe6ea,.22,.18);}
  }
  // slide: a running bot drops into a slide as it comes into view
  if(e.slideT>0){e.slideT-=dt;}
  else if(onGround&&e.slideCd<=0&&e.dashT<=0&&sees&&moving&&hold>=1&&!e.boss&&dist>6&&dist<18&&e.type!=='heavy'&&Math.random()<dt*.5*D.dodge){
    e.slideT=.7;e.slideCd=4+Math.random()*3;e.sdx=ux;e.sdz=uz;
    const d=Math.hypot(p.x-player.pos.x,p.z-player.pos.z);if(d<25)hiss('bandpass',2200,350,.6,.12*(1-d/25),0,panBus(p));
  }
  // jump: hop about in a gunfight to be harder to hit
  if(onGround&&e.jumpCd<=0&&e.slideT<=0&&sees&&moving&&!e.boss&&e.type!=='heavy'&&Math.random()<dt*.45*D.dodge){e.vy=7.2;e.jumpCd=1.5+Math.random()*2.5;}
  if(!onGround||e.vy>0){
    e.vy-=20*(MAPS[mapIndex].grav||1)*dt;p.y+=e.vy*dt;
    if(p.y<=0){p.y=0;e.vy=0;}
  }
  // crouch: steady bots get low while they hold an angle
  const low=e.slideT>0?.6:(hold<.5&&sees&&onGround)||e.waitT>0?.72:1;
  e.cr+=(low-e.cr)*Math.min(1,dt*10);
  e.g.scale.set(e.s,e.s*e.cr,e.s);
  e.g.rotation.x=e.slideT>0?-.45:e.dashT>0?.25:0;
  return e.slideT>0?1.55:1;
}
