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
const pips=$('pips');GUNS.forEach(()=>pips.appendChild(document.createElement('b')));
let feedT=0,hitT=0;
function hud(){
  const g=GUNS[player.level];
  $('hpnum').textContent=Math.max(0,Math.ceil(player.hp));
  $('hpfill').style.width=Math.max(0,player.hp)+'%';
  $('hpfill').style.background=player.hp<35?'var(--danger)':'var(--accent)';
  document.body.classList.toggle('low',player.hp<35&&player.hp>0);
  $('gname').textContent=player.knife?'Knife':g.name;
  $('ammo').innerHTML=player.knife?'&mdash;':(player.reloading>0?'Reloading':player.ammo)+' <small>/ '+g.mag+'</small>';
  $('slot1').className=player.knife?'':'on';$('slot2').className=player.knife?'on':'';
  let lbl='Gun '+(player.level+1)+' of '+GUNS.length+' · '+MAPS[mapIndex].name;
  if(mode==='ffa'){
    let lead=null;for(const e of enemies)if(e.active&&(!lead||e.kills>lead.kills))lead=e;
    lbl='You '+player.kills+' · '+(lead?lead.name+' '+lead.kills:'')+' · First to '+FFA_GOAL;
  }else if(mode==='team')lbl='Blue '+teamScore[0]+' · Red '+teamScore[1]+' · First to '+TEAM_GOAL;
  $('ladlbl').textContent=lbl;
  [...pips.children].forEach((b,i)=>{b.className=i<player.level?'done':i===player.level?'now':'';});
}
let boardOn=false,boardT=0;
function drawBoard(table){
  const rows=[{name:'You',k:player.kills,d:player.deaths,team:0,me:true,kind:'Gun '+(player.level+1)+' of '+GUNS.length}];
  for(const e of enemies)if(e.active)rows.push({name:e.name,k:e.kills,d:e.deaths,team:e.team,kind:e.remote?'Player':e.type[0].toUpperCase()+e.type.slice(1)});
  rows.sort((a,b)=>b.k-a.k||a.d-b.d);
  if(mode==='team')rows.sort((a,b)=>(a.team?1:0)-(b.team?1:0));
  table.textContent='';
  const tr=(cells,cls,th)=>{const r=document.createElement('tr');if(cls)r.className=cls;
    cells.forEach(c=>{const d=document.createElement(th?'th':'td');d.textContent=c;r.appendChild(d);});table.appendChild(r);return r;};
  tr(['#','Player','Type','Kills','Deaths'],'',true);
  let n=0,lastTeam=-1;
  for(const r of rows){
    if(mode==='team'&&(r.team?1:0)!==lastTeam){
      lastTeam=r.team?1:0;n=0;
      const h=tr([(lastTeam?'Red team':'Blue team')+' · '+teamScore[lastTeam]+' of '+TEAM_GOAL],'team '+(lastTeam?'red':'blue'));h.firstChild.colSpan=5;
    }
    n++;tr([n,r.name,r.kind,r.k,r.d],(r.me?'me ':'')+(mode==='team'?(r.team?'red':'blue'):''));
  }
}
function boardTitle(){
  const M=MODES.find(m=>m.id===mode);
  return M.name+' · '+MAPS[mapIndex].name+(mode==='ffa'?' · First to '+FFA_GOAL:mode==='gun'?' · Bot kills are kills on you':'');
}
function showBoard(on){
  boardOn=on;$('board').hidden=!on;
  if(on){$('btitle').textContent=boardTitle();drawBoard($('btable'));boardT=.3;}
}
function feed(html){$('feed').innerHTML=html;$('feed').style.opacity=1;feedT=2.2;}
function hitMark(head){const h=$('hit');h.className=head?'head':'';h.style.opacity=1;hitT=.15;}
