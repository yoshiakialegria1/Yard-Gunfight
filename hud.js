'use strict';
/* Tracers and puffs, the HUD and the scoreboard. */

/* ---------- effects ---------- */
const fx=[]; // {obj,life,max,kind}
function tracer(a,b,color,life){
  life=life||.07;
  const geo=new THREE.BufferGeometry().setFromPoints([a.clone(),b.clone()]);
  const l=new THREE.Line(geo,new THREE.LineBasicMaterial({color,transparent:true,opacity:.8}));
  scene.add(l);fx.push({obj:l,life,max:life,kind:'line'});
}
function puff(p,color,size,life){
  const m=new THREE.Mesh(new THREE.SphereGeometry(size,8,6),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9}));
  m.position.copy(p);scene.add(m);fx.push({obj:m,life,max:life,kind:'puff'});
}
const rockets=[];

/* ---------- HUD ---------- */
const pips=$('pips');for(let i=0;i<20;i++)pips.appendChild(document.createElement('b'));   // progress towards winning
let feedT=0,hitT=0;
function hud(){
  const g=GUNS[player.level];
  $('hpnum').textContent=Math.max(0,Math.ceil(player.hp));
  $('hpfill').style.width=Math.max(0,player.hp)+'%';
  $('hpfill').style.background=player.hp<35?'var(--danger)':'var(--accent)';
  document.body.classList.toggle('low',player.hp<35&&player.hp>0);
  $('gname').textContent=player.knife?'Knife':g.name;
  $('ammo').innerHTML=player.knife?'&mdash;':(player.reloading>0?'Reloading':player.ammo)+' <small>/ '+slots[curSlot].res+'</small>';
  $('slot1').className=!player.knife&&curSlot===0?'on':'';$('slotS').className=!player.knife&&curSlot===1?'on':'';$('slot2').className=player.knife?'on':'';
  $('slot3').textContent='G '+player.nades+' · B '+player.smokes+' · F '+player.flashes;
  $('arfill').style.width=Math.min(100,(player.armor||0)*2)+'%';
  const solo=typeof net==='undefined'||!net.on;
  let lbl='Kills '+player.kills+' of '+GUN_GOAL+(solo?' · Lives '+Math.max(0,GUN_LIVES-player.deaths):'')+' · '+MAPS[mapIndex].name, prog=player.kills/GUN_GOAL;
  if(mode==='race'){lbl='Gun '+(raceStep+1)+' of '+RACE.length+(RACE[raceStep+1]!==undefined?' · Next '+GUNS[RACE[raceStep+1]].name:' · Last one')+' · Lives '+Math.max(0,GUN_LIVES-player.deaths);prog=raceStep/RACE.length;}
  else if(mode==='ffa'){
    let lead=null;for(const e of enemies)if(e.active&&(!lead||e.kills>lead.kills))lead=e;
    lbl='You '+player.kills+' · '+(lead?lead.name+' '+lead.kills:'')+' · First to '+FFA_GOAL;
  }else if(mode==='team')lbl='Blue '+teamScore[0]+' · Red '+teamScore[1]+' · First to '+TEAM_GOAL;
  else if(mode==='koth')lbl='Blue '+teamScore[0]+' · Red '+teamScore[1]+' · Hold the hill to '+modeDef().goal;
  else if(mode==='elim'){
    let b=state==='play'?1:0,r=0;for(const e of enemies)if(e.alive){if(e.team)r++;else b++;}
    lbl='Round '+round.n+' · Blue '+teamScore[0]+' · Red '+teamScore[1]+' · '+b+' v '+r+' alive';
  }else if(mode==='ctf')lbl='Blue '+teamScore[0]+' · Red '+teamScore[1]+' · '+modeDef().goal+' captures win'+(flags[1].carrier===player?' · You have the flag':flags[0].carrier?' · They have your flag':'');
  else if(mode==='range'){const s=Math.max(0,Math.ceil(range.endAt-time));lbl='Score '+range.score+' · '+Math.floor(s/60)+':'+String(s%60).padStart(2,'0')+' left · Best '+range.best;prog=1-s/60;}
  else if(isSurv())lbl='Wave '+wave.n+' · '+Math.min(wave.killed,waveQuota())+' of '+waveQuota()+' down · '+player.kills+' kills';
  $('ladlbl').textContent=lbl;
  if(mode==='ffa')prog=player.kills/FFA_GOAL;
  else if(isTeam())prog=teamScore[0]/modeDef().goal;
  else if(isSurv())prog=wave.killed/waveQuota();
  const full=Math.min(20,Math.floor(prog*20));
  [...pips.children].forEach((b,i)=>{b.className=i<full?'done':i===full?'now':'';});
}
const decals=[], DECAL_G=new THREE.PlaneGeometry(.1,.1), DECAL_M=new THREE.MeshBasicMaterial({color:0x0d0d0d,transparent:true,opacity:.7,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
function decal(h){            // a bullet hole where a shot hit a wall or the floor
  if(!h.face)return;
  const n=h.face.normal.clone().transformDirection(h.object.matrixWorld);
  const m=new THREE.Mesh(DECAL_G,DECAL_M);m.position.copy(h.point).addScaledVector(n,.012);m.lookAt(h.point.clone().add(n));
  const s=.7+Math.random()*.7;m.scale.set(s,s,1);scene.add(m);decals.push(m);
  if(decals.length>90)scene.remove(decals.shift());
}
function clearDecals(){for(const m of decals)scene.remove(m);decals.length=0;}
function shell(g){            // a spent case thrown out to the right
  const big=g.kind==='shotgun'||g.kind==='sniper'||g.kind==='revolver';
  const m=new THREE.Mesh(new THREE.BoxGeometry(.012,.012,big?.05:.03),new THREE.MeshBasicMaterial({color:g.kind==='shotgun'?0xb5332a:0xd4a93a,transparent:true}));
  const p=new THREE.Vector3(.03,.05,-.12);vm.localToWorld(p);m.position.copy(p);
  const v=new THREE.Vector3(1.6+Math.random()*1.2,2+Math.random(),.3-Math.random()*.6).applyQuaternion(camera.quaternion);
  v.x+=player.vx;v.z+=player.vz;
  scene.add(m);fx.push({obj:m,life:1.3,max:1.3,kind:'shell',v,floor:groundAt(p.x,p.z,player.pos.y+.1)});
}
let boardOn=false,boardT=0;
function drawBoard(table){
  const rows=[{name:'You',k:player.kills,d:player.deaths,team:0,me:true,kind:GUNS[player.level].name}];
  for(const e of enemies)if(e.active)rows.push({name:e.name,k:e.kills,d:e.deaths,team:e.team,kind:e.remote?'Player':e.P.name});
  rows.sort((a,b)=>b.k-a.k||a.d-b.d);
  if(isTeam())rows.sort((a,b)=>(a.team?1:0)-(b.team?1:0));
  table.textContent='';
  const tr=(cells,cls,th)=>{const r=document.createElement('tr');if(cls)r.className=cls;
    cells.forEach(c=>{const d=document.createElement(th?'th':'td');d.textContent=c;r.appendChild(d);});table.appendChild(r);return r;};
  tr(['#','Player','Style','Kills','Deaths'],'',true);
  let n=0,lastTeam=-1;
  for(const r of rows){
    if(isTeam()&&(r.team?1:0)!==lastTeam){
      lastTeam=r.team?1:0;n=0;
      const h=tr([(lastTeam?'Red team':'Blue team')+' · '+teamScore[lastTeam]+' of '+modeDef().goal],'team '+(lastTeam?'red':'blue'));h.firstChild.colSpan=5;
    }
    n++;tr([n,r.name,r.kind,r.k,r.d],(r.me?'me ':'')+(isTeam()?(r.team?'red':'blue'):''));
  }
}
function boardTitle(){
  const M=MODES.find(m=>m.id===mode);
  return M.name+' · '+MAPS[mapIndex].name+' · '+DIFF.name+(mode==='ffa'?' · First to '+FFA_GOAL:mode==='gun'?' · First to '+GUN_GOAL:isSurv()?' · Wave '+wave.n:mode==='range'?' · '+range.score+' points':mode==='elim'?' · Round '+round.n:'');
}
function showBoard(on){
  boardOn=on;$('board').hidden=!on;
  if(on){$('btitle').textContent=boardTitle();drawBoard($('btable'));boardT=.3;}
}
function feed(html){$('feed').innerHTML=html;$('feed').style.opacity=1;feedT=2.2;}
function hitMark(head){const h=$('hit');h.className=head?'head':'';h.style.opacity=1;hitT=.15;}

// ---------- minimap: north is up, the map's boxes are drawn once per map, dots are redrawn a few times a second
const mini=$('mini'), mctx=mini.getContext('2d'), miniBase=document.createElement('canvas');
miniBase.width=miniBase.height=mini.width;
const MS=mini.width/(HALF*2);
let miniT=0;
function buildMini(){
  const c=miniBase.getContext('2d'),W=miniBase.width;
  c.clearRect(0,0,W,W);c.fillStyle='rgba(10,15,18,.78)';c.fillRect(0,0,W,W);
  for(const b of boxes){
    const x0=Math.max(-HALF,b.x0),x1=Math.min(HALF,b.x1),z0=Math.max(-HALF,b.z0),z1=Math.min(HALF,b.z1);
    if(x1<=x0||z1<=z0)continue;
    c.fillStyle=b.h>=4?'#93a3ab':b.h>=2?'#6d7c84':'#4b585f';
    c.fillRect((x0+HALF)*MS,(z0+HALF)*MS,Math.max(2,(x1-x0)*MS),Math.max(2,(z1-z0)*MS));
  }
}
function drawMini(){
  const c=mctx,W=mini.width,X=v=>(v+HALF)*MS;
  c.clearRect(0,0,W,W);c.drawImage(miniBase,0,0);
  if(mode==='koth'){
    const col=['#4aa3ff','#ff5a4a','#f2b42c','#f3efe4'][hill.owner]||'#f3efe4';
    c.beginPath();c.arc(X(hill.x),X(hill.z),hill.r*MS,0,Math.PI*2);
    c.globalAlpha=.25;c.fillStyle=col;c.fill();c.globalAlpha=1;c.lineWidth=3;c.strokeStyle=col;c.stroke();
  }
  if(mode==='ctf')for(const f of flags){
    const col=f.tm?'#ff5a4a':'#4aa3ff';
    c.beginPath();c.arc(X(f.home.x),X(f.home.z),11,0,Math.PI*2);c.lineWidth=3;c.strokeStyle=col;c.stroke();
    c.fillStyle='#f3efe4';c.fillRect(X(f.x)-2,X(f.z)-16,4,26);c.fillStyle=col;c.fillRect(X(f.x)+2,X(f.z)-16,15,11);
  }
  if(mode==='range')for(const t of range.targets)if(t.up){c.beginPath();c.arc(X(t.m.position.x),X(t.m.position.z),6,0,Math.PI*2);c.fillStyle='#d0392b';c.fill();c.lineWidth=2;c.strokeStyle='#f3efe4';c.stroke();}
  if(typeof packs!=='undefined')for(const k of packs)if(k.m.visible){
    const x=X(k.x),z=X(k.z);c.fillStyle=k.kind==='ammo'?'#f2b42c':k.kind==='armor'?'#4aa3ff':'#35c46a';c.fillRect(x-7,z-2.5,14,5);c.fillRect(x-2.5,z-7,5,14);
  }
  for(const e of enemies){
    if(!e.alive)continue;
    const p=e.g.position, foe=hostile(player,e);
    // enemies only show when they are close or have just fired; your own team always shows
    if(foe&&!(time-e.lastShot<=2.5)&&time>radarT&&Math.hypot(p.x-player.pos.x,p.z-player.pos.z)>16)continue;
    c.beginPath();c.arc(X(p.x),X(p.z),7,0,Math.PI*2);
    c.fillStyle=foe?'#ff5a4a':'#4aa3ff';c.fill();c.lineWidth=1.5;c.strokeStyle='rgba(0,0,0,.6)';c.stroke();
  }
  if(typeof pings!=='undefined')for(const q of pings){c.beginPath();c.moveTo(X(q.x),X(q.z)-9);c.lineTo(X(q.x)+8,X(q.z));c.lineTo(X(q.x),X(q.z)+9);c.lineTo(X(q.x)-8,X(q.z));c.closePath();c.fillStyle='#f2b42c';c.fill();c.lineWidth=2;c.strokeStyle='#0c1114';c.stroke();}
  c.save();c.translate(X(player.pos.x),X(player.pos.z));c.rotate(-player.yaw);
  c.beginPath();c.moveTo(0,-19);c.lineTo(12,12);c.lineTo(0,5);c.lineTo(-12,12);c.closePath();
  c.fillStyle=state==='dead'?'#8a8f92':'#f2b42c';c.fill();c.lineWidth=2;c.strokeStyle='#0c1114';c.stroke();
  c.restore();
}
