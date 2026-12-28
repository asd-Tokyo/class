import assert from 'node:assert/strict';
import fs from 'node:fs';
import {initialGame,stepClock,worldSolid,worldTerrainSolid,worldLimits,trampolineCell,parseArenaCSV,applyAction} from './arena-core.mjs';
import {activeMonsters,RULES} from './arena-encounters.mjs';
import {chooseKnockback,knockbackPoint,smoothPeers,flightActive} from './arena-motion.mjs';
const now=100000,deck=parseArenaCSV(fs.readFileSync(new URL('./arena-sample.csv',import.meta.url),'utf8'));
const make=(extra={})=>initialGame({a:{name:'0001ren',joined:0}},now,{minutes:10,exploreMs:300000,expansion:true,worldVersion:2,encounters:true,blueCount:1,redCount:0,...extra});
for(const ms of [45000,60000,90000,120000,150000]){
 const g=make({monsterInterval:ms}),s={},pos=t=>({a:{x:0.5,y:0,z:.5,at:t}});
 assert.equal(g.encounter.nextMonsterAt,now+ms);
 stepClock(g,s,deck,now+ms-1,pos(now+ms-1));assert.equal(activeMonsters(g).length,0);
 stepClock(g,s,deck,now+ms,pos(now+ms));assert.equal(activeMonsters(g).length,1);assert.equal(activeMonsters(g)[0].until,now+ms+15000);
 assert.equal(g.encounter.nextMonsterAt,now+ms*2);
}
assert.equal(make().encounter.monsterInterval,90000);
const g=make({monsterInterval:60000}),p={x:.5,y:0,z:.5},m={x:-.5,z:.5};
for(const from of [p,{x:77.5,y:0,z:0.5},{x:-75.5,y:0,z:-75.5},{x:30.5,y:0,z:-2.5}]){
 const w=chooseKnockback(g,from,m,worldSolid,worldTerrainSolid,worldLimits,trampolineCell);
 assert.ok(w);assert.ok(Math.abs(Math.hypot(w.x-from.x,w.z-from.z)-50)<1e-6);assert.ok(worldTerrainSolid(g,Math.floor(w.x),-1,Math.floor(w.z)));assert.equal(w.y,0);
 let last=knockbackPoint(w,0);for(let i=1;i<=400;i++){const q=knockbackPoint(w,i/400);assert.ok(Math.hypot(q.x-last.x,q.y-last.y,q.z-last.z)<.5);for(let a=Math.floor(q.x-.28);a<=Math.floor(q.x+.28);a++)for(let b=Math.floor(q.y+.002);b<=Math.floor(q.y+1.698);b++)for(let c=Math.floor(q.z-.28);c<=Math.floor(q.z+.28);c++)assert.ok(!worldSolid(g,a,b,c));last=q;}
}
const s={},pos=t=>({a:{...p,at:t}});stepClock(g,s,deck,now+60000,pos(now+60000));const ghost=activeMonsters(g)[0];Object.assign(ghost,{x:p.x,z:p.z});g.players.a.coins=20;stepClock(g,s,deck,now+60300,pos(now+60300));const w=g.players.a.warp;assert.ok(w.flight&&flightActive(g.players.a,now+60400));assert.equal(g.players.a.coins,15);
applyAction(g,s,deck,'a',{op:'pick',id:'free',seq:1,at:now+60400,px:p.x,py:p.y,pz:p.z},pos(now+60400).a,now+60400);assert.match(g.players.a.feedback,/吹き飛ば/);
stepClock(g,s,deck,now+60700,pos(now+60700));assert.equal(g.players.a.coins,15);
for(const count of [15,40]){const c=new Map();let last=0;for(let i=0;i<600;i++){const t=i/60,raw=Array.from({length:count},(_,k)=>({id:String(k),x:Math.floor(t/.4)*.4*4,y:0,z:k}));const v=smoothPeers(raw,c,t);assert.equal(v.length,count);assert.ok(v[0].x>=last&&v[0].x<=raw[0].x+1e-8);if(i>0)assert.ok(v[0].x-last<.3);last=v[0].x;}assert.equal(c.size,count);smoothPeers([],c,10);assert.equal(c.size,0);}
console.log('3.7.8: 5 intervals; four 50-block terrain-aware trajectories; catch action lock; 15/40 peer interpolation invariants pass');
// Exercise the actual local browser movement function with its collision
// implementation and a prepared trajectory at multiple animation frame rates.
const {default:vm}=await import('node:vm');
const html=fs.readFileSync(new URL('./arena.html',import.meta.url),'utf8');
const movementSource=html.slice(html.indexOf('function movement(dt)'),html.indexOf('function mouse(dx,dy)'));
for(const dt of [.016,.033,.05]){
 const w=chooseKnockback(g,p,m,worldSolid,worldTerrainSolid,worldLimits,trampolineCell);
 const state={started:true,finished:false,...p,knockback:{...w,ms:3000,elapsed:0}};
 const c=vm.createContext({state,net:{game:g,world:g.players,uid:'a',shopClosing:false},knockbackPoint,worldTerrainSolid,collide:(x,y,z)=>{for(let a=Math.floor(x-.28);a<=Math.floor(x+.28);a++)for(let b=Math.floor(y+.002);b<=Math.floor(y+1.698);b++)for(let c=Math.floor(z-.28);c<=Math.floor(z+.28);c++)if(worldSolid(g,a,b,c))return true;return false;},toast(){},recoverFall(){throw Error('unplanned fall')},clearInputs(){}});
 vm.runInContext(movementSource,c);let elapsed=0;while(state.knockback&&elapsed<4){vm.runInContext('movement('+dt+')',c);elapsed+=dt}
 assert.ok(!state.knockback&&state.grounded);assert.ok(Math.abs(Math.hypot(state.x-p.x,state.z-p.z)-50)<1e-6);assert.ok(elapsed>=2.999&&elapsed<=3+dt+.001);
}
console.log('Actual arena.html movement handler: full three-second 50-block flight at 16/33/50 ms frames');
