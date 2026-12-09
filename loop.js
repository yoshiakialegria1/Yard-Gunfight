'use strict';
/* Per-frame updates: player movement, bot brains, projectiles, camera. */

/* ---------- loop ---------- */
let moving=false,bob=0,last=performance.now();
function moveDir(){
  const f=(keys.KeyW?1:0)-(keys.KeyS?1:0), r=(keys.KeyD?1:0)-(keys.KeyA?1:0);
  if(!f&&!r)return null;
  const n=1/Math.hypot(f,r),sy=Math.sin(player.yaw),cy=Math.cos(player.yaw);
  return [(-sy*f+cy*r)*n,(-cy*f-sy*r)*n];
}
function jump(){
  if(player.pos.y<=0){player.vy=7;player.jumps=1;player.slideT=0;sfx.jump();}
  else if(player.jumps<2){player.vy=6.5;player.jumps=2;sfx.jump();tone('sine',500,900,.1,.05);}
}
function startSlide(){
  const d=moveDir();
  if(!d||player.pos.y>0||player.slideCd>0||!(keys.ShiftLeft||keys.ShiftRight))return;
  player.slideT=.8;player.slideCd=1.2;player.sdx=d[0];player.sdz=d[1];sfx.slide();
}
function dash(){
  if(player.dashCd>0)return;
  const d=moveDir()||[-Math.sin(player.yaw),-Math.cos(player.yaw)];
  player.dashT=.15;player.dashCd=2.5;player.ddx=d[0];player.ddz=d[1];sfx.dash();
}
function updatePlayer(dt){
  const turn=(keys.ArrowLeft?1:0)-(keys.ArrowRight?1:0);player.yaw+=turn*2.4*dt;
  const look=(keys.ArrowUp?1:0)-(keys.ArrowDown?1:0);player.pitch+=look*1.6*dt;
  player.pitch=Math.max(-1.45,Math.min(1.45,player.pitch));
  const ground=player.pos.y<=0, d=moveDir();
  if(player.slideCd>0)player.slideCd-=dt;
  if(player.dashCd>0)player.dashCd-=dt;
  let vx=0,vz=0;
  player.crouch=false;
  if(player.slideT>0){
    player.slideT-=dt;const sp=6+8*Math.max(0,player.slideT)/.8;
    vx=player.sdx*sp;vz=player.sdz*sp;moving=true;
  }else{
    moving=!!d;
    player.crouch=!!keys.KeyC&&ground;
    if(d){
      const sp=(player.crouch?3.2:(keys.ShiftLeft||keys.ShiftRight)&&!zooming?9.5:6.5)*(player.knife?1.12:1);
      vx=d[0]*sp;vz=d[1]*sp;
      if(ground){bob+=dt*sp*1.4;const st=Math.floor(bob/Math.PI);if(st!==lastStep){lastStep=st;sfx.step(player.crouch);}}
    }
  }
  if(player.dashT>0){player.dashT-=dt;vx+=player.ddx*22;vz+=player.ddz*22;}
  player.pos.x+=vx*dt;player.pos.z+=vz*dt;
  player.vy-=20*dt;player.pos.y+=player.vy*dt;if(player.pos.y<0){if(player.vy<-5)sfx.land();player.pos.y=0;player.vy=0;player.jumps=0;}
  collide(player.pos,.55);
  const eyeT=player.slideT>0?.85:player.crouch?1.05:1.65;
  player.eyeH+=(eyeT-player.eyeH)*Math.min(1,dt*14);
  const g=GUNS[player.level];
  if(player.cool>0)player.cool-=dt;
  if(player.reloading>0){player.reloading-=dt;if(player.reloading<=0){player.ammo=g.mag;player.reloading=0;hud();}}
  if(player.burstLeft>0){player.burstT-=dt;if(player.burstT<=0){player.burstLeft--;player.burstT=.07;fire(true);}}
  if(player.knife){if(trigger)knifeAttack();}
  else if(trigger&&(g.auto||triggerFresh))fire();
  triggerFresh=false;
  if(state==='play'&&player.hp<100&&time-player.lastHurt>4){player.hp=Math.min(100,player.hp+14*dt);hud();}
}
let flowT=0,lastStep=0,heartT=0;
function updateEnemies(dt){
  flowT-=dt;
  if(flowT<=0){
    flowT=.35;flow(player.pos,navDist);
    const need=new Set();for(const e of enemies)if(e.alive&&e.tgt&&e.tgt!==player)need.add(e.tgt);
    for(const t of need){if(!t.field)t.field=new Int16Array(NAV*NAV);flow(t.g.position,t.field);}
  }
  camera.getWorldDirection(tmpD);
  const evade=player.slideT>0||player.dashT>0;
  for(const e of enemies){
    if(!e.alive){
      if(e.dying>0){e.dying-=dt;e.g.rotation.x=-(1-Math.max(0,e.dying)/.5)*1.5;if(e.dying<=0)scene.remove(e.g);}
      else if(e.active&&time>=e.respawn&&state!=='won')spawnEnemy(e);
      continue;
    }
    const T=e.T, p=e.g.position;
    if(e.flashT>0){e.flashT-=dt;const c=e.flashT>0?0x777777:0;for(const m of e.mats)m.emissive.setHex(c);}
    // choose who to fight: the nearest opponent, with a strong preference for one in view
    e.pickT-=dt;
    if(e.pickT<=0||!e.tgt||!isAliveT(e.tgt)){e.pickT=.5+Math.random()*.3;e.tgt=pickTarget(e);}
    const t=e.tgt;
    if(!t){e.seen=0;continue;}
    const isP=t===player, tp=posOf(t), fld=isP?navDist:t.field;
    const dx=tp.x-p.x, dz=tp.z-p.z, dist=Math.hypot(dx,dz)||1, nx=dx/dist, nz=dz/dist;
    const sees=canSee(e,t);
    e.seen=sees?e.seen+dt:Math.max(0,e.seen-dt*2);
    // badly hurt bots break line of sight, recover, then come back
    if(e.fleeCd>0)e.fleeCd-=dt;
    if(!e.flee&&T.flees&&e.hp<T.hp*.4&&e.fleeCd<=0){e.flee=true;e.fleeT=0;}
    if(e.flee){
      e.fleeT+=dt;if(!sees)e.hp=Math.min(T.hp,e.hp+T.hp*.15*dt);
      if(e.hp>=T.hp*.75||e.fleeT>7){e.flee=false;e.fleeCd=8;}
    }
    // side-step when the player's crosshair is on them
    e.dodgeCd-=dt;
    if(sees&&e.dodgeCd<=0&&(isP?-(tmpD.x*nx+tmpD.z*nz)>.985:Math.random()<.02)){e.strafe=-e.strafe;e.strafeT=.5+Math.random()*.6;e.dodgeCd=.5+Math.random()*.7;}
    e.strafeT-=dt;if(e.strafeT<=0){e.strafe=Math.random()<.5?-1:1;e.strafeT=.8+Math.random()*1.6;}
    let mx=0,mz=0,d=null;
    if(e.stuck>0){e.stuck-=dt;mx=-nz*e.side;mz=nx*e.side;}
    else if(e.flee){if(sees){d=fld?navDir(p,true,fld):null;if(d){mx=d[0];mz=d[1];}else{mx=-nx;mz=-nz;}}}
    else if(!sees||dist>T.far){d=fld?navDir(p,false,fld):null;if(d){mx=d[0];mz=d[1];}else{mx=nx;mz=nz;}}
    else if(dist<T.near){mx=-nx*.6-nz*e.strafe;mz=-nz*.6+nx*e.strafe;}
    else{mx=-nz*e.strafe+nx*T.push;mz=nx*e.strafe+nz*T.push;}
    const want=Math.hypot(mx,mz), ml=want||1, sp=T.speed*(e.flee?1.15:1), ox=p.x, oz=p.z;
    p.x+=mx/ml*sp*dt;p.z+=mz/ml*sp*dt;
    for(const o of enemies){if(o===e||!o.alive)continue;const ex=p.x-o.g.position.x,ez=p.z-o.g.position.z,ed=Math.hypot(ex,ez);if(ed<1.2&&ed>.001){p.x+=ex/ed*(1.2-ed)*.5;p.z+=ez/ed*(1.2-ed)*.5;}}
    collide(p,.5*e.s);
    const moved=Math.hypot(p.x-ox,p.z-oz);
    if(want>.01&&moved<sp*dt*.35&&e.stuck<=0){e.stuck=.5+Math.random()*.5;e.side=Math.random()<.5?-1:1;}
    e.walk+=moved*4/e.s;e.legL.rotation.x=Math.sin(e.walk)*.6;e.legR.rotation.x=-Math.sin(e.walk)*.6;
    e.g.rotation.y=Math.atan2(dx,dz);
    // short bursts; aim tightens the longer they keep the target in view
    e.fire-=dt;
    if(sees&&e.seen>.5&&e.fire<=0){
      e.burstLeft--;
      if(e.burstLeft>0)e.fire=.12;else{e.burstLeft=T.burst;e.fire=T.rate[0]+Math.random()*T.rate[1];}
      const motion=isP?(evade?.45:moving?.75:1)*(player.crouch?.85:1):.8;
      const chance=Math.max(.08,Math.min(.55,.62-dist*.013))*(.6+Math.min(e.seen,2)*.25)*motion*T.acc;
      const hit=Math.random()<chance;
      tmpA.set(p.x+nx*1.2*e.s,1.22*e.s,p.z+nz*1.2*e.s);
      aimPoint(t,tmpB);tmpB.y-=.3;
      if(!hit){tmpB.x+=(Math.random()-.5)*2.4;tmpB.y+=(Math.random()-.2)*1.6;tmpB.z+=(Math.random()-.5)*2.4;}
      tracer(tmpA,tmpB,e.team===0?0x7fc4ff:0xff7a5c);puff(tmpA,0xffc27a,.14,.05);
      const pd=Math.hypot(player.pos.x-p.x,player.pos.z-p.z);
      if(pd<38)bang(1.1,Math.max(.012,.12-pd*.003),.08);
      if(hit){
        const dmg=T.dmg[0]+Math.random()*T.dmg[1];
        if(isP)hurtPlayer(dmg,e);else botHit(t,dmg*1.8,e);
        if(state==='won')return;
      }
    }else if(!sees&&e.burstLeft<T.burst){e.burstLeft=T.burst;}
  }
}
function updateRockets(dt){
  for(let i=rockets.length-1;i>=0;i--){
    const r=rockets[i];
    r.vel.y-=r.grav*dt;
    const sp=r.vel.length(),step=sp*dt,dir=tmpD.copy(r.vel).divideScalar(sp);
    const targets=solids.slice();for(const e of enemies)if(e.alive&&hostile(player,e))targets.push(...e.parts);targets.push(floor);
    ray.set(r.m.position,dir);ray.far=step+.3;
    const hits=ray.intersectObjects(targets,false);
    r.life-=dt;
    if(hits.length||r.life<=0){
      const p=hits.length?hits[0].point.clone():r.m.position.clone();
      scene.remove(r.m);rockets.splice(i,1);explode(p,r.g);
      if(state==='won')return;
    }else{r.m.position.addScaledVector(dir,step);if(Math.random()<.6)puff(r.m.position,0xcfcfcf,.12,.25);}
  }
}
function updateFx(dt){
  for(let i=fx.length-1;i>=0;i--){
    const f=fx[i];f.life-=dt;const k=Math.max(0,f.life/f.max);
    f.obj.material.opacity=k*.9;if(f.kind==='puff')f.obj.scale.setScalar(1+(1-k)*.8);
    if(f.life<=0){scene.remove(f.obj);f.obj.geometry.dispose();f.obj.material.dispose();fx.splice(i,1);}
  }
  if(flashT>0){flashT-=dt;if(flashT<=0&&flash)flash.visible=false;}
  if(feedT>0){feedT-=dt;if(feedT<=0)$('feed').style.opacity=0;}
  if(hitT>0){hitT-=dt;if(hitT<=0)$('hit').style.opacity=0;}
  const h=$('hurt');const o=parseFloat(h.style.opacity||0);if(o>0)h.style.opacity=Math.max(0,o-dt*1.6);
}
function frame(now){
  requestAnimationFrame(frame);
  const dt=Math.min(.05,(now-last)/1000);last=now;
  if(state==='play'||state==='dead'){
    time+=dt;
    if(state==='play')updatePlayer(dt);
    else if(time>=respawnAt)respawn();
    if(state!=='won')updateEnemies(dt);
    if(state!=='won')updateRockets(dt);
  }
  updateFx(dt);
  if(boardOn){boardT-=dt;if(boardT<=0){boardT=.3;drawBoard($('btable'));}}
  music();
  if(state==='play'&&player.hp<35){heartT-=dt;if(heartT<=0){heartT=.85;sfx.heart();}}
  // camera
  const g=GUNS[player.level];
  const bobY=reduced||player.slideT>0?0:Math.sin(bob)*.035*(moving?1:0);
  const sliding=player.slideT>0&&state==='play';
  camera.position.set(player.pos.x,player.pos.y+(state==='dead'?.5:player.eyeH)+bobY,player.pos.z);
  camera.rotation.set(player.pitch,player.yaw,state==='dead'?.5:sliding&&!reduced?.06:0);
  $('dashfill').style.width=(1-Math.max(0,player.dashCd)/2.5)*100+'%';
  const fovT=(zooming&&!player.knife&&state==='play'?g.zoom:75)+((sliding||player.dashT>0)&&!reduced?8:0);
  if(Math.abs(camera.fov-fovT)>.1){camera.fov+=(fovT-camera.fov)*Math.min(1,dt*14);camera.updateProjectionMatrix();}
  // gun pose
  vmKick=Math.max(0,vmKick-dt*6);vmSwap=Math.max(0,vmSwap-dt*4);vmSwing=Math.max(0,vmSwing-dt*4.5);
  if(gunSpin&&trigger&&state==='play'&&player.reloading<=0&&player.ammo>0)gunSpin.rotation.z+=dt*28;
  const rl=player.reloading>0?Math.sin(Math.min(1,player.reloading/g.reload)*Math.PI):0;
  const aim=zooming?1:0;
  vm.position.set(VM_REST.x*(1-aim*.95)+(reduced?0:Math.cos(bob*.5)*.008*(moving?1:0)),
                  VM_REST.y+aim*.06-vmSwap*.5-rl*.25+bobY*.4,
                  VM_REST.z+vmKick*.09);
  vm.rotation.set(vmKick*.18-rl*.9-vmSwap*.8,0,rl*.3);
  if(player.knife){vm.rotation.x+=-.15-vmSwing*.7;vm.rotation.y+=.5-vmSwing*1.7;vm.rotation.z+=.35;vm.position.x-=vmSwing*.24;}
  vm.visible=state!=='dead'&&(player.knife||!(zooming&&g.zoom<30));
  $('cross').style.opacity=state==='play'?1:0;
  renderer.render(scene,camera);
}
const mapsEl=$('maps');
MAPS.forEach((M,i)=>{
  const b=document.createElement('button');b.type='button';b.className='map';b.id='map'+i;
  b.innerHTML='<strong></strong><span></span><em></em>';
  b.children[0].textContent=M.name;b.children[1].textContent=M.desc;b.children[2].textContent=M.count+' bots';
  b.addEventListener('click',()=>selectMap(i));mapsEl.appendChild(b);
});
const modesEl=$('modes');
MODES.forEach(M=>{
  const b=document.createElement('button');b.type='button';b.className='map';b.id='mode-'+M.id;
  b.innerHTML='<strong></strong><span></span>';b.children[0].textContent=M.name;b.children[1].textContent=M.desc;
  b.setAttribute('aria-pressed',M.id===mode?'true':'false');
  b.addEventListener('click',()=>selectMode(M.id));modesEl.appendChild(b);
});
function selectMode(id){
  if(state!=='menu'&&state!=='won')return;
  mode=id;player.kills=0;placeEnemies();hud();sfx.ui();
  MODES.forEach(M=>$('mode-'+M.id).setAttribute('aria-pressed',M.id===id?'true':'false'));
}
function selectMap(i){
  if(state!=='menu'&&state!=='won')return;
  loadMap(i);player.pos.set(0,0,0);placeEnemies();hud();sfx.ui();
  [...mapsEl.children].forEach((b,k)=>b.setAttribute('aria-pressed',k===i?'true':'false'));
}
equip(0);
selectMap(0);
soundNote();
player.yaw=.6;
requestAnimationFrame(frame);
