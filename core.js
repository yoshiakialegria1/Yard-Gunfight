'use strict';
/* Shared helpers and player state. Loaded first. */

const $=id=>document.getElementById(id);
if(!window.THREE){$('homemsg').textContent='The 3D library did not load. Check your connection and reload the page.';}

/* ---------- state ---------- */
const player={pos:new THREE.Vector3(0,0,0),vy:0,yaw:0,pitch:0,hp:100,lastHurt:-99,level:0,ammo:12,reloading:0,cool:0,deaths:0,kills:0};
Object.assign(player,{eyeH:1.65,crouch:false,jumps:0,slideT:0,slideCd:0,sdx:0,sdz:0,dashT:0,dashCd:0,ddx:0,ddz:0,burstLeft:0,burstT:0});
Object.assign(player,{vx:0,vz:0,onGround:true,lean:0,noiseT:-9,recoil:0,recoilYaw:0,bloom:0,sprinting:false,knife:false});
let state='menu', fallback=false, hadLock=false, time=0, startTime=0, respawnAt=0;
const keys={};let trigger=false,triggerFresh=false,zooming=false;
const joy={x:0,y:0};let touchUI=false;   // on-screen stick and touch mode (see touch.js)
const reduced=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
