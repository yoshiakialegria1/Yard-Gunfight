'use strict';
/* Career: lifetime stats, unlocks (gun skins and outfit colours) and the daily challenge.
   Everything is kept in this browser's storage. */

const career={kills:0,deaths:0,heads:0,shots:0,hits:0,matches:0,wins:0,secs:0,wave:0,range:0,caps:0,stars:0,outfit:0,knife:0,rating:1000,guns:{},modes:{},maps:{},ach:{},daily:{d:'',p:0,done:false}};
try{
  const c=JSON.parse(localStorage.getItem('gf-career')||'null');
  if(c&&typeof c==='object')for(const k in career){
    if(typeof career[k]==='number'){if(Number.isFinite(c[k]))career[k]=Math.max(0,c[k]);}
    else if(c[k]&&typeof c[k]==='object')Object.assign(career[k],c[k]);
  }
}catch(e){}
function saveCareer(){try{localStorage.setItem('gf-career',JSON.stringify(career));}catch(e){}}
function note(text){   // a line in the kill feed for things you have earned
  const d=document.createElement('div');d.className='mine';const b=document.createElement('b');b.textContent=text;d.appendChild(b);
  kfeedEl.appendChild(d);while(kfeedEl.children.length>4)kfeedEl.firstChild.remove();
  setTimeout(()=>d.remove(),5000);
  blip(784,.1,.06);setTimeout(()=>blip(1175,.16,.06),110);
}

/* ---------- unlocks ---------- */
const TIERS=[{n:25,name:'Bronze',col:0xb0703a},{n:75,name:'Silver',col:0xcdd3d8},{n:150,name:'Gold',col:0xe9b82e}];
const OUTFITS=[{n:0,name:'Original',col:null},{n:20,name:'Blue',col:0x2f62d0},{n:50,name:'Red',col:0xc0392b},{n:150,name:'Green',col:0x2f8a4a},{n:300,name:'Purple',col:0x7a3fa8},{n:600,name:'Gold',col:0xd9a520},{n:1000,name:'Black',col:0x22252a}];
function tierOf(n){let t=null;for(const x of TIERS)if(n>=x.n)t=x;return t;}
function skinFor(g){return tierOf(career.guns[g.name]||0);}
function applyOutfit(){
  if(!(OUTFITS[career.outfit]&&career.kills>=OUTFITS[career.outfit].n))career.outfit=0;
  const c=OUTFITS[career.outfit].col;avatar.mats[0].color.setHex(c===null?CHARS[avatar.ch].body:c);
}

/* ---------- daily challenge: the same for everyone on the same day ---------- */
function today(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function dailyDef(){
  const day=today();let h=7;for(const ch of day)h=(h*31+ch.charCodeAt(0))%100003;
  const classes=[...new Set(GUNS.map(g=>g.cls))], cls=classes[h%classes.length];
  const wins=['gun','ffa','team','koth','elim','ctf'], wm=MODES.find(m=>m.id===wins[h%wins.length]);
  const list=[
    {text:'Get 12 kills with a '+cls.toLowerCase()+' weapon',n:12,add:ev=>ev.kill&&ev.cls===cls?1:0},
    {text:'Get 8 headshot kills',n:8,add:ev=>ev.kill&&ev.head?1:0},
    {text:'Win a match of '+wm.name,n:1,add:ev=>ev.match&&ev.won&&mode===wm.id?1:0},
    {text:'Reach wave 4 in Survival',n:4,max:ev=>ev.match&&mode==='surv'?wave.n:0},
    {text:'Score 25 on the Target Range',n:25,max:ev=>ev.match&&mode==='range'?range.score:0},
    {text:'Get 5 kills with the knife',n:5,add:ev=>ev.kill&&ev.knife?1:0},
    {text:'Get 25 kills in any mode',n:25,add:ev=>ev.kill?1:0}
  ];
  return list[Math.floor(h/7)%list.length];
}
function dailyNow(){if(career.daily.d!==today())career.daily={d:today(),p:0,done:false};return career.daily;}
function dailyUI(){
  const D=dailyDef(), d=dailyNow();
  $('daily').hidden=false;$('dailytext').textContent=D.text+'.';
  $('dailyprog').textContent=d.done?'Done':Math.min(d.p,D.n)+' of '+D.n;
  $('daily').classList.toggle('done',d.done);
}

/* ---------- everything that counts goes through here ---------- */
function careerEvent(ev){
  if(typeof net!=='undefined'&&net.on&&!ev.match&&!ev.kill&&!ev.death)return;
  if(ev.kill){
    const g=GUNS[player.level];ev.knife=!!player.knife;ev.cls=ev.knife?'':g.cls;
    career.kills++;if(ev.head)career.heads++;if(ev.knife)career.knife++;
    if(!ev.knife){
      const was=tierOf(career.guns[g.name]||0);career.guns[g.name]=(career.guns[g.name]||0)+1;attachCheck(g);
      const now=tierOf(career.guns[g.name]);
      if(now&&now!==was){note(now.name+' '+g.name+' unlocked');if(!player.knife)buildGun(g);}
    }
    const o=OUTFITS.find(x=>x.n===career.kills);if(o&&o.n)note(o.name+' outfit unlocked');
  }
  if(ev.death)career.deaths++;
  if(ev.capture)career.caps++;
  if(ev.match){
    career.matches++;if(ev.won)career.wins++;career.secs+=ev.secs||0;
    career.shots+=stats.shots;career.hits+=Math.min(stats.hits,stats.shots);
    const m=career.modes[mode]||(career.modes[mode]={p:0,w:0});m.p++;if(ev.won)m.w++;
    if(mode==='surv')career.wave=Math.max(career.wave,wave.n);
    if(mode==='range')career.range=Math.max(career.range,range.score);
    career.maps[mapIndex]=1;rankMatch(ev);
  }
  const D=dailyDef(), d=dailyNow();
  if(!d.done){
    if(D.add)d.p+=D.add(ev);else d.p=Math.max(d.p,D.max(ev));
    if(d.p>=D.n){d.done=true;career.stars++;note('Daily challenge done');}
  }
  achCheck(ev);
  saveCareer();
}

/* ---------- the career page ---------- */
function careerUI(){
  const dl=$('cstats');dl.textContent='';
  const row=(k,v)=>{const w=document.createElement('div'),a=document.createElement('dt');a.textContent=k;const b=document.createElement('dd');b.textContent=v;w.append(a,b);dl.appendChild(w);};
  const hrs=career.secs/3600, fav=Object.keys(career.guns).sort((a,b)=>career.guns[b]-career.guns[a])[0];
  const favMode=Object.keys(career.modes).sort((a,b)=>career.modes[b].p-career.modes[a].p)[0], fm=MODES.find(m=>m.id===favMode);
  row('Rank',rankName(career.rating)+' · '+Math.round(career.rating));
  row('Kills',career.kills);row('Deaths',career.deaths);
  row('Kills per death',career.deaths?(career.kills/career.deaths).toFixed(2):career.kills?career.kills.toFixed(2):'None yet');
  row('Headshot kills',career.heads);
  row('Accuracy',career.shots?Math.round(career.hits/career.shots*100)+'%':'None yet');
  row('Matches',career.matches+' played, '+career.wins+' won');
  row('Time played',hrs>=1?hrs.toFixed(1)+' hours':Math.round(career.secs/60)+' minutes');
  row('Favourite gun',fav?fav+' ('+career.guns[fav]+' kills)':'None yet');
  row('Favourite mode',fm?fm.name+' ('+career.modes[favMode].p+' played)':'None yet');
  row('Best Survival wave',career.wave||'None yet');row('Best range score',career.range||'None yet');
  row('Flags captured',career.caps);row('Daily challenges done',career.stars);
  achUI();
  const out=$('outfits');out.textContent='';
  OUTFITS.forEach((o,i)=>{
    const b=document.createElement('button');b.type='button';b.className='dif';const open=career.kills>=o.n;
    b.textContent=open?o.name:o.name+' · '+o.n+' kills';b.disabled=!open;
    b.setAttribute('aria-pressed',i===career.outfit?'true':'false');
    b.addEventListener('click',()=>{career.outfit=i;applyOutfit();saveCareer();sfx.ui();careerUI();});
    out.appendChild(b);
  });
  const ul=$('cguns');ul.textContent='';
  const used=GUNS.filter(g=>career.guns[g.name]).sort((a,b)=>career.guns[b.name]-career.guns[a.name]);
  if(!used.length){const li=document.createElement('li');li.textContent='No kills yet. Play a match to start earning skins.';ul.appendChild(li);}
  for(const g of used){
    const n=career.guns[g.name], t=tierOf(n), next=TIERS.find(x=>n<x.n);
    const li=document.createElement('li'), a=document.createElement('b'), s=document.createElement('span');
    a.textContent=g.name;s.textContent=n+(n===1?' kill':' kills')+' · '+(t?t.name:'No skin yet')+(attachNames(g)?' · '+attachNames(g):'')+(next?' · '+(next.n-n)+' to '+next.name.toLowerCase():'');
    if(t)li.style.setProperty('--skin','#'+t.col.toString(16).padStart(6,'0'));
    li.append(a,s);ul.appendChild(li);
  }
}
applyOutfit();
