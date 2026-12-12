'use strict';
/* Stats for every weapon. You pick one before the match and keep it. */

/* ---------- weapons ---------- */
const GUNS=[
 {name:'Pistol',kind:'pistol',          dmg:34, rate:.2,  auto:false,mag:12, reload:1.1,spread:.008,pellets:1,kick:.035,len:.26,thick:.06, col:0x3b4148,pitch:1.0, zoom:55},
 {name:'Revolver',kind:'revolver',        dmg:75, rate:.48, auto:false,mag:6,  reload:1.6,spread:.004,pellets:1,kick:.09, len:.34,thick:.07, col:0x8a8f96,pitch:.7,  zoom:50},
 {name:'Machine Pistol',kind:'pistol',  dmg:15, rate:.055,auto:true, mag:20, reload:1.2,spread:.04, pellets:1,kick:.02, len:.28,thick:.065,col:0x2b2f36,pitch:1.4, zoom:55},
 {name:'Hand Cannon',kind:'pistol',     dmg:58, rate:.36, auto:false,mag:7,  reload:1.4,spread:.006,pellets:1,kick:.1,  len:.31,thick:.072,col:0x9aa0a8,pitch:.6,  zoom:50},
 {name:'SMG',kind:'smg',             dmg:19, rate:.07, auto:true, mag:30, reload:1.4,spread:.03, pellets:1,kick:.02, len:.42,thick:.07, col:0x2d3a33,pitch:1.3, zoom:55},
 {name:'Shotgun',kind:'shotgun',         dmg:15, rate:.8,  auto:false,mag:6,  reload:1.9,spread:.07, pellets:9,kick:.14, len:.7, thick:.08, col:0x6b4a2e,pitch:.5,  zoom:60},
 {name:'Carbine',kind:'rifle',         dmg:23, rate:.075,auto:true, mag:35, reload:1.5,spread:.02, pellets:1,kick:.025,len:.6, thick:.07, col:0x4a4436,pitch:1.05,zoom:48},
 {name:'Burst Rifle',kind:'rifle',     dmg:30, rate:.42, auto:false,mag:30, reload:1.5,spread:.01, pellets:1,kick:.03, len:.68,thick:.07, col:0x3a4450,pitch:1.0, zoom:42,burst:3},
 {name:'Assault Rifle',kind:'rifle',   dmg:28, rate:.1,  auto:true, mag:30, reload:1.6,spread:.016,pellets:1,kick:.03, len:.72,thick:.07, col:0x2a2e33,pitch:.9,  zoom:45},
 {name:'Double Barrel',kind:'shotgun', dmg:15, rate:.28, auto:false,mag:2,  reload:1.8,spread:.09, pellets:12,kick:.18,len:.62,thick:.08, col:0x5a3a22,pitch:.42, zoom:60,nopump:true},
 {name:'Battle Rifle',kind:'rifle',    dmg:48, rate:.2,  auto:false,mag:20, reload:1.7,spread:.006,pellets:1,kick:.06, len:.8, thick:.072,col:0x3e3a30,pitch:.75, zoom:34},
 {name:'Marksman Rifle',kind:'sniper',  dmg:62, rate:.28, auto:false,mag:10, reload:1.7,spread:.003,pellets:1,kick:.07, len:.85,thick:.065,col:0x5a4a38,pitch:.6,  zoom:28},
 {name:'Auto Shotgun',kind:'shotgun',    dmg:11, rate:.26, auto:true, mag:8,  reload:2.1,spread:.085,pellets:8,kick:.1,  len:.66,thick:.09, col:0x26282b,pitch:.55, zoom:60},
 {name:'Sniper Rifle',kind:'sniper',    dmg:160,rate:1.1, auto:false,mag:5,  reload:2.0,spread:0,   pellets:1,kick:.16, len:1.0,thick:.06, col:0x3e4a36,pitch:.4,  zoom:18},
 {name:'Machine Gun',kind:'lmg',     dmg:24, rate:.06, auto:true, mag:100,reload:2.6,spread:.035,pellets:1,kick:.025,len:.85,thick:.1,  col:0x35383c,pitch:.8,  zoom:50},
 {name:'Flamethrower',kind:'flame',    dmg:8,  rate:.05, auto:true, mag:150,reload:2.6,spread:.07, pellets:1,kick:.004,len:.7, thick:.09, col:0x8a3a22,pitch:1,   zoom:60,flame:true,range:12},
 {name:'Grenade Launcher',kind:'launcher',dmg:150,rate:.7,  auto:false,mag:6,  reload:2.4,spread:0,   pellets:1,kick:.12, len:.6, thick:.13, col:0x4a4f3a,pitch:.45, zoom:55,rocket:true,grav:14,speed:28},
 {name:'Plasma Rifle',kind:'rail',     dmg:32, rate:.13, auto:true, mag:40, reload:2.0,spread:.012,pellets:1,kick:.02, len:.78,thick:.085,col:0x3a2a66,pitch:1.7, zoom:40,tracer:0xb48cff},
 {name:'Minigun',kind:'minigun',         dmg:17, rate:.035,auto:true, mag:200,reload:3.0,spread:.045,pellets:1,kick:.012,len:.9, thick:.14, col:0x4a4d52,pitch:1.1, zoom:55},
 {name:'Rocket Launcher',kind:'launcher', dmg:170,rate:1.0, auto:false,mag:1,  reload:1.5,spread:0,   pellets:1,kick:.2,  len:.95,thick:.15, col:0x4d5a3a,pitch:.3,  zoom:50,rocket:true},
 {name:'Railgun',kind:'rail',         dmg:220,rate:1.3, auto:false,mag:3,  reload:2.2,spread:0,   pellets:1,kick:.18, len:.95,thick:.09, col:0x1f4f66,pitch:.25, zoom:24,pierce:true},
 {name:'Golden Pistol',kind:'pistol',   dmg:100,rate:.34, auto:false,mag:5,  reload:2.0,spread:.004,pellets:1,kick:.06, len:.28,thick:.06, col:0xd9a520,pitch:1.1, zoom:50,gold:true}
];
// damage drops between the two distances, down to the last number as a share of full damage
const FALLOFF={pistol:[18,45,.45],revolver:[25,60,.5],smg:[14,38,.4],shotgun:[7,22,.15],rifle:[30,75,.6],lmg:[30,70,.55],minigun:[20,55,.45]};
function falloff(g,d){const R=FALLOFF[g.kind];if(!R||g.tracer)return 1;const t=Math.max(0,Math.min(1,(d-R[0])/(R[1]-R[0])));return 1-t*(1-R[2]);}

/* how fast you move with each kind of gun, and the label on the weapon screen */
const CLASSES={pistol:['Sidearm',1.08],revolver:['Sidearm',1.05],smg:['Submachine gun',1.05],shotgun:['Shotgun',1],rifle:['Rifle',.97],sniper:['Sniper',.92],
  lmg:['Heavy',.86],minigun:['Heavy',.78],flame:['Special',.9],launcher:['Explosive',.86],rail:['Energy',.92]};
for(const g of GUNS){g.cls=CLASSES[g.kind][0];g.mob=CLASSES[g.kind][1];}
let loadout=8;   // the weapon you chose
try{const i=parseInt(localStorage.getItem('gf-gun'),10);if(i>=0&&i<GUNS.length)loadout=i;}catch(e){}
