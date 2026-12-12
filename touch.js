'use strict';
/* Touch controls for phones and tablets: a floating stick on the left, drag-to-look on the right, on-screen buttons. */

const touchEl=$('touch'), stick=$('stick'), knob=stick.firstElementChild;
const JOY_R=52, LOOK=.0052;
let joyId=null, joyX=0, joyY=0;
const looks={}, held={};   // touch id -> last position / button being held

function goFull(){   // hide the browser bars and turn the phone sideways, where the browser allows it
  const el=document.documentElement;
  if(document.fullscreenElement||!el.requestFullscreen)return;
  try{
    const p=el.requestFullscreen({navigationUI:'hide'});
    if(p&&p.then)p.then(()=>{try{const q=screen.orientation.lock('landscape');if(q&&q.catch)q.catch(()=>{});}catch(e){}},()=>{});
  }catch(e){}
}
function stickHome(){joyId=null;joy.x=joy.y=0;keys.ShiftLeft=false;stick.className='';stick.style.left=stick.style.top='';knob.style.transform='';}
function touchReset(){
  stickHome();
  for(const id in looks)delete looks[id];
  for(const id in held){if(held[id].act==='fire')trigger=false;else if(held[id].act==='crouch')keys.KeyC=false;held[id].el.classList.remove('down');delete held[id];}
}
function setTouch(on){
  if(touchUI===on)return;
  touchUI=on;document.body.classList.toggle('touch',on);
  if(on){fallback=true;unlockMouse();}else fallback=false;
  touchReset();
}
function touchFrame(){   // keep the buttons in step with the game
  $('t-aim').classList.toggle('on',zooming);
  $('t-aim').classList.toggle('off',!!player.knife);
  $('t-reload').classList.toggle('off',!!player.knife);
  $('t-dash').classList.toggle('off',player.dashCd>0);
  {const n=$('t-nade'),l='Nade '+(player.nades||0);if(n.textContent!==l)n.textContent=l;n.classList.toggle('off',!player.nades);}
  $('t-board').classList.toggle('on',boardOn);$('t-view').classList.toggle('on',tpView);
  const s=$('t-swap'),l=player.knife?'Gun':curSlot===0?'Side':'Knife';if(s.textContent!==l)s.textContent=l;
}
function press(act,el,t){
  if(act==='pause'){pause();return;}
  if(act==='board'){showBoard(!boardOn);return;}
  if(act==='view'){setView(!tpView);return;}
  if(state!=='play')return;
  if(act==='fire'){trigger=true;triggerFresh=true;looks[t.identifier]=[t.clientX,t.clientY];}
  else if(act==='jump')jump();
  else if(act==='dash')dash();
  else if(act==='reload')reload();
  else if(act==='nade')throwNade();
  else if(act==='swap')nextSlot();
  else if(act==='use')useKey();
  else if(act==='smoke')throwNade('smoke');
  else if(act==='flash')throwNade('flash');
  else if(act==='aim'){if(!player.knife)zooming=!zooming;}
  else if(act==='crouch'){keys.KeyC=true;startSlide();}
  if(act==='fire'||act==='crouch'){held[t.identifier]={act,el};el.classList.add('down');}
}
touchEl.addEventListener('touchstart',e=>{
  if(e.cancelable)e.preventDefault();wakeAudio();
  for(const t of e.changedTouches){
    const b=t.target.closest('[data-act]');
    if(b){press(b.dataset.act,b,t);continue;}
    if(state!=='play')continue;
    if(joyId===null&&t.clientX<window.innerWidth*.45){
      joyId=t.identifier;joyX=t.clientX;joyY=t.clientY;
      stick.className='on';stick.style.left=joyX+'px';stick.style.top=joyY+'px';
    }else looks[t.identifier]=[t.clientX,t.clientY];
  }
},{passive:false});
touchEl.addEventListener('touchmove',e=>{
  if(e.cancelable)e.preventDefault();
  for(const t of e.changedTouches){
    if(t.identifier===joyId){
      const dx=t.clientX-joyX, dy=t.clientY-joyY, len=Math.hypot(dx,dy)||1, k=Math.min(1,JOY_R/len);
      knob.style.transform='translate('+dx*k+'px,'+dy*k+'px)';
      if(len<JOY_R*.22){joy.x=joy.y=0;}else{joy.x=dx/len;joy.y=-dy/len;}
      const run=len>JOY_R*1.5;keys.ShiftLeft=run;stick.classList.toggle('run',run);
    }else if(looks[t.identifier]){
      const p=looks[t.identifier], dx=t.clientX-p[0], dy=t.clientY-p[1];p[0]=t.clientX;p[1]=t.clientY;
      if(state!=='play')continue;
      const s=LOOK*sens*(zooming&&!player.knife?camera.fov/75:1);
      player.yaw-=dx*s;
      player.pitch=Math.max(-1.45,Math.min(1.45,player.pitch-dy*s));
    }
  }
},{passive:false});
function touchEnd(e){
  for(const t of e.changedTouches){
    const id=t.identifier;
    if(id===joyId)stickHome();
    delete looks[id];
    const h=held[id];
    if(h){if(h.act==='fire')trigger=false;else keys.KeyC=false;h.el.classList.remove('down');delete held[id];}
  }
}
touchEl.addEventListener('touchend',touchEnd);
touchEl.addEventListener('touchcancel',touchEnd);

if(window.matchMedia&&matchMedia('(pointer:coarse)').matches)setTouch(true);
window.addEventListener('touchstart',()=>setTouch(true),{passive:true,capture:true});
