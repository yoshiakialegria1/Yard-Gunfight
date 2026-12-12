'use strict';
/* First-person gun and knife models. */

/* ---------- view model ---------- */
const vm=new THREE.Group();camera.add(vm);
const VM_REST=new THREE.Vector3(.27,-.24,-.5);
let vmKick=0,vmSwap=0,muzzle=null,flash=null,flashT=0;
let gunSpin=null,vmSwing=0;
function clearVm(){
  while(vm.children.length){const c=vm.children[0];vm.remove(c);c.traverse(o=>{if(o.geometry)o.geometry.dispose();});}
  gunSpin=null;
}
function vmTools(g){
  const M=(color,rough,metal,emis)=>new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal,emissive:emis||0});
  const gold=g&&g.gold, t={M,P:vm};
  const skin=g&&!gold&&typeof skinFor==='function'?skinFor(g):null;
  t.body=M(skin?skin.col:g?g.col:0x30343a,gold||skin?.25:.55,gold||skin?.9:.45);
  t.dark=M(gold?0xa87b12:0x17191c,.6,.3);t.steel=M(gold?0xf0c84a:0x8d939b,.35,.8);
  t.wood=M(gold?0xf4f1e8:0x6b4226,.7,.05);t.glove=M(0x191b1d,.7,0);t.sleeve=M(0x4a5a3c,.9,0);
  t.box=(w,h,d,m,x,y,z,rx)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);if(rx)o.rotation.x=rx;t.P.add(o);return o;};
  // cylinder lying along the barrel; r2 is the radius at the end nearest the player
  t.cyl=(r,len,m,x,y,z,r2)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(r2||r,r,len,12),m);o.rotation.x=Math.PI/2;o.position.set(x,y,z);t.P.add(o);return o;};
  return t;
}
function addHands(t,leftZ,leftY){
  t.box(.1,.12,.11,t.glove,0,-.1,.07);
  const ra=t.box(.11,.11,.5,t.sleeve,.05,-.2,.34);ra.rotation.set(-.35,.12,0);
  if(leftZ!==null){
    t.box(.1,.09,.13,t.glove,-.01,leftY,leftZ);
    const la=t.box(.1,.1,.36,t.sleeve,-.1,leftY-.1,leftZ+.15);la.rotation.set(-.55,-.5,0);
  }
}
function buildGun(g){
  clearVm();
  const t=vmTools(g),{box,cyl,M,body,dark,steel,wood}=t;
  const L=g.len,T=g.thick,z0=.1,zf=.1-L;   // z0 = back of the receiver, zf = front
  let tip=zf,tipY=.02,scope=0;
  const grip=m=>box(T*.85,.14,.06,m||dark,0,-.1,.06,.3);
  const scopeAt=(z,len)=>{const y=T*.75+.06;cyl(.027,len,dark,0,y,z);cyl(.04,.06,dark,0,y,z-len/2-.02);cyl(.036,.05,dark,0,y,z+len/2+.02);
    box(.02,.05,.03,dark,0,y-.04,z-.07);box(.02,.05,.03,dark,0,y-.04,z+.07);box(.012,.012,.03,steel,0,y+.035,z);};
  switch(g.kind){
  case 'pistol':
    box(T,T*.75,L,body,0,.035,z0-L/2);                       // slide
    box(T*.9,T*.5,L*.8,dark,0,-.025,z0-L*.45);               // frame
    box(T*1.04,T*.3,L*.22,dark,0,.05,z0-L*.45);              // ejection port
    for(let i=0;i<4;i++)box(T*1.03,T*.5,.008,dark,0,.035,z0-.02-i*.016); // slide serrations
    cyl(T*.22,.03,steel,0,.04,zf-.012);                      // muzzle
    box(T*.2,.02,.02,dark,0,.085,zf+.03);box(T*.6,.022,.02,dark,0,.085,z0-.03); // sights
    box(.012,.012,.08,dark,0,-.075,-.02);box(.012,.05,.012,dark,0,-.055,-.06);   // trigger guard
    grip(g.gold?wood:dark);
    if(g.mag>=20)box(T*.6,.16,.05,dark,0,-.22,.09,.3);       // extended magazine
    tip=zf-.03;tipY=.04;break;
  case 'revolver':
    cyl(T*.28,L*.6,steel,0,.045,zf+L*.3);                    // barrel
    box(T*.3,T*.35,L*.5,steel,0,-.005,zf+L*.3);              // under-lug
    box(T*.6,T*1.3,.2,body,0,.02,z0-.08);                    // frame
    cyl(T*.72,.11,steel,0,.02,z0-.1);                        // cylinder
    for(let i=0;i<6;i++){const a=i*Math.PI/3;box(.012,.012,.112,dark,Math.cos(a)*T*.66,.02+Math.sin(a)*T*.66,z0-.1);} // flutes
    box(T*.25,.045,.03,dark,0,.1,z0+.0,.5);                  // hammer
    box(T*.2,.025,.02,dark,0,.09,zf+.02);                    // front sight
    box(.012,.012,.08,dark,0,-.075,-.02);
    box(T*.9,.16,.07,wood,0,-.12,.08,.35);
    tip=zf-.01;tipY=.045;break;
  case 'smg':
    box(T,T*1.3,L*.6,body,0,.01,z0-L*.3);                    // receiver
    cyl(T*.38,L*.4,dark,0,.02,zf+L*.2);                      // barrel shroud
    for(let i=0;i<3;i++)box(T*.8,.012,.02,steel,0,.02,zf+L*.1+i*L*.1); // cooling slots
    cyl(T*.2,.06,steel,0,.02,zf-.03);
    box(T*.55,.22,.06,dark,0,-.15,-L*.3);                    // magazine
    box(T*.3,.02,L*.5,dark,0,.08,z0-L*.3);                   // top rail
    box(T*.2,.035,.02,dark,0,.1,zf+L*.3);box(T*.5,.035,.02,dark,0,.1,z0-.04);
    box(.015,.015,.22,steel,T*.35,0,z0+.11);box(.015,.015,.22,steel,-T*.35,0,z0+.11);box(T,.1,.02,dark,0,-.01,z0+.22); // wire stock
    box(.025,.012,.03,steel,T*.55,.03,z0-L*.2);              // charging handle
    grip();tip=zf-.06;break;
  case 'shotgun':{
    const fur=g.auto?dark:body;
    box(T,T*1.2,L*.4,dark,0,.01,z0-L*.2);                    // receiver
    cyl(T*.3,L*.65,steel,0,.035,zf+L*.3);                    // barrel
    cyl(T*.28,L*.5,dark,0,-.025,zf+L*.35);                   // magazine tube
    box(T*1.1,T*.9,L*.25,fur,0,-.02,zf+L*.35);               // pump / handguard
    for(let i=0;i<5;i++)box(T*1.13,T*.7,.01,dark,0,-.02,zf+L*.26+i*L*.045); // pump ridges
    box(T*.9,T*1.1,.3,fur,0,-.03,z0+.14,-.12);               // stock
    box(T*.95,T*1.2,.03,dark,0,-.045,z0+.29,-.12);           // butt pad
    box(T*1.03,T*.35,L*.12,steel,0,.02,z0-L*.2);             // ejection port
    if(g.auto)box(T*.6,.17,.09,dark,0,-.13,-L*.22);
    if(g.mag===2){cyl(T*.3,L*.65,steel,T*.33,.035,zf+L*.3);box(T*.9,.02,.03,steel,T*.16,.075,zf+L*.1);}   // second barrel
    cyl(.012,.015,steel,0,.075,zf+.02);                      // bead sight
    grip(fur);tip=zf-.03;tipY=.035;break;}
  case 'rifle':
    box(T,T*1.4,L*.45,body,0,.01,z0-L*.22);                  // receiver
    box(T*1.15,T*1.1,L*.32,dark,0,.01,zf+L*.33);             // handguard
    for(let i=0;i<4;i++)box(T*1.18,.012,L*.05,body,0,.01,zf+L*.22+i*L*.07); // vents
    cyl(T*.2,L*.22,steel,0,.02,zf+.02);cyl(T*.3,.05,dark,0,.02,zf-.07);     // barrel, muzzle brake
    box(T*.6,.17,.075,dark,0,-.13,-L*.28,-.2);box(T*.6,.09,.07,dark,0,-.24,-L*.28-.035,-.45); // curved magazine
    box(T*.8,T*1.2,.26,body,0,-.01,z0+.13);box(T*.9,.12,.03,dark,0,-.02,z0+.27); // stock
    box(T*.35,.02,L*.6,dark,0,.07,z0-L*.3);                  // rail
    box(T*.15,.05,.02,dark,0,.1,zf+L*.2);                    // front sight post
    box(T*1.03,T*.3,L*.1,steel,0,.03,z0-L*.25);              // ejection port
    box(.03,.012,.03,steel,T*.55,.05,z0-L*.1);
    if(g.burst){box(T*.7,.06,.07,dark,0,.11,z0-.12);box(.022,.022,.006,M(0xff3030,.3,0,0xff2020),0,.11,z0-.083);}
    else box(T*.6,.04,.02,dark,0,.095,z0-.05);
    grip();tip=zf-.1;break;
  case 'sniper':
    box(T,T*1.3,L*.35,body,0,0,z0-L*.17);
    box(T*.9,T*.9,L*.3,body,0,-.01,zf+L*.5);                 // fore-end
    cyl(T*.22,L*.42,steel,0,.02,zf+L*.1);                    // long barrel
    cyl(T*.36,.07,dark,0,.02,zf-L*.11-.03);                  // muzzle brake
    scopeAt(z0-L*.3,g.zoom<20?.3:.22);scope=1;
    box(T*.8,T*1.2,.3,body,0,-.03,z0+.15);box(T*.7,.03,.16,dark,0,.04,z0+.14);box(T*.9,T*1.3,.03,dark,0,-.03,z0+.3); // stock, cheek rest, pad
    box(T*.55,.1,.07,dark,0,-.09,-L*.2);
    if(g.zoom<20){box(.05,.015,.015,steel,T*.7,.03,z0-.1);cyl(.014,.014,steel,T*.7+.03,.03,z0-.1);     // bolt
      const b1=box(.012,.16,.012,dark,.045,-.08,zf+L*.42);b1.rotation.z=.35;const b2=box(.012,.16,.012,dark,-.045,-.08,zf+L*.42);b2.rotation.z=-.35;} // bipod
    grip();tip=zf-L*.11-.07;break;
  case 'lmg':
    box(T,T*1.3,L*.5,body,0,.01,z0-L*.25);
    box(T*1.2,.02,L*.3,dark,0,.085,z0-L*.2);                 // feed cover
    cyl(T*.25,L*.5,steel,0,.02,zf+L*.2);cyl(T*.4,L*.25,dark,0,.02,zf+L*.33); // barrel, heat shield
    for(let i=0;i<4;i++)box(T*.85,.012,.02,steel,0,.02,zf+L*.25+i*L*.05);
    box(T*1.6,.16,.16,M(0x4b5a36,.8,.1),-.02,-.14,-L*.3);    // ammo box
    for(let i=0;i<4;i++)box(.022,.022,.03,M(0xc9a23a,.3,.9),-T*.6-i*.012,.04-i*.03,-L*.3); // belt
    box(T*.8,T*1.1,.28,dark,0,-.01,z0+.14);
    box(.015,.015,.18,dark,0,.14,z0-L*.3);box(.015,.05,.015,dark,0,.115,z0-L*.3-.08);box(.015,.05,.015,dark,0,.115,z0-L*.3+.08); // carry handle
    box(.012,.012,.2,dark,.035,-.06,zf+L*.15);box(.012,.012,.2,dark,-.035,-.06,zf+L*.15); // folded bipod
    grip();tip=zf-L*.05;break;
  case 'launcher':
    if(g.grav){
      cyl(T*.45,L*.5,dark,0,.03,zf+L*.25);cyl(T*.5,.04,steel,0,.03,zf+.02);         // fat barrel
      box(T*.6,T,L*.35,dark,0,.02,z0-L*.15);
      cyl(T*.8,.16,body,0,0,z0-L*.38);                                              // drum
      for(let i=0;i<6;i++){const a=i*Math.PI/3;cyl(T*.2,.165,dark,Math.cos(a)*T*.5,Math.sin(a)*T*.5,z0-L*.38);}
      box(T*.5,T*.8,.24,dark,0,-.01,z0+.12);box(.02,.07,.02,steel,0,.12,zf+L*.3);
      box(.05,.12,.05,dark,0,-.12,zf+L*.3);grip();tip=zf-.02;tipY=.03;
    }else{
      cyl(T*.5,L,body,0,.03,z0-L/2);                                                // tube
      cyl(T*.62,.08,dark,0,.03,zf+.04);cyl(T*.5,.14,dark,0,.03,z0+.07,T*.78);       // front ring, rear flare
      box(T*.3,.012,L*.5,dark,0,.03+T*.5,z0-L*.5);
      const w=new THREE.Mesh(new THREE.ConeGeometry(T*.4,.16,10),M(0x8a2e24,.6,.2));w.rotation.x=-Math.PI/2;w.position.set(0,.03,zf-.06);vm.add(w); // warhead
      box(.03,.08,.1,dark,-T*.5-.01,.1,z0-L*.4);box(.006,.05,.06,M(0x66d0ff,.2,0,0x1a5f80),-T*.5-.01,.12,z0-L*.4-.06); // sight
      box(.05,.12,.05,dark,0,-.1,-L*.45);box(T*.5,.13,.06,dark,0,-.1,0,.3);tip=zf-.14;tipY=.03;
    }break;
  case 'minigun':
    cyl(T*.6,L*.3,body,0,-.02,z0-L*.15);                      // motor housing
    gunSpin=new THREE.Group();gunSpin.position.set(0,-.02,0);vm.add(gunSpin);t.P=gunSpin;
    for(let i=0;i<6;i++){const a=i*Math.PI/3;cyl(T*.12,L*.7,steel,Math.cos(a)*T*.4,Math.sin(a)*T*.4,zf+L*.35);}
    cyl(T*.55,.03,dark,0,0,zf+.08);cyl(T*.55,.03,dark,0,0,zf+L*.45);cyl(T*.15,L*.7,dark,0,0,zf+L*.35);
    t.P=vm;
    box(.02,.02,.22,dark,0,.13,z0-L*.2);box(.02,.08,.02,dark,0,.09,z0-L*.2-.1);box(.02,.08,.02,dark,0,.09,z0-L*.2+.1); // top handle
    box(.12,.16,.14,M(0x4b5a36,.8,.1),-.11,-.12,z0-L*.15);    // ammo box
    for(let i=0;i<3;i++)box(.022,.022,.03,M(0xc9a23a,.3,.9),-.07+i*.012,-.03+i*.012,z0-L*.15);
    box(T*.4,.13,.06,dark,0,-.14,.06,.3);tip=zf-.02;tipY=-.02;break;
  case 'flame':
    cyl(T*.55,L*.42,body,0,-.03,z0-L*.1);cyl(T*.56,.03,steel,0,-.03,z0-L*.2);cyl(T*.56,.03,steel,0,-.03,z0);   // fuel tank and bands
    cyl(T*.3,L*.3,M(0xc9a23a,.4,.8),T*.5,-.1,z0-L*.1);                                                          // small pressure bottle
    cyl(T*.2,L*.6,steel,0,.04,zf+L*.3);cyl(T*.34,.1,dark,0,.04,zf+.03,T*.24);                                   // lance and nozzle
    box(.02,.02,.06,M(0xffb040,.4,0,0xff7a1a),0,.085,zf+.02);                                                   // pilot light
    box(.012,.012,L*.4,dark,-T*.35,-.0,zf+L*.45);box(T*.5,T*.8,.22,dark,0,-.01,z0+.11);
    box(.05,.12,.05,dark,0,-.1,zf+L*.35);grip();tip=zf-.03;tipY=.04;break;
  case 'rail':{
    const glow=M(0x0c2a36,.4,.5,0x19c8ff);
    box(T*.9,T*1.2,L*.4,body,0,0,z0-L*.2);
    box(T*.35,.025,L*.62,steel,0,.05,zf+L*.3);box(T*.35,.025,L*.62,steel,0,-.03,zf+L*.3); // twin rails
    for(let i=0;i<5;i++)box(T*.7,.045,.03,glow,0,.01,zf+.08+i*L*.12);                     // coils
    box(T*.7,.12,.1,M(0x10333f,.4,.3,0x0a6f8f),0,-.11,-L*.25);                            // energy cell
    scopeAt(z0-L*.25,.22);scope=1;
    box(T*.7,T*1.1,.26,dark,0,-.02,z0+.13);box(T*.3,.012,.2,glow,T*.46,.0,z0-L*.2);
    grip();tip=zf-.02;tipY=.01;break;}
  }
  addHands(t,L>.4?-L*.5:null,-T*.75-.05);
  muzzle=new THREE.Object3D();muzzle.position.set(0,tipY,tip);vm.add(muzzle);
  flash=new THREE.Mesh(new THREE.SphereGeometry(.07+T*.5,8,6),new THREE.MeshBasicMaterial({color:g.pierce?0x9fefff:0xffd27a,transparent:true,opacity:.9}));
  flash.visible=false;muzzle.add(flash);
}
function buildKnife(){
  clearVm();
  const t=vmTools(null),{box,M,dark}=t,steel=M(0xd5dce2,.3,.35);
  box(.012,.055,.3,steel,0,.03,-.24);                          // blade
  const p=box(.012,.039,.039,steel,0,.03,-.39);p.rotation.x=Math.PI/4;  // point
  box(.016,.012,.26,M(0x8d939b,.4,.5),0,.06,-.22);                         // spine
  for(let i=0;i<4;i++)box(.018,.012,.012,dark,0,.06,-.12-i*.02); // saw teeth
  box(.07,.07,.02,dark,0,.03,-.08);                           // guard
  box(.032,.04,.13,M(0x3a2a1c,.8,0),0,.03,-.01);              // handle
  box(.036,.045,.02,steel,0,.03,.06);                         // pommel
  box(.07,.085,.1,t.glove,0,.02,-.005);
  const ra=box(.11,.11,.5,t.sleeve,.05,-.12,.3);ra.rotation.set(-.3,.12,0);
  muzzle=new THREE.Object3D();vm.add(muzzle);
  flash=new THREE.Mesh(new THREE.SphereGeometry(.01,4,3),new THREE.MeshBasicMaterial());flash.visible=false;muzzle.add(flash);
}

/* ---------- reload animation ----------
   Guns with a magazine: tilt, the old magazine drops out, a fresh one goes in, the action is racked.
   Shotguns, revolvers and launchers: roll the gun over and feed the rounds in one at a time. */
const RP={y:0,rx:0,rz:0,z:0};
let vmMag=null, vmRound=null, magOut=false;
function reloadPart(geo,color){const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:.5}));m.visible=false;return m;}
function reloadPose(g){
  RP.y=RP.rx=RP.rz=RP.z=0;
  if(!vmMag){vmMag=reloadPart(new THREE.BoxGeometry(.032,.11,.05),0x1c1d20);vmRound=reloadPart(new THREE.CylinderGeometry(.013,.013,.05,8),0xb5332a);vmRound.rotation.x=Math.PI/2;}
  if(vmMag.parent!==vm){vm.add(vmMag);vm.add(vmRound);}   // buildGun empties the view model
  vmMag.visible=vmRound.visible=false;
  $('rld').style.opacity=player.reloading>0&&!player.knife&&state==='play'?1:0;
  if(player.reloading<=0||player.knife){magOut=false;return RP;}
  const p=1-player.reloading/(player.reloadMax||g.reload);
  const ss=(a,b)=>{const t=Math.max(0,Math.min(1,(p-a)/(b-a)));return t*t*(3-2*t);};
  $('rldfill').style.width=(p*100).toFixed(0)+'%';
  const hold=ss(0,.14)*(1-ss(.86,1));
  if(g.kind==='shotgun'||g.kind==='revolver'||g.kind==='launcher'){
    RP.rx=.22*hold;RP.rz=-.8*hold;RP.y=-.05*hold;
    const n=Math.max(2,Math.min(6,Math.round(g.reload/.45))), q=(p-.16)/.66;
    if(q>0&&q<1){
      const u=q*n%1, push=Math.sin(u*Math.PI);                 // one round per beat
      RP.y+=push*.03;RP.rx+=push*.05;
      vmRound.visible=u<.75;vmRound.material.color.setHex(g.kind==='shotgun'?0xb5332a:g.kind==='launcher'?0x4d6b3c:0xd4a93a);
      vmRound.scale.setScalar(g.kind==='launcher'?2.2:1);
      vmRound.position.set(.02+(1-u/.75)*.1,-.03-(1-u/.75)*.12,-.02);
    }
    if(g.kind==='revolver'&&gunSpin)gunSpin.rotation.z+=ss(.84,.95)*.5;
  }else{
    RP.rx=.3*hold;RP.rz=.55*hold;RP.y=-.07*hold;
    const hand=g.kind==='pistol'||g.kind==='smg', mz=hand?.06:-.04, my=hand?-.15:-.13;
    const out=ss(.14,.3), inn=ss(.46,.7);
    vmMag.visible=p>.14&&p<.3||p>.46&&p<.74;
    vmMag.position.set(0,my-(p<.4?out*.55:(1-inn)*.55),mz);vmMag.rotation.x=hand?.3:0;
    if(p>.18&&!magOut){magOut=true;if(!tpView)dropMag();}
    const rack=ss(.76,.84)*(1-ss(.84,.95));RP.z=rack*.07;RP.rx+=rack*.14;   // pull the action back and let it go
  }
  return RP;
}
function dropMag(){   // the empty magazine falls to the floor
  const m=new THREE.Mesh(new THREE.BoxGeometry(.032,.11,.05),new THREE.MeshBasicMaterial({color:0x1c1d20,transparent:true}));
  const p=new THREE.Vector3(0,-.25,-.02);vm.localToWorld(p);m.position.copy(p);
  const v=new THREE.Vector3(player.vx,-.5,player.vz);
  scene.add(m);fx.push({obj:m,life:1.6,max:1.6,kind:'shell',v,floor:groundAt(p.x,p.z,player.pos.y+.1)});
}
