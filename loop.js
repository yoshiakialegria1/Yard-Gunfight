'use strict';
/* Per-frame updates: player movement, bot brains, projectiles, camera. */

/* ---------- loop ---------- */
let moving=false,bob=0,last=performance.now(),menuA=.6,slowT=0,slowN=0;
function moveDir(){
  const f=(keys.KeyW?1:0)-(keys.KeyS?1:0)+joy.y, r=(keys.KeyD?1:0)-(keys.KeyA?1:0)+joy.x;
  if(!f&&!r)return null;
  const n=1/Math.hypot(f,r),sy=Math.sin(player.yaw),cy=Math.cos(player.yaw);
  return [(-sy*f+cy*r)*n,(-cy*f-sy*r)*n];
}
function jump(){
  if(leaveRide())return;
  if(player.onGround){player.vy=7;player.jumps=1;player.slideT=0;player.onGround=false;sfx.jump();}
  else if(player.jumps<2){player.vy=6.5;player.jumps=2;sfx.jump();tone('sine',500,900,.1,.05);}
}
function startSlide(){
  const d=moveDir();
  if(!d||!player.onGround||player.slideCd>0||!(keys.ShiftLeft||keys.ShiftRight))return;
  // a slide starts with a burst on top of the speed you already carry, then bleeds it off
  player.slideT=1;player.slideCd=1.2;player.sdx=d[0];player.sdz=d[1];
  player.slideSp=Math.min(16,Math.max(Math.hypot(player.vx,player.vz),9.5)+3.5);sfx.slide();
}
function dash(){
  if(player.dashCd>0)return;
  const d=moveDir()||[-Math.sin(player.yaw),-Math.cos(player.yaw)];
  player.dashT=.15;player.dashCd=2.5;player.ddx=d[0];player.ddz=d[1];
  player.vx+=d[0]*10;player.vz+=d[1]*10;sfx.dash();   // a shove you then carry and slowly lose
}
let mantleCd=0;
function updatePlayer(dt){   // zip line, mounted gun or your own legs; then the weapon
  if(player.zip)zipRide(dt);else if(player.mounted)mountTick(dt);else movePlayer(dt);
  weaponTick(dt);
}
function movePlayer(dt){
  const turn=(keys.ArrowLeft?1:0)-(keys.ArrowRight?1:0);player.yaw+=turn*2.4*dt;
  const look=(keys.ArrowUp?1:0)-(keys.ArrowDown?1:0);player.pitch+=look*1.6*dt;
  player.pitch=Math.max(-1.45,Math.min(1.45,player.pitch));
  const ground=player.onGround, d=moveDir();
  if(player.slideCd>0)player.slideCd-=dt;
  if(player.dashCd>0)player.dashCd-=dt;
  player.crouch=false;player.sprinting=false;
  const speed0=Math.hypot(player.vx,player.vz);
  if(player.slideT>0){
    player.slideT-=dt;player.slideSp-=(ground?5.5:1)*dt;
    if(player.slideSp<5)player.slideT=0;
    player.vx=player.sdx*player.slideSp;player.vz=player.sdz*player.slideSp;moving=true;
  }else{
    /* Momentum: you build speed up and lose it over a moment. Speed above your running pace
       (from a slide, a dash or a jump) is kept in the air and only bleeds away on the ground. */
    moving=!!d;
    player.crouch=!!keys.KeyC&&ground;
    let sp=0,tx=0,tz=0;
    if(d){
      const run=(keys.ShiftLeft||keys.ShiftRight)&&!zooming&&!player.crouch;
      sp=(player.crouch?3.2:run?9.5:6.5)*(player.knife?1.12:GUNS[player.level].mob)*(perk==='run'?1.08:1)*(player.lean?1-Math.abs(player.lean)*.3:1)*(player.wet?.6:1);
      tx=d[0]*sp;tz=d[1]*sp;player.sprinting=run;
    }
    // head for the speed you are asking for, at a limited rate
    const rate=(ground?(d?34:26):(d?11:.6))*dt;
    const dx=tx-player.vx, dz=tz-player.vz, dl=Math.hypot(dx,dz);
    if(dl>rate){player.vx+=dx/dl*rate;player.vz+=dz/dl*rate;}else{player.vx=tx;player.vz=tz;}
    // going faster than that: keep the extra, steering still works
    if(d&&speed0>sp+.2){
      const keep=ground&&player.dashT<=0?Math.max(sp,speed0-(3+(speed0-sp)*2.2)*dt):speed0, now=Math.hypot(player.vx,player.vz);
      if(now>.01&&now<keep&&player.vx*d[0]+player.vz*d[1]>0){player.vx*=keep/now;player.vz*=keep/now;}
    }
    const speed=Math.hypot(player.vx,player.vz);
    if(ground&&speed>1.2){bob+=dt*speed*1.4;const st=Math.floor(bob/Math.PI);if(st!==lastStep){lastStep=st;sfx.step(player.crouch);}}
  }
  if(player.dashT>0)player.dashT-=dt;
  const mx=player.vx,mz=player.vz,px=player.pos.x,pz=player.pos.z;
  player.pos.x+=mx*dt;player.pos.z+=mz*dt;
  // land first, using the height before this step, so a fast fall onto a crate top is not treated as a hit from the side
  const y0=player.pos.y;
  player.vy-=20*(MAPS[mapIndex].grav||1)*dt;player.pos.y+=player.vy*dt;
  player.pos.x=Math.max(-HALF+.6,Math.min(HALF-.6,player.pos.x));player.pos.z=Math.max(-HALF+.6,Math.min(HALF-.6,player.pos.z));   // nobody leaves the arena
  const gy=groundAt(player.pos.x,player.pos.z,y0);
  if(player.pos.y<=gy){
    if(player.vy<-5){sfx.land();if(!reduced)camDip=Math.min(.3,-player.vy*.018);}
    player.pos.y=gy;player.vy=0;player.jumps=0;player.onGround=true;
  }else player.onGround=false;
  const ledge=collidePlayer(player.pos,.55);
  // running into something stops you in that direction instead of leaving you pushing against it
  if(dt>0){const ax=(player.pos.x-px)/dt, az=(player.pos.z-pz)/dt;if(Math.abs(ax-mx)>.5)player.vx=ax;if(Math.abs(az-mz)>.5)player.vz=az;}
  // pull yourself up when you jump against something whose top is within reach
  if(mantleCd>0)mantleCd-=dt;
  if(ledge>0&&!player.onGround&&player.vy<4&&(keys.Space||d)&&mantleCd<=0){player.vy=5.4;mantleCd=.35;sfx.mantle();}
  const leanT=player.slideT>0||player.sprinting?0:(keys.KeyX?1:0)-(keys.KeyZ?1:0);
  player.lean+=(leanT-player.lean)*Math.min(1,dt*10);if(Math.abs(player.lean)<.005)player.lean=0;
  const eyeT=player.slideT>0?.85:player.crouch?1.05:1.65;
  player.eyeH+=(eyeT-player.eyeH)*Math.min(1,dt*14);
}
function weaponTick(dt){
  const g=GUNS[player.level];
  if(player.cool>0)player.cool-=dt;
  if(player.reloading>0){player.reloading-=dt;if(player.reloading<=0){finishReload(g);player.reloading=0;hud();}}
  if(player.burstLeft>0){player.burstT-=dt;if(player.burstT<=0){player.burstLeft--;player.burstT=.07;fire(true);}}
  if(player.knife){if(trigger)knifeAttack();}
  else if(trigger&&(g.auto||triggerFresh))fire();
  triggerFresh=false;
  if(state==='play'&&player.hp<100&&time-player.lastHurt>4){player.hp=Math.min(100,player.hp+14*dt);hud();}
}
let lastYaw=0,lastPitch=0,swayX=0,swayY=0,strafeRoll=0;
let flowT=0,lastStep=0,heartT=0;
function updateEnemies(dt){
  flowT-=dt;
  if(flowT<=0){
    flowT=.35;flow(player.pos,navDist);
    const need=new Set();for(const e of enemies){if(!e.alive)continue;if(e.tgt&&e.tgt!==player)need.add(e.tgt);if(e.buddy&&e.buddy.alive)need.add(e.buddy);}
    for(const t of need){if(!t.field)t.field=new Int16Array(NAV*NAV);flow(t.g.position,t.field);}
  }
  camera.getWorldDirection(tmpD);
  const evade=player.slideT>0||player.dashT>0;
  for(const e of enemies){
    if(e.remote){netAnim(e,dt);continue;}
    if(!e.alive){
      if(e.dying>0){e.dying-=dt;e.g.rotation.x=-(1-Math.max(0,e.dying)/.5)*1.5;if(e.dying<=0)scene.remove(e.g);}
      else if(e.active&&time>=e.respawn&&state!=='won'&&canRespawn(e))spawnEnemy(e);
      continue;
    }
    const T=e.T, P=mode==='zom'?ZPAT:e.P, p=e.g.position, D=hostile(player,e)?DIFF:DIFFS[1];
    if(e.flashT>0){e.flashT-=dt;const c=e.flashT>0?0x777777:0;for(const m of e.mats)m.emissive.setHex(c);}
    // choose who to fight: the nearest opponent, with a strong preference for one in view
    e.pickT-=dt;
    if(e.pickT<=0||!e.tgt||!isAliveT(e.tgt)){e.pickT=.5+Math.random()*.3;e.tgt=pickTarget(e);}
    const t=e.tgt;
    if(!t){e.seen=0;continue;}
    const isP=t===player, tp=posOf(t), fld=isP?navDist:t.field;
    const dx=tp.x-p.x, dz=tp.z-p.z, dist=Math.hypot(dx,dz)||1, nx=dx/dist, nz=dz/dist;
    const sees=canSee(e,t);
    if(sees&&e.seen<=0){   // just spotted them: call it out to team-mates close by
      if(isP&&Math.random()<.5)say(e,'spot');
      for(const o of enemies){if(o===e||!o.alive||o.remote||o.team!==e.team||o.seen>0)continue;if(Math.hypot(o.g.position.x-p.x,o.g.position.z-p.z)<20){o.tgt=t;o.pickT=1.5;}}
    }
    if(!sees&&e.seen>0&&P===PATTERNS.ambusher)e.waitT=4;   // lost them: an ambusher sits tight for a while
    e.seen=sees?e.seen+dt:Math.max(0,e.seen-dt*2);
    if(e.rel>0)e.rel-=dt;if(e.hideT>0)e.hideT-=dt;if(e.flankT>0)e.flankT-=dt;if(e.flankCd>0)e.flankCd-=dt;
    if(P===PATTERNS.flanker&&e.flankT<=0&&e.flankCd<=0&&dist>10&&!e.flee)planFlank(e,tp);
    // badly hurt bots break line of sight, recover, then come back
    if(e.fleeCd>0)e.fleeCd-=dt;
    if(!e.flee&&T.flees&&mode!=='zom'&&e.hp<e.maxHp*.4&&e.fleeCd<=0){e.flee=true;e.fleeT=0;e.wantDash=true;say(e,'hit');}
    if(e.flee){
      e.fleeT+=dt;if(!sees)e.hp=Math.min(e.maxHp,e.hp+e.maxHp*.15*dt);
      if(e.hp>=e.maxHp*.75||e.fleeT>7){e.flee=false;e.fleeCd=8;}
    }
    // side-step when the player's crosshair is on them
    e.dodgeCd-=dt;
    if(sees&&e.dodgeCd<=0&&(isP?-(tmpD.x*nx+tmpD.z*nz)>.985:Math.random()<.02)){e.strafe=-e.strafe;e.strafeT=.5+Math.random()*.6;e.dodgeCd=(.5+Math.random()*.7)/D.dodge;if(Math.random()<.3*D.dodge)botDash(e,-nz*e.strafe,nx*e.strafe);}
    e.strafeT-=dt;if(e.strafeT<=0){e.strafe=Math.random()<.5?-1:1;e.strafeT=.8+Math.random()*1.6;}
    let mx=0,mz=0,d=null,hold=1,cg=null;
    // squads: team-mates work in pairs, taking turns to push while the other covers
    const bud=e.buddy&&e.buddy.alive?e.buddy:null, sq=bud?((Math.floor(time/6)+e.lead)%2?2:1):0;
    if(e.stuck>0){e.stuck-=dt;mx=-nz*e.side;mz=nx*e.side;}
    else if(e.flee&&!e.carry&&(e.pk=hpPackFor(e))){d=navDir(p,false,e.pk.field);if(d){mx=d[0];mz=d[1];}else{mx=e.pk.x-p.x;mz=e.pk.z-p.z;}}   // hurt: go for a health pack
    else if(e.carry&&(cg=ctfGoal(e,sees,dist))){d=navDir(p,false,cg.f);if(d){mx=d[0];mz=d[1];}else{mx=cg.x-p.x;mz=cg.z-p.z;}}
    else if(e.flee||e.rel>0||e.hideT>0){if(sees){d=fld?navDir(p,true,fld):null;if(d){mx=d[0];mz=d[1];}else{mx=-nx;mz=-nz;}}}   // hurt, reloading or ducking back: get out of sight
    else if(mode==='koth'&&Math.hypot(p.x-hill.x,p.z-hill.z)>hill.r*.7&&(!sees||e.obj)){d=navDir(p,false,hill.field);if(d){mx=d[0];mz=d[1];}else{mx=hill.x-p.x;mz=hill.z-p.z;}}
    else if(mode==='koth'&&!sees){}
    else if(mode==='ctf'&&(cg=ctfGoal(e,sees,dist))){d=navDir(p,false,cg.f);if(d){mx=d[0];mz=d[1];}else{mx=cg.x-p.x;mz=cg.z-p.z;}}
    else if(e.flankT>0&&!(sees&&dist<9)){   // flanker on its way round
      if(Math.hypot(p.x-e.fx,p.z-e.fz)<2.5)e.flankT=0;
      else{d=navDir(p,false,e.ff);if(d){mx=d[0];mz=d[1];}else e.flankT=0;}
    }
    else if(e.waitT>0&&!sees&&dist>9){e.waitT-=dt;}            // ambusher holding still
    else if(!sees||dist>P.far){
      d=fld?navDir(p,false,fld):null;if(d){mx=d[0];mz=d[1];}else{mx=nx;mz=nz;}
      if(sees&&P===PATTERNS.rusher){mx+=-nz*e.strafe*.7;mz+=nx*e.strafe*.7;}   // zig-zag on the way in
    }
    else if(dist<P.near){mx=-nx*.6-nz*e.strafe;mz=-nz*.6+nx*e.strafe;}
    else if(P===PATTERNS.sniper){hold=.25;mx=-nz*e.strafe;mz=nx*e.strafe;}      // snipers barely move while they aim
    else if(P===PATTERNS.gunner){hold=.45;mx=-nz*e.strafe;mz=nx*e.strafe;}
    else{mx=-nz*e.strafe+nx*T.push;mz=nx*e.strafe+nz*T.push;}
    if(sq&&e.stuck<=0&&!e.flee&&!e.carry&&!cg&&e.rel<=0&&e.hideT<=0){
      if(sq===2&&sees&&dist>P.near&&dist<P.far+8){hold=Math.min(hold,.3);mx=-nz*e.strafe;mz=nx*e.strafe;}   // covering: plant your feet and shoot
      else if(sq===1&&sees&&dist>P.near+1){mx+=nx*1.1;mz+=nz*1.1;}                                           // pushing
      else if(sq===2&&!sees&&bud.field&&mode!=='koth'&&Math.hypot(bud.g.position.x-p.x,bud.g.position.z-p.z)>9){d=navDir(p,false,bud.field);if(d){mx=d[0];mz=d[1];}}   // stay with your partner
    }
    if(e.turret){mx=0;mz=0;}   // manning a mounted gun
    const want=Math.hypot(mx,mz), ml=want||1, ox=p.x, oz=p.z;
    // the moves a player has: dash, slide, jump and crouch
    const mv=botMoves(e,dt,mx/ml,mz/ml,want>.01,sees,dist,hold,P,D);
    const sp=T.speed*P.speed*hold*D.speed*e.spdMul*(e.flee?1.15:1)*mv;
    if(e.dashT>0){p.x+=e.ddx*22*dt;p.z+=e.ddz*22*dt;}
    else if(e.slideT>0){p.x+=e.sdx*sp*dt;p.z+=e.sdz*sp*dt;}
    else{p.x+=mx/ml*sp*dt;p.z+=mz/ml*sp*dt;}
    for(const o of enemies){if(o===e||!o.alive)continue;const ex=p.x-o.g.position.x,ez=p.z-o.g.position.z,ed=Math.hypot(ex,ez);if(ed<1.2&&ed>.001){p.x+=ex/ed*(1.2-ed)*.5;p.z+=ez/ed*(1.2-ed)*.5;}}
    collide(p,.5*e.s);
    const moved=Math.hypot(p.x-ox,p.z-oz);
    if(want>.01&&moved<sp*dt*.35&&e.stuck<=0&&e.dashT<=0&&e.slideT<=0){e.stuck=.5+Math.random()*.5;e.side=Math.random()<.5?-1:1;}
    e.walk+=moved*4/e.s;e.legL.rotation.x=Math.sin(e.walk)*.6;e.legR.rotation.x=-Math.sin(e.walk)*.6;
    {let da=Math.atan2(dx,dz)-e.g.rotation.y;da=Math.atan2(Math.sin(da),Math.cos(da));e.g.rotation.y+=da*Math.min(1,dt*10);}   // turn, don't snap
    // short bursts; aim tightens the longer they keep the target in view
    e.fire-=dt;
    if(mode==='zom'){if(zomBite(e,t,isP,dist,D))return;}
    else if(sees&&e.seen>D.react*P.react&&e.fire<=0&&e.rel<=0&&e.hideT<=0){
      e.burstLeft--;e.mag--;
      if(e.burstLeft>0)e.fire=.12;
      else{
        e.burstLeft=botBurst(e);e.fire=(T.rate[0]+Math.random()*T.rate[1])*D.pause*P.pause;
        if(P===PATTERNS.skirmisher&&dist>5)e.hideT=.7+Math.random()*.4;   // burst done: duck away
      }
      if(e.mag<=0&&!e.turret){e.mag=botMag(e);e.rel=1.3;e.burstLeft=botBurst(e);say(e,'reload');}      // empty: reload out of sight
      const motion=isP?(evade?.45:moving?.75:1)*(player.crouch?.85:1):.8;
      const lean=isP&&player.lean?.85:1;
      const snipe=P===PATTERNS.sniper;
      const chance=Math.min(.92,Math.max(.08,snipe?.5:Math.min(.55,.62-dist*.013))*(.6+Math.min(e.seen,2)*.25)*motion*lean*T.acc*P.acc*D.acc*(isP?adaptK:1)*(time<e.blind?.15:1)*(sq===2?1.15:1)*(p.y>.05||e.dashT>0?.6:e.cr<.9&&e.slideT<=0?1.1:1));
      const hit=Math.random()<chance;
      tmpA.set(p.x+nx*1.2*e.s,p.y+1.22*e.s*e.cr,p.z+nz*1.2*e.s);
      aimPoint(t,tmpB);tmpB.y-=.3;
      if(!hit){tmpB.x+=(Math.random()-.5)*2.4;tmpB.y+=(Math.random()-.2)*1.6;tmpB.z+=(Math.random()-.5)*2.4;}
      e.lastShot=time;tracer(tmpA,tmpB,snipe?0xffffff:e.team===0?0x7fc4ff:0xff7a5c,snipe?.3:undefined);puff(tmpA,0xffc27a,.14,.05);
      const pd=Math.hypot(player.pos.x-p.x,player.pos.z-p.z);
      if(pd<38)bang(1.1,Math.max(.012,.12-pd*.003),.08,panBus(p));
      if(hit){
        const dmg=(T.dmg[0]+Math.random()*T.dmg[1])*P.dmg*(isP?D.dmg*adaptK:1)*(e.boss?1.4:1)*(e.turret?1.5:1);
        if(isP)hurtPlayer(dmg,e);else botHit(t,dmg*1.8,e);
        if(state==='won')return;
      }
    }else if(!sees&&e.burstLeft<botBurst(e)){e.burstLeft=botBurst(e);}
  }
}
function updateRockets(dt){
  for(let i=rockets.length-1;i>=0;i--){
    const r=rockets[i];
    if(r.rest){r.life-=dt;if(r.life<=0){const p=r.m.position.clone();scene.remove(r.m);rockets.splice(i,1);detonate(r,p);if(state==='won')return;}continue;}
    r.vel.y-=r.grav*dt;
    const sp=r.vel.length(),step=sp*dt,dir=tmpD.copy(r.vel).divideScalar(sp);
    const targets=solids.slice();if(!r.by||r.by===player)for(const e of enemies)if(e.alive&&hostile(player,e))targets.push(...e.parts);targets.push(floor);
    ray.set(r.m.position,dir);ray.far=step+.3;
    const hits=ray.intersectObjects(targets,false);
    r.life-=dt;
    if(r.bounce&&hits.length&&r.life>0&&!(hits[0].object.userData&&hits[0].object.userData.e)){   // a grenade bounces off walls and the floor
      const h=hits[0], n=h.face?tmpA.copy(h.face.normal).transformDirection(h.object.matrixWorld):tmpA.set(0,1,0);
      {const vn=r.vel.dot(n);r.vel.addScaledVector(n,-vn).multiplyScalar(.7).addScaledVector(n,-vn*.4);}   // keeps most of its roll, loses most of its bounce
      r.m.position.copy(h.point).addScaledVector(n,.12);
      if(r.by&&r.by!==player)r.vel.multiplyScalar(.4);   // a bot's grenade stays close to where it lands
      if(r.vel.length()<.8)r.rest=true;else tone('square',900,700,.03,.03);
      continue;
    }
    if(hits.length||r.life<=0){
      const p=hits.length?hits[0].point.clone():r.m.position.clone();
      scene.remove(r.m);rockets.splice(i,1);detonate(r,p);
      if(state==='won')return;
    }else{r.m.position.addScaledVector(dir,step);if(Math.random()<.6)puff(r.m.position,0xcfcfcf,.12,.25);}
  }
}
function updateFx(dt){
  for(let i=fx.length-1;i>=0;i--){
    const f=fx[i];f.life-=dt;const k=Math.max(0,f.life/f.max);
    f.obj.material.opacity=k*.9;if(f.kind==='puff')f.obj.scale.setScalar(1+(1-k)*.8);
    if(f.kind==='shell'){
      f.v.y-=18*dt;f.obj.position.addScaledVector(f.v,dt);f.obj.rotation.x+=dt*14;f.obj.rotation.z+=dt*9;f.obj.material.opacity=Math.min(1,k*4);
      if(f.obj.position.y<f.floor+.015){f.obj.position.y=f.floor+.015;f.v.y*=-.35;f.v.x*=.5;f.v.z*=.5;}
    }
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
  if(state==='play'&&slowStage<2){   // slow computer: first drop the shadows, then the resolution, to keep the frame rate
    slowT+=dt;slowN++;
    if(slowN>=150){
      const slow=slowT/slowN>.03;
      if(slow&&slowStage===0&&sun.castShadow){sun.castShadow=false;feed('Shadows off <span>for speed</span>');}
      else if(slow&&renderer.getPixelRatio()>1){renderer.setPixelRatio(1);resize();}
      slowStage=slow?slowStage+1:2;slowT=0;slowN=0;
    }
  }
  if(state==='play'||state==='dead'){
    time+=dt;
    if(state==='play')updatePlayer(dt);
    else if(time>=respawnAt)respawn();
    if(state!=='won')updateEnemies(dt);
    if(state!=='won')updateRockets(dt);
    updateMode(dt);
    miniT-=dt;if(miniT<=0){miniT=.07;drawMini();}
  }
  updateFx(dt);
  if(boardOn){boardT-=dt;if(boardT<=0){boardT=.3;drawBoard($('btable'));}}
  music();
  if(state==='play'&&player.hp<35){heartT-=dt;if(heartT<=0){heartT=.85;sfx.heart();}}
  // camera
  const g=GUNS[player.level];
  const bobY=reduced||player.slideT>0?0:Math.sin(bob)*.035*(moving?1:0);
  const sliding=player.slideT>0&&state==='play';
  player.recoil-=player.recoil*Math.min(1,dt*7);player.recoilYaw-=player.recoilYaw*Math.min(1,dt*7);
  player.bloom=Math.max(0,player.bloom-dt*2.2);
  const lean=state==='play'?player.lean:0;
  {const side=state==='play'&&!reduced?Math.cos(player.yaw)*player.vx-Math.sin(player.yaw)*player.vz:0;strafeRoll+=(-side*.0045-strafeRoll)*Math.min(1,dt*8);}
  if(state==='menu'){   // menus: a slow fly-around of the chosen map
    if(!reduced)menuA+=dt*.1;
    const cy=MAPS[mapIndex].camY||13;camera.position.set(Math.sin(menuA)*25,cy,Math.cos(menuA)*25);camera.lookAt(0,cy>10?1.5:2.5,0);
  }else if(finaleCam(dt)||poseCam(dt)||killCam()){}
  else if(tpView||emoteT>0)tpCamera(dt);
  else{
    camera.position.set(player.pos.x+Math.cos(player.yaw)*lean*.45,player.pos.y+(state==='dead'?.5:player.eyeH)+bobY-camDip,player.pos.z-Math.sin(player.yaw)*lean*.45);
    camera.rotation.set(player.pitch+player.recoil,player.yaw+player.recoilYaw,state==='dead'?.5:-lean*.13+(sliding&&!reduced?.06:0)+strafeRoll);
  }
  // the gun lags a little behind fast turns
  const swT=reduced||dt<=0?0:Math.max(-.035,Math.min(.035,(player.yaw-lastYaw)/dt*.004)), spT=reduced||dt<=0?0:Math.max(-.03,Math.min(.03,(player.pitch-lastPitch)/dt*.004));
  lastYaw=player.yaw;lastPitch=player.pitch;swayX+=(swT-swayX)*Math.min(1,dt*9);swayY+=(spT-swayY)*Math.min(1,dt*9);
  $('cross').style.transform='translate(-50%,-50%) scale('+(1+player.bloom*.9+(player.sprinting?.5:0)+(player.onGround?0:.4)).toFixed(2)+')';
  $('dashfill').style.width=(1-Math.max(0,player.dashCd)/2.5)*100+'%';
  const fovT=(zooming&&!player.knife&&state==='play'?(tpView?Math.max(g.zoom,40):g.zoom):opt.fov)+(reduced||state!=='play'?0:Math.max(0,Math.min(11,(Math.hypot(player.vx,player.vz)-9.6)*1.7)));
  if(Math.abs(camera.fov-fovT)>.1){camera.fov+=(fovT-camera.fov)*Math.min(1,dt*14);camera.updateProjectionMatrix();}
  // gun pose
  vmKick=Math.max(0,vmKick-dt*6);vmSwap=Math.max(0,vmSwap-dt*4);vmSwing=Math.max(0,vmSwing-dt*4.5);
  if(gunSpin&&trigger&&state==='play'&&player.reloading<=0&&player.ammo>0)gunSpin.rotation.z+=dt*28;
  const RP=reloadPose(g);
  const aim=zooming?1:0;
  vm.position.set(VM_REST.x*(1-aim*.95)+(reduced?0:Math.cos(bob*.5)*.008*(moving?1:0)),
                  VM_REST.y+aim*.06-vmSwap*.5+RP.y+bobY*.4,
                  VM_REST.z+vmKick*.09+RP.z);
  vm.rotation.set(vmKick*.18+RP.rx-vmSwap*.8-swayY*1.2,swayX*1.6,RP.rz-swayX*1.2);
  vm.position.x+=swayX;vm.position.y-=swayY+(player.sprinting&&!zooming?.05:0);if(player.sprinting&&!zooming)vm.rotation.y+=.25;
  if(player.knife){vm.rotation.x+=-.15-vmSwing*.7;vm.rotation.y+=.5-vmSwing*1.7;vm.rotation.z+=.35;vm.position.x-=vmSwing*.24;}
  vm.visible=!tpView&&emoteT<=0&&state!=='won'&&state!=='dead'&&state!=='menu'&&(player.knife||!(zooming&&g.zoom<30));
  $('cross').style.opacity=state==='play'?1:0;
  viewFrame(dt);
  if(touchUI)touchFrame();
  renderer.render(scene,camera);
}
const diffsEl=$('diffs');
DIFFS.forEach(X=>{
  const b=document.createElement('button');b.type='button';b.className='dif';b.id='diff-'+X.id;b.textContent=X.name;
  b.setAttribute('aria-pressed',X===DIFF?'true':'false');
  b.addEventListener('click',()=>selectDiff(X.id));diffsEl.appendChild(b);
});
function selectDiff(id){
  if(state!=='menu'&&state!=='won')return;
  DIFF=DIFFS.find(x=>x.id===id);try{localStorage.setItem('gf-diff',id);}catch(e){}
  placeEnemies();sfx.ui();
  DIFFS.forEach(X=>$('diff-'+X.id).setAttribute('aria-pressed',X===DIFF?'true':'false'));
}
setLoadout();
selectMap(0);
dailyUI();
drawMini();
soundNote();
show('home');
requestAnimationFrame(frame);
