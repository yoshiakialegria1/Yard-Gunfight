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

/* ---------- match flow ---------- */
let pausedFrom='play';
function clearInput(){for(const k in keys)keys[k]=false;trigger=false;triggerFresh=false;zooming=false;}
function lockMouse(){
  if(document.pointerLockElement===canvas)return;
  try{const p=canvas.requestPointerLock();if(p&&p.catch)p.catch(()=>{fallback=true;});}catch(e){fallback=true;}
}
function menuCard(title,text,button,board){
  $('otitle').textContent=title;$('otext').textContent=text;$('go').textContent=button;
  $('oboard').style.display=board?'':'none';
  if(board){$('ohead').textContent=boardTitle();drawBoard($('otable'));}
  const pick=state==='menu'||state==='won';
  $('modes').style.display=$('maps').style.display=pick?'':'none';
  $('overlay').hidden=false;showBoard(false);
}
function startMatch(){
  player.kills=0;player.deaths=0;player.pitch=0;player.lastHurt=-99;
  placeEnemies();equip(0);respawn();startTime=time;
  feed('Fight. <span>'+MAPS[mapIndex].name+'</span>');
}
function go(){
  initAudio();if(actx&&actx.state==='suspended')actx.resume();
  clearInput();
  if(state==='paused')state=pausedFrom;else startMatch();
  $('overlay').hidden=true;lockMouse();hud();
}
function pause(){
  if(state!=='play'&&state!=='dead')return;
  pausedFrom=state;state='paused';clearInput();
  menuCard('Paused','Take a breath. Your match is waiting.','Resume',true);
  if(document.pointerLockElement)document.exitPointerLock();
}
function finish(by){
  if(state==='won')return;
  state='won';clearInput();sfx.ui();
  const won=by===player||(mode==='team'&&by&&by.team===0);
  let text;
  if(mode==='team')text=(teamScore[0]>=teamScore[1]?'Blue':'Red')+' team wins '+Math.max(teamScore[0],teamScore[1])+' to '+Math.min(teamScore[0],teamScore[1])+'.';
  else if(by===player)text=mode==='gun'?'You got a kill with every gun.':'You reached '+FFA_GOAL+' kills first.';
  else text=(by&&by.name?by.name:'A bot')+' reached '+FFA_GOAL+' kills first.';
  const secs=Math.round(time-startTime);
  text+=' Time: '+Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0')+'. Pick a mode and a map to go again.';
  menuCard(won?'You win':'You lose',text,'Play again',true);
  if(document.pointerLockElement)document.exitPointerLock();
}
$('go').addEventListener('click',go);

/* ---------- mouse ---------- */
document.addEventListener('pointerlockchange',()=>{
  if(document.pointerLockElement===canvas){hadLock=true;fallback=false;}
  else if(!fallback)pause();
});
document.addEventListener('pointerlockerror',()=>{fallback=true;});
document.addEventListener('mousemove',e=>{
  if(document.pointerLockElement!==canvas||state!=='play')return;
  const s=.0022*(zooming&&!player.knife?camera.fov/75:1);
  player.yaw-=e.movementX*s;
  player.pitch=Math.max(-1.45,Math.min(1.45,player.pitch-e.movementY*s));
});
canvas.addEventListener('mousedown',e=>{
  if(state!=='play'&&state!=='dead')return;
  if(document.pointerLockElement!==canvas&&!fallback){lockMouse();return;}
  if(state!=='play')return;
  if(e.button===0){trigger=true;triggerFresh=true;}
  else if(e.button===2&&!player.knife)zooming=true;
});
document.addEventListener('mouseup',e=>{
  if(e.button===0)trigger=false;else if(e.button===2)zooming=false;
});
document.addEventListener('contextmenu',e=>{if(state==='play'||state==='dead')e.preventDefault();});
document.addEventListener('wheel',e=>{if(state==='play'&&e.deltaY)setKnife(!player.knife);},{passive:true});

/* ---------- keyboard ---------- */
const GAME_KEYS=['Tab','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
document.addEventListener('keydown',e=>{
  if(e.code==='KeyM'&&!e.repeat){toggleMusic();return;}
  if(e.code==='KeyN'&&!e.repeat){toggleSound();return;}
  if(state!=='play'&&state!=='dead')return;
  if(GAME_KEYS.includes(e.code))e.preventDefault();
  keys[e.code]=true;
  if(e.code==='Escape'){pause();return;}
  if(e.code==='Tab'){if(!boardOn)showBoard(true);return;}
  if(state!=='play'||e.repeat)return;
  if(e.code==='Space')jump();
  else if(e.code==='KeyC')startSlide();
  else if(e.code==='KeyQ')dash();
  else if(e.code==='KeyR')reload();
  else if(e.code==='Digit1')setKnife(false);
  else if(e.code==='Digit2')setKnife(true);
});
document.addEventListener('keyup',e=>{
  keys[e.code]=false;
  if(e.code==='Tab')showBoard(false);
});
window.addEventListener('blur',()=>{clearInput();showBoard(false);});
