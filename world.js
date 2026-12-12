'use strict';
/* Renderer, sky, textures, maps, collision and the navigation grid bots path-find on. */

/* ---------- scene ---------- */
const canvas=$('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();
scene.background=new THREE.Color(0xa9bcc6);
scene.fog=new THREE.Fog(0xa9bcc6,30,95);
const camera=new THREE.PerspectiveCamera(75,1,.05,500);
camera.rotation.order='YXZ';
scene.add(camera);
const hemi=new THREE.HemisphereLight(0xdfeaf0,0x4a4a40,.95);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff0d0,.8);sun.position.set(30,50,20);scene.add(sun);
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0004;sun.shadow.normalBias=.05;
Object.assign(sun.shadow.camera,{left:-50,right:50,top:50,bottom:-50,near:1,far:220});

const HALF=32;

/* ---------- textures, painted once on small canvases ---------- */
const TEX={}, TS={ribs:2.4,planks:2.5,stone:3,concrete:4,plaster:4,metal:2.5,hedge:3,rack:3.2};   // metres per tile
function speck(g,S,n,a,sz){
  for(let i=0;i<n;i++){g.fillStyle='rgba('+(Math.random()<.5?'255,255,255':'0,0,0')+','+(Math.random()*a)+')';g.fillRect(Math.random()*S,Math.random()*S,sz||2,sz||2);}
}
function tex(name){
  if(TEX[name])return TEX[name];
  const S=256,cv=document.createElement('canvas');cv.width=cv.height=S;const g=cv.getContext('2d');
  const gray=v=>'rgb('+v+','+v+','+v+')', R=Math.random;
  g.fillStyle='#d9d9d9';g.fillRect(0,0,S,S);
  if(name==='ribs'){          // corrugated container steel
    for(let x=0;x<S;x+=16){
      const gr=g.createLinearGradient(x,0,x+16,0);gr.addColorStop(0,'#8c8c8c');gr.addColorStop(.3,'#f4f4f4');gr.addColorStop(.7,'#dedede');gr.addColorStop(1,'#868686');
      g.fillStyle=gr;g.fillRect(x,0,16,S);
    }
    g.fillStyle='rgba(0,0,0,.3)';g.fillRect(0,0,S,7);g.fillRect(0,S-9,S,9);
    for(let i=0;i<16;i++){g.fillStyle='rgba(95,50,20,'+(.08+R()*.14)+')';g.fillRect(R()*S,R()*S,2+R()*4,20+R()*70);}
    speck(g,S,500,.08);
  }else if(name==='planks'){  // upright boards
    for(let x=0;x<S;x+=32){
      g.fillStyle=gray(195+R()*50|0);g.fillRect(x,0,32,S);
      for(let k=0;k<5;k++){g.fillStyle='rgba(0,0,0,.08)';g.fillRect(x+4+R()*24,0,1,S);}
      g.fillStyle='rgba(0,0,0,.5)';g.fillRect(x,0,2,S);g.fillRect(x+15,22,3,3);g.fillRect(x+15,S-26,3,3);
    }
    g.fillStyle='rgba(0,0,0,.28)';g.fillRect(0,S/2,S,2);speck(g,S,600,.07);
  }else if(name==='stone'){   // rough coursed blocks
    g.fillStyle='#6a6a6a';g.fillRect(0,0,S,S);
    for(let y=0,r=0;y<S;y+=32,r++){let x=r%2?-26:0;while(x<S){const w=34+R()*38;g.fillStyle=gray(180+R()*65|0);g.fillRect(x+2,y+2,w-4,28);x+=w;}}
    speck(g,S,1100,.11,3);
  }else if(name==='concrete'){
    g.fillStyle='#cfcfcf';g.fillRect(0,0,S,S);speck(g,S,1600,.07,3);
    g.fillStyle='rgba(0,0,0,.3)';g.fillRect(0,0,S,2);g.fillRect(0,0,2,S);
    for(let i=0;i<7;i++){const x=R()*S,gr=g.createLinearGradient(0,0,0,S);gr.addColorStop(0,'rgba(0,0,0,.16)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x,0,4+R()*10,S*(.3+R()*.6));}
  }else if(name==='plaster'){
    g.fillStyle='#e9e9e9';g.fillRect(0,0,S,S);speck(g,S,900,.05,3);
    g.strokeStyle='rgba(0,0,0,.16)';g.lineWidth=1;
    for(let i=0;i<5;i++){let x=R()*S,y=R()*S;g.beginPath();g.moveTo(x,y);for(let k=0;k<4;k++){x+=(R()-.5)*30;y+=10+R()*16;g.lineTo(x,y);}g.stroke();}
    const gr=g.createLinearGradient(0,S-50,0,S);gr.addColorStop(0,'rgba(70,50,30,0)');gr.addColorStop(1,'rgba(70,50,30,.3)');g.fillStyle=gr;g.fillRect(0,S-50,S,50);
  }else if(name==='metal'){   // riveted panels
    g.fillStyle='#c6c6c6';g.fillRect(0,0,S,S);speck(g,S,700,.06);
    g.strokeStyle='rgba(0,0,0,.4)';g.lineWidth=3;
    for(let x=0;x<S;x+=128)for(let y=0;y<S;y+=128){g.strokeRect(x+1,y+1,126,126);g.fillStyle='rgba(0,0,0,.45)';for(const [a,b] of [[10,10],[118,10],[10,118],[118,118]])g.fillRect(x+a-2,y+b-2,4,4);}
  }else if(name==='hedge'){
    g.fillStyle='#8a8a8a';g.fillRect(0,0,S,S);
    for(let i=0;i<2600;i++){g.fillStyle=gray(100+R()*140|0);g.beginPath();g.arc(R()*S,R()*S,2+R()*5,0,7);g.fill();}
  }else if(name==='rack'){    // warehouse shelving loaded with boxes (drawn in colour)
    g.fillStyle='#22272d';g.fillRect(0,0,S,S);
    const card=['#b08a58','#9a7648','#c29a66','#7a8a96','#8a5a3a','#a8a08a'];
    for(let r=0;r<3;r++){
      const base=S-r*85-6;let x=14;
      while(x<S-30){const w=24+R()*34,h=30+R()*38;g.fillStyle=card[R()*card.length|0];g.fillRect(x,base-h,w,h);g.fillStyle='rgba(0,0,0,.25)';g.fillRect(x+w/2-2,base-h,4,h);g.fillRect(x,base-h,w,3);x+=w+3+R()*10;}
      g.fillStyle='#d9862a';g.fillRect(0,base,S,7);
    }
    g.fillStyle='#3d6fa8';g.fillRect(0,0,9,S);g.fillRect(S-9,0,9,S);
  }else if(name==='crate'){   // one face of a wooden crate
    for(let y=0;y<S;y+=32){g.fillStyle=gray(190+R()*45|0);g.fillRect(0,y,S,32);g.fillStyle='rgba(0,0,0,.35)';g.fillRect(0,y,S,2);}
    g.strokeStyle='#8f8f8f';g.lineWidth=26;g.beginPath();g.moveTo(20,20);g.lineTo(S-20,S-20);g.stroke();
    g.lineWidth=30;g.strokeRect(15,15,S-30,S-30);
    g.strokeStyle='rgba(0,0,0,.4)';g.lineWidth=2;g.strokeRect(30,30,S-60,S-60);g.strokeRect(1,1,S-2,S-2);speck(g,S,500,.07);
  }else if(name==='roof'){    // rows of tiles
    g.fillStyle='#d2d2d2';g.fillRect(0,0,S,S);
    for(let y=0,r=0;y<S;y+=16,r++){
      g.fillStyle='rgba(0,0,0,.4)';g.fillRect(0,y,S,2);
      for(let x=r%2?8:0;x<S;x+=16){g.fillStyle='rgba(0,0,0,.22)';g.fillRect(x,y,1,16);g.fillStyle='rgba(255,255,255,'+R()*.14+')';g.fillRect(x+1,y+2,15,14);}
    }
  }else if(name==='hazard'){  // yellow and black warning stripes
    g.fillStyle='#e0aa1e';g.fillRect(0,0,S,S);g.fillStyle='#17130a';
    for(let x=-S;x<S;x+=64){g.beginPath();g.moveTo(x,S);g.lineTo(x+32,S);g.lineTo(x+32+S,0);g.lineTo(x+S,0);g.fill();}
  }else if(name==='windows'){ // lit office windows on a dark tower
    g.fillStyle='#07060f';g.fillRect(0,0,S,S);
    for(let y=6;y<S;y+=16)for(let x=6;x<S;x+=16)if(R()<.42){g.fillStyle=R()<.5?'#ff5ad8':R()<.6?'#3adfff':'#ffe9a8';g.fillRect(x,y,8,9);}
  }
  const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;
  return TEX[name]=t;
}
function boxUV(geo,w,h,d,s){   // stretch a box's texture coordinates so tiles keep their real size
  const uv=geo.attributes.uv, dims=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];
  for(let f=0;f<6;f++)for(let k=0;k<4;k++){const i=f*4+k;uv.setXY(i,uv.getX(i)*dims[f][0]/s,uv.getY(i)*dims[f][1]/s);}
}
function floorTexture(M){
  const S=512,cv=document.createElement('canvas');cv.width=cv.height=S;const g=cv.getContext('2d'),R=Math.random,k=M.ground;
  g.fillStyle=M.floor;g.fillRect(0,0,S,S);
  const blot=(n,col,r0,r1)=>{for(let i=0;i<n;i++){const x=R()*S,y=R()*S,r=r0+R()*(r1-r0),gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,col);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2);}};
  const cracks=(n,col)=>{g.strokeStyle=col;g.lineWidth=1.5;for(let i=0;i<n;i++){let x=R()*S,y=R()*S;g.beginPath();g.moveTo(x,y);for(let j=0;j<6;j++){x+=(R()-.5)*60;y+=(R()-.5)*60;g.lineTo(x,y);}g.stroke();}};
  if(k==='asphalt'){
    speck(g,S,6000,.08,3);blot(6,'rgba(0,0,0,.16)',30,80);cracks(7,'rgba(0,0,0,.35)');
    g.strokeStyle=M.line;g.lineWidth=6;g.setLineDash([46,22,90,30]);g.strokeRect(3,3,S-6,S-6);g.setLineDash([]);
  }else if(k==='concrete'){
    speck(g,S,4500,.05,3);blot(5,'rgba(0,0,0,.14)',30,70);
    g.fillStyle='rgba(0,0,0,.3)';g.fillRect(0,S/2,S,2);g.fillRect(S/2,0,2,S);g.fillRect(0,0,S,2);g.fillRect(0,0,2,S);
    g.fillStyle=M.line;g.fillRect(0,8,S,6);cracks(3,'rgba(0,0,0,.3)');
  }else if(k==='sand'||k==='dirt'){
    speck(g,S,7000,.06,3);blot(8,'rgba(255,255,255,.07)',40,100);blot(8,'rgba(0,0,0,.07)',40,100);
    g.lineWidth=k==='dirt'?5:2;
    for(let i=0;i<(k==='dirt'?10:44);i++){
      g.strokeStyle=R()<.5?'rgba(255,255,255,.07)':'rgba(0,0,0,.07)';const y=R()*S;g.beginPath();g.moveTo(0,y);
      for(let x=0;x<=S;x+=32)g.lineTo(x,y+Math.sin(x*.03+i)*6);g.stroke();
    }
    for(let i=0;i<70;i++){g.fillStyle='rgba(0,0,0,'+(.1+R()*.15)+')';g.beginPath();g.ellipse(R()*S,R()*S,1+R()*3,1+R()*2,R()*3,0,7);g.fill();}
  }else if(k==='grass'){
    blot(10,'rgba(0,0,0,.1)',40,110);blot(8,'rgba(255,255,160,.07)',40,110);
    g.lineWidth=1.5;
    for(let i=0;i<9000;i++){
      g.strokeStyle='hsla('+(90+R()*35)+','+(32+R()*22)+'%,'+(24+R()*24)+'%,.55)';
      const x=R()*S,y=R()*S;g.beginPath();g.moveTo(x,y);g.lineTo(x+(R()-.5)*4,y-4-R()*6);g.stroke();
    }
  }else if(k==='snow'){
    speck(g,S,2500,.03,3);blot(26,'rgba(110,150,185,.13)',20,70);blot(5,'rgba(150,200,230,.3)',30,60);
    g.strokeStyle='rgba(255,255,255,.5)';g.lineWidth=1;for(let i=0;i<30;i++){const x=R()*S,y=R()*S;g.beginPath();g.moveTo(x,y);g.lineTo(x+(R()-.5)*50,y+(R()-.5)*50);g.stroke();}
  }else{                       // neon grid
    speck(g,S,900,.05,3);
    g.shadowColor=M.line;g.shadowBlur=14;g.strokeStyle=M.line;g.lineWidth=4;g.strokeRect(2,2,S-4,S-4);
    g.shadowBlur=6;g.lineWidth=1;for(let i=1;i<4;i++){g.beginPath();g.moveTo(i*S/4,0);g.lineTo(i*S/4,S);g.moveTo(0,i*S/4);g.lineTo(S,i*S/4);g.stroke();}
  }
  const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(8,8);t.anisotropy=8;return t;
}
const floor=new THREE.Mesh(new THREE.PlaneGeometry(HALF*2,HALF*2),new THREE.MeshStandardMaterial({roughness:.95}));
floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
const outside=new THREE.Mesh(new THREE.PlaneGeometry(900,900),new THREE.MeshStandardMaterial({roughness:1}));   // the land or sea beyond the walls
outside.rotation.x=-Math.PI/2;outside.position.y=-.08;scene.add(outside);

/* ---------- sky: a gradient dome, a sun or moon, clouds and stars ---------- */
const skyGeo=new THREE.SphereGeometry(400,24,14);
skyGeo.setAttribute('color',new THREE.BufferAttribute(new Float32Array(skyGeo.attributes.position.count*3),3));
const sky=new THREE.Mesh(skyGeo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false,depthWrite:false}));scene.add(sky);
const sunDisc=new THREE.Mesh(new THREE.CircleGeometry(1,24),new THREE.MeshBasicMaterial({fog:false,depthWrite:false}));scene.add(sunDisc);
function paintSky(M){
  const lo=new THREE.Color(M.sky),hi=new THREE.Color(M.zen),c=new THREE.Color(),p=skyGeo.attributes.position,col=skyGeo.attributes.color;
  for(let i=0;i<p.count;i++){const t=Math.max(0,Math.min(1,p.getY(i)/400*1.6));c.copy(lo).lerp(hi,t*t*(3-2*t));col.setXYZ(i,c.r,c.g,c.b);}
  col.needsUpdate=true;
  const d=new THREE.Vector3(...(M.sunPos||[30,50,20])).normalize();
  sun.position.copy(d).multiplyScalar(110);
  sunDisc.position.copy(d).multiplyScalar(380);sunDisc.lookAt(0,0,0);sunDisc.scale.setScalar(M.stars?13:22);
  sunDisc.material.color.setHex(M.stars?0xe8ecff:0xfff6d8);sunDisc.visible=!M.roof;
}

const solids=[];   // meshes that block bullets and sight
const boxes=[];    // {x0,x1,z0,z1,h} for movement; h is the height of the top
const mapObjs=[];  // everything a map adds, removed when the map changes
const zones=[];    // patches of lava (burns) and shallow water (slows): {kind,x0,x1,z0,z1}
let neonEdges=false;
function addBox(x,z,w,d,h,color,glow,t){
  const geo=new THREE.BoxGeometry(w,h,d);
  if(t&&TS[t])boxUV(geo,w,h,d,TS[t]);
  const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:.85,emissive:glow||0,map:t?tex(t):null}));
  m.position.set(x,h/2,z);m.castShadow=m.receiveShadow=true;scene.add(m);solids.push(m);mapObjs.push(m);
  boxes.push({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,h});
  if(neonEdges&&glow){const e=new THREE.LineSegments(new THREE.EdgesGeometry(geo),new THREE.LineBasicMaterial({color:glow===0x4a0a48?0xff3ad0:0x2ad8ff}));m.add(e);}
  return m;
}
// scenery you can walk and shoot through, such as tree tops
function deco(x,y,z,w,h,d,color){
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.9}));
  m.position.set(x,y,z);m.castShadow=true;scene.add(m);mapObjs.push(m);return m;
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
    if(o.make)o.make(x,z,o);
    else{const m=addBox(x,z,o.w,o.d,o.h,o.color,0,o.t);if(o.after)o.after(m,x,z,o);}
    placed++;
  }
}
function lamp(x,y,z,color,power){
  const l=new THREE.PointLight(color,power,26,1.6);l.position.set(x,y,z);scene.add(l);mapObjs.push(l);
}

/* ---------- building blocks ---------- */
/* decoration: things you can see but that do not block bullets or movement */
function deco(m,flat){if(!flat){m.castShadow=true;m.receiveShadow=true;}scene.add(m);mapObjs.push(m);return m;}
function decoBox(x,y,z,w,h,d,color,glow,t){
  const geo=new THREE.BoxGeometry(w,h,d);if(t&&TS[t])boxUV(geo,w,h,d,TS[t]);
  const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:.85,emissive:glow||0,map:t?tex(t):null}));
  m.position.set(x,y,z);return deco(m,h<.15);
}
function cyl(x,y,z,rt,rb,h,color,glow,seg){
  const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg||12),new THREE.MeshStandardMaterial({color,roughness:.85,emissive:glow||0,flatShading:(seg||12)<9}));
  m.position.set(x,y,z);return deco(m,h<.15);
}
function blob(x,y,z,r,color,sx,sy,sz,detail){   // rocks, bushes, hills, snow
  const m=new THREE.Mesh(new THREE.IcosahedronGeometry(r,detail===undefined?1:detail),new THREE.MeshStandardMaterial({color,roughness:1,flatShading:true}));
  m.position.set(x,y,z);m.scale.set(sx||1,sy||1,sz||1);return deco(m);
}
function ring(x,y,z,r,color){
  const m=new THREE.Mesh(new THREE.TorusGeometry(r,.07,6,36),new THREE.MeshBasicMaterial({color}));
  m.position.set(x,y,z);m.rotation.x=Math.PI/2;return deco(m,true);
}
function roof(x,z,w,d,base,h,color){   // pitched roof: a four-sided cone stretched over the walls
  const geo=new THREE.ConeGeometry(Math.SQRT1_2,1,4);geo.rotateY(Math.PI/4);
  const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:.9,flatShading:true,map:tex('roof')}));
  m.scale.set(w+.9,h,d+.9);m.position.set(x,base+h/2,z);return deco(m);
}
function addRound(x,z,r,h,color){      // a solid cylinder: blocks bullets, collides as a square
  const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,14),new THREE.MeshStandardMaterial({color,roughness:.9}));
  m.position.set(x,h/2,z);m.castShadow=m.receiveShadow=true;scene.add(m);solids.push(m);mapObjs.push(m);
  boxes.push({x0:x-r*.85,x1:x+r*.85,z0:z-r*.85,z1:z+r*.85,h});return m;
}
function barrel(x,z,color){
  addRound(x,z,.45,1.15,color);
  cyl(x,.3,z,.475,.475,.07,0x23282c);cyl(x,.85,z,.475,.475,.07,0x23282c);cyl(x,1.16,z,.38,.38,.03,0x1a1d20);
}
const asBarrel=color=>({w:.9,d:.9,h:1.15,make:(x,z)=>barrel(x,z,color)});
function containerTrim(m,x,z,o){   // corner posts, a seam where two are stacked, and door rods on one end
  const w=o.w,d=o.d,h=o.h,dark=0x23282c,long=w>d;
  for(const i of [-1,1])for(const j of [-1,1])decoBox(x+i*(w/2-.04),h/2,z+j*(d/2-.04),.18,h+.06,.18,dark);
  if(h>4)decoBox(x,h/2,z,w+.08,.14,d+.08,dark);
  for(const k of [-.62,-.22,.22,.62]){
    if(long)decoBox(x+w/2+.04,h/2,z+k*d/2,.07,h*.9,.07,0xb8bcc0);else decoBox(x+k*w/2,h/2,z+d/2+.04,.07,h*.9,.07,0xb8bcc0);
  }
}
function house(x,z,w,d,h,wall,tile,side){ // side: +1 puts the door on the +z wall, -1 on the -z wall
  addBox(x,z,w,d,h,wall,0,'plaster');roof(x,z,w,d,h,h*.55,tile);
  const f=z+side*(d/2+.04);
  decoBox(x,1.05,f,1.1,2.1,.1,0x4a3320);decoBox(x+.35,1.05,f+side*.05,.1,.1,.06,0xd9b24a);        // door and knob
  decoBox(x,.08,f+side*.4,1.6,.16,.8,0x8a8a82);                                                   // doorstep
  for(const k of [-1,1]){
    decoBox(x+k*w*.3,1.85,f,1,.95,.1,0x9fc4d8,0x1a2a33);                                          // window
    decoBox(x+k*w*.3,1.85,f+side*.03,.06,.95,.06,0xf2efe4);decoBox(x+k*w*.3,1.85,f+side*.03,1,.06,.06,0xf2efe4);
    for(const s of [-1,1])decoBox(x+k*w*.3+s*.68,1.85,f+side*.02,.3,1,.06,0x3f6a4a);              // shutters
    decoBox(x+k*w*.3,1.3,f+side*.08,1.2,.12,.22,0x6b4a2e);                                        // sill
    decoBox(x+k*w*.3,1.47,f+side*.12,.9,.2,.16,k>0?0xd9577a:0xe8c03a);                            // flower box
  }
  decoBox(x+w*.28,h+h*.3,z,.6,h*.5,.6,0x7a5a4a,0,'stone');                                        // chimney
  blob(x-w/2-.3,.35,f+side*.5,.55,0x3f7a3a,1,.8,1);blob(x+w/2+.3,.35,f+side*.5,.5,0x4f8a3a,1,.8,1); // bushes by the corners
}
function tree(x,z,round){
  addRound(x,z,.26,2.7,0x5a4028);
  const leaf=round?0x4f8a3a:0x2f6a3a;
  if(round){blob(x,4,z,1.9,leaf,1,.85,1);blob(x+.9,3.5,z+.5,1.1,0x5f9a44);blob(x-.8,3.7,z-.6,1.2,0x447a34);}
  else for(const [y,r,hh] of [[3.4,1.8,2.8],[4.9,1.35,2.4],[6.2,.9,2]])cyl(x,y,z,0,r,hh,leaf,0,7);
}
function palm(x,z){
  addRound(x,z,.2,4.6,0x7a5a3a);
  for(let i=0;i<4;i++)cyl(x,.6+i*1.1,z,.24,.24,.1,0x5a4028);
  for(let i=0;i<7;i++){
    const geo=new THREE.ConeGeometry(.55,3.2,4);geo.translate(0,1.6,0);
    const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:i%2?0x4f8a3a:0x3f7a34,roughness:1,flatShading:true}));
    m.rotation.order='YXZ';m.rotation.y=i/7*Math.PI*2;m.rotation.x=1.15+(i%3)*.18;m.scale.set(1,1,.14);m.position.set(x,4.55,z);deco(m);
  }
  blob(x+.2,4.35,z,.18,0x5a3a1c);blob(x-.15,4.3,z+.15,.18,0x5a3a1c);
}
function cactus(x,z){
  addRound(x,z,.28,2.6,0x4f7a3a);blob(x,2.6,z,.28,0x4f7a3a);
  for(const [k,y,h] of [[1,1.3,1],[-1,1.7,.7]]){
    const a=cyl(x+k*.45,y,z,.14,.14,.6,0x4f7a3a);a.rotation.z=Math.PI/2;
    cyl(x+k*.72,y+h/2,z,.14,.14,h,0x4f7a3a);blob(x+k*.72,y+h,z,.14,0x4f7a3a);
  }
}
function column(x,z,r,h,color){
  addRound(x,z,r,h,color);decoBox(x,.15,z,r*2.7,.3,r*2.7,color,0,'stone');
  for(let y=.9;y<h;y+=1.2)cyl(x,y,z,r+.03,r+.03,.06,0x8a7250);
  if(h>3)decoBox(x,h+.16,z,r*2.8,.32,r*2.8,color,0,'stone');
  else{blob(x+r*1.6,.3,z+.4,.45,color,1,.7,1,0);blob(x-.3,.2,z-r*1.8,.3,color,1,.7,1,0);}
}
function fence(x0,z0,x1,z1){            // axis-aligned rail fence: stops movement, lets bullets through
  const along=Math.abs(x1-x0)>Math.abs(z1-z0), len=along?Math.abs(x1-x0):Math.abs(z1-z0);
  const cx=(x0+x1)/2, cz=(z0+z1)/2;
  boxes.push({x0:Math.min(x0,x1)-.1,x1:Math.max(x0,x1)+.1,z0:Math.min(z0,z1)-.1,z1:Math.max(z0,z1)+.1,h:1.1});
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
  addBox(x,z,2.6,1,1,0x8a6a45,0,'planks');
  for(const i of [-1,1])for(const j of [-1,1])decoBox(x+i*1.35,1.25,z+j*.9,.12,2.5,.12,0x5a4028);
  const a=decoBox(x,2.55,z,3.1,.1,2.2,color);a.rotation.x=.12;
  for(const i of [-1,0,1])decoBox(x+i*.75,1.12,z,.5,.24,.5,[0xc4322a,0xe8a03a,0x6a9a3a][i+1]);     // goods on the counter
}
function lightPost(x,z,h,color,power){   // a street lamp that really lights the ground
  addBox(x,z,.28,.28,h,0x2a3036);decoBox(x+.5,h-.1,z,1.2,.12,.16,0x2a3036);
  decoBox(x+1,h-.28,z,.5,.2,.34,0xfff1c2,color);
  if(power)lamp(x+1,h-.6,z,color,power);
}
function backdrop(n,r0,r1,make){        // scenery ringed around the arena, beyond the walls
  for(let i=0;i<n;i++){const a=(i+rnd()*.7)/n*Math.PI*2,r=r0+rnd()*(r1-r0);make(Math.sin(a)*r,Math.cos(a)*r,i);}
}
function clouds(n,color){
  for(let i=0;i<n;i++){
    const a=rnd()*Math.PI*2,r=110+rnd()*170,y=55+rnd()*45,s=14+rnd()*16;
    for(let k=0;k<4;k++){
      const m=new THREE.Mesh(new THREE.IcosahedronGeometry(s*(.6+rnd()*.5),1),new THREE.MeshBasicMaterial({color,fog:false,transparent:true,opacity:.9}));
      m.position.set(Math.sin(a)*r+(k-1.5)*s*.8,y+rnd()*4,Math.cos(a)*r+rnd()*8);m.scale.y=.36;deco(m,true);
    }
  }
}
function stars(n){
  const p=new Float32Array(n*3);
  for(let i=0;i<n;i++){const a=rnd()*Math.PI*2,e=.08+rnd()*1.4,r=390;p[i*3]=Math.cos(e)*Math.sin(a)*r;p[i*3+1]=Math.sin(e)*r;p[i*3+2]=Math.cos(e)*Math.cos(a)*r;}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));
  deco(new THREE.Points(g,new THREE.PointsMaterial({color:0xffffff,size:1.6,sizeAttenuation:false,fog:false})),true);
}

/* ---------- the maps ---------- */
function buildYard(){
  seed=20261;
  const paint=[0x2f6f73,0xa5492c,0xd39b2a,0xd8d4c6,0x3a4d7a,0x7a2f2f];
  // a gantry crane over the yard, with a container on the hook
  for(const i of [-1,1])for(const j of [-1,1])addBox(i*30.8,j*7,.9,.9,17,0xd9a520,0,'metal');
  for(const i of [-1,1]){decoBox(i*30.8,16.8,0,1,.9,15,0xd9a520,0,'metal');decoBox(i*30.8,8,0,.3,.3,14,0xb8891a);}
  decoBox(0,17.5,0,63,1.3,2.4,0xd9a520,0,'metal');decoBox(8,16.5,0,3.4,1,3,0x2a3036);
  for(const k of [-1.2,1.2])decoBox(8+k,13.5,0,.07,5.2,.07,0x15181b);
  decoBox(8,9.6,0,6.1,2.6,2.44,0x2f6f73,0,'ribs');decoBox(8,11,0,6.3,.2,.3,0xd9a520);
  for(const [x,z] of [[-30,-30],[30,-30],[-30,30],[30,30]])lightPost(x,z,9,0x3a3220,0);
  scatter(26,()=>{
    const long=rnd()<.6, low=rnd()<.3;
    let w=long?6+rnd()*3:2.4+rnd()*1.2, d=2.4+rnd()*.6;
    if(rnd()<.5){const t=w;w=d;d=t;}
    const h=low?1.25:2.8+(rnd()<.25?2.8:0);
    if(low)return {w,d,h,color:0xa3a69f,t:'concrete',after:(m,x,z,o)=>decoBox(x,o.h-.13,z,o.w+.03,.18,o.d+.03,0xffffff,0,'hazard')};
    return {w,d,h,color:paint[Math.floor(rnd()*paint.length)],t:'ribs',after:containerTrim};
  },2.4);
  scatter(9,()=>asBarrel(rnd()<.5?0x2f6f9a:0xa5492c),1.2);
  scatter(7,()=>({w:1.3,d:1.3,h:1.3,color:0xb08a58,t:'crate',after:(m,x,z)=>{if(rnd()<.5){const c=decoBox(x+.1,1.75,z,.9,.9,.9,0xa07a48,0,'crate');c.rotation.y=.4;}}}),1.4);
  for(let i=0;i<10;i++){const x=(rnd()*2-1)*28,z=(rnd()*2-1)*28;cyl(x,.03,z,.34,.34,.06,0x17130a);cyl(x,.35,z,.06,.24,.6,0xe2652a,0,10);}   // traffic cones
  backdrop(16,42,58,(x,z,i)=>{const n=1+Math.floor(rnd()*4),turn=rnd()<.5;decoBox(x,n*1.3,z,turn?2.44:12.2,n*2.6,turn?12.2:2.44,paint[i%paint.length],0,'ribs');});
  backdrop(3,70,90,(x,z)=>{decoBox(x,14,z,2,28,2,0xb04a2a);decoBox(x,29,z,26,1.6,1.6,0xb04a2a);});
  clouds(7,0xf4f6f7);
}
function buildDepot(){
  seed=7741;
  for(let x=-25;x<=25;x+=10)for(let z=-25;z<=25;z+=10){
    addBox(x,z,1.6,1.6,9.5,0x9aa0a8,0,'concrete');decoBox(x,.6,z,1.68,1.2,1.68,0xffffff,0,'hazard');
  }
  for(const x of [-20,0,20])for(const z of [-20,-10,10,20]){
    addBox(x,z,7,1.4,3.2,0xffffff,0,'rack');
    decoBox(x-1.8,3.6,z,1.3,.8,1.1,0xb08a58,0,'crate');decoBox(x+1.6,3.5,z,1.6,.6,1.1,0x9a7648,0,'crate');
  }
  for(const z of [-15,15])for(const x of [-10,10]){addBox(x,z,1.4,6,3.2,0xffffff,0,'rack');decoBox(x,3.55,z+1.2,1.1,.7,1.4,0xb08a58,0,'crate');}
  scatter(12,()=>{const s=1.3+rnd()*.9;return rnd()<.5?{w:s,d:s,h:1.25,color:0xb08a58,t:'crate'}:asBarrel(0x556a7a);},1.6);
  // roof, trusses, hanging lamps and pipes
  const top=new THREE.Mesh(new THREE.PlaneGeometry(66,66),new THREE.MeshStandardMaterial({color:0x161a20,roughness:1}));top.rotation.x=Math.PI/2;top.position.y=9.5;deco(top,true);
  for(let z=-30;z<=30;z+=10){decoBox(0,9.1,z,65,.5,.3,0x2a3038);for(let x=-30;x<=30;x+=5)decoBox(x,8.75,z,.12,.5,.12,0x2a3038);decoBox(0,8.45,z,65,.14,.2,0x2a3038);}
  const bulbs=[[-15,-15],[15,-15],[-15,15],[15,15],[0,0]];
  for(const [x,z] of bulbs){lamp(x,5.5,z,0x9fd0ff,1.5);decoBox(x,7.4,z,.05,3,.05,0x15181b);cyl(x,5.95,z,.16,.75,.45,0x30363c);cyl(x,5.7,z,.5,.5,.06,0xdff0ff,0x9fd0ff);}
  for(const z of [-28,28]){lamp(0,5.5,z,0xff8a4a,1.2);decoBox(0,7.4,z,.05,3,.05,0x15181b);cyl(0,5.95,z,.16,.75,.45,0x30363c);cyl(0,5.7,z,.5,.5,.06,0xffe0c0,0xff8a4a);}
  for(const z of [-31.6,31.6]){const p=cyl(0,6,z,.28,.28,64,0x8a4a2a);p.rotation.z=Math.PI/2;const q=cyl(0,6.8,z,.16,.16,64,0x6a7a86);q.rotation.z=Math.PI/2;}
  for(const x of [-31.4,31.4])for(const z of [-18,0,18]){decoBox(x,1.6,z,.3,3.2,4.4,0x3a4450,0,'metal');decoBox(x,3.5,z,.34,.5,4.8,0xffffff,0,'hazard');}   // shutter doors
}
function buildRuins(){
  seed=99173;
  const stone=[0xc4a274,0xb08d5f,0xd1b587,0x9c7a52];
  const ragged=(m,x,z,o)=>{   // broken stones left standing along the top, rubble at the foot
    const along=o.w>o.d,len=along?o.w:o.d,n=Math.max(2,Math.round(len/1.5)),step=len/n;
    for(let i=0;i<n;i++){
      if(rnd()<.4)continue;const s=.35+rnd()*.7,t=(i+.5)*step-len/2;
      decoBox(x+(along?t:0),o.h+s/2-.02,z+(along?0:t),along?step*.92:.9,s,along?.9:step*.92,o.color,0,'stone');
    }
    for(let i=0;i<2;i++){const t=(rnd()-.5)*len,side=rnd()<.5?-1:1;blob(x+(along?t:side*.9),.22,z+(along?side*.9:t),.3+rnd()*.3,o.color,1,.7,1,0);}
    if(o.h>2.5&&rnd()<.5)decoBox(x,o.h*.55,z,along?1.1:.96,1.5,along?.96:1.1,0x2a2018);   // a dark window slit
  };
  scatter(30,()=>{
    const len=5+rnd()*7, broken=rnd()<.35, flip=rnd()<.5;
    return {w:flip?len:.9,d:flip?.9:len,h:broken?1.3:3.1+rnd()*1.2,color:stone[Math.floor(rnd()*stone.length)],t:'stone',after:ragged};
  },2.2);
  scatter(10,()=>{const s=1.1+rnd()*.5,short=rnd()<.5;return {w:s,d:s,h:1,make:(x,z)=>column(x,z,s*.42,short?1.3:4.4,0xd1b587)};},1.8);
  scatter(8,()=>({w:.6,d:.6,h:5,make:palm}),1.6);
  for(let i=0;i<5;i++){   // toppled column drums
    const x=(rnd()*2-1)*27,z=(rnd()*2-1)*27;if(Math.hypot(x,z)<5)continue;
    const c=cyl(x,.42,z,.42,.42,1.6+rnd()*1.6,0xd1b587);c.rotation.z=Math.PI/2;c.rotation.y=rnd()*3;
  }
  for(let i=0;i<16;i++)blob((rnd()*2-1)*29,.2,(rnd()*2-1)*29,.3+rnd()*.5,0xa58a66,1,.6,1,0);
  backdrop(11,60,95,(x,z)=>blob(x,0,z,22+rnd()*14,0xd9b47c,1.6,.22+rnd()*.14,1.2));
  for(const [x,z,s] of [[-95,-70,34],[110,-40,26],[30,120,22]]){const p=cyl(x,s*.6,z,0,s,s*1.2,0xc9a56e,0,4);p.rotation.y=.5;}   // pyramids on the horizon
  clouds(4,0xfff3dc);
}
function buildTown(){
  seed=4412;
  const planks=[0x8a6a45,0x9c5a3a,0x6f5a48,0xb08a58,0x7a4a3a];
  [-24,-12,0,12,24].forEach((x,i)=>{   // two rows of buildings either side of the main street
    const h1=4+rnd()*2.6;addBox(x,12.5,8.5,9,h1,planks[i%5],0,'planks');
    const h2=4+rnd()*2.6;addBox(x,-12.5,8.5,9,h2,planks[(i+2)%5],0,'planks');
    addBox(x-3.4,7.4,.35,.35,3,0x4a3626);addBox(x+3.4,7.4,.35,.35,3,0x4a3626);       // porch posts
    addBox(x-3.4,-7.4,.35,.35,3,0x4a3626);addBox(x+3.4,-7.4,.35,.35,3,0x4a3626);
    for(const [k,h] of [[1,h1],[-1,h2]]){                                             // porch, door, windows, sign
      decoBox(x,3.1,k*7.6,8.5,.14,1.5,0x5a4030);decoBox(x,.1,k*7.5,8.5,.2,1.4,0x7a6248,0,'planks');
      decoBox(x,1.15,k*7.96,1.2,2.1,.1,0x3a2a1c);
      for(const s of [-1,1]){decoBox(x+s*2.4,1.9,k*7.96,1.1,1.1,.1,0xd9c08a,0x2a2010);decoBox(x+s*2.4,1.9,k*7.93,.07,1.1,.07,0x3a2a1c);decoBox(x+s*2.4,1.9,k*7.93,1.1,.07,.07,0x3a2a1c);}
      decoBox(x,h-.75,k*7.94,5,.9,.12,0xe6dcc6);decoBox(x,h+.12,k*8,8.7,.24,.3,0x4a3626);
      decoBox(x,h+.55,k*8,3.4,.7,.2,planks[(i+1)%5],0,'planks');                      // false-front crest
    }
  });
  // water tower on legs, and a covered wagon
  addBox(-27,24,3,3,5.2,0x5a4636).visible=false;
  for(const i of [-1,1])for(const j of [-1,1])decoBox(-27+i*1.3,2.6,24+j*1.3,.28,5.2,.28,0x4a3626);
  for(const j of [-1,1]){const b=decoBox(-27,2.6,24+j*1.3,3.6,.16,.16,0x4a3626);b.rotation.z=.9;const c=decoBox(-27+j*1.3,2.6,24,.16,.16,3.6,0x4a3626);c.rotation.x=.9;}
  cyl(-27,6.7,24,2,2,3,0x7a5a3a);cyl(-27,5.9,24,2.04,2.04,.12,0x2a2018);cyl(-27,7.5,24,2.04,2.04,.12,0x2a2018);cyl(-27,8.8,24,0,2.3,1.2,0x4a3626);
  addBox(26,-25,5,2.2,1.5,0x6b4a2e,0,'planks');
  const cover=cyl(26,2.25,-25,1.2,1.2,4.6,0xe6dcc6);cover.rotation.z=Math.PI/2;cover.scale.x=.85;
  for(const i of [-1,1])for(const j of [-1,1]){const w=cyl(26+i*1.6,.8,-25+j*1.2,.8,.8,.12,0x2a2018);w.rotation.x=Math.PI/2;}
  fence(-19.5,6.2,-16.5,6.2);fence(4.5,-6.2,7.5,-6.2);fence(16.5,6.2,19.5,6.2);      // hitching rails
  scatter(16,()=>{const b=rnd()<.5,s=b?1+rnd()*.4:1.8+rnd()*1.4;return b?Object.assign(asBarrel(0x7a4a22),{w:s,d:s}):{w:s,d:1.2+rnd(),h:rnd()<.5?1.25:2.7,color:0xb08a58,t:'crate'};},1.5);
  scatter(9,()=>({w:.7,d:.7,h:3,make:cactus}),1.4);
  for(let i=0;i<7;i++){   // tumbleweeds
    const m=new THREE.Mesh(new THREE.IcosahedronGeometry(.45+rnd()*.25,1),new THREE.MeshBasicMaterial({color:0x8a6a45,wireframe:true}));
    m.position.set((rnd()*2-1)*28,.5,(rnd()*2-1)*6);deco(m,true);
  }
  backdrop(9,62,95,(x,z)=>{const h=14+rnd()*16,r=9+rnd()*9;cyl(x,h/2,z,r,r*1.35,h,0xa8563a,0,7);cyl(x,h*.3,z,r*1.45,r*1.9,h*.6,0x96492f,0,7);});
  clouds(5,0xffd9b8);
}
function buildVillage(){
  seed=5150;
  // dirt roads through the square, a pond and a crop field
  decoBox(0,.02,0,HALF*2,.04,5,0x8f7a52);decoBox(0,.021,0,5,.04,HALF*2,0x8f7a52);
  cyl(0,.03,0,6.5,6.5,.05,0x857150,0,24);
  const pond=cyl(-8,.03,-22,3.4,3.4,.06,0x3f7fa8,0x0a2233,22);pond.scale.z=.75;
  for(let i=0;i<9;i++){const a=i/9*6.28;blob(-8+Math.sin(a)*3.5,.15,-22+Math.cos(a)*2.7,.3+rnd()*.25,0x8a8a82,1,.6,1,0);}
  for(let i=0;i<7;i++){decoBox(22,.12,-27+i*1.8,12,.24,.6,0x6a4a30);for(let k=0;k<8;k++)blob(16.8+k*1.5,.42,-27+i*1.8,.32,0x4f9a3a,1,1.1,1,0);}
  // the well in the middle of the square
  addRound(0,0,1.1,.9,0x9a9a92);cyl(0,.9,0,1.2,1.2,.1,0x7a7a72);
  decoBox(-1,1.55,0,.14,1.4,.14,0x5a4028);decoBox(1,1.55,0,.14,1.4,.14,0x5a4028);decoBox(0,2.2,0,2.2,.1,.1,0x5a4028);
  decoBox(0,1.7,0,.03,1,.03,0x2a2018);cyl(0,1.2,0,.18,.14,.26,0x6a4a30);
  roof(0,0,2,1.6,2.25,.9,0x8a3a2e);
  // cottages, a church with a tower, and a red barn
  house(-10,-9,6,5,3.2,0xe6dcc6,0x9a4a34,1);house(10,-9,6,5,3.4,0xd9c9a8,0x6a4a3a,1);
  house(-10,9,6,5,3.2,0xcfd8c0,0x8a3a2e,-1);house(10,10,7,5,3.6,0xe8d4b0,0x7a5a3a,-1);
  house(22,-8,5,6,3.2,0xdccbb8,0x9a4a34,1);house(-23,8,6,6,3.4,0xe6dcc6,0x6a4a3a,-1);
  house(21,22,7,6,3.4,0xd6dde0,0x8a3a2e,-1);house(9,-24,6,5,3.2,0xe8d4b0,0x9a4a34,1);
  addBox(-20,-21,9,11,6,0xd8d2c2,0,'stone');roof(-20,-21,9,11,6,3.4,0x4a4f58);
  addBox(-20,-13.8,3.4,3.4,10,0xd8d2c2,0,'stone');roof(-20,-13.8,3.4,3.4,10,4.5,0x4a4f58);
  decoBox(-20,14.9,-13.8,.12,1.3,.12,0xd9b24a);decoBox(-20,15.1,-13.8,.6,.12,.12,0xd9b24a);      // cross
  decoBox(-20,1.3,-12.05,1.4,2.6,.1,0x4a3320);decoBox(-20,7.5,-12.05,.9,1.4,.1,0x9fc4d8,0x1a2a33);
  for(const z of [-24,-21,-18]){decoBox(-15.45,3.2,z,.1,2.4,.9,0x9fc4d8,0x1a2a33);decoBox(-24.55,3.2,z,.1,2.4,.9,0x9fc4d8,0x1a2a33);}
  addBox(-20,22,9,7,4.5,0x8a3a2e,0,'planks');roof(-20,22,9,7,4.5,2.6,0x3a3230);
  decoBox(-20,1.5,18.45,3,3,.1,0x6a2a22);decoBox(-20,1.5,18.4,3.2,.14,.12,0xe6dcc6);decoBox(-20,3.05,18.4,3.2,.14,.12,0xe6dcc6);
  for(const k of [-1,1]){const b=decoBox(-20,1.5,18.38,.14,4.2,.1,0xe6dcc6);b.rotation.z=k*.78;}
  // market, cart, hay, fences and trees
  stall(-4.6,-4.4,0xc4322a);stall(4.6,4.4,0x2f6f9a);
  addBox(5,-4.6,2.4,1.3,1.1,0x7a5a3a,0,'planks');
  for(const k of [-1,1]){const w=cyl(5+k*.8,.6,-3.9,.6,.6,.12,0x3a2a1c);w.rotation.x=Math.PI/2;}
  haystack(-12.5,27);haystack(-12.5,21);haystack(-27,15);haystack(27,-3);
  fence(-10,18,-10,30);fence(-28,16.5,-16,16.5);
  fence(15,-29,15,-19);fence(17.5,-15,29,-15);
  fence(3.5,14,3.5,22);fence(-3.5,-14,-3.5,-19);
  tree(27,27);tree(-28,-5,true);tree(16,-11,true);tree(-15,-3);tree(28,6,true);tree(5,27);
  tree(-5,-28,true);tree(15,16);tree(-28,28,true);tree(29,14);tree(-29,-29);tree(-14,14,true);tree(3.5,-16);
  for(const [x,z] of [[6.5,-6.5],[-6.5,6.5]])lightPost(x,z,3.6,0x3a3220,0);
  scatter(9,()=>rnd()<.5?asBarrel(0x7a4a22):{w:1.3,d:1.3,h:1.25,color:0xb08a58,t:'crate'},1.6);
  for(let i=0;i<46;i++){const x=(rnd()*2-1)*29,z=(rnd()*2-1)*29;decoBox(x,.14,z,.22,.28,.22,[0xe8c03a,0xd9577a,0xf2efe4,0xa56ad0][i%4]);}
  for(let i=0;i<14;i++)blob((rnd()*2-1)*29,.3,(rnd()*2-1)*29,.4+rnd()*.3,0x4a8a3a,1,.8,1);
  backdrop(12,62,100,(x,z)=>blob(x,0,z,24+rnd()*16,0x5f9a4a,1.5,.3+rnd()*.2,1.2));
  backdrop(26,38,52,(x,z)=>{cyl(x,1.2,z,.3,.3,2.4,0x5a4028);for(const [y,r,hh] of [[3.6,2.2,3.4],[5.6,1.6,3]])cyl(x,y,z,0,r,hh,0x2f6a3a,0,7);});
  clouds(9,0xffffff);
}
function buildHarbor(){
  seed=31007;
  const ship=(x,z,cx,hull,dir)=>{   // a moored ship: hull, pointed bow, cabin, funnel, mast and rails
    addBox(x,z,20,5,3.6,hull,0,'metal');
    const bow=cyl(x+dir*11.45,1.8,z,2.89,2.89,3.6,hull,0,3);bow.rotation.y=dir*Math.PI/2;
    boxes.push({x0:x+dir*10-(dir<0?2:0),x1:x+dir*10+(dir>0?2:0),z0:z-1.6,z1:z+1.6,h:99});
    decoBox(x,1.1,z,20.08,.5,5.08,0xb8bcc0);decoBox(x,3.64,z,19.6,.1,4.6,0xeef3f6);
    addBox(cx,z,6,3.4,6.2,0xdfe6ea,0,'plaster');decoBox(cx,6.3,z,6.6,.2,4,0x3a4650);
    for(const s of [-1,1])for(const k of [-2,-.7,.7,2])decoBox(cx+k,5,z+s*1.72,.8,.7,.08,0xffd98a,0x6a4a10);
    cyl(cx-dir*1.5,7.6,z,.6,.75,2.6,0x23282c);cyl(cx-dir*1.5,8,z,.72,.72,.5,0xc4322a);
    decoBox(cx+dir*2,8.6,z,.12,4.6,.12,0x8a949c);decoBox(cx+dir*2,9.6,z,.08,.08,2.4,0x8a949c);
    for(const s of [-1,1]){decoBox(x,4.35,z+s*2.45,20,.07,.07,0xc9d3da);for(let k=-10;k<=10;k+=2)decoBox(x+k,4,z+s*2.45,.07,.75,.07,0xc9d3da);}
    cyl(x-dir*7,4.05,z,.7,.7,.3,0xe2652a);                                             // life ring
  };
  ship(-14,-22,-14,0x3a4650,1);ship(13,23,18,0x6a2f2f,-1);
  for(const [x,z] of [[-27,6],[27,-6]]){addBox(x,z,3,14,1.25,0x8a949c,0,'concrete');decoBox(x,1.3,z,3.2,.14,14.2,0xf2f6f8);}   // quay walls under snow
  // dock crane, lamp posts and mooring bollards
  addBox(28.5,16,1.6,1.6,14,0xd9a520,0,'metal');decoBox(21,14.4,16,17,.8,.8,0xd9a520,0,'metal');decoBox(30,14.4,16,3,1.6,1.6,0x3a4650);
  decoBox(15,11.4,16,.06,5.6,.06,0x15181b);decoBox(15,8.5,16,.5,.4,.5,0x23282c);
  lightPost(-9,6,6,0xffc27a,1.3);lightPost(9,-7,6,0xffc27a,1.3);lightPost(-22,19,6,0xffc27a,1.1);lightPost(21,-20,6,0xffc27a,1.1);
  for(let x=-25;x<=25;x+=10)for(const z of [-30.6,30.6]){addRound(x,z,.3,.7,0x23282c);cyl(x,.76,z,.4,.4,.12,0x23282c);}
  const ice=[0x2d5d7a,0xb8c4cc,0x9a3b3b,0x3f6f7a,0xdfe6ea];
  scatter(20,()=>{
    const long=rnd()<.55,low=rnd()<.3;let w=long?6+rnd()*3:2.4+rnd(),d=2.4+rnd()*.6;
    if(rnd()<.5){const q=w;w=d;d=q;}
    if(low)return {w,d,h:1.25,color:0xe4ecf0,after:(m,x,z,o)=>{m.visible=false;blob(x,0,z,1,0xf2f6f8,o.w*.72,1.45,o.d*.72,2);}};   // snow drift
    const h=2.8+(rnd()<.3?2.8:0);
    return {w,d,h,color:ice[Math.floor(rnd()*ice.length)],t:'ribs',after:(m,x,z,o)=>{containerTrim(m,x,z,o);decoBox(x,o.h+.07,z,o.w+.14,.16,o.d+.14,0xf2f6f8);}};
  },2.3);
  scatter(8,()=>rnd()<.5?asBarrel(0x9a3b3b):{w:1.3,d:1.3,h:1.3,color:0xb08a58,t:'crate',after:(m,x,z)=>decoBox(x,1.34,z,1.36,.1,1.36,0xf2f6f8)},1.4);
  for(let i=0;i<18;i++)blob((rnd()*2-1)*30,0,(rnd()*2-1)*30,.4+rnd()*.5,0xf2f6f8,1.4,.5,1.4,1);   // little snow piles
  backdrop(12,46,70,(x,z)=>blob(x,0,z,6+rnd()*8,0xe8f2f8,1,.7+rnd()*.5,1,0));                      // icebergs
}
function buildArena(){
  seed=808;
  const wall=0x1d1b2e, pink=0x4a0a48, cyan=0x06404a, lit=c=>c===pink?0xff3ad0:0x2ad8ff;
  const nb=(x,z,w,d,h,c)=>{addBox(x,z,w,d,h,wall,c,'metal');decoBox(x,h+.05,z,w+.08,.1,d+.08,0x000000,lit(c));};
  for(const k of [-1,1]){
    nb(k*9,0,1.2,8,3.2,pink);nb(0,k*9,8,1.2,3.2,cyan);                              // inner ring
    nb(k*21,0,3,3,5,cyan);nb(0,k*21,3,3,5,pink);                                    // mid pillars
    ring(k*21,6.2,0,2.4,0x2ad8ff);ring(0,6.2,k*21,2.4,0xff3ad0);ring(k*21,7,0,1.6,0x2ad8ff);ring(0,7,k*21,1.6,0xff3ad0);
    for(const j of [-1,1]){
      nb(k*21,j*21,6,6,3.2,k*j>0?pink:cyan);                                         // corner bunkers
      nb(k*14,j*8,3.4,1.2,1.25,cyan);nb(k*8,j*14,1.2,3.4,1.25,pink);                 // low cover
      nb(k*27,j*10,1.2,6,3.2,pink);nb(k*10,j*27,6,1.2,3.2,cyan);                     // outer walls
      cyl(k*21,5.2,j*21,.12,.12,4,0x000000,k*j>0?0xff3ad0:0x2ad8ff);                 // antenna on each bunker
    }
  }
  for(const [r,c] of [[2,0xff3ad0],[3.4,0x2ad8ff],[5,0xff3ad0]])ring(0,.06,0,r,c);
  const holo=new THREE.Mesh(new THREE.IcosahedronGeometry(1.5,1),new THREE.MeshBasicMaterial({color:0x2ad8ff,wireframe:true}));holo.position.y=6;deco(holo,true);
  for(const i of [-1,1])for(const j of [-1,1])for(const s of [0,1]){            // light strips along the walls
    const x=s?i*31.9:j*16,z=s?j*16:i*31.9;decoBox(x,3.5,z,s?.1:22,.16,s?22:.1,0x000000,i*j>0?0xff3ad0:0x2ad8ff);
  }
  lamp(-18,5,-18,0xff3ad0,1.6);lamp(18,5,18,0xff3ad0,1.6);lamp(18,5,-18,0x2ad8ff,1.6);lamp(-18,5,18,0x2ad8ff,1.6);
  lamp(0,6,0,0xffffff,1.1);
  backdrop(30,48,110,(x,z)=>{   // the city around the arena
    const w=6+rnd()*8,h=24+rnd()*60,m=decoBox(x,h/2,z,w,h,w,0x0d0b18);
    const t=tex('windows').clone();t.needsUpdate=true;t.repeat.set(Math.round(w/4),Math.round(h/8));
    m.material.emissive.setHex(0xffffff);m.material.emissiveMap=t;m.material.fog=false;m.castShadow=false;
  });
}
function buildCastle(){
  seed=60417;
  const stone=0x8d9296, dark=0x6f7478;
  for(const k of [-1,1]){
    for(const j of [-1,1]){
      addBox(j*12.5,k*22,19,1.2,4,stone,0,'stone');addBox(k*22,j*12.5,1.2,19,4,stone,0,'stone');      // curtain wall with a gate in each side
      addBox(k*22,j*22,5,5,7,dark,0,'stone');                                              // corner towers
      addBox(k*6,j*6,3,3,6,dark,0,'stone');                                                // keep pillars
      addBox(k*3.8,j*22,1.6,1.6,5.2,dark,0,'stone');addBox(k*22,j*3.8,1.6,1.6,5.2,dark,0,'stone');   // gate posts
    }
    addBox(k*13,0,1.2,7,1.25,stone,0,'stone');addBox(0,k*13,7,1.2,1.25,stone,0,'stone');             // inner low walls
  }
  scatter(12,()=>{const c=rnd()<.5,s=1.3+rnd()*.8;return {w:c?s:3+rnd()*2,d:c?s:1.2,h:rnd()<.6?1.25:2.6,color:c?0x7a5a3a:stone,t:c?'planks':'stone'};},1.6);
}
function buildMetro(){
  seed=88123;
  addBox(-6,-21,30,3.2,3.6,0xc23b2e);addBox(8,21,30,3.2,3.6,0x2e6fc2);           // two trains
  addBox(-6,-21,28,2.6,4.1,0xd8d8d2);addBox(8,21,28,2.6,4.1,0xd8d8d2);           // their roofs
  for(let x=-24;x<=24;x+=8){addBox(x,-11,1.2,1.2,7,0xb9b5a8);addBox(x,11,1.2,1.2,7,0xb9b5a8);} // platform pillars
  for(const k of [-1,1]){
    addBox(k*18,0,4.5,4.5,3,0x3f5a4a);                                           // ticket booths
    addBox(k*9,k*5,3.2,1,1.25,0x5a4630);addBox(k*9,-k*5,3.2,1,1.25,0x5a4630);    // benches
    addBox(k*27,k*4,4,8,1.25,0x8a8a84);addBox(k*27,k*4-k*1,4,4,2.5,0x8a8a84);    // stair blocks
    addBox(0,k*15.2,40,.4,.5,0xe8c21a);                                          // platform edge
  }
  scatter(10,()=>{const s=1.2+rnd()*.8;return {w:s,d:s,h:rnd()<.6?1.25:2.5,color:rnd()<.5?0x4a4f58:0x7a6a3c};},1.6);
  for(const x of [-20,0,20]){lamp(x,5.5,-8,0xffe2b0,1.4);lamp(x,5.5,8,0xffe2b0,1.4);}
}
function buildJungle(){
  seed=27701;
  const moss=[0x6f7d5a,0x5d6b4a,0x7a8468,0x8a8a70];
  addBox(0,-19,16,11,1.25,moss[0],0,'stone');addBox(0,-19,12,8,2.5,moss[2],0,'stone');addBox(0,-19,8,5,3.75,moss[3],0,'stone');addBox(0,-19,3,2.4,5.2,0x9a8a5a); // stepped temple
  addBox(-7,-12.4,1.2,1.2,3.2,moss[1],0,'stone');addBox(7,-12.4,1.2,1.2,3.2,moss[1],0,'stone');
  let trees=0,tries=0;
  while(trees<16&&tries<400){
    tries++;const x=(rnd()*2-1)*(HALF-5),z=(rnd()*2-1)*(HALF-5);
    if(Math.hypot(x,z)<6)continue;
    let ok=true;for(let i=4;i<boxes.length;i++){const b=boxes[i];if(x-2<b.x1&&x+2>b.x0&&z-2<b.z1&&z+2>b.z0){ok=false;break;}}
    if(!ok)continue;
    const h=5+rnd()*2;addBox(x,z,.9,.9,h,0x5a4028);
    blob(x,h+.6,z,2.4,0x2f6b34,1,.6,1);blob(x+.4,h+1.9,z-.3,1.6,0x3a7d3e,1,.6,1);trees++;
  }
  scatter(12,()=>{const flip=rnd()<.5,len=3+rnd()*5,low=rnd()<.5;return {w:flip?len:1,d:flip?1:len,h:low?1.25:2.6+rnd(),color:moss[Math.floor(rnd()*4)],t:'stone'};},2);
  scatter(8,()=>{const s=1.2+rnd()*.6;return {w:s,d:s,h:1.25,color:0x7a7a66};},1.5);
}
function buildMoon(){
  seed=51977;
  const hull=0xd9dde2, dark=0x5a6068, rock=0x7a7d84;
  // a ring of habitat domes joined by corridors round a landing pad
  for(const [x,z,r] of [[-17,-15,4.2],[17,-15,3.6],[-17,15,3.6],[17,15,4.2]]){
    addRound(x,z,r,2.6,hull);
    const d=new THREE.Mesh(new THREE.SphereGeometry(r,18,10,0,Math.PI*2,0,Math.PI/2),new THREE.MeshStandardMaterial({color:hull,roughness:.5}));d.position.set(x,2.6,z);deco(d);
    cyl(x,2.62,z,r+.06,r+.06,.14,0xe8641c);decoBox(x,1.3,z+(z<0?r*.86:-r*.86),1.2,2,.3,dark,0x0a2a33);
  }
  addBox(0,-15,22,2.2,2.4,hull,0,'metal');addBox(0,15,22,2.2,2.4,hull,0,'metal');   // corridors
  for(const k of [-1,1]){addBox(k*17,0,2.2,6,2.4,hull,0,'metal');addBox(k*7,0,1,5,1.25,dark,0,'metal');}
  cyl(0,.04,0,4.6,4.6,.08,0x3a3f46,0,28);ring(0,.1,0,4.2,0xe8c21a);ring(0,.1,0,2,0xe8c21a);   // landing pad
  // a lander on the pad edge and a dish on a mast
  addBox(0,-6.5,3,3,2.4,0xc9a23a,0,'metal');for(const [i,j] of [[-1,-1],[1,-1],[-1,1],[1,1]])decoBox(i*2,.6,-6.5+j*2,.14,1.3,.14,dark).rotation.z=i*.35;
  cyl(0,3.1,-6.5,.5,1.3,1.4,dark,0,8);
  addBox(24,-24,.5,.5,7,dark,0,'metal');{const m=cyl(24,7.4,-24,2.2,.3,.9,hull,0,16);m.rotation.x=.7;}
  for(const [x,z] of [[-24,24],[24,24],[-24,-24]]){addBox(x,z,3.4,1.2,.5,dark,0,'metal');const p=decoBox(x,1.5,z,3.6,.1,2.2,0x2a4f9a,0x0a1a40);p.rotation.x=.5;}   // solar panels
  scatter(14,()=>{const s=1.2+rnd()*1.4;return {w:s,d:s,h:rnd()<.55?1.25:2.4,color:rnd()<.5?0xb8bcc0:0xc9a23a,t:'metal'};},1.8);
  scatter(12,()=>({w:1.6,d:1.6,h:1.1,make:(x,z)=>{const r=.7+rnd()*.8;boxes.push({x0:x-r*.7,x1:x+r*.7,z0:z-r*.7,z1:z+r*.7,h:r*1.1});const m=blob(x,r*.45,z,r,rock,1,.75,1,0);solids.push(m);}}),1.6);
  for(let i=0;i<9;i++){const x=(rnd()*2-1)*27,z=(rnd()*2-1)*27,r=1+rnd()*1.6;ring(x,.05,z,r,0x5f636a);}                                   // small craters
  backdrop(14,44,70,(x,z)=>blob(x,2,z,7+rnd()*8,0x6a6d74,1.4,.5+rnd()*.5,1.2,0));
  {const e=new THREE.Mesh(new THREE.SphereGeometry(26,24,16),new THREE.MeshBasicMaterial({color:0x4a8ad0,fog:false}));e.position.set(-150,120,-260);deco(e,true);
   const c=new THREE.Mesh(new THREE.SphereGeometry(26.3,24,16,0,Math.PI*2,.4,1),new THREE.MeshBasicMaterial({color:0xf3f6f8,fog:false,transparent:true,opacity:.7}));c.position.copy(e.position);deco(c,true);}   // the Earth
  for(const [x,z] of [[-10,-10],[10,10],[-10,10],[10,-10]])lightPost(x,z,5,0xbfe0ff,1.1);
}
function buildBeach(){
  seed=73301;
  const wood=0x7a5a3a, sand=0xd9c08a;
  // a wrecked ship lying across the middle, broken in two so you can cut through
  for(const k of [-1,1]){
    addBox(k*8.5,-2,11,5,3.2,wood,0,'planks');addBox(k*8.5,-2,9,3.4,4.6,0x6a4a2e,0,'planks');      // hull halves and cabins
    addBox(k*15,-2,2.4,3,2,wood,0,'planks');
    addBox(k*8,-2,.5,.5,10,0x5a4028);decoBox(k*8,7.5,-2,.2,.2,6,0x5a4028);                          // masts and yards
    const sail=decoBox(k*8,5.6,-2,.08,3.4,5,0xe8e0c8);sail.rotation.y=k*.25;
  }
  decoBox(0,.4,-2,6,.5,4.4,0x4a3320,0,'planks');
  for(const [x,z,w,d] of [[-8,-18,12,7],[6,14,10,6],[-24,6,6,9]]){   // tide pools: wading through slows you down
    const m=decoBox(x,.03,z,w,.05,d,0x3aa0c8,0x0a3a4a);m.material.transparent=true;m.material.opacity=.75;zones.push({kind:'water',x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2});
  }
  // beach huts, a pier and a lifeguard tower
  for(const [x,z,c] of [[-22,18,0xe8a03a],[-14,22,0x3a8ad0],[22,20,0xd0392b]]){addBox(x,z,4,4,2.6,0xf1ead8,0,'planks');roof(x,z,4,4,2.6,1.6,c);decoBox(x,1.05,z-2.04,1,2.1,.1,c);}
  addBox(20,-22,3,14,.9,wood,0,'planks');for(let z=-28;z<=-16;z+=4)for(const i of [-1,1])decoBox(20+i*1.4,.9,z,.2,1.8,.2,0x5a4028);   // pier
  for(const i of [-1,1])for(const j of [-1,1])addBox(-22+i*1.1,-16+j*1.1,.3,.3,3,0x8a6a45);
  addBox(-22,-16,3,3,.4,0xf1ead8).position.y=3.2;decoBox(-22,4.3,-16,3.2,1.6,3.2,0xd0392b);
  for(const [x,z] of [[-27,-4],[-10,-12],[9,10],[26,6],[-4,12],[14,-12],[-18,6],[3,24],[27,-10],[-27,27]])palm(x,z);
  scatter(10,()=>({w:1.8,d:1.8,h:1.2,make:(x,z)=>{const r=.8+rnd()*.9;boxes.push({x0:x-r*.7,x1:x+r*.7,z0:z-r*.7,z1:z+r*.7,h:r*1.1});const m=blob(x,r*.4,z,r,0x8a8478,1,.75,1,0);solids.push(m);}}),1.8);
  scatter(8,()=>({w:1.3,d:1.3,h:1.3,color:0xb08a58,t:'crate'}),1.5);
  scatter(6,()=>asBarrel(0x7a5a3a),1.2);
  scatter(5,()=>({w:2.6,d:1.1,h:.9,make:(x,z)=>{addBox(x,z,2.6,1.1,.9,[0xd0392b,0x3a8ad0,0xe8c03a][Math.floor(rnd()*3)]);decoBox(x,.95,z,2.2,.12,.7,0xf1ead8);}}),1.6);   // upturned boats
  for(let i=0;i<8;i++){const x=(rnd()*2-1)*28,z=(rnd()*2-1)*28;cyl(x,1.1,z,.04,.04,2.2,0xf1ead8);const u=cyl(x,2.2,z,0,1.3,.5,i%2?0xd0392b:0xe8c03a,0,8);}   // parasols
  backdrop(10,60,110,(x,z)=>{blob(x,1,z,6+rnd()*6,sand,1.6,.3,1.3,0);if(rnd()<.6)blob(x,4,z,4,0x3f7a34,1,1.2,1);});
  clouds(8,0xffffff);
}
function buildRoof(){
  seed=41233;
  const conc=0x8a8f94, unit=0xb8bcc0, brick=0x8a4a3a;
  // stair houses, water tanks, vents and billboards across a city rooftop
  for(const [x,z] of [[-20,-20],[20,20]]){addBox(x,z,6,5,3.4,brick,0,'stone');decoBox(x,3.5,z,6.4,.2,5.4,0x3a3f46);decoBox(x+(x<0?3.04:-3.04),1.05,z,.1,2.1,1.1,0x2a3036);}
  for(const [x,z] of [[18,-18],[-18,18]]){
    for(const i of [-1,1])for(const j of [-1,1])addBox(x+i*1.3,z+j*1.3,.3,.3,3,0x3a3f46);
    const t=new THREE.Mesh(new THREE.CylinderGeometry(2.2,2.2,3,16),new THREE.MeshStandardMaterial({color:0x7a5a3a,roughness:.9,map:tex('planks')}));t.position.set(x,4.5,z);deco(t);
    cyl(x,6.5,z,0,2.4,1.2,0x4a4f58,0,16);
  }
  for(const k of [-1,1]){
    addBox(k*8,0,1,12,1.25,conc,0,'concrete');addBox(0,k*10,10,1,1.25,conc,0,'concrete');                 // low dividing walls
    addBox(k*26,k*2,3,8,2.6,unit,0,'metal');decoBox(k*26,2.7,k*2,2.2,.2,7,0x3a3f46);                      // long air handlers
    addBox(-k*4,k*22,.4,.4,6,0x3a3f46);addBox(-k*12,k*22,.4,.4,6,0x3a3f46);
    decoBox(-k*8,5.4,k*22,10,3.4,.3,k>0?0xe83e8c:0x25c2d6,k>0?0x5a1030:0x0a4a52);                         // lit billboards
    lamp(-k*8,4,k*20,k>0?0xff6ab0:0x6ae8ff,1.2);
  }
  addBox(0,0,5,5,.6,0x3a3f46,0,'metal');decoBox(0,.64,0,4.4,.06,4.4,0x8fc4e0,0x1a3a4a);                   // skylight
  scatter(12,()=>{const s=1.6+rnd()*1.2;return {w:s,d:s,h:1.25,color:unit,t:'metal',after:(m,x,z,o)=>{cyl(x,1.3,z,o.w*.32,o.w*.32,.12,0x2a3036,0,14);}};},1.8);   // AC units
  scatter(8,()=>({w:.9,d:.9,h:2.4,make:(x,z)=>{addRound(x,z,.4,2.2,0x9aa0a8);cyl(x,2.4,z,.6,.6,.3,0x6a7078,0,10);}}),1.5);                                       // vent stacks
  scatter(6,()=>({w:1.3,d:1.3,h:1.3,color:0xb08a58,t:'crate'}),1.5);
  for(let i=0;i<5;i++){const x=(rnd()*2-1)*26,z=(rnd()*2-1)*26;cyl(x,1.6,z,.05,.05,3.2,0x2a3036);decoBox(x,3,z,1.4,.05,.05,0x2a3036);decoBox(x,2.6,z,1,.05,.05,0x2a3036);}   // aerials
  backdrop(26,48,95,(x,z)=>{const h=18+rnd()*46,w=10+rnd()*10;decoBox(x,h/2-22,z,w,h,w,0x1e2530,0x1a1608,'windows');});
  clouds(4,0x4a4a6a);
}
function buildVolcano(){
  seed=90011;
  const basalt=0x2a2624, ash=0x3a3431, glow=0xff5a1a;
  const lava=(x,z,w,d)=>{const m=decoBox(x,.04,z,w,.06,d,0xff7a1a,0xff4a00);m.material.emissiveIntensity=1.4;lamp(x,1.2,z,0xff6a2a,1.3);zones.push({kind:'lava',x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2});};
  lava(0,0,5,5);lava(-18,14,7,3);lava(17,-15,3,8);lava(-14,-20,4,4);lava(20,18,5,3);
  // basalt columns in clusters, a forge in the middle and broken bridges
  for(const [cx,cz] of [[-10,8],[10,-8],[-22,-8],[22,6],[0,-22],[0,22],[-8,-12],[9,13]]){
    for(let i=0;i<4;i++){const x=cx+(rnd()-.5)*3.4,z=cz+(rnd()-.5)*3.4,h=1.25+Math.floor(rnd()*4)*1.25;const m=addRound(x,z,.75,h,basalt);m.material.flatShading=true;}
  }
  for(const k of [-1,1]){
    addBox(k*5,0,1.2,9,2.6,ash,0,'stone');addBox(0,k*5,3.4,1.2,1.25,ash,0,'stone');
    addBox(k*15,k*-2,8,1.4,1.25,ash,0,'stone');addBox(k*-3,k*15,1.4,8,2.6,ash,0,'stone');
    addBox(k*26,k*24,4,4,5,basalt,0,'stone');decoBox(k*26,5.2,k*24,2.4,.5,2.4,0xff7a1a,0xff4a00);
  }
  scatter(12,()=>({w:2,d:2,h:1.4,make:(x,z)=>{const r=.9+rnd()*1.1;boxes.push({x0:x-r*.7,x1:x+r*.7,z0:z-r*.7,z1:z+r*.7,h:r*1.1});const m=blob(x,r*.45,z,r,rnd()<.5?basalt:0x4a3a34,1,.8,1,0);solids.push(m);}}),1.8);
  scatter(6,()=>({w:1.3,d:1.3,h:1.3,color:0x5a4a3a,t:'crate'}),1.5);
  backdrop(9,60,100,(x,z,i)=>{const h=30+rnd()*30;cyl(x,h/2-4,z,5,26+rnd()*14,h,0x2a2220,0,7);if(i%3===0){cyl(x,h-3.6,z,5.4,5.4,.5,0xff5a1a,0xff3a00,7);}});
  clouds(6,0x3a2a2a);
}
function buildPines(){
  seed=33019;
  const log=0x6b4a2e;
  // log cabins round a frozen pond, with a watchtower and a camp
  for(const [x,z,s] of [[-18,-16,1],[18,-14,1],[-16,18,-1],[20,16,-1]])house(x,z,7,5.5,3,log,0x8a3a2a,s);
  cyl(0,.03,0,6.5,6.5,.06,0xbfe0f2,0x0a2030,28);ring(0,.08,0,6.5,0xf3f6f8);
  for(const i of [-1,1])for(const j of [-1,1])addBox(26+i*1.2,-26+j*1.2,.35,.35,6,log);
  addBox(26,-26,3.4,3.4,.4,log,0,'planks').position.y=5.2;roof(26,-26,3.4,3.4,7.4,1.6,0x4a5a3a);
  fence(-28,2,-12,2);fence(12,-2,28,-2);fence(-4,-28,-4,-14);fence(4,14,4,28);
  for(const [x,z] of [[-9,-9],[9,9]]){addBox(x,z,2.4,1,1.1,log,0,'planks');decoBox(x,1.4,z,2.6,.5,1.2,0xf3f6f8);}   // log piles under snow
  for(const [x,z] of [[-8,8],[8,-9]]){cyl(x,.2,z,.9,1,.4,0x4a4a48,0,8);const f=cyl(x,.7,z,0,.5,1,0xff8a2a,0xff5a00,6);lamp(x,1.6,z,0xffa050,1.4);}   // camp fires
  let n=0,tries=0;
  while(n<26&&tries<600){
    tries++;const x=(rnd()*2-1)*(HALF-4),z=(rnd()*2-1)*(HALF-4);
    if(Math.hypot(x,z)<8)continue;
    let ok=true;for(let i=4;i<boxes.length;i++){const b=boxes[i];if(x-2<b.x1&&x+2>b.x0&&z-2<b.z1&&z+2>b.z0){ok=false;break;}}
    if(!ok)continue;
    tree(x,z,false);blob(x,5.4,z,.9,0xf3f6f8,1.2,.3,1.2);n++;
  }
  scatter(10,()=>({w:2,d:2,h:1.2,make:(x,z)=>{const r=.8+rnd()*.9;boxes.push({x0:x-r*.7,x1:x+r*.7,z0:z-r*.7,z1:z+r*.7,h:r*1.1});const m=blob(x,r*.4,z,r,0x8f9aa2,1,.75,1,0);solids.push(m);blob(x,r*.95,z,r*.7,0xf3f6f8,1,.3,1);}}),1.8);
  scatter(7,()=>({w:1.3,d:1.3,h:1.3,color:0xb08a58,t:'crate'}),1.5);
  backdrop(34,40,75,(x,z)=>{for(const [y,r,hh] of [[4,3.2,5],[7,2.4,4.4],[9.6,1.5,3.6]])cyl(x,y,z,0,r,hh,0x2a5a3a,0,7);});
  backdrop(8,95,130,(x,z)=>{const h=40+rnd()*30;cyl(x,h/2-6,z,0,34+rnd()*16,h,0x8f9eb0,0,6);cyl(x,h-12,z,0,12,14,0xf3f6f8,0,6);});
  clouds(6,0xf4f6f7);
}
const MAPS=[
 {name:'Container Yard',desc:'Open daylight yard with long sight lines.',count:7,sky:0xa9bcc6,zen:0x5f86a8,fog:[30,110],ground:'asphalt',floor:'#474f53',out:0x3f474b,line:'rgba(242,180,44,.6)',hemi:[0xdfeaf0,0x4a4a40,.85],sun:[0xfff0d0,.95],sunPos:[30,50,20],wall:0x8a9296,wallT:'concrete',wallH:5,pads:2,zip:[-25,-25,24,24,8.5],build:buildYard},
 {name:'Night Depot',desc:'Dark warehouse. Pillars, racks and tight lanes.',count:9,sky:0x0c121c,zen:0x05070c,fog:[10,60],ground:'concrete',floor:'#2f353c',out:0x0c121c,line:'rgba(230,170,40,.55)',hemi:[0x8ea3c4,0x1c2026,.6],sun:[0x9db8ff,.25],sunPos:[10,60,10],wall:0x3a424c,wallT:'metal',wallH:9.5,roof:true,camY:7,build:buildDepot},
 {name:'Desert Ruins',desc:'A maze of broken sandstone walls.',count:10,sky:0xe8c796,zen:0x6fa8d0,fog:[35,130],ground:'sand',floor:'#b89868',out:0xb89868,line:'',hemi:[0xfff1d6,0x8a6a40,.72],sun:[0xffe0a8,.85],sunPos:[40,45,-20],wall:0xb89464,wallT:'stone',wallH:4,turrets:1,build:buildRuins},
 {name:'Ghost Town',desc:'A main street, alleys and porches at sunset.',count:8,sky:0xe9a36c,zen:0x5a5a8a,fog:[30,120],ground:'dirt',floor:'#a8845a',out:0xa07a52,line:'',hemi:[0xffd9b0,0x70503a,.85],sun:[0xffb070,1],sunPos:[60,22,10],wall:0x7a5a40,wallT:'planks',wallH:4.5,build:buildTown},
 {name:'Green Village',desc:'Cottages, a market square, a barn and fenced fields.',count:8,sky:0xbfe0f2,zen:0x4a90d0,fog:[40,140],ground:'grass',floor:'#5d8a4a',out:0x5d8a4a,line:'',hemi:[0xeaf6ff,0x5a7a40,.9],sun:[0xfff2c8,1],sunPos:[35,50,25],wall:0x9a9a8a,wallT:'stone',wallH:2.6,build:buildVillage},
 {name:'Frozen Harbor',desc:'Ships and crates in thick, icy fog.',count:9,sky:0xdfe9f0,zen:0xa8c0d0,fog:[10,56],ground:'snow',floor:'#c9d5dc',out:0x4a6478,line:'',hemi:[0xffffff,0x8fa3b0,.95],sun:[0xe6f2ff,.6],sunPos:[-30,40,30],cam:[-27,10,27],wall:0x9aa8b2,wallT:'concrete',wallH:3,turrets:1,build:buildHarbor},
 {name:'Neon Arena',desc:'A mirrored arena lit in pink and cyan.',count:10,sky:0x120a24,zen:0x03020a,fog:[22,90],ground:'neon',floor:'#15131f',out:0x07060f,line:'rgba(255,60,200,.7)',hemi:[0x8a7ad0,0x15101f,.55],sun:[0xb0a0ff,.3],sunPos:[20,60,-20],wall:0x14121f,wallT:'metal',wallH:7,stars:true,neon:true,pads:4,build:buildArena},
 {name:'Castle Keep',desc:'Curtain walls, four gates and corner towers.',count:9,sky:0x9aa7b0,fog:[30,100],floor:'#6d7466',line:'rgba(40,50,40,.3)',hemi:[0xdfe6ea,0x4a4f48,.95],sun:[0xfff2d8,.75],wall:0x7c8186,zen:0x5f7f9c,ground:'dirt',out:0x596052,sunPos:[30,45,25],wallT:'stone',wallH:7,pads:2,turrets:2,build:buildCastle},
 {name:'Metro Station',desc:'Two trains, platforms and pillars underground.',count:9,sky:0x14161b,fog:[14,72],floor:'#56585a',line:'rgba(232,194,26,.35)',hemi:[0xa9b2c0,0x24262b,.65],sun:[0xcfd8ff,.25],wall:0x3a3d44,zen:0x06070a,ground:'concrete',out:0x14161b,sunPos:[10,60,10],wallT:'concrete',wallH:9.5,roof:true,camY:7,build:buildMetro},
 {name:'Jungle Temple',desc:'Trees, mossy ruins and a temple you can climb.',count:10,sky:0x9cc7a0,fog:[18,75],floor:'#4d6b3c',line:'rgba(20,50,20,.25)',hemi:[0xe6ffd8,0x3a5230,1],sun:[0xfff6c8,.85],wall:0x5f6f4c,zen:0x4f96b8,ground:'grass',out:0x3f5a32,sunPos:[35,50,-20],wallT:'stone',wallH:5,zip:[0,-10,2,24,7],build:buildJungle},
 {name:'Moon Base',desc:'Habitat domes, a landing pad and craters under the Earth.',count:8,sky:0x0a0c12,zen:0x000000,fog:[40,150],ground:'sand',floor:'#73767d',out:0x6a6d74,line:'',hemi:[0xdfe6f2,0x3a3d44,.7],sun:[0xffffff,.75],sunPos:[40,35,20],wall:0x6a6d74,wallT:'stone',wallH:3,stars:true,grav:.5,pads:3,turrets:1,build:buildMoon},
 {name:'Shipwreck Beach',desc:'A broken ship on the sand, palms, huts and a pier.',count:8,sky:0xbfe6f5,zen:0x2f8ad8,fog:[45,150],ground:'sand',floor:'#d9c08a',out:0x2f8ab0,line:'',hemi:[0xffffff,0xb89a60,.9],sun:[0xfff2c8,1],sunPos:[30,55,-15],wall:0xc9b07a,wallT:'stone',wallH:1.6,turrets:1,build:buildBeach},
 {name:'City Rooftop',desc:'Air units, water tanks and billboards high above the city at night.',count:9,sky:0x1a1c30,zen:0x05060e,fog:[30,120],ground:'concrete',floor:'#4a4f58',out:0x0a0c14,line:'rgba(232,194,26,.3)',hemi:[0xa9b2e0,0x2a2630,.7],sun:[0xc8d0ff,.45],sunPos:[-20,50,30],wall:0x5a5f68,wallT:'concrete',wallH:1.4,stars:true,pads:3,zip:[-24,-10,24,10,6.5],build:buildRoof},
 {name:'Volcano Forge',desc:'Basalt columns and glowing lava under a red sky.',count:10,sky:0x5a1f14,zen:0x140808,fog:[22,95],ground:'dirt',floor:'#3a3330',out:0x2a2220,line:'',hemi:[0xffb48a,0x3a1a10,.9],sun:[0xff9a5a,.7],sunPos:[-30,30,-30],wall:0x2a2624,wallT:'stone',wallH:5,turrets:1,build:buildVolcano},
 {name:'Pine Lodge',desc:'Log cabins, a frozen pond and a snowy pine forest.',count:9,sky:0xdbe8f2,zen:0x7fa8d0,fog:[30,115],ground:'snow',floor:'#e3ebf0',out:0xdfe7ec,line:'',hemi:[0xffffff,0x9fb0c0,.95],sun:[0xfff0d8,.8],sunPos:[-35,35,25],wall:0x6b4a2e,wallT:'planks',wallH:2.4,zip:[22,-22,-12,12,7.5],build:buildPines}
];
let mapIndex=0;
function loadMap(i){
  mapIndex=i;const M=MAPS[i];
  for(const o of mapObjs){scene.remove(o);o.traverse(c=>{if(c.geometry)c.geometry.dispose();if(c.material)c.material.dispose();});}
  mapObjs.length=0;solids.length=0;boxes.length=0;zones.length=0;clearDecals();
  scene.background=new THREE.Color(M.sky);scene.fog=new THREE.Fog(M.sky,M.fog[0],M.fog[1]);
  hemi.color.setHex(M.hemi[0]);hemi.groundColor.setHex(M.hemi[1]);hemi.intensity=M.hemi[2];
  sun.color.setHex(M.sun[0]);sun.intensity=M.sun[1];paintSky(M);
  if(floor.material.map)floor.material.map.dispose();
  floor.material.map=floorTexture(M);floor.material.needsUpdate=true;
  outside.material.color.setHex(M.out);
  neonEdges=!!M.neon;
  const H=M.wallH,G=M.neon?0x06404a:0;
  addBox(0,-HALF-.5,HALF*2+2,1,H,M.wall,G,M.wallT);addBox(0,HALF+.5,HALF*2+2,1,H,M.wall,G,M.wallT);
  addBox(-HALF-.5,0,1,HALF*2,H,M.wall,G,M.wallT);addBox(HALF+.5,0,1,HALF*2,H,M.wall,G,M.wallT);
  M.build();
  if(M.stars)stars(500);
  for(const o of mapObjs)o.traverse(c=>{c.updateMatrix();c.matrixAutoUpdate=false;});   // nothing in a map moves
  buildNav();
  if(typeof buildMini==='function')buildMini();
}

/* bots path-find over a 1 m grid: a breadth-first flood from the player's cell */
const NAV=HALF*2, navBlocked=new Uint8Array(NAV*NAV), navDist=new Int16Array(NAV*NAV), navQ=new Int32Array(NAV*NAV);
function cellOf(v){return Math.max(0,Math.min(NAV-1,Math.floor(v+HALF)));}
function buildNav(){
  const pad=.55;
  for(let j=0;j<NAV;j++)for(let i=0;i<NAV;i++){
    const x=i-HALF+.5,z=j-HALF+.5;let b=0;
    for(const o of boxes){if(x>o.x0-pad&&x<o.x1+pad&&z>o.z0-pad&&z<o.z1+pad){b=1;break;}}
    if(!b)for(const o of zones)if(o.kind==='lava'&&x>o.x0-.3&&x<o.x1+.3&&z>o.z0-.3&&z<o.z1+.3){b=1;break;}   // bots walk round lava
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
// the player's version: boxes you are standing above do not block you, and you can stand on their tops
function groundAt(x,z,y){
  let g=0;
  for(const b of boxes){if(b.h>g&&b.h<=y+.4&&x>b.x0-.25&&x<b.x1+.25&&z>b.z0-.25&&z<b.z1+.25)g=b.h;}
  return g;
}
function collidePlayer(p,r){
  let ledge=0;   // top of a box you are pressed against that is within reach to climb
  for(let k=0;k<2;k++)for(const b of boxes){
    if(p.y>=b.h-.05)continue;
    const cx=Math.max(b.x0,Math.min(p.x,b.x1)), cz=Math.max(b.z0,Math.min(p.z,b.z1));
    const dx=p.x-cx, dz=p.z-cz, d2=dx*dx+dz*dz;
    if(d2>=r*r)continue;
    if(b.h-p.y<=1.15&&b.h>ledge)ledge=b.h;
    if(d2>1e-8){const d=Math.sqrt(d2);p.x=cx+dx/d*r;p.z=cz+dz/d*r;}
    else{
      const l=p.x-b.x0,rr=b.x1-p.x,n=p.z-b.z0,f=b.z1-p.z,m=Math.min(l,rr,n,f);
      if(m===l)p.x=b.x0-r;else if(m===rr)p.x=b.x1+r;else if(m===n)p.z=b.z0-r;else p.z=b.z1+r;
    }
  }
  const lim=HALF-.6;p.x=Math.max(-lim,Math.min(lim,p.x));p.z=Math.max(-lim,Math.min(lim,p.z));
  return ledge;
}
function freeSpot(minDist){
  for(let i=0;i<200;i++){
    const x=(Math.random()*2-1)*(HALF-3), z=(Math.random()*2-1)*(HALF-3);
    if(Math.hypot(x-player.pos.x,z-player.pos.z)<minDist)continue;
    let inside=false;for(const b of boxes){if(x>b.x0-1&&x<b.x1+1&&z>b.z0-1&&z<b.z1+1){inside=true;break;}}
    if(!inside)for(const o of zones)if(o.kind==='lava'&&x>o.x0-1&&x<o.x1+1&&z>o.z0-1&&z<o.z1+1){inside=true;break;}
    if(!inside)return {x,z};
  }
  return {x:0,z:0};
}
