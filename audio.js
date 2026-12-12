'use strict';
/* Synthesised sound effects and the music loop. */

/* ---------- audio ---------- */
let actx=null,noiseBuf=null,master=null,sfxBus=null,musBus=null,leadBus=null;
let musicOn=true,soundOn=true;
try{musicOn=localStorage.getItem('gf-music')!=='0';soundOn=localStorage.getItem('gf-sound')!=='0';}catch(e){}
function initAudio(){
  if(actx)return;
  try{
    actx=new (window.AudioContext||window.webkitAudioContext)();
    noiseBuf=actx.createBuffer(1,actx.sampleRate*.4,actx.sampleRate);
    const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    master=actx.createGain();master.gain.value=soundOn?.9:0;master.connect(actx.destination);
    sfxBus=actx.createGain();sfxBus.connect(master);
    musBus=actx.createGain();musBus.gain.value=0;musBus.connect(master);
    leadBus=actx.createGain();leadBus.connect(musBus);
    const echo=actx.createDelay(1),fb=actx.createGain();echo.delayTime.value=.402;fb.gain.value=.32;
    leadBus.connect(echo);echo.connect(fb);fb.connect(echo);echo.connect(musBus);
  }catch(e){actx=null;}
}
function bang(pitch,vol,dur,bus){
  if(!actx)return;
  try{
    const t=actx.currentTime;
    const s=actx.createBufferSource();s.buffer=noiseBuf;
    const f=actx.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(5200*pitch,t);f.frequency.exponentialRampToValueAtTime(300,t+dur);
    const g=actx.createGain();g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);
    s.connect(f);f.connect(g);g.connect(bus||sfxBus);s.start(t);s.stop(t+dur);
    const o=actx.createOscillator();o.frequency.setValueAtTime(170*pitch,t);o.frequency.exponentialRampToValueAtTime(40,t+dur*.8);
    const og=actx.createGain();og.gain.setValueAtTime(vol*.8,t);og.gain.exponentialRampToValueAtTime(.001,t+dur*.8);
    o.connect(og);og.connect(bus||sfxBus);o.start(t);o.stop(t+dur);
  }catch(e){}
}
function blip(freq,dur,vol){
  if(!actx)return;
  try{const t=actx.currentTime,o=actx.createOscillator(),g=actx.createGain();o.type='square';o.frequency.value=freq;
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(sfxBus);o.start(t);o.stop(t+dur);}catch(e){}
}

/* general purpose synth voices; `at` is an absolute audio time, `delay` is seconds from now */
function tone(type,f0,f1,dur,vol,delay,bus,at){
  if(!actx)return;
  try{
    const t=at||actx.currentTime+(delay||0),o=actx.createOscillator(),g=actx.createGain();
    o.type=type;o.frequency.setValueAtTime(f0,t);if(f1!==f0)o.frequency.exponentialRampToValueAtTime(Math.max(1,f1),t+dur);
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    o.connect(g);g.connect(bus||sfxBus);o.start(t);o.stop(t+dur+.03);
  }catch(e){}
}
function hiss(ftype,f0,f1,dur,vol,delay,bus,at){
  if(!actx)return;
  try{
    const t=at||actx.currentTime+(delay||0),n=actx.createBufferSource(),f=actx.createBiquadFilter(),g=actx.createGain();
    n.buffer=noiseBuf;n.loop=true;f.type=ftype;f.Q.value=1;
    f.frequency.setValueAtTime(f0,t);if(f1!==f0)f.frequency.exponentialRampToValueAtTime(f1,t+dur);
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    n.connect(f);f.connect(g);g.connect(bus||sfxBus);n.start(t,Math.random()*.3);n.stop(t+dur+.03);
  }catch(e){}
}
const sfx={
  step(soft){hiss('lowpass',700+Math.random()*300,220,.07,soft?.05:.11);tone('sine',90,55,.06,soft?.03:.07);},
  jump(){tone('sine',200,380,.13,.07);hiss('highpass',1500,3000,.08,.03);},
  land(){hiss('lowpass',420,90,.14,.22);tone('sine',110,45,.14,.16);},
  slide(){hiss('bandpass',2200,350,.75,.16);},
  swing(){hiss('bandpass',900,3600,.14,.16);},
  stab(){hiss('lowpass',1400,200,.1,.3);tone('sine',140,60,.1,.2);},
  mantle(){hiss('lowpass',520,200,.14,.14);tone('sine',140,230,.12,.05);},
  dash(){hiss('bandpass',500,3200,.22,.18);tone('sine',300,700,.15,.04);},
  reload(time){
    hiss('highpass',2500,2000,.04,.18);tone('square',900,500,.04,.04);              // mag out
    hiss('highpass',1800,1500,.05,.2,time*.55);tone('square',500,700,.05,.05,time*.55); // mag in
    hiss('highpass',3200,2400,.04,.2,time-.12);hiss('highpass',2600,2000,.05,.22,time-.04); // slide rack
  },
  empty(){tone('square',1200,900,.03,.05);},
  pump(){hiss('bandpass',1400,900,.06,.16,.28);hiss('bandpass',1000,1500,.06,.18,.42);},
  rail(){tone('sawtooth',2200,90,.45,.14);tone('square',60,40,.35,.12);hiss('highpass',6000,1500,.3,.08);},
  boom(){hiss('lowpass',900,60,.9,.55);tone('sine',90,28,.8,.5);hiss('bandpass',2500,600,.25,.2);},
  hurt(){tone('sawtooth',170,70,.16,.14);hiss('lowpass',900,300,.1,.14);},
  die(){tone('sawtooth',320,45,.9,.16);tone('sine',160,35,1.1,.2);},
  ding(){tone('triangle',1900,1900,.16,.1);tone('sine',2850,2850,.22,.05);},
  down(type){const p=type==='heavy'?.6:type==='runner'?1.4:1;tone('square',280*p,80*p,.28,.07);hiss('lowpass',600,150,.2,.12,.12);},
  swap(){hiss('highpass',2400,1800,.04,.14);hiss('highpass',3000,2200,.05,.16,.14);tone('triangle',520,780,.1,.05,.14);},
  heart(){tone('sine',70,45,.12,.3);tone('sine',62,40,.14,.24,.2);},
  ui(){tone('square',660,880,.06,.05);}
};

/* ---------- music: a looping four-bar outlaw gallop, written out step by step ---------- */
const STEP=60/112/4;
const ROOTS=[110,130.81,98,82.41];            // A minor, C, G, E
const THIRDS=[3,4,4,4];
const LEAD=[
  [0,null,null,3,null,5,null,7,null,null,5,null,3,null,0,null],
  [3,null,null,7,null,10,null,12,null,null,10,null,7,null,3,null],
  [-2,null,null,2,null,5,null,10,null,null,7,null,5,null,2,null],
  [-5,null,-1,null,2,null,4,null,7,null,null,4,null,2,null,-1]
];
let musStep=0,musNext=0,musCycle=0;
function pluck(f,t,vol){
  try{
    const o=actx.createOscillator(),fl=actx.createBiquadFilter(),g=actx.createGain();
    o.type='sawtooth';o.frequency.setValueAtTime(f*1.012,t);o.frequency.exponentialRampToValueAtTime(f,t+.05);
    fl.type='lowpass';fl.Q.value=4;fl.frequency.setValueAtTime(3600,t);fl.frequency.exponentialRampToValueAtTime(500,t+.3);
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.005);g.gain.exponentialRampToValueAtTime(.0001,t+.4);
    o.connect(fl);fl.connect(g);g.connect(leadBus);o.start(t);o.stop(t+.45);
  }catch(e){}
}
function bassNote(f,t){
  try{
    const o=actx.createOscillator(),fl=actx.createBiquadFilter(),g=actx.createGain();
    o.type='sawtooth';o.frequency.value=f;fl.type='lowpass';fl.frequency.setValueAtTime(700,t);fl.frequency.exponentialRampToValueAtTime(180,t+.14);
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.3,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+.17);
    o.connect(fl);fl.connect(g);g.connect(musBus);o.start(t);o.stop(t+.2);
  }catch(e){}
}
function playStep(n,t,full){
  const bar=Math.floor(n/16),s=n%16,q=n%4,root=ROOTS[bar];
  if(q===0||q===2)bassNote(root,t);else if(q===3)bassNote(root*1.5,t);
  if(s===0){ // held chord
    const semis=[12,12+THIRDS[bar],19];
    for(const k of semis){
      try{const o=actx.createOscillator(),g=actx.createGain(),f=root*Math.pow(2,k/12),d=STEP*16;
        o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.05,t+.3);g.gain.linearRampToValueAtTime(.0001,t+d);
        o.connect(g);g.connect(musBus);o.start(t);o.stop(t+d+.05);}catch(e){}
    }
  }
  if(full){
    if(n%8===0||(bar===3&&s===14))tone('sine',130,42,.16,.6,0,musBus,t);
    if(n%8===4){hiss('bandpass',1900,1400,.13,.3,0,musBus,t);tone('triangle',200,140,.08,.15,0,musBus,t);}
    if(q!==1)hiss('highpass',7500,7000,.03,q===0?.09:.05,0,musBus,t);
  }
  const note=LEAD[bar][s];
  if(note!==null&&musCycle>0&&(full||musCycle%2===1))pluck(440*Math.pow(2,(note+(musCycle%4===3?12:0))/12),t,full?.13:.08);
}
function music(){
  if(!actx||!musBus)return;
  const full=state==='play'||state==='dead';
  musBus.gain.setTargetAtTime(musicOn?(full?.5:.28):0,actx.currentTime,.3);
  if(!musicOn)return;
  if(musNext<actx.currentTime)musNext=actx.currentTime+.06;
  while(musNext<actx.currentTime+.25){
    playStep(musStep,musNext,full);musNext+=STEP;
    musStep++;if(musStep>=64){musStep=0;musCycle++;}
  }
}
