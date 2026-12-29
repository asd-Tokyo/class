import assert from 'node:assert/strict';import fs from 'node:fs';
import {trampolines,trampolineLaunch,stepTrampoline,TRAMPOLINE_RANGE} from './arena-world.mjs';
import {initialGame,applyAction,worldSolid,worldTerrainSolid,parseArenaCSV} from './arena-core.mjs';import {steerFlight} from './arena-flight.mjs';
const map={worldVersion:2},pads=trampolines(map),deck=parseArenaCSV(fs.readFileSync(new URL('./arena-sample.csv',import.meta.url),'utf8'));let n=0;function ok(v,m){assert.ok(v,m);n++}
ok(pads.length===12&&new Set(pads.map(p=>p.x+','+p.z)).size===12,'12 unique pads');
for(const p of pads)ok(worldTerrainSolid(map,Math.floor(p.x),-1,Math.floor(p.z))&&[0,1,2].every(y=>!worldSolid(map,Math.floor(p.x),y,Math.floor(p.z))),'safe pad '+p.id);
function run(f,collision,turn=false){let pos={x:f.x,y:f.y,z:f.z},time=0,turned=false;while(f&&time<8){if(turn&&!turned&&time>.8){f=steerFlight(f,Math.PI/2);turned=true}pos=stepTrampoline(pos,f,.033,collision);f=pos.flight;time+=.033}return {...pos,time}}
for(const direction of [{x:1,z:0},{x:-1,z:0},{x:0,z:1},{x:0,z:-1},{x:1,z:1}]){const f=trampolineLaunch({x:0,y:0,z:0,dx:1,dz:0},1,0,direction);const p=run(f,(x,y,z)=>y<0);ok(p.landed&&Math.abs(Math.hypot(p.x,p.z)-60)<.03&&p.time<3.2,'60 block nominal range');ok(p.x*direction.x+p.z*direction.z>0,'direction');}
const g=initialGame({a:{name:'A',joined:0}},100000,{minutes:10,worldVersion:2,expansion:true}),s={},p=pads[0];const pos={x:p.x,y:0,z:p.z,at:100010};
applyAction(g,s,deck,'a',{op:'pick',id:'pad:'+p.id+':180',seq:1,at:pos.at,px:p.x,py:0,pz:p.z},pos,pos.at,Math.random,{a:{...pos,hx:-1,hz:0,headingAt:pos.at}});ok(g.players.a.launch.vx<0&&Math.abs(g.players.a.launch.vz)<.001,'host actual movement wins');
const g2=initialGame({a:{name:'A',joined:0}},100000,{minutes:10,worldVersion:2,expansion:true});applyAction(g2,{},deck,'a',{op:'pick',id:'pad:'+p.id+':180',seq:1,at:pos.at,px:p.x,py:0,pz:p.z},pos,pos.at,Math.random,{a:{...pos,hx:-1,hz:0,headingAt:99000}});ok(g2.players.a.launch.vz>0&&Math.abs(g2.players.a.launch.vx)<.001,'stationary facing fallback');
const base=trampolineLaunch({x:0,y:0,z:0,dx:1,dz:0},1,0,{x:1,z:0});ok(run(base,(x,y,z)=>y<0||x>12).x<=12,'wall safe');ok(run(base,(x,y,z)=>y<0||x>50).x<=50,'boundary safe');const turned=run(base,(x,y,z)=>y<0,true);ok(turned.landed&&turned.z>10&&turned.x>5,'air steering');
const h=fs.readFileSync(new URL('./arena.html',import.meta.url),'utf8');ok(h.indexOf('id="mapwrap"')<h.indexOf('id="exploreMeter"')&&h.indexOf('id="exploreMeter"')<h.indexOf('id="eventHud"')&&h.indexOf('id="eventHud"')<h.indexOf('id="leader"'),'HUD indicators inside map');ok(h.includes('rgba(8,32,40,.48)')&&h.includes('#mapwrap #exploreMeter'),'semitransparent HUD');
console.log(n+' v3.7.12 pad, heading, landing, HUD checks passed');
