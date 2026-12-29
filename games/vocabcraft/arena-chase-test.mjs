import assert from 'node:assert/strict';
import {initialGame} from './arena-core.mjs';
import {RULES,activeMonsters,tickEncounters,headingOf,turnToward} from './arena-encounters.mjs';
const t=100000;let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++};
const make=(more={},members={a:{name:'0001ren',joined:0}})=>initialGame(members,t,{minutes:10,exploreMs:90000,batchSize:5,worldVersion:2,encounters:true,monsterInterval:60000,blueCount:1,redCount:1,...more}),ctx={walkable:()=>true,monsterWalkable:()=>true,safe:(x,z)=>({x,y:6,z})};
let g=make(),s={};const pp=(at,x=0,z=0,hx=1,hz=0)=>({a:{x,y:0,z,at,hx,hz}});
ok(RULES.monsterScale===2,'monster double render size');
let h=headingOf(g,'a',{hx:3,hz:4});ok(Math.abs(h.x-.6)<1e-10&&Math.abs(h.z-.8)<1e-10,'normalize walking heading');
h=headingOf(g,'a',{});ok(h.x===1&&h.z===0,'fallback spawn facing');
tickEncounters(g,s,t+60000,pp(t+60000),ctx);
let ms=activeMonsters(g);
ok(ms.length===2&&Math.hypot(ms[0].x-ms[1].x,ms[0].z-ms[1].z)>=25,'ghosts spawn in different directions in clear terrain');
ok(ms.every(m=>Math.hypot(m.x,m.z)>=10),'not instantaneous spawn/capture');
const m=ms[0],startAngle=m.heading;
// Isolate the studied monster after verifying the two-monster spawn.
// Otherwise the second monster may catch the test player and invalidate the escape premise.
g.encounter.monsters={[m.id]:m};
tickEncounters(g,s,t+60300,pp(t+60300,m.x+10,m.z+5,0,1),ctx);
ok(Math.abs(Math.atan2(Math.sin(m.heading-startAngle),Math.cos(m.heading-startAngle)))<=RULES.turnRate*.3+.01,'finite turn rate; no instant snap');
ok(Math.abs(turnToward(0,Math.PI,.2))<=.2000001,'finite reversal');
m.target="a";m.targetUntil=t+65000;m.restUntil=0;
const oldx=m.x,oldz=m.z,farX=m.x+35,farZ=m.z;
tickEncounters(g,s,t+60600,pp(t+60600,farX,farZ,1,0),ctx);
ok(m.target===''&&m.restUntil>t+60600,'fast escape breaks target lock');
ok(Math.hypot(m.x-oldx,m.z-oldz)>.1,'wander instead of stopping');
tickEncounters(g,s,t+60900,pp(t+60900,farX,farZ,1,0),ctx);
ok(m.target==='','brief roam');
const members={a:{name:'0001ren',joined:0},b:{name:'0002kai',joined:1},c:{name:'0003mai',joined:2}};
g=make({redCount:0},members);
tickEncounters(g,s,t+60000,{...pp(t+60000),b:{x:12,z:0,y:0,at:t+60000},c:{x:40,z:0,y:0,at:t+60000}},ctx);
const q=activeMonsters(g)[0];Object.assign(q,{x:0,z:0,heading:0,target:'',nearSince:0,restUntil:0});
const run=(at)=>tickEncounters(g,s,at,{a:{x:q.x+4,z:q.z,y:0,at,hx:1,hz:0},b:{x:q.x+6,z:q.z+1,y:0,at,hx:1,hz:0},c:{x:q.x+30,z:q.z,y:0,at,hx:1,hz:0}},ctx);
run(t+60250);ok(q.target==='a'&&q.nearSince===t+60250,'nearby player chosen and timer starts');
for(let i=1;i<12;i++){run(t+60250+i*250);ok(q.target==='a','first player retained under 3 seconds '+i)}
run(t+63250);ok(q.target==='b'&&q.lastTarget==='a','switch to next nearby after three seconds');
run(t+63500);ok(q.target==='b','no immediate retarget of first player');
g=make({redCount:0});tickEncounters(g,s,t+60000,pp(t+60000),ctx);const solo=activeMonsters(g)[0];Object.assign(solo,{x:0,z:0,heading:0,target:'',nearSince:0,restUntil:0});
for(let i=1;i<=13;i++){const at=t+60000+i*250;tickEncounters(g,s,at,pp(at,solo.x+4,solo.z),ctx)}
ok(solo.target===''&&solo.lastTarget==='a','solo pursuit ends and roams');
const before={x:solo.x,z:solo.z};for(let i=14;i<=19;i++){const at=t+60000+i*250;tickEncounters(g,s,at,pp(at,solo.x+4,solo.z),ctx)}
ok(Math.hypot(solo.x-before.x,solo.z-before.z)>1&&solo.target==='','solo roaming moves and avoids immediate reacquisition');
const at=t+65000;const blockCtx={...ctx,monsterWalkable:()=>false};const blocked={x:solo.x,z:solo.z,heading:solo.heading};tickEncounters(g,s,at,pp(at,solo.x+4,solo.z),blockCtx);ok(solo.x===blocked.x&&solo.z===blocked.z,'does not pass through a wall');ok(Math.abs(Math.atan2(Math.sin(solo.heading-blocked.heading),Math.cos(solo.heading-blocked.heading)))<=RULES.turnRate*.25+.001,'obstacle turns finite');
console.log(checks+' chase, heading, roaming and target switching assertions passed')
