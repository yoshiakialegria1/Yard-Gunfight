'use strict';
/* Match flow and input: start, pause, win screen, mouse, keyboard, sound toggles. */

/* ---------- window ---------- */
function resize(){
  renderer.setSize(window.innerWidth,window.innerHeight,false);
  camera.aspect=window.innerWidth/Math.max(1,window.innerHeight);camera.updateProjectionMatrix();
}
window.addEventListener('resize',resize);resize();

/* ---------- sound toggles ---------- */
function soundNote(){$('snd').textContent='Music '+(musicOn?'on':'off')+', sound '+(soundOn?'on':'off')+'.';}
function saveSound(){try{localStorage.setItem('gf-music',musicOn?'1':'0');localStorage.setItem('gf-sound',soundOn?'1':'0');}catch(e){}}
function toggleMusic(){musicOn=!musicOn;saveSound();soundNote();if(state==='play')feed('Music <span>'+(musicOn?'on':'off')+'</span>');}
function toggleSound(){
  soundOn=!soundOn;if(master)master.gain.value=soundOn?.9:0;
  saveSound();soundNote();if(state==='play')feed('Sound <span>'+(soundOn?'on':'off')+'</span>');
}

/* ---------- screens ---------- */
let uiScreen='home', playFlow='solo';   // flow: 'solo', 'host' or 'join'
function show(name){
  uiScreen=name;
  document.querySelectorAll('.screen').forEach(el=>{el.hidden=el.id!=='scr-'+name;});
  $('overlay').hidden=false;$('overlay').className=name;
  $('card').scrollTop=0;showBoard(false);
  document.body.classList.toggle('inmenu',state==='menu');
}
function hideMenu(){$('overlay').hidden=true;document.body.classList.remove('inmenu');}
$('f-guns').textContent=GUNS.length;$('f-maps').textContent=MAPS.length;$('f-modes').textContent=MODES.length;

/* mode and map pickers, each on its own screen */
/* a photo of every map for the chooser: build each one, point a camera at it, keep the picture */
function mapPhotos(){
  const cv=document.createElement('canvas');cv.width=480;cv.height=270;const g=cv.getContext('2d');
  const was=vm.visible;vm.visible=false;
  MAPS.forEach((M,i)=>{
    try{
      loadMap(i);
      scene.fog.near*=1.5;scene.fog.far*=1.6;
      camera.fov=58;camera.aspect=16/9;camera.updateProjectionMatrix();
      if(M.cam)camera.position.set(...M.cam);else camera.position.set(22,M.camY?M.camY:9.5,25);camera.lookAt(0,M.camY?1:2.5,0);
      renderer.render(scene,camera);
      const W=canvas.width,H=canvas.height,sw=Math.min(W,H*16/9),sh=sw*9/16;
      g.drawImage(canvas,(W-sw)/2,(H-sh)/2,sw,sh,0,0,480,270);
      M.photo=cv.toDataURL('image/jpeg',.82);
    }catch(e){M.photo='';}
  });
  vm.visible=was;camera.fov=75;resize();
}
mapPhotos();
const hex=n=>'#'+n.toString(16).padStart(6,'0');
const mapsEl=$('maps'), modesEl=$('modes');
MODES.forEach(M=>{
  const b=document.createElement('button');b.type='button';b.className='map';b.id='mode-'+M.id;
  b.innerHTML='<strong></strong><span></span>';b.children[0].textContent=M.name;b.children[1].textContent=M.desc;
  b.setAttribute('aria-pressed',M.id===mode?'true':'false');
  b.addEventListener('click',()=>selectMode(M.id));modesEl.appendChild(b);
});
MAPS.forEach((M,i)=>{
  const b=document.createElement('button');b.type='button';b.className='map';b.id='map'+i;
  b.innerHTML='<img class="sw" alt=""><strong></strong><span></span><em></em>';
  b.children[0].style.background='linear-gradient('+hex(M.sky)+' 0 58%,'+M.floor+' 58%)';
  if(M.photo)b.children[0].src=M.photo;
  b.children[1].textContent=M.name;b.children[2].textContent=M.desc;b.children[3].textContent=M.count+' bots';
  b.addEventListener('click',()=>selectMap(i));mapsEl.appendChild(b);
});
function markPicked(){
  MODES.forEach(M=>$('mode-'+M.id).setAttribute('aria-pressed',M.id===mode?'true':'false'));
  [...mapsEl.children].forEach((b,k)=>b.setAttribute('aria-pressed',k===mapIndex?'true':'false'));
}
function selectMode(id){
  if(state!=='menu'&&state!=='won')return;
  mode=id;player.kills=0;placeEnemies();hud();sfx.ui();markPicked();
}
function selectMap(i){
  if(state!=='menu'&&state!=='won')return;
  loadMap(i);applyWeather();player.pos.set(0,0,0);placeEnemies();hud();sfx.ui();markPicked();
}
function setMapMode(i,id){   // quiet version, used when the host's choice arrives
  if(i!==mapIndex){loadMap(i);applyWeather();player.pos.set(0,0,0);}
  mode=id;placeEnemies();markPicked();
}
const soloOnly=id=>id!=='gun'&&id!=='ffa'&&id!=='team';   // modes that need bots
function openMode(){
  const solo=playFlow==='solo';
  MODES.forEach(M=>{if(soloOnly(M.id))$('mode-'+M.id).hidden=!solo;});if(!solo&&soloOnly(mode))selectMode('gun');
  $('diffrow').hidden=!solo;$('weatherrow').hidden=false;
  $('modestep').textContent=solo?'Step 1 of 3':'Room settings';
  $('btn-mode-next').textContent=solo?'Next: choose a map':'Done';
  show('mode');
}
/* weapon screen: one card per gun with its strengths */
const gunsEl=$('guns');
const gunStats=g=>{
  const R=FALLOFF[g.kind], range=g.range?g.range*2.5:g.rocket?70:R&&!g.tracer?R[1]:g.kind==='sniper'||g.pierce?100:80;
  return [['Damage',Math.min(1,Math.sqrt(g.dmg*g.pellets/220))],['Fire rate',Math.min(1,Math.sqrt(1/g.rate/29))],['Range',Math.min(1,range/100)],['Mobility',(g.mob-.7)/.4]];
};
GUNS.forEach((g,i)=>{
  const b=document.createElement('button');b.type='button';b.className='map gun';b.id='gun'+i;
  b.innerHTML='<strong></strong><em></em><div class="bars"></div>';
  b.children[0].textContent=g.name;b.children[1].textContent=g.cls+' · '+g.mag+(g.mag===1?' round':' rounds');
  for(const [k,v] of gunStats(g)){const l=document.createElement('span');l.textContent=k;const r=document.createElement('i');r.style.setProperty('--v',Math.round(Math.max(.06,v)*100)+'%');b.children[2].append(l,r);}
  b.addEventListener('click',()=>selectGun(i));gunsEl.appendChild(b);
});
/* character picker: a small portrait of each one, taken the same way as the map photos */
function charPhotos(){
  const cv=document.createElement('canvas');cv.width=150;cv.height=180;const g=cv.getContext('2d');
  const sc=new THREE.Scene();sc.background=new THREE.Color(0x1a2329);
  sc.add(new THREE.HemisphereLight(0xffffff,0x555a60,1.05));const dl=new THREE.DirectionalLight(0xfff0d8,.9);dl.position.set(3,5,6);sc.add(dl);
  const cam=new THREE.PerspectiveCamera(30,150/180,.1,50);cam.position.set(1.6,1.75,5.1);cam.lookAt(0,1.22,0);
  CHARS.forEach((K,i)=>{
    try{
      const e=makeEnemy(0,i);e.g.rotation.y=.35;sc.add(e.g);
      const W=canvas.width,H=canvas.height,sh=H,sw=Math.min(W,sh*150/180);
      cam.aspect=W/Math.max(1,H);cam.updateProjectionMatrix();renderer.render(sc,cam);
      g.drawImage(canvas,(W-sw)/2,0,sw,sw*180/150,0,0,150,180);
      K.photo=cv.toDataURL('image/jpeg',.85);
      sc.remove(e.g);e.g.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});
    }catch(err){K.photo='';}
  });
}
charPhotos();
const charsEl=$('chars');
function selectChar(i){
  charPick=i;try{localStorage.setItem('gf-char',i);}catch(e){}
  if(avatar.ch!==i){reskin(avatar,i);applyOutfit();}
  [...charsEl.children].forEach((b,k)=>b.setAttribute('aria-pressed',k===i?'true':'false'));
}
CHARS.forEach((K,i)=>{
  const b=document.createElement('button');b.type='button';b.className='map chr';b.id='chr'+i;
  b.innerHTML='<img alt=""><strong></strong>';if(K.photo)b.children[0].src=K.photo;b.children[1].textContent=K.name;
  b.setAttribute('aria-pressed',i===charPick?'true':'false');
  b.addEventListener('click',()=>{sfx.ui();selectChar(i);});charsEl.appendChild(b);
});
/* sidearm and perk pickers on the same screen */
const pickRow=(el,items,cur,label,on)=>items.forEach(it=>{
  const b=document.createElement('button');b.type='button';b.className='dif';b.textContent=label(it);b.title=it.desc||'';
  b.setAttribute('aria-pressed',cur()===it?'true':'false');
  b.addEventListener('click',()=>{on(it);sfx.ui();[...el.children].forEach((c,k)=>c.setAttribute('aria-pressed',items[k]===it?'true':'false'));});
  el.appendChild(b);
});
pickRow($('guns2'),SIDEARMS,()=>loadout2,i=>GUNS[i].name,i=>{loadout2=i;try{localStorage.setItem('gf-gun2',i);}catch(e){}});
pickRow($('perks'),PERKS,()=>PERKS.find(p=>p.id===perk),p=>p.name,p=>{perk=p.id;try{localStorage.setItem('gf-perk',perk);}catch(e){}$('perkdesc').textContent=p.desc;});
$('perkdesc').textContent=PERKS.find(p=>p.id===perk).desc;
pickRow($('weathers'),WEATHERS,()=>WEATHERS.find(w=>w.id===weather),w=>w.name,w=>setWeather(w.id));
let gunFlow='solo';   // where the weapon screen was opened from: 'solo', 'lobby' or 'pause'
function selectGun(i){
  loadout=i;try{localStorage.setItem('gf-gun',i);}catch(e){}
  sfx.ui();[...gunsEl.children].forEach((b,k)=>b.setAttribute('aria-pressed',k===i?'true':'false'));
}
function openGun(from){
  gunFlow=from;
  $('gunstep').textContent=from==='solo'?'Step 3 of 3':from==='pause'?'Paused':'Room settings';
  $('btn-gun-go').textContent=from==='solo'?'Start fight':'Done';
  [...gunsEl.children].forEach((b,k)=>b.setAttribute('aria-pressed',k===loadout?'true':'false'));
  show('gun');
}
function gunBack(){if(gunFlow==='solo')openMap();else gunDone();}
function gunDone(){
  if(gunFlow==='solo')startSolo();
  else if(gunFlow==='pause'){if(mode!=='race'&&!player.mounted&&(loadout!==slots[0].gun||loadout2!==slots[1].gun))setLoadout();showPause();}
  else netLobby();
}
function openMap(){
  const solo=playFlow==='solo';
  $('mapstep').textContent=solo?'Step 2 of 2':'Room settings';
  $('mapstep').textContent=solo?'Step 2 of 3':'Room settings';$('modestep').textContent=solo?'Step 1 of 3':'Room settings';
  $('btn-map-go').textContent=solo?'Next: fighter and weapon':'Done';
  [...mapsEl.children].forEach(b=>{b.lastChild.hidden=!solo;});
  show('map');
}

/* ---------- match flow ---------- */
let pausedFrom='play';
function clearInput(){for(const k in keys)keys[k]=false;trigger=false;triggerFresh=false;zooming=false;touchReset();}
function wakeAudio(){initAudio();if(actx&&actx.state==='suspended')actx.resume();}
function lockMouse(){
  if(touchUI){fallback=true;goFull();return;}
  if(document.pointerLockElement===canvas)return;
  try{const p=canvas.requestPointerLock();if(p&&p.catch)p.catch(()=>{fallback=true;});}catch(e){fallback=true;}
}
function unlockMouse(){if(document.pointerLockElement)document.exitPointerLock();}
function startMatch(){
  player.kills=0;player.deaths=0;player.pitch=0;player.lastHurt=-99;
  placeEnemies();setLoadout();if(mode==='race')raceStart();
  if(mode==='elim'||mode==='ctf'){respawn(sideSpot(0));player.yaw=-Math.PI/2;}else respawn();
  startTime=time;
  feed('Fight. <span>'+MAPS[mapIndex].name+'</span>');
}
function startSolo(){
  wakeAudio();clearInput();state='menu';startMatch();hideMenu();lockMouse();hud();
}
function toHome(msg){
  state='menu';clearInput();unlockMouse();
  player.pos.set(0,0,0);placeEnemies();hud();
  $('homemsg').textContent=msg||'';dailyUI();rankUI();show('home');
}
function quit(){if(net.on)netLeave();toHome();}
function pause(){
  if(state!=='play'&&state!=='dead')return;
  pausedFrom=state;state='paused';clearInput();
  showPause();unlockMouse();
}
function showPause(){
  $('ptext').textContent=net.on?'The match carries on without you while this menu is open.':'Take a breath. Your match is waiting.';
  $('btn-quit').textContent=net.on?'Leave room':'Main menu';
  settingsUI();$('phead').textContent=boardTitle();drawBoard($('ptable'));
  $('pgun').textContent=GUNS[loadout].name+' + '+GUNS[loadout2].name;
  show('pause');
}
function resume(){
  if(state!=='paused')return;
  wakeAudio();clearInput();state=pausedFrom;hideMenu();lockMouse();hud();
}
function finish(by){
  if(state==='won'||state==='menu')return;
  state='won';clearInput();sfx.ui();
  let won=by===player||(mode==='team'&&(net.on?teamScore[0]>=teamScore[1]:by&&by.team===0)), title='';
  const who=by&&by.name?by.name:'A bot', blue=teamScore[0]>teamScore[1], hi=Math.max(teamScore[0],teamScore[1]), lo=Math.min(teamScore[0],teamScore[1]);
  let text;
  if(mode==='koth'){won=blue;text=(blue?'Blue':'Red')+' team held the hill, '+hi+' points to '+lo+'.';}
  else if(mode==='ctf'){won=blue;text=(blue?'Blue':'Red')+' team captured '+hi+(hi===1?' flag':' flags')+' to '+lo+'.';}
  else if(mode==='range'){
    won=range.score>range.best;if(won){range.best=range.score;try{localStorage.setItem('gf-range',range.best);}catch(e){}}
    title='Time. '+range.score+(range.score===1?' point':' points');
    text=range.hits+(range.hits===1?' target hit. ':' targets hit. ')+(won?'That is your best score so far.':'Your best is '+range.best+'.');
  }
  else if(mode==='elim'){won=blue;text=(blue?'Blue':'Red')+' team wins '+hi+' rounds to '+lo+'.';}
  else if(isSurv()){
    const key=mode==='zom'?'gf-zwave':'gf-wave';let best=0;try{best=+localStorage.getItem(key)||0;}catch(e){}
    won=wave.n>best;if(won)try{localStorage.setItem(key,wave.n);}catch(e){}
    title='You fell on wave '+wave.n;
    text=player.kills+(player.kills===1?' kill. ':' kills. ')+(won?'That is your best run so far.':'Your best is wave '+best+'.');
  }
  else if(mode==='team')text=(net.on?(teamScore[0]>=teamScore[1]?'Your':'The other'):(teamScore[0]>=teamScore[1]?'Blue':'Red'))+' team wins '+Math.max(teamScore[0],teamScore[1])+' to '+Math.min(teamScore[0],teamScore[1])+'.';
  else if(mode==='race')text=by===player?'You got a kill with all '+RACE.length+' guns.':'The bots took you down '+GUN_LIVES+' times. You reached gun '+(raceStep+1)+' of '+RACE.length+'.';
  else if(mode==='gun')text=by===player?'You reached '+GUN_GOAL+' kills.':net.on?who+' reached '+GUN_GOAL+' kills first.':'The bots took you down '+GUN_LIVES+' times. You got '+player.kills+(player.kills===1?' kill.':' kills.');
  else text=(by===player?'You':who)+' reached '+FFA_GOAL+' kills first.';
  const secs=Math.round(time-startTime);
  text+=' Time: '+Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0')+'.';
  if(net.on&&!net.host)text+=' Waiting for the host to start the next match.';
  careerEvent({match:1,won:won,secs:secs});
  $('etitle').textContent=title||(won?'You win':'You lose');$('etext').textContent=text+(net.on?'':statsLine()+rankLine);
  $('ehead').textContent=boardTitle();drawBoard($('etable'));
  $('btn-again').hidden=net.on&&!net.host;$('btn-again').textContent=net.on?'Back to the room':'Play again';
  $('btn-change').hidden=net.on;$('btn-end-menu').textContent=net.on?'Leave room':'Main menu';
  endShow();
}

/* ---------- multiplayer screens ---------- */
let lobbySig='';
function lobbyUI(){
  if(!net.on)return;
  const ids=Object.keys(net.players);
  const sig=[loadout,loadout2,net.code,mode,mapIndex,net.host,net.phase,(net.opts||[]).join(),ids.map(id=>id+net.players[id].n+net.players[id].v).join()].join('|');
  if(sig===lobbySig)return;lobbySig=sig;
  $('lcode').textContent=net.code;
  $('lcount').textContent='Players · '+ids.length+' of '+NET_MAX;
  const ul=$('lplayers');ul.textContent='';
  for(const id of ids){
    const li=document.createElement('li');li.textContent=cleanName(net.players[id].n)||'Player';
    const tag=[id==='h'?'Host':'',id===net.id?'You':''].filter(Boolean).join(' · ');
    if(tag){const sm=document.createElement('small');sm.textContent=tag;li.appendChild(sm);}
    ul.appendChild(li);
  }
  voteUI();
  $('lgun').textContent=GUNS[loadout].name+' + '+GUNS[loadout2].name;
  $('lmode').textContent=MODES.find(M=>M.id===mode).name;$('lmap').textContent=MAPS[mapIndex].name;
  $('btn-lmode').hidden=$('btn-lmap').hidden=$('btn-start').hidden=!net.host;
  $('lmsg').textContent=net.host?(ids.length<2?'Waiting for players. Share the code above.':'Everyone here? Start when you are ready.')
                                :net.phase==='end'?'A match just ended. Waiting for the host.':'Waiting for the host to start the match.';
}
function netLobby(){   // show the room screen (after joining, or when the host ends a match)
  state='menu';clearInput();unlockMouse();player.pos.set(0,0,0);
  lobbySig='';show('lobby');lobbyUI();
}
function netBegin(){   // a match starts for this player
  wakeAudio();clearInput();state='menu';startMatch();hideMenu();
  if(net.host||touchUI)lockMouse();else feed('Match on. <span>Click to aim</span>');
  hud();
}
function playerName(){
  const n=cleanName($('pname').value)||'Player';
  try{localStorage.setItem('gf-name',n);}catch(e){}
  return n;
}
function mpBusy(on,msg){$('btn-host').disabled=$('btn-join').disabled=on;$('mpmsg').textContent=msg||'';}
net.onReady=()=>{mpBusy(false);playFlow=net.host?'host':'join';if(net.host)voteOpts();if(net.host&&soloOnly(mode))mode='gun';placeEnemies();netLobby();};
net.onFail=msg=>{mpBusy(false,msg);};
net.onLost=msg=>{toHome(msg);};
try{$('pname').value=cleanName(localStorage.getItem('gf-name'));}catch(e){}

/* ---------- menu buttons ---------- */
const on=(id,fn)=>$(id).addEventListener('click',()=>{wakeAudio();sfx.ui();fn();});
on('btn-solo',()=>{playFlow='solo';openMode();});
on('btn-mp',()=>{mpBusy(false);show('mp');});
on('btn-how',()=>show('how'));
on('btn-how-back',()=>show('home'));
on('btn-career',()=>{careerUI();show('career');});
on('btn-career-back',()=>toHome());
on('btn-settings',()=>openSettings('home'));
on('btn-psettings',()=>openSettings('pause'));
on('btn-settings-back',()=>closeSettings());
on('btn-mode-back',()=>{if(playFlow==='solo')toHome();else netLobby();});
on('btn-mode-next',()=>{if(playFlow==='solo')openMap();else netLobby();});
on('btn-map-back',()=>{if(playFlow==='solo')openMode();else netLobby();});
on('btn-map-go',()=>{if(playFlow==='solo')openGun('solo');else netLobby();});
on('btn-gun-back',gunBack);
on('btn-gun-go',gunDone);
on('btn-lgun',()=>openGun('lobby'));
on('btn-pgun',()=>openGun('pause'));
on('btn-mp-back',()=>show('home'));
on('btn-host',()=>{mpBusy(true,'Opening a room…');netHost(playerName());});
on('btn-join',()=>{
  const code=$('pcode').value.toUpperCase().replace(/[^A-Z0-9]/g,'');
  if(code.length!==5){mpBusy(false,'Type the 5-character room code.');return;}
  mpBusy(true,'Joining…');netJoin(playerName(),code);
});
$('pcode').addEventListener('keydown',e=>{if(e.key==='Enter')$('btn-join').click();});
on('btn-copy',()=>{
  const done=()=>{$('btn-copy').textContent='Copied';setTimeout(()=>{$('btn-copy').textContent='Copy';},1400);};
  try{navigator.clipboard.writeText(net.code).then(done,()=>{});}catch(e){}
});
on('btn-lmode',()=>{if(net.host)openMode();});
on('btn-lmap',()=>{if(net.host)openMap();});
on('btn-start',()=>{if(net.host)netHostStart();});
on('btn-leave',quit);
on('btn-resume',resume);
on('btn-quit',quit);
on('btn-end-menu',quit);
on('btn-change',()=>{state='menu';playFlow='solo';placeEnemies();openMode();});
on('btn-again',()=>{if(net.on){if(net.host)netHostLobby();}else startSolo();});

/* ---------- mouse ---------- */
document.addEventListener('pointerlockchange',()=>{
  if(document.pointerLockElement===canvas){hadLock=true;fallback=false;}
  else if(!fallback)pause();
});
document.addEventListener('pointerlockerror',()=>{fallback=true;});
document.addEventListener('mousemove',e=>{
  if(document.pointerLockElement!==canvas||state!=='play')return;
  const s=.0022*sens*(zooming&&!player.knife?camera.fov/75:1), lim=v=>Math.max(-350,Math.min(350,v));   // the limit drops the odd wild jump some browsers send
  player.yaw-=lim(e.movementX)*s;
  player.pitch=Math.max(-1.45,Math.min(1.45,player.pitch-lim(e.movementY)*s));
});
canvas.addEventListener('mousedown',e=>{
  if(state!=='play'&&state!=='dead')return;
  if(document.pointerLockElement!==canvas){lockMouse();if(!fallback)return;}
  if(state!=='play')return;
  if(e.button===0){trigger=true;triggerFresh=true;}
  else if(e.button===2&&!player.knife)zooming=true;
});
document.addEventListener('mouseup',e=>{
  if(e.button===0)trigger=false;else if(e.button===2)zooming=false;
});
document.addEventListener('contextmenu',e=>{if(state==='play'||state==='dead')e.preventDefault();});
document.addEventListener('wheel',e=>{if(state==='play'&&e.deltaY)nextSlot();},{passive:true});

/* ---------- keyboard ---------- */
const GAME_KEYS=['Tab','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
document.addEventListener('keydown',e=>{
  if(e.target&&e.target.tagName==='INPUT')return;
  if(rebinding)return;
  const code=keyOf(e.code);
  if(e.code==='KeyM'&&!e.repeat){toggleMusic();return;}
  if(e.code==='KeyN'&&!e.repeat){toggleSound();return;}
  if(state!=='play'&&state!=='dead')return;
  if(touchUI&&/^Key[WASD]$/.test(code))setTouch(false);   // a keyboard turned up: back to mouse and keys
  if(GAME_KEYS.includes(code))e.preventDefault();
  keys[code]=true;
  if(code==='Escape'){pause();return;}
  if(code==='Tab'){if(!boardOn)showBoard(true);return;}
  if(state!=='play'||e.repeat)return;
  if(code==='Space')jump();
  else if(code==='KeyC')startSlide();
  else if(code==='KeyQ')dash();
  else if(code==='KeyR')reload();
  else if(code==='KeyV')setView(!tpView);
  else if(code==='KeyG')throwNade();
  else if(code==='Digit1')useSlot(0);
  else if(code==='Digit2')useSlot(1);
  else if(code==='Digit3')useSlot(2);
  else if(code==='KeyB')throwNade('smoke');
  else if(code==='KeyF')throwNade('flash');
  else if(code==='KeyE')useKey();
  else if(code==='KeyT')emote();
  else if(code==='KeyH')ping();
  else if(code==='Enter')chatOpen();
});
document.addEventListener('keyup',e=>{
  const code=keyOf(e.code);
  keys[code]=false;
  if(code==='Tab')showBoard(false);
});
window.addEventListener('blur',()=>{clearInput();showBoard(false);});
