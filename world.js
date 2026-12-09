'use strict';
/* Renderer, maps, collision and the navigation grid bots path-find on. */

/* ---------- scene ---------- */
const canvas=$('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
const scene=new THREE.Scene();
scene.background=new THREE.Color(0xa9bcc6);
scene.fog=new THREE.Fog(0xa9bcc6,30,95);
const camera=new THREE.PerspectiveCamera(75,1,.05,200);
camera.rotation.order='YXZ';
scene.add(camera);
const hemi=new THREE.HemisphereLight(0xdfeaf0,0x4a4a40,.95);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff0d0,.8);sun.position.set(30,50,20);scene.add(sun);

const HALF=32;
function gridTexture(base,line){
  const cv=document.createElement('canvas');cv.width=cv.height=256;const g=cv.getContext('2d');
  g.fillStyle=base;g.fillRect(0,0,256,256);
  for(let i=0;i<900;i++){g.fillStyle='rgba('+(Math.random()<.5?'255,255,255':'0,0,0')+','+(Math.random()*.06)+')';g.fillRect(Math.random()*256,Math.random()*256,3,3);}
  g.strokeStyle=line;g.lineWidth=4;g.strokeRect(2,2,252,252);
  const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(8,8);return t;
}
const floor=new THREE.Mesh(new THREE.PlaneGeometry(HALF*2,HALF*2),new THREE.MeshStandardMaterial({roughness:.95}));
floor.rotation.x=-Math.PI/2;scene.add(floor);

const solids=[];   // meshes that block bullets and sight
const boxes=[];    // {x0,x1,z0,z1} for movement
const mapObjs=[];  // everything a map adds, removed when the map changes
function addBox(x,z,w,d,h,color,glow){
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.8,emissive:glow||0}));
  m.position.set(x,h/2,z);scene.add(m);solids.push(m);mapObjs.push(m);
  boxes.push({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2});
  if(h>2){const e=new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry),new THREE.LineBasicMaterial({color:0x101417}));m.add(e);}
  return m;
}
let seed=1;const rnd=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};
function scatter(n,gen,pad){
  let placed=0,tries=0;
  while(placed<n&&tries<3000){
    tries++;
    const o=gen(), x=(rnd()*2-1)*(HALF-5), z=(rnd()*2-1)*(HALF-5);
    if(Math.hypot(x,z)<6)continue;
    let ok=true;
    for(let i=4;i<boxes.length;i++){const b=boxes[i];if(x-o.w/2-pad<b.x1&&x+o.w/2+pad>b.x0&&z-o.d/2-pad<b.z1&&z+o.d/2+pad>b.z0){ok=false;break;}}
    if(!ok)continue;
    addBox(x,z,o.w,o.d,o.h,o.color);placed++;
  }
}
function lamp(x,y,z,color,power){
  const l=new THREE.PointLight(color,power,26,1.6);l.position.set(x,y,z);scene.add(l);mapObjs.push(l);
}

/* decoration: things you can see but that do not block bullets or movement */
function deco(m){scene.add(m);mapObjs.push(m);return m;}
function decoBox(x,y,z,w,h,d,color,glow){
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.85,emissive:glow||0}));
  m.position.set(x,y,z);return deco(m);
}
function roof(x,z,w,d,base,h,color){   // pitched roof: a four-sided cone stretched over the walls
  const geo=new THREE.ConeGeometry(Math.SQRT1_2,1,4);geo.rotateY(Math.PI/4);
  const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:.9,flatShading:true}));
  m.scale.set(w+.9,h,d+.9);m.position.set(x,base+h/2,z);return deco(m);
}
function addRound(x,z,r,h,color){      // a solid cylinder: blocks bullets, collides as a square
  const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,14),new THREE.MeshStandardMaterial({color,roughness:.9}));
  m.position.set(x,h/2,z);scene.add(m);solids.push(m);mapObjs.push(m);
  boxes.push({x0:x-r*.85,x1:x+r*.85,z0:z-r*.85,z1:z+r*.85});return m;
}
function house(x,z,w,d,h,wall,tile,side){ // side: +1 puts the door on the +z wall, -1 on the -z wall
  addBox(x,z,w,d,h,wall);roof(x,z,w,d,h,h*.55,tile);
  const f=z+side*(d/2+.04);
  decoBox(x,1.05,f,1.1,2.1,.1,0x4a3320);decoBox(x+.35,1.05,f+side*.05,.1,.1,.06,0xd9b24a);        // door and knob
  for(const k of [-1,1]){
    decoBox(x+k*w*.3,1.85,f,1,.95,.1,0x9fc4d8,0x1a2a33);                                          // window
    decoBox(x+k*w*.3,1.3,f+side*.08,1.2,.12,.22,0x6b4a2e);                                        // sill
    decoBox(x+k*w*.3,1.47,f+side*.12,.9,.2,.16,k>0?0xd9577a:0xe8c03a);                            // flower box
  }
  decoBox(x+w*.28,h+h*.3,z,.6,h*.5,.6,0x7a5a4a);                                                  // chimney
}
function tree(x,z,round){
  addBox(x,z,.5,.5,2.6,0x5a4028);
  const leaf=new THREE.MeshStandardMaterial({color:round?0x4f8a3a:0x2f6a3a,roughness:1,flatShading:true});
  if(round){const m=new THREE.Mesh(new THREE.IcosahedronGeometry(1.9,1),leaf);m.position.set(x,4,z);m.scale.y=.85;deco(m);}
  else for(const [y,r,hh] of [[3.4,1.8,2.8],[4.9,1.35,2.4],[6.2,.9,2]]){
    const m=new THREE.Mesh(new THREE.ConeGeometry(r,hh,7),leaf.clone());m.position.set(x,y,z);deco(m);
  }
}
function fence(x0,z0,x1,z1){            // axis-aligned rail fence: stops movement, lets bullets through
  const along=Math.abs(x1-x0)>Math.abs(z1-z0), len=along?Math.abs(x1-x0):Math.abs(z1-z0);
  const cx=(x0+x1)/2, cz=(z0+z1)/2;
  boxes.push({x0:Math.min(x0,x1)-.1,x1:Math.max(x0,x1)+.1,z0:Math.min(z0,z1)-.1,z1:Math.max(z0,z1)+.1});
  for(const y of [.45,.9])decoBox(cx,y,cz,along?len:.08,.12,along?.08:len,0x8a6a45);
  const n=Math.max(1,Math.round(len/2));
  for(let i=0;i<=n;i++)decoBox(x0+(x1-x0)*i/n,.55,z0+(z1-z0)*i/n,.16,1.1,.16,0x6f5435);
}
function haystack(x,z){
  addRound(x,z,1,1.2,0xd9b84a);
  const m=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),new THREE.MeshStandardMaterial({color:0xe2c45a,roughness:1}));
  m.position.set(x,1.2,z);m.scale.y=.6;deco(m);
}
function stall(x,z,color){
  addBox(x,z,2.6,1,1,0x8a6a45);
  for(const i of [-1,1])for(const j of [-1,1])decoBox(x+i*1.35,1.25,z+j*.9,.12,2.5,.12,0x5a4028);
  const a=decoBox(x,2.55,z,3.1,.1,2.2,color);a.rotation.x=.12;
  for(const i of [-1,0,1])decoBox(x+i*.75,1.12,z,.5,.24,.5,[0xc4322a,0xe8a03a,0x6a9a3a][i+1]);     // goods on the counter
}
function buildVillage(){
  seed=5150;
  // dirt roads through the square, a pond and a crop field
  decoBox(0,.02,0,HALF*2,.04,5,0x8f7a52);decoBox(0,.021,0,5,.04,HALF*2,0x8f7a52);
  const sq=new THREE.Mesh(new THREE.CylinderGeometry(6.5,6.5,.05,24),new THREE.MeshStandardMaterial({color:0x857150,roughness:1}));sq.position.y=.03;deco(sq);
  const pond=new THREE.Mesh(new THREE.CylinderGeometry(3.4,3.4,.06,22),new THREE.MeshStandardMaterial({color:0x3f7fa8,roughness:.25,emissive:0x0a2233}));pond.position.set(-8,.03,-22);pond.scale.z=.75;deco(pond);
  for(let i=0;i<7;i++){decoBox(22,.12,-27+i*1.8,12,.24,.6,0x6a4a30);for(let k=0;k<8;k++)decoBox(16.8+k*1.5,.42,-27+i*1.8,.5,.5,.5,0x4f9a3a);}
  // the well in the middle of the square
  addRound(0,0,1.1,.9,0x9a9a92);
  decoBox(-1,1.55,0,.14,1.4,.14,0x5a4028);decoBox(1,1.55,0,.14,1.4,.14,0x5a4028);decoBox(0,2.2,0,2.2,.1,.1,0x5a4028);
  roof(0,0,2,1.6,2.25,.9,0x8a3a2e);
  // cottages, a church with a tower, and a red barn
  house(-10,-9,6,5,3.2,0xe6dcc6,0x9a4a34,1);house(10,-9,6,5,3.4,0xd9c9a8,0x6a4a3a,1);
  house(-10,9,6,5,3.2,0xcfd8c0,0x8a3a2e,-1);house(10,10,7,5,3.6,0xe8d4b0,0x7a5a3a,-1);
  house(22,-8,5,6,3.2,0xdccbb8,0x9a4a34,1);house(-23,8,6,6,3.4,0xe6dcc6,0x6a4a3a,-1);
  house(21,22,7,6,3.4,0xd6dde0,0x8a3a2e,-1);house(9,-24,6,5,3.2,0xe8d4b0,0x9a4a34,1);
  addBox(-20,-21,9,11,6,0xd8d2c2);roof(-20,-21,9,11,6,3.4,0x4a4f58);
  addBox(-20,-13.8,3.4,3.4,10,0xd8d2c2);roof(-20,-13.8,3.4,3.4,10,4.5,0x4a4f58);
  decoBox(-20,1.3,-12.05,1.4,2.6,.1,0x4a3320);decoBox(-20,7.5,-12.05,.9,1.4,.1,0x9fc4d8,0x1a2a33);
  addBox(-20,22,9,7,4.5,0x8a3a2e);roof(-20,22,9,7,4.5,2.6,0x3a3230);
  decoBox(-20,1.5,18.45,3,3,.1,0x6a2a22);decoBox(-20,1.5,18.4,3.2,.14,.12,0xe6dcc6);decoBox(-20,3.05,18.4,3.2,.14,.12,0xe6dcc6);
  // market, cart, hay, fences and trees
  stall(-4.6,-4.4,0xc4322a);stall(4.6,4.4,0x2f6f9a);
  addBox(5,-4.6,2.4,1.3,1.1,0x7a5a3a);
  for(const k of [-1,1]){const w=new THREE.Mesh(new THREE.CylinderGeometry(.6,.6,.12,12),new THREE.MeshStandardMaterial({color:0x3a2a1c}));w.rotation.x=Math.PI/2;w.position.set(5+k*.8,.6,-3.9);deco(w);}
  haystack(-12.5,27);haystack(-12.5,21);haystack(-27,15);haystack(27,-3);
  fence(-10,18,-10,30);fence(-28,16.5,-16,16.5);
  fence(15,-29,15,-19);fence(17.5,-15,29,-15);
  fence(3.5,14,3.5,22);fence(-3.5,-14,-3.5,-19);
  tree(27,27);tree(-28,-5,true);tree(16,-11,true);tree(-15,-3);tree(28,6,true);tree(5,27);
  tree(-5,-28,true);tree(15,16);tree(-28,28,true);tree(29,14);tree(-29,-29);tree(-14,14,true);tree(3.5,-16);
  scatter(9,()=>{const b=rnd()<.5,s=b?1+rnd()*.3:1.3+rnd()*.5;return {w:s,d:s,h:1.25,color:b?0x7a4a22:0x9a7a4a};},1.6);
  for(let i=0;i<46;i++){const x=(rnd()*2-1)*29,z=(rnd()*2-1)*29;decoBox(x,.14,z,.22,.28,.22,[0xe8c03a,0xd9577a,0xf2efe4,0xa56ad0][i%4]);}
}
function buildYard(){
  seed=20261;
  const paint=[0x2f6f73,0xa5492c,0xd39b2a,0xd8d4c6,0x3a4d7a,0x7a2f2f];
  scatter(26,()=>{
    const long=rnd()<.6, low=rnd()<.3;
    let w=long?6+rnd()*3:2.4+rnd()*1.2, d=2.4+rnd()*.6;
    if(rnd()<.5){const t=w;w=d;d=t;}
    const h=low?1.25:2.8+(rnd()<.25?2.8:0);
    return {w,d,h,color:low?0x8b8f88:paint[Math.floor(rnd()*paint.length)]};
  },2.4);
}
function buildDepot(){
  seed=7741;
  for(let x=-25;x<=25;x+=10)for(let z=-25;z<=25;z+=10)addBox(x,z,1.6,1.6,7,0x3b434c);
  for(const x of [-20,0,20])for(const z of [-20,-10,10,20])addBox(x,z,7,1.4,3.2,(x+z)%20===0?0x24506b:0x6b4a24);
  for(const z of [-15,15])for(const x of [-10,10])addBox(x,z,1.4,6,3.2,0x4a2f52);
  scatter(12,()=>{const s=1.3+rnd()*.9;return {w:s,d:s,h:1.25,color:rnd()<.5?0x7a6a3c:0x556068};},1.6);
  for(const [x,z] of [[-15,-15],[15,-15],[-15,15],[15,15],[0,0]])lamp(x,5.5,z,0x9fd0ff,1.5);
  lamp(0,5.5,-28,0xff8a4a,1.2);lamp(0,5.5,28,0xff8a4a,1.2);
}
function buildRuins(){
  seed=99173;
  const stone=[0xc4a274,0xb08d5f,0xd1b587,0x9c7a52];
  scatter(30,()=>{
    const len=5+rnd()*7, broken=rnd()<.35, flip=rnd()<.5;
    return {w:flip?len:.9,d:flip?.9:len,h:broken?1.3:3.1+rnd()*1.2,color:stone[Math.floor(rnd()*stone.length)]};
  },2.2);
  scatter(10,()=>{const s=1.1+rnd()*.5;return {w:s,d:s,h:rnd()<.5?1.3:4.4,color:0xa58a66};},1.8);
}
function buildTown(){
  seed=4412;
  const planks=[0x8a6a45,0x9c5a3a,0x6f5a48,0xb08a58,0x7a4a3a];
  [-24,-12,0,12,24].forEach((x,i)=>{   // two rows of buildings either side of the main street
    const h1=4+rnd()*2.6;addBox(x,12.5,8.5,9,h1,planks[i%5]);
    const h2=4+rnd()*2.6;addBox(x,-12.5,8.5,9,h2,planks[(i+2)%5]);
    addBox(x-3.4,7.4,.35,.35,3,0x4a3626);addBox(x+3.4,7.4,.35,.35,3,0x4a3626);       // porch posts
    addBox(x-3.4,-7.4,.35,.35,3,0x4a3626);addBox(x+3.4,-7.4,.35,.35,3,0x4a3626);
    for(const [k,h] of [[1,h1],[-1,h2]]){                                             // porch roof, door, windows, sign
      decoBox(x,3.1,k*7.6,8.5,.14,1.5,0x5a4030);
      decoBox(x,1.05,k*7.96,1.2,2.1,.1,0x3a2a1c);
      decoBox(x-2.4,1.8,k*7.96,1.1,1.1,.1,0xd9c08a,0x2a2010);decoBox(x+2.4,1.8,k*7.96,1.1,1.1,.1,0xd9c08a,0x2a2010);
      decoBox(x,h-.75,k*7.94,5,.9,.12,0xe6dcc6);decoBox(x,h+.12,k*8,8.7,.24,.3,0x4a3626);
    }
  });
  addBox(-27,24,3,3,7.5,0x5a4636);addBox(26,-25,5,3,3,0x6b4a2e);                       // water tower, wagon
  scatter(16,()=>{const b=rnd()<.5,s=b?1+rnd()*.4:1.8+rnd()*1.4;return {w:s,d:b?s:1.2+rnd(),h:b?1.25:rnd()<.5?1.25:2.7,color:b?0x7a4a22:0x9a7a4a};},1.5);
}
function buildHarbor(){
  seed=31007;
  addBox(-14,-22,20,5,3.6,0x3a4650);addBox(-14,-22,6,3.4,6.2,0xc9d3da);               // moored ships with cabins
  addBox(13,23,22,5,3.6,0x6a2f2f);addBox(18,23,6,3.4,6.2,0xc9d3da);
  addBox(-27,6,3,14,1.25,0x8a949c);addBox(27,-6,3,14,1.25,0x8a949c);                  // quay walls
  const ice=[0x2d5d7a,0xb8c4cc,0x9a3b3b,0x3f6f7a,0xdfe6ea];
  scatter(20,()=>{
    const long=rnd()<.55,low=rnd()<.3;let w=long?6+rnd()*3:2.4+rnd(),d=2.4+rnd()*.6;
    if(rnd()<.5){const q=w;w=d;d=q;}
    return {w,d,h:low?1.25:2.8+(rnd()<.3?2.8:0),color:low?0xe4ecf0:ice[Math.floor(rnd()*ice.length)]};
  },2.3);
}
function buildArena(){
  const wall=0x1d1b2e, pink=0x4a0a48, cyan=0x06404a;
  for(const k of [-1,1]){
    addBox(k*9,0,1.2,8,3.2,wall,pink);addBox(0,k*9,8,1.2,3.2,wall,cyan);              // inner ring
    addBox(k*21,0,3,3,5,wall,cyan);addBox(0,k*21,3,3,5,wall,pink);                    // mid pillars
    for(const j of [-1,1]){
      addBox(k*21,j*21,6,6,3.2,wall,k*j>0?pink:cyan);                                 // corner bunkers
      addBox(k*14,j*8,3.4,1.2,1.25,wall,cyan);addBox(k*8,j*14,1.2,3.4,1.25,wall,pink);// low cover
      addBox(k*27,j*10,1.2,6,3.2,wall,pink);addBox(k*10,j*27,6,1.2,3.2,wall,cyan);    // outer walls
    }
  }
  lamp(-18,5,-18,0xff3ad0,1.6);lamp(18,5,18,0xff3ad0,1.6);lamp(18,5,-18,0x2ad8ff,1.6);lamp(-18,5,18,0x2ad8ff,1.6);
  lamp(0,6,0,0xffffff,1.1);
}
const MAPS=[
 {name:'Container Yard',desc:'Open daylight yard with long sight lines.',count:7,sky:0xa9bcc6,fog:[30,95],floor:'#4b5357',line:'rgba(242,180,44,.55)',hemi:[0xdfeaf0,0x4a4a40,.95],sun:[0xfff0d0,.8],wall:0x6d767a,build:buildYard},
 {name:'Night Depot',desc:'Dark warehouse. Pillars, racks and tight lanes.',count:9,sky:0x0c121c,fog:[10,60],floor:'#2b3138',line:'rgba(120,200,255,.3)',hemi:[0x8ea3c4,0x1c2026,.6],sun:[0x9db8ff,.3],wall:0x2a3038,build:buildDepot},
 {name:'Desert Ruins',desc:'A maze of broken sandstone walls.',count:10,sky:0xe8c796,fog:[35,110],floor:'#b89868',line:'rgba(90,60,30,.3)',hemi:[0xfff1d6,0x8a6a40,1],sun:[0xffe0a8,.9],wall:0xa98a5e,build:buildRuins},
 {name:'Ghost Town',desc:'A main street, alleys and porches at sunset.',count:8,sky:0xe9a36c,fog:[30,100],floor:'#a8845a',line:'rgba(70,40,20,.28)',hemi:[0xffd9b0,0x70503a,.95],sun:[0xffb070,.9],wall:0x7a5a40,build:buildTown},
 {name:'Green Village',desc:'Cottages, a market square, a barn and fenced fields.',count:8,sky:0xbfe0f2,fog:[40,120],floor:'#5d8a4a',line:'rgba(40,80,30,.16)',hemi:[0xeaf6ff,0x5a7a40,1],sun:[0xfff2c8,.95],wall:0x7d8a6a,build:buildVillage},
 {name:'Frozen Harbor',desc:'Ships and crates in thick, icy fog.',count:9,sky:0xdfe9f0,fog:[10,52],floor:'#c6d2d9',line:'rgba(60,110,150,.3)',hemi:[0xffffff,0x8fa3b0,1],sun:[0xe6f2ff,.6],wall:0x9aa8b2,build:buildHarbor},
 {name:'Neon Arena',desc:'A mirrored arena lit in pink and cyan.',count:10,sky:0x07060f,fog:[22,85],floor:'#15131f',line:'rgba(255,60,200,.45)',hemi:[0x8a7ad0,0x15101f,.55],sun:[0xb0a0ff,.3],wall:0x14121f,build:buildArena}
];
let mapIndex=0;
function loadMap(i){
  mapIndex=i;const M=MAPS[i];
  for(const o of mapObjs){scene.remove(o);o.traverse(c=>{if(c.geometry)c.geometry.dispose();if(c.material)c.material.dispose();});}
  mapObjs.length=0;solids.length=0;boxes.length=0;
  scene.background=new THREE.Color(M.sky);scene.fog=new THREE.Fog(M.sky,M.fog[0],M.fog[1]);
  hemi.color.setHex(M.hemi[0]);hemi.groundColor.setHex(M.hemi[1]);hemi.intensity=M.hemi[2];
  sun.color.setHex(M.sun[0]);sun.intensity=M.sun[1];
  if(floor.material.map)floor.material.map.dispose();
  floor.material.map=gridTexture(M.floor,M.line);floor.material.needsUpdate=true;
  addBox(0,-HALF-.5,HALF*2+2,1,7,M.wall);addBox(0,HALF+.5,HALF*2+2,1,7,M.wall);
  addBox(-HALF-.5,0,1,HALF*2,7,M.wall);addBox(HALF+.5,0,1,HALF*2,7,M.wall);
  M.build();buildNav();
}

/* bots path-find over a 1 m grid: a breadth-first flood from the player's cell */
const NAV=HALF*2, navBlocked=new Uint8Array(NAV*NAV), navDist=new Int16Array(NAV*NAV), navQ=new Int32Array(NAV*NAV);
function cellOf(v){return Math.max(0,Math.min(NAV-1,Math.floor(v+HALF)));}
function buildNav(){
  const pad=.55;
  for(let j=0;j<NAV;j++)for(let i=0;i<NAV;i++){
    const x=i-HALF+.5,z=j-HALF+.5;let b=0;
    for(const o of boxes){if(x>o.x0-pad&&x<o.x1+pad&&z>o.z0-pad&&z<o.z1+pad){b=1;break;}}
    navBlocked[j*NAV+i]=b;
  }
}
function flow(q,navDist){
  navDist.fill(-1);
  let si=cellOf(q.x),sj=cellOf(q.z);
  if(navBlocked[sj*NAV+si]){
    let found=false;
    for(let r=1;r<4&&!found;r++)for(let dj=-r;dj<=r&&!found;dj++)for(let di=-r;di<=r&&!found;di++){
      const i=si+di,j=sj+dj;if(i<0||j<0||i>=NAV||j>=NAV||navBlocked[j*NAV+i])continue;si=i;sj=j;found=true;
    }
    if(!found)return;
  }
  let head=0,tail=0;navQ[tail++]=sj*NAV+si;navDist[sj*NAV+si]=0;
  while(head<tail){
    const c=navQ[head++],ci=c%NAV,cj=(c-ci)/NAV,d=navDist[c]+1;
    for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){
      if(!di&&!dj)continue;const i=ci+di,j=cj+dj;if(i<0||j<0||i>=NAV||j>=NAV)continue;
      const n=j*NAV+i;if(navBlocked[n]||navDist[n]>=0)continue;
      if(di&&dj&&(navBlocked[cj*NAV+i]||navBlocked[j*NAV+ci]))continue;
      navDist[n]=d;navQ[tail++]=n;
    }
  }
}
function navDir(p,flee,navDist){
  const ci=cellOf(p.x),cj=cellOf(p.z),here=navDist[cj*NAV+ci];
  let best=here<0?(flee?-1:32000):here,bi=-1,bj=-1;
  for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){
    if(!di&&!dj)continue;const i=ci+di,j=cj+dj;if(i<0||j<0||i>=NAV||j>=NAV)continue;
    const d=navDist[j*NAV+i];if(d<0)continue;
    if(here>=0&&di&&dj&&(navDist[cj*NAV+i]<0||navDist[j*NAV+ci]<0))continue;
    if(flee?d>best:d<best){best=d;bi=i;bj=j;}
  }
  if(bi<0)return null;
  const x=bi-HALF+.5-p.x,z=bj-HALF+.5-p.z,l=Math.hypot(x,z)||1;return [x/l,z/l];
}
function collide(p,r){
  for(let k=0;k<2;k++)for(const b of boxes){
    const cx=Math.max(b.x0,Math.min(p.x,b.x1)), cz=Math.max(b.z0,Math.min(p.z,b.z1));
    let dx=p.x-cx, dz=p.z-cz; const d2=dx*dx+dz*dz;
    if(d2>=r*r)continue;
    if(d2>1e-8){const d=Math.sqrt(d2);p.x=cx+dx/d*r;p.z=cz+dz/d*r;}
    else{ // centre is inside the box: leave by the nearest face
      const l=p.x-b.x0,rr=b.x1-p.x,n=p.z-b.z0,f=b.z1-p.z,m=Math.min(l,rr,n,f);
      if(m===l)p.x=b.x0-r;else if(m===rr)p.x=b.x1+r;else if(m===n)p.z=b.z0-r;else p.z=b.z1+r;
    }
  }
}
function freeSpot(minDist){
  for(let i=0;i<200;i++){
    const x=(Math.random()*2-1)*(HALF-3), z=(Math.random()*2-1)*(HALF-3);
    if(Math.hypot(x-player.pos.x,z-player.pos.z)<minDist)continue;
    let inside=false;for(const b of boxes){if(x>b.x0-1&&x<b.x1+1&&z>b.z0-1&&z<b.z1+1){inside=true;break;}}
    if(!inside)return {x,z};
  }
  return {x:0,z:0};
}
