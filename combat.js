'use strict';
/* Shooting, the knife, damage, kills and scoring. */

/* ---------- combat ---------- */
function equip(i){
  player.level=i;player.knife=false;const g=GUNS[i];player.ammo=g.mag;player.reloading=0;player.cool=.25;player.burstLeft=0;vmSwap=1;sfx.swap();buildGun(g);hud();
}
function killBot(e,by,head){
  const near=Math.hypot(e.g.position.x-player.pos.x,e.g.position.z-player.pos.z)<28;
  if(by===player||near)sfx.down(e.type);
  killFeed(by===player?'You':by&&by.name||'',e.name,by===player);
  lastKill={x:e.g.position.x,z:e.g.position.z,at:performance.now()};
  e.alive=false;e.deaths++;e.dying=.5;e.respawn=time+2.2;if(isSurv())wave.killed++;
  if(e.boss&&by===player)bossDown();
  for(const m of e.mats)m.emissive.setHex(0);
  tmpA.set(e.g.position.x,1.3*e.s,e.g.position.z);puff(tmpA,0xf2b42c,.5,.2);
  credit(by,head);
}
function hurtEnemy(e,amount,head){   // the player hits a bot
  if(!e.alive)return;
  dmgNum(e,amount,head);showBar(e);
  if(stats.pending){stats.pending=false;stats.hits++;if(head)stats.heads++;}
  if(e.remote){   // another player: they take the damage on their own screen
    e.flashT=.08;hitMark(head);blip(head?1500:900,.05,.05);if(head)sfx.ding();
    netSend({t:'hit',to:e.netId,dmg:Math.round(amount)});return;
  }
  e.hp-=amount;e.flashT=.08;e.strafe=-e.strafe;e.strafeT=.6;e.seen=Math.max(e.seen,.5);
  if(state==='play'){e.tgt=player;e.pickT=1.5;}
  hitMark(head);blip(head?1500:900,.05,.05);if(head)sfx.ding();
  if(e.hp<=0)killBot(e,player,head);
}
function botHit(t,amount,by){        // a bot hits another bot
  if(!t.alive)return;
  t.hp-=amount;t.flashT=.06;
  if(t.hp<=0)killBot(t,by,false);
}
function credit(by,head){
  if(state==='won')return;
  if(by===player){
    player.kills++;careerEvent({kill:1,head:head});
    if(mode==='team')teamScore[0]++;
    blip(660,.09,.08);setTimeout(()=>blip(990,.12,.08),90);
    feed(killWord(head)+'<span>'+player.kills+(player.kills===1?' kill':' kills')+'</span>');
    if(mode==='gun'&&player.kills>=GUN_GOAL){finish(player);return;}
    if(mode==='race'&&raceKill())return;
  }else if(by){
    by.kills++;if(mode==='team')teamScore[by.team?1:0]++;
    if(isHunt()&&player.deaths>=GUN_LIVES){finish(by);return;}   // out of lives
  }
  if(mode==='ffa'&&by&&(by===player?player.kills:by.kills)>=FFA_GOAL){finish(by);return;}
  if(mode==='team'&&(teamScore[0]>=TEAM_GOAL||teamScore[1]>=TEAM_GOAL)){finish(by);return;}
  hud();
}
function explode(p,g,by){   // by: who set it off (you, unless a bot is given)
  by=by||player;
  puff(p,0xffb347,2.6,.35);puff(p,0xfff1c2,1.3,.2);sfx.boom();
  if(net.on&&by===player)netSend({t:'boom',p:[p.x,p.y,p.z]});
  for(const e of enemies){
    if(!e.alive||e===by)continue;
    if(by===player?!hostile(player,e):(e.remote||!hostile(by,e)))continue;
    const d=Math.hypot(e.g.position.x-p.x,e.g.position.z-p.z,1.2-p.y);
    if(d<6){if(by===player)hurtEnemy(e,g.dmg*(1-d/6.5),false);else botHit(e,g.dmg*.6*(1-d/6.5),by);}
    if(state==='won')return;
  }
  const pd=p.distanceTo(eye());
  if(by===player){if(pd<4.5)hurtPlayer(55*(1-pd/4.5));}
  else if(hostile(by,player)&&pd<5.5)hurtPlayer(70*(1-pd/5.5)*DIFF.dmg,by);
  if(state!=='won')propsBlast(p,by);
  if(state!=='won'&&mode==='range'&&by===player)rangeBlast(p);
}
function fire(follow){
  const g=GUNS[player.level];
  if(player.reloading>0||(!follow&&player.cool>0))return;
  if(player.ammo<=0){player.burstLeft=0;dryFire();return;}
  player.ammo--;player.cool=g.rate;if(perk!=='quiet'&&!g.sil)player.noiseT=time;player.safeT=0;stats.shots++;stats.pending=true;vmKick=Math.min(1,vmKick+g.kick*8);
  if(g.burst&&!follow){player.burstLeft=g.burst-1;player.burstT=.07;}
  // recoil climbs while you fire and settles back when you stop
  if(!reduced){player.recoil=Math.min(.3,player.recoil+g.kick*.45);player.recoilYaw+=(Math.random()-.5)*g.kick*.35;}
  if(g.flame)hiss('bandpass',800,350,.14,.13);else bang(g.pitch*(g.sil?1.5:1),g.sil?.1:.28,.12+.14/g.pitch*.5);
  if(g.pierce)sfx.rail();
  if(g.pellets>1&&!g.auto&&!g.nopump)sfx.pump();
  flash.visible=true;flashT=.05;
  if(!g.rocket&&!g.pierce&&!g.flame&&!g.tracer&&!tpView)shell(g);
  const from=new THREE.Vector3();muzzle.getWorldPosition(from);
  const origin=new THREE.Vector3();camera.getWorldPosition(origin);
  const targets=solids.slice();for(const e of enemies)if(e.alive&&hostile(player,e))targets.push(...e.parts);
  targets.push(floor);
  const camO=origin.clone();
  if(tpView){origin.copy(eye());tpMuzzle(from);puff(from,0xffd27a,.13,.05);}
  if(g.rocket){
    const dir=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion);
    if(tpView)tpAim(camO,origin,dir,targets);
    const m=g.grav?new THREE.Mesh(new THREE.SphereGeometry(.12,8,6),new THREE.MeshBasicMaterial({color:0x2e3a22}))
                  :new THREE.Mesh(new THREE.CylinderGeometry(.08,.08,.5,8),new THREE.MeshBasicMaterial({color:0xffe2a0}));
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir);m.position.copy(origin).addScaledVector(dir,.8);
    const vel=dir.clone().multiplyScalar(g.speed||42);if(g.grav)vel.y+=3;
    scene.add(m);rockets.push({m,vel,grav:g.grav||0,g,life:4});
  }else{
    // spread grows with sustained fire, movement, sprinting and being in the air
    const sp=(g.spread+player.bloom*.022)*(zooming?.5:1)*(moving?1.5:1)*(player.sprinting?1.6:1)*(player.onGround?1:1.8)*(player.crouch?.6:1);
    player.bloom=Math.min(1,player.bloom+(g.auto?.1:.3));
    for(let i=0;i<g.pellets;i++){
      const dir=new THREE.Vector3((Math.random()-.5)*2*sp,(Math.random()-.5)*2*sp,-1).normalize().applyQuaternion(camera.quaternion);
      if(tpView)tpAim(camO,origin,dir,targets);
      ray.set(origin,dir);ray.far=g.range||150;
      const hits=ray.intersectObjects(targets,false);
      if(g.pierce){ // goes through every enemy in the line, stops at the first wall
        let end=origin.clone().addScaledVector(dir,120);const done=new Set();
        for(const h of hits){
          const u=h.object.userData;
          if(u&&u.e){if(!done.has(u.e)){done.add(u.e);hurtEnemy(u.e,g.dmg*(u.head?2:1),u.head);if(state==='won')return;}}
          else{end=h.point;puff(end,0x9fefff,.2,.2);break;}
        }
        tracer(from,end,0x7fe9ff,.35);
        if(net.on)netSend({t:'shot',a:from.toArray(),b:end.toArray()});
        continue;
      }
      const end=hits.length?hits[0].point:origin.clone().addScaledVector(dir,g.range||120);
      if(g.flame){for(let k=1;k<=4;k++){tmpB.copy(from).lerp(end,k/4);puff(tmpB,k<3?0xffd35a:0xff7a1a,.1+k*.1,.22);}}
      else tracer(from,end,g.tracer||(g.gold?0xffd24a:0xfff3c4));
      if(net.on&&i===0)netSend({t:'shot',a:from.toArray(),b:end.toArray()});
      if(hits.length){
        const h=hits[0],u=h.object.userData;
        if(u&&u.e){
          puff(end,0xc8402e,.07,.14);
          hurtEnemy(u.e,g.dmg*(u.head?2:u.leg?.75:1)*falloff(g,h.distance),u.head);if(state==='won')return;
        }else if(u&&u.tgt){rangeHit(u.tgt,end);if(state==='won')return;}
        else if(u&&u.prop){puff(end,u.prop.barrel?0xffb347:0xa9824f,.1,.14);hitProp(u.prop,g.dmg*falloff(g,h.distance),player);if(state==='won')return;}
        else if(!g.flame){puff(end,0xd9d2c0,.09,.12);decal(h);}
      }
    }
  }
  if(player.ammo<=0)reload();
  hud();
}
function setKnife(on){
  if(state!=='play'||!!player.knife===on)return;
  player.knife=on;player.reloading=0;player.burstLeft=0;player.cool=.3;vmSwap=1;zooming=false;
  if(on)buildKnife();else buildGun(GUNS[player.level]);
  sfx.swap();hud();
}
function knifeAttack(){
  if(player.cool>0)return;
  player.cool=.45;vmSwing=1;sfx.swing();
  const origin=new THREE.Vector3(),dir=new THREE.Vector3();camera.getWorldPosition(origin);camera.getWorldDirection(dir);
  if(tpView)origin.copy(eye());
  let best=null,bd=3;
  for(const e of enemies){
    if(!e.alive||!hostile(player,e))continue;
    tmpA.set(e.g.position.x,1.1*e.s,e.g.position.z).sub(origin);const d=tmpA.length();
    if(d<bd&&tmpA.dot(dir)/d>.6){bd=d;best=e;}
  }
  if(best){
    tmpA.set(best.g.position.x,1.1*best.s,best.g.position.z).sub(origin).normalize();
    ray.set(origin,tmpA);ray.far=bd;
    if(ray.intersectObjects(solids,false).length)return;      // a wall is in the way
    // facing the same way as you means you are behind them
    const back=Math.sin(best.g.rotation.y)*dir.x+Math.cos(best.g.rotation.y)*dir.z>.3;
    sfx.stab();tmpB.set(best.g.position.x,1.2*best.s,best.g.position.z);puff(tmpB,0xffe9c0,.18,.12);
    hurtEnemy(best,back?999:90,false);
    if(back&&state==='play'&&!best.remote)feed('Backstab. <span>'+player.kills+(player.kills===1?' kill':' kills')+'</span>');
  }else{
    ray.set(origin,dir);ray.far=2.2;const h=ray.intersectObjects(solids,false);
    if(h.length){puff(h[0].point,0xfff1c2,.07,.1);tone('square',2400,1800,.04,.05);}
  }
}
function reload(){
  const g=GUNS[player.level];
  if(player.knife||player.reloading>0||player.ammo>=g.mag||slots[curSlot].res<=0)return;
  player.reloadMax=player.reloading=g.reload*(perk==='hands'?.7:1);sfx.reload(player.reloading);hud();
}
function hurtPlayer(d,by){
  if(state!=='play'||time<player.safeT)return;   // a moment of safety after you respawn, until you shoot
  d=soak(d);player.hp-=d;player.lastHurt=time;hitFrom(by);if(player.hp>0)sfx.hurt();else sfx.die();$('hurt').style.opacity=Math.min(1,.35+d/40);
  if(player.hp<=0){
    killFeed(by&&by.name||'','You',false,true);
    lastKill={x:player.pos.x,z:player.pos.z,at:performance.now()};
    player.hp=0;player.deaths++;state='dead';killer=by&&by.g?by:null;careerEvent({death:1});adaptDeath();respawnAt=mode==='elim'?Infinity:time+2.5;trigger=false;
    feed((by&&by.name?by.name+' got you. ':'You went down. ')+'<span>'+(mode==='elim'?'Out until the next round':'Back in 2 seconds')+'</span>');
    if(net.on)netSend({t:'died',by:by&&by.netId||null});
    else if(by)credit(by,false);
    if(isSurv()&&state!=='won'){finish(by);return;}
  }
  hud();
}
function respawn(spot){
  if(!spot&&mode==='ctf')spot=sideSpot(0);killer=null;
  const s=freeSpot(0);let best=s,bd=0;
  if(spot){best=spot;bd=1e9;}
  for(let i=0;i<12;i++){const c=freeSpot(0);let m=1e9;for(const e of enemies)if(e.alive)m=Math.min(m,Math.hypot(e.g.position.x-c.x,e.g.position.z-c.z));if(m>bd){bd=m;best=c;}}
  player.pos.set(best.x,0,best.z);player.hp=100;player.vy=0;player.vx=player.vz=0;player.onGround=true;player.recoil=player.bloom=0;player.slideT=0;player.dashT=0;player.dashCd=0;
  const g=GUNS[player.level];player.ammo=g.mag;player.reloading=0;state='play';streak=0;multi=0;player.safeT=time+1.5;freshLife();hud();
}
