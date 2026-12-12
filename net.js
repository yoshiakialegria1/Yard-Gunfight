'use strict';
/* Multiplayer. One player hosts a room and the others join with its code.
   Browsers talk to each other directly over WebRTC (PeerJS finds the peers).
   The host relays messages and keeps the score; each player simulates only themself. */

const NET_PREFIX='yardgunfight-', NET_MAX=8, NET_LIB='https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
const net={on:false,host:false,id:null,code:'',name:'',peer:null,conns:{},hostConn:null,players:{},ents:{},
           phase:'lobby',round:0,myRound:0,lastRx:0,timer:0,slots:0,onReady:null,onFail:null,onLost:null};

function cleanName(s){return String(s||'').replace(/[^A-Za-z0-9 _-]/g,'').trim().slice(0,12);}
function netName(id){return id===net.id?'You':(net.players[id]&&cleanName(net.players[id].n))||'Someone';}
function netBlank(name){return {n:name,x:0,y:0,z:0,yw:0,a:0,kn:0,k:0,d:0,tm:0,v:-1,t:Date.now()};}
function netLib(){
  return new Promise((ok,no)=>{
    if(window.Peer)return ok();
    const s=document.createElement('script');s.src=NET_LIB;s.onload=()=>window.Peer?ok():no();s.onerror=no;document.head.appendChild(s);
  });
}
function netOpts(){   // ?peer=host:port points the game at your own PeerJS server instead of the public one
  const m=/[?&]peer=([^&:]+):(\d+)/.exec(location.search);
  return m?{host:m[1],port:+m[2],path:'/',secure:false}:{};
}
function netCode(){const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let c='';for(let i=0;i<5;i++)c+=A[Math.floor(Math.random()*A.length)];return c;}
function netTx(c,m){try{if(c&&c.open)c.send(m);}catch(e){}}
function netStartTick(){clearInterval(net.timer);net.timer=setInterval(netTick,66);}

/* ---------- opening and joining a room ---------- */
function netHost(name,tries){
  netLib().then(()=>{
    const code=netCode(), peer=new Peer(NET_PREFIX+code,netOpts());net.peer=peer;
    peer.on('open',()=>{
      Object.assign(net,{on:true,host:true,id:'h',code,name,phase:'lobby',round:0,conns:{},players:{h:netBlank(name)}});
      netStartTick();net.onReady();
    });
    peer.on('connection',c=>{
      c.on('open',()=>{
        if(!net.on||Object.keys(net.players).length>=NET_MAX){netTx(c,{t:'full'});setTimeout(()=>{try{c.close();}catch(e){}},400);return;}
        net.conns[c.peer]=c;
      });
      c.on('data',m=>netHostRx(c.peer,m));
      c.on('close',()=>netDrop(c.peer));
    });
    peer.on('error',e=>{
      if(net.on&&net.peer===peer)return;
      try{peer.destroy();}catch(x){}
      if(e.type==='unavailable-id'&&(tries||0)<4)netHost(name,(tries||0)+1);
      else net.onFail('Could not open a room. Check your connection and try again.');
    });
    peer.on('disconnected',()=>{try{if(!peer.destroyed)peer.reconnect();}catch(e){}});
  },()=>net.onFail('The multiplayer library did not load. Check your connection and try again.'));
}
function netJoin(name,code){
  netLib().then(()=>{
    const peer=new Peer(netOpts());net.peer=peer;let done=false;
    const fail=msg=>{if(done)return;done=true;clearTimeout(to);try{peer.destroy();}catch(e){}net.onFail(msg);};
    const to=setTimeout(()=>fail('Could not reach that room. Check the code and try again.'),12000);
    peer.on('open',id=>{
      const c=peer.connect(NET_PREFIX+code,{reliable:true});
      c.on('open',()=>{
        if(done)return;done=true;clearTimeout(to);
        Object.assign(net,{on:true,host:false,id,code,name,hostConn:c,lastRx:Date.now(),myRound:0,phase:'lobby',players:{}});
        netTx(c,{t:'hello',n:name});netStartTick();net.onReady();
      });
      c.on('data',m=>netClientRx(m));
      c.on('close',()=>{if(net.on&&net.hostConn===c)netLost('The host closed the room.');});
    });
    peer.on('error',e=>{if(!net.on)fail(e.type==='peer-unavailable'?'There is no room with that code.':'Could not connect. Check your connection and try again.');});
  },()=>net.onFail('The multiplayer library did not load. Check your connection and try again.'));
}
function netLeave(){
  clearInterval(net.timer);
  for(const id in net.ents)netRemoveEnt(id);
  try{if(net.peer)net.peer.destroy();}catch(e){}
  Object.assign(net,{on:false,host:false,id:null,code:'',peer:null,conns:{},hostConn:null,players:{},phase:'lobby',round:0,myRound:0});
}
function netLost(msg){if(!net.on)return;netLeave();net.onLost(msg);}
function netDrop(id){
  const c=net.conns[id];delete net.conns[id];delete net.players[id];
  try{if(c)c.close();}catch(e){}
}

/* ---------- the 15-times-a-second exchange of positions ---------- */
const r2=v=>Math.round(v*100)/100;
function netMe(){return {x:r2(player.pos.x),y:r2(player.pos.y),z:r2(player.pos.z),yw:r2(player.yaw),a:state==='play'?1:0,kn:player.knife?1:0,ch:charPick};}
function netTick(){
  if(!net.on)return;const now=Date.now();
  if(net.host){
    Object.assign(net.players.h,netMe());
    for(const id in net.players)if(id!=='h'&&now-net.players[id].t>8000)netDrop(id);
    const w={t:'w',ph:net.phase,r:net.round,map:mapIndex,mode,p:net.players,vo:net.opts};
    for(const id in net.conns)netTx(net.conns[id],w);
    netWorld(w);
  }else{
    netTx(net.hostConn,Object.assign({t:'s'},netMe()));
    if(now-net.lastRx>8000)netLost('Lost the connection to the host.');
  }
}

/* ---------- host side: relay and keep score ---------- */
function netHostRx(from,m){
  if(!m||!net.on||!net.conns[from])return;
  const p=net.players[from];
  if(m.t==='hello'){
    if(!p){   // a late joiner goes to the smaller team
      let a=0,b=0;for(const id in net.players)if(net.players[id].tm)b++;else a++;
      net.players[from]=netBlank(cleanName(m.n)||'Player');net.players[from].tm=b<a?1:0;
    }
    return;
  }
  if(!p)return;
  p.t=Date.now();
  if(m.t==='s'){p.x=+m.x||0;p.y=+m.y||0;p.z=+m.z||0;p.yw=+m.yw||0;p.a=m.a?1:0;p.kn=m.kn?1:0;p.ch=m.ch|0;return;}
  if(m.t==='vote'){p.v=m.v>=0&&m.v<3?m.v|0:-1;return;}
  netRoute(from,m);
}
function netRoute(from,m){
  m.f=from;
  if(m.t==='hit'){if(m.to==='h')netHit(m);else netTx(net.conns[m.to],m);}
  else if(m.t==='shot'||m.t==='boom'){
    for(const id in net.conns)if(id!==from)netTx(net.conns[id],m);
    if(from!=='h')netFx(m);
  }else if(m.t==='chat'||m.t==='ping'){
    for(const id in net.conns)if(id!==from)netTx(net.conns[id],m);
    if(from!=='h')netMsg(m);
  }else if(m.t==='died'&&net.phase==='play'){
    const v=net.players[from], k=m.by&&m.by!==from?net.players[m.by]:null;
    if(!v)return;
    v.d++;if(k)k.k++;
    netAll({t:'kill',by:k?m.by:null,v:from,k:k?k.k:0});
    if(mode==='team'){   // Team Fight: a team's score is the kills of everyone on it
      let ts=0;if(k)for(const id in net.players)if(net.players[id].tm===k.tm)ts+=net.players[id].k;
      if(k&&ts>=TEAM_GOAL){net.phase='end';netAll({t:'end',w:m.by});}
    }else if(k&&k.k>=(mode==='gun'?GUN_GOAL:FFA_GOAL)){net.phase='end';netAll({t:'end',w:m.by});}
  }
}
function netAll(m){for(const id in net.conns)netTx(net.conns[id],m);netClientRx(m,true);}
function netSend(m){if(!net.on)return;if(net.host)netRoute('h',m);else netTx(net.hostConn,m);}
function netHostStart(){
  let n=0;for(const id in net.players){net.players[id].k=0;net.players[id].d=0;net.players[id].tm=n++%2;}   // teams are dealt out in turn
  {const w=voteWinner();if(w>=0&&w!==mapIndex)setMapMode(w,mode);}   // the vote decides the map, if anyone voted
  net.round++;net.phase='play';netBegin();
}
function netHostLobby(){net.phase='lobby';voteOpts();netLobby();}

/* ---------- every player: apply what arrives ---------- */
function netClientRx(m,local){
  if(!m||!net.on)return;
  if(!local)net.lastRx=Date.now();
  switch(m.t){
    case 'w':netWorld(m);break;
    case 'hit':netHit(m);break;
    case 'shot':case 'boom':netFx(m);break;
    case 'kill':netKill(m);break;
    case 'chat':case 'ping':netMsg(m);break;
    case 'end':netEnd(m);break;
    case 'full':netLost('That room is full.');break;
  }
}
function netWorld(m){
  if(!m.p||typeof m.p!=='object')return;
  if(!net.host){
    net.players=m.p;net.phase=m.ph;net.opts=Array.isArray(m.vo)?m.vo.slice(0,3).map(v=>v|0):null;
    const okMap=Number.isInteger(m.map)&&m.map>=0&&m.map<MAPS.length, okMode=m.mode==='gun'||m.mode==='ffa'||m.mode==='team';
    if(okMap&&okMode){
      if(m.ph==='play'&&m.r!==net.myRound){net.myRound=m.r;state='menu';setMapMode(m.map,m.mode);netBegin();}
      else if(state==='menu')setMapMode(m.map,m.mode);
    }
    if(m.ph==='lobby'&&!(state==='menu'&&uiScreen==='lobby'))netLobby();
  }
  const me=m.p[net.id];
  if(me&&state!=='menu'){player.kills=me.k|0;player.deaths=me.d|0;}
  const tm=mode==='team', myT=me?me.tm|0:0;   // on your own screen your team is always blue
  if(tm&&state!=='menu'){const was=teamScore[0]+teamScore[1];netScores();if(teamScore[0]+teamScore[1]!==was)hud();}
  for(const id in net.ents)if(!m.p[id]||id===net.id)netRemoveEnt(id);
  for(const id in m.p){
    if(id===net.id)continue;
    const p=m.p[id], e=net.ents[id]||netEnt(id);
    {const ch=p.ch|0;if(ch>=0&&ch<CHARS.length&&ch!==e.ch){const lbl=e.tagCv;reskin(e,ch);if(tm)netTint(e,tm);if(lbl){if(e.tagTex)e.tagTex.dispose();e.rawName=null;}}}   // they picked a different character
    if(e.rawName!==p.n){e.rawName=p.n;e.name=cleanName(p.n)||'Player';netLabel(e);}
    e.kills=p.k|0;e.deaths=p.d|0;
    {const et=tm?((p.tm|0)===myT?0:1):e.slotTeam;if(e.team!==et){e.team=et;netTint(e,tm);}}
    e.tx=+p.x||0;e.ty=+p.y||0;e.tz=+p.z||0;e.tyaw=(+p.yw||0)+Math.PI;
    if(p.a&&!e.alive){
      e.alive=true;e.dying=0;e.g.rotation.x=0;e.g.position.set(e.tx,e.ty,e.tz);e.g.rotation.y=e.tyaw;scene.add(e.g);
    }else if(!p.a&&e.alive){e.alive=false;e.dying=.5;}
  }
  if(uiScreen==='lobby')lobbyUI();
}
function netHit(m){
  if(state==='play')hurtPlayer(Math.max(0,Math.min(999,+m.dmg||0)),net.ents[m.f]);
}
function netFx(m){
  const v=a=>new THREE.Vector3(+a[0]||0,+a[1]||0,+a[2]||0);
  if(m.t==='shot'&&Array.isArray(m.a)&&Array.isArray(m.b)){
    const a=v(m.a),d=a.distanceTo(player.pos);
    tracer(a,v(m.b),0xff7a5c);
    if(d<45)bang(1.1,Math.max(.012,.14-d*.003),.08);
  }else if(m.t==='boom'&&Array.isArray(m.p)){
    const p=v(m.p);puff(p,0xffb347,2.6,.35);puff(p,0xfff1c2,1.3,.2);
    if(p.distanceTo(player.pos)<50)sfx.boom();
  }
}
function netScores(){   // Team Fight: add up each side's kills
  const me=net.players[net.id];if(mode!=='team'||!me)return;
  teamScore[0]=teamScore[1]=0;
  for(const id in net.players)teamScore[(net.players[id].tm|0)===(me.tm|0)?0:1]+=net.players[id].k|0;
}
function netKill(m){
  if(m.by&&net.players[m.by])net.players[m.by].k=m.k|0;
  netScores();
  if(m.by===net.id){
    player.kills=m.k|0;
    blip(660,.09,.08);setTimeout(()=>blip(990,.12,.08),90);
    feed('You got '+netName(m.v)+'. <span>'+player.kills+(player.kills===1?' kill':' kills')+'</span>');
  }else if(m.v!==net.id&&state==='play'){
    feed(m.by?netName(m.by)+' <span>got</span> '+netName(m.v):netName(m.v)+' <span>went down</span>');
  }
  hud();
}
function netEnd(m){
  net.phase='end';netScores();
  finish(m.w===net.id?player:net.ents[m.w]||{name:netName(m.w)});
}

/* ---------- other players' bodies ---------- */
function netEnt(id){
  const slot=net.slots++, e=makeEnemy(0,slot%CHARS.length);
  Object.assign(e,{remote:true,netId:id,active:true,alive:false,team:100+slot,slotTeam:100+slot,kills:0,deaths:0,name:'Player',tx:0,ty:0,tz:0,tyaw:0});
  enemies.push(e);net.ents[id]=e;return e;
}
function netTint(e,tm){   // blue for your side, red for the other, their own colours when there are no teams
  if(e.c0===undefined){e.c0=e.mats[0].color.getHex();e.c2=e.mats[2].color.getHex();}
  e.mats[0].color.setHex(tm?(e.team?0xc0392b:0x2f62d0):e.c0);e.mats[2].color.setHex(tm?(e.team?0xffd0b0:0xa9d1ff):e.c2);
}
function netRemoveEnt(id){
  const e=net.ents[id];if(!e)return;
  scene.remove(e.g);const i=enemies.indexOf(e);if(i>=0)enemies.splice(i,1);
  if(e.tagTex)e.tagTex.dispose();
  delete net.ents[id];
}
function netLabel(e){   // the name floating over a player's head
  if(!e.tagCv){
    e.tagCv=document.createElement('canvas');e.tagCv.width=256;e.tagCv.height=64;
    e.tagTex=new THREE.CanvasTexture(e.tagCv);
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:e.tagTex,transparent:true,depthWrite:false}));
    sp.scale.set(2,.5,1);sp.position.y=2.75;e.g.add(sp);
  }
  const c=e.tagCv.getContext('2d');c.clearRect(0,0,256,64);
  c.font='700 34px "Chakra Petch","Trebuchet MS",sans-serif';c.textAlign='center';
  c.lineWidth=7;c.strokeStyle='rgba(8,11,13,.85)';c.strokeText(e.name,128,44);
  c.fillStyle='#f3efe4';c.fillText(e.name,128,44);
  e.tagTex.needsUpdate=true;
}
function netAnim(e,dt){   // glide each body towards the last position its owner sent
  if(e.flashT>0){e.flashT-=dt;const c=e.flashT>0?0x777777:0;for(const m of e.mats)m.emissive.setHex(c);}
  if(!e.alive){
    if(e.dying>0){e.dying-=dt;e.g.rotation.x=-(1-Math.max(0,e.dying)/.5)*1.5;if(e.dying<=0)scene.remove(e.g);}
    return;
  }
  const p=e.g.position, k=Math.min(1,dt*12), ox=p.x, oz=p.z;
  if(Math.hypot(e.tx-p.x,e.tz-p.z)>8){p.set(e.tx,e.ty,e.tz);}   // respawned somewhere else: jump, don't slide
  else{p.x+=(e.tx-p.x)*k;p.y+=(e.ty-p.y)*k;p.z+=(e.tz-p.z)*k;}
  let da=(e.tyaw-e.g.rotation.y)%(Math.PI*2);if(da>Math.PI)da-=Math.PI*2;if(da<-Math.PI)da+=Math.PI*2;
  e.g.rotation.y+=da*k;
  const moved=Math.hypot(p.x-ox,p.z-oz);
  if(moved<4){e.walk+=moved*4;e.legL.rotation.x=Math.sin(e.walk)*.6;e.legR.rotation.x=-Math.sin(e.walk)*.6;}
}
