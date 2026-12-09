'use strict';
/* The gun ladder: stats for every weapon. */

/* ---------- weapons ladder ---------- */
const GUNS=[
 {name:'Pistol',kind:'pistol',          dmg:34, rate:.2,  auto:false,mag:12, reload:1.1,spread:.008,pellets:1,kick:.035,len:.26,thick:.06, col:0x3b4148,pitch:1.0, zoom:55},
 {name:'Revolver',kind:'revolver',        dmg:75, rate:.48, auto:false,mag:6,  reload:1.6,spread:.004,pellets:1,kick:.09, len:.34,thick:.07, col:0x8a8f96,pitch:.7,  zoom:50},
 {name:'Machine Pistol',kind:'pistol',  dmg:15, rate:.055,auto:true, mag:20, reload:1.2,spread:.04, pellets:1,kick:.02, len:.28,thick:.065,col:0x2b2f36,pitch:1.4, zoom:55},
 {name:'SMG',kind:'smg',             dmg:19, rate:.07, auto:true, mag:30, reload:1.4,spread:.03, pellets:1,kick:.02, len:.42,thick:.07, col:0x2d3a33,pitch:1.3, zoom:55},
 {name:'Shotgun',kind:'shotgun',         dmg:15, rate:.8,  auto:false,mag:6,  reload:1.9,spread:.07, pellets:9,kick:.14, len:.7, thick:.08, col:0x6b4a2e,pitch:.5,  zoom:60},
 {name:'Burst Rifle',kind:'rifle',     dmg:30, rate:.42, auto:false,mag:30, reload:1.5,spread:.01, pellets:1,kick:.03, len:.68,thick:.07, col:0x3a4450,pitch:1.0, zoom:42,burst:3},
 {name:'Assault Rifle',kind:'rifle',   dmg:28, rate:.1,  auto:true, mag:30, reload:1.6,spread:.016,pellets:1,kick:.03, len:.72,thick:.07, col:0x2a2e33,pitch:.9,  zoom:45},
 {name:'Marksman Rifle',kind:'sniper',  dmg:62, rate:.28, auto:false,mag:10, reload:1.7,spread:.003,pellets:1,kick:.07, len:.85,thick:.065,col:0x5a4a38,pitch:.6,  zoom:28},
 {name:'Auto Shotgun',kind:'shotgun',    dmg:11, rate:.26, auto:true, mag:8,  reload:2.1,spread:.085,pellets:8,kick:.1,  len:.66,thick:.09, col:0x26282b,pitch:.55, zoom:60},
 {name:'Sniper Rifle',kind:'sniper',    dmg:160,rate:1.1, auto:false,mag:5,  reload:2.0,spread:0,   pellets:1,kick:.16, len:1.0,thick:.06, col:0x3e4a36,pitch:.4,  zoom:18},
 {name:'Machine Gun',kind:'lmg',     dmg:24, rate:.06, auto:true, mag:100,reload:2.6,spread:.035,pellets:1,kick:.025,len:.85,thick:.1,  col:0x35383c,pitch:.8,  zoom:50},
 {name:'Grenade Launcher',kind:'launcher',dmg:150,rate:.7,  auto:false,mag:6,  reload:2.4,spread:0,   pellets:1,kick:.12, len:.6, thick:.13, col:0x4a4f3a,pitch:.45, zoom:55,rocket:true,grav:14,speed:28},
 {name:'Minigun',kind:'minigun',         dmg:17, rate:.035,auto:true, mag:200,reload:3.0,spread:.045,pellets:1,kick:.012,len:.9, thick:.14, col:0x4a4d52,pitch:1.1, zoom:55},
 {name:'Rocket Launcher',kind:'launcher', dmg:170,rate:1.0, auto:false,mag:1,  reload:1.5,spread:0,   pellets:1,kick:.2,  len:.95,thick:.15, col:0x4d5a3a,pitch:.3,  zoom:50,rocket:true},
 {name:'Railgun',kind:'rail',         dmg:220,rate:1.3, auto:false,mag:3,  reload:2.2,spread:0,   pellets:1,kick:.18, len:.95,thick:.09, col:0x1f4f66,pitch:.25, zoom:24,pierce:true},
 {name:'Golden Pistol',kind:'pistol',   dmg:100,rate:.3,  auto:false,mag:7,  reload:1.2,spread:.004,pellets:1,kick:.06, len:.28,thick:.06, col:0xd9a520,pitch:1.1, zoom:50,gold:true}
];
