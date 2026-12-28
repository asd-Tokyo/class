import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {initialGame,worldSolid,worldTerrainSolid,terrainBounds} from './arena-core.mjs';
import {tickEncounters,activeMonsters,RULES} from './arena-encounters.mjs';
const t=100000,make=(members,extra={})=>initialGame(members,t,{minutes:10,exploreMs:300000,worldVersion:2,expansion:true,encounters:true,blueCount:2,redCount:2,...extra});
const members=n=>Object.fromEntries(Array.from({length:n},(_,i)=>['u'+i,{name:'user'+i,joined:i}]));
const rng=seed=>()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2**32);
const wave=(g,p,random,walkable,at=t+90000)=>{tickEncounters(g,{},at,Object.fromEntries(Object.entries(p).map(([k,v])=>[k,{...v,at}])),{random,walkable,monsterWalkable:walkable});return activeMonsters(g)};
const spacing=ms=>Math.min(...ms.flatMap((a,i)=>ms.slice(i+1).map(b=>Math.hypot(a.x-b.x,a.z-b.z))));
assert.equal(RULES.monsterInterval,90000);assert.equal(make(members(1)).encounter.nextMonsterAt,t+90000);
const shapes=new Set(),solo={u0:{x:.5,y:0,z:.5}};let min=Infinity;
for(let seed=1;seed<=50;seed++){
 const g=make(members(1),{blueCount:1,redCount:1}),ms=wave(g,solo,rng(seed),()=>true);
 assert.equal(ms.length,2);assert.ok(ms.every(m=>Math.hypot(m.x-.5,m.z-.5)<=23&&Math.hypot(m.x-.5,m.z-.5)>=8));assert.ok(spacing(ms)>=25);
 assert.ok(ms.every(m=>m.until-m.start===15000));shapes.add(ms.map(m=>m.x+':'+m.z).join('|'));min=Math.min(min,spacing(ms));
}
assert.ok(shapes.size>=45);console.log('50 solo waves, distinct layouts '+shapes.size+'/50; minimum pair separation '+min.toFixed(1)+' blocks');
const walkable=(g,x,z)=>{for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){const a=x+dx,b=z+dz;if(!terrainBounds(a,-1,b,g)||!worldTerrainSolid(g,a,-1,b)||[0,1,2,3].some(y=>worldSolid(g,a,y,b)))return false}return true};
for(const n of [1,15,40]){
 const g=make(members(n));let pos=Object.fromEntries(Object.keys(members(n)).map((id,i)=>[id,{x:(i%8)*6-21.5,y:0,z:Math.floor(i/8)*6-12.5}])),times=[],spaces=[];
 for(let seed=1;seed<=20;seed++){g.encounter.nextMonsterAt=t+90000;const before=performance.now(),ms=wave(g,pos,rng(seed+12345),walkable);times.push(performance.now()-before);assert.equal(ms.length,4);assert.ok(ms.every(m=>walkable(g,Math.floor(m.x),Math.floor(m.z))));assert.ok(ms.every(m=>Math.min(...Object.values(pos).map(p=>Math.hypot(p.x-m.x,p.z-m.z)))<=23));spaces.push(spacing(ms))}
 console.log(JSON.stringify({players:n,waves:20,minSeparation:Math.min(...spaces),meanSeparation:spaces.reduce((a,b)=>a+b,0)/spaces.length,wavesAbove20:spaces.filter(v=>v>=20).length,p95ms:times.sort((a,b)=>a-b)[18],maxMs:Math.max(...times)}))
}
const blocked=make(members(1));assert.equal(wave(blocked,solo,rng(1),()=>false).length,0);assert.equal(blocked.encounter.nextMonsterAt,t+92000);
const disabled=make(members(1),{monsterEnabled:false});assert.equal(wave(disabled,solo,rng(1),()=>true).length,0);
console.log('3.7.9 random placement, 90-second default, terrain, retry and OFF checks pass');
const recurring=make(members(1),{blueCount:1,redCount:1});
const first=wave(recurring,solo,rng(100),()=>true);
const second=wave(recurring,solo,rng(100),()=>true,t+180000);
assert.equal(second.length,2);
assert.ok(second.every(m=>first.every(f=>f.x!==m.x||f.z!==m.z)));
console.log('Same random seed in consecutive waves still avoids previous spawn cells');
