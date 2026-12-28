import assert from 'node:assert/strict';
import fs from 'node:fs';
import {initialGame,applyAction,stepClock,parseArenaCSV,EXPLORE_MS} from './arena-core.mjs';
import {RULES,monsterCounts,activeMonsters} from './arena-encounters.mjs';
let n=0;const ok=(c,m)=>{assert.ok(c,m);n++};
const t=100000,deck=parseArenaCSV(fs.readFileSync(new URL('./arena-sample.csv',import.meta.url),'utf8'));
const members=Object.fromEntries(Array.from({length:20},(_,i)=>['u'+i,{name:String(i).padStart(4,'0')+'test',joined:i}]));
const mk=(opts={})=>initialGame(members,t,{worldVersion:2,expansion:true,encounters:true,monsterInterval:60000,...opts});
const positions=(at)=>Object.fromEntries(Object.keys(members).map((id,i)=>[id,{x:(i%5)*4-10,y:0,z:Math.floor(i/5)*4-5,at}]));
let g=mk();ok(EXPLORE_MS===60000&&g.exploreMs===60000,'default exploration 60');ok(g.end===t+600000,'default 10 minutes');ok(g.batchSize===5,'default five questions');ok(g.encounter.blueCount===1&&g.encounter.redCount===1,'1 blue 1 red default');
for(let m=3;m<=30;m++){const a=mk({minutes:m});ok(a.end===t+m*60000,'teacher minute '+m)}
for(const b of [3,4,5,6,7]){let a=mk({batchSize:b,manualReturn:true}),s={};stepClock(a,s,deck,t+60000);for(let i=1;i<=b;i++){const q=s.u0;ok(q.step===i&&q.total===b,'batch '+b+' step '+i);const time=q.start+1,answer=deck[q.index].answer||deck[q.index].accepted[0];applyAction(a,s,deck,'u0',{op:'answer',seq:a.players.u0.ack+1,id:q.id,answer,at:time},null,time);applyAction(a,s,deck,'u0',{op:'next',seq:a.players.u0.ack+1,id:q.id,at:time+1},null,time+1)}ok(!s.u0,'batch ends '+b)}
g=mk({exploreMs:90000});let s={};stepClock(g,s,deck,t,positions(t));ok(Object.values(g.encounter.items).filter(i=>i.kind==='ball').length===10,'10 balls for two monsters');
stepClock(g,s,deck,t+60000,positions(t+60000));let ms=activeMonsters(g);ok(ms.length===2&&ms.filter(x=>x.color==='blue').length===1&&ms.filter(x=>x.color==='red').length===1,'two-color wave');
ok(Math.hypot(ms[0].x-ms[1].x,ms[0].z-ms[1].z)>=6,'different spawn locations');ok(ms.every(m=>m.hp===3&&m.until===t+75000),'15 seconds each');ok(RULES.redSpeed>RULES.monsterSpeed,'red faster');
const pos=positions(t+60300);g.players.u0.coins=20;for(const m of ms){m.x=pos.u0.x;m.z=pos.u0.z}
stepClock(g,s,deck,t+60300,pos);ok(g.players.u0.coins===15&&g.encounter.caught.u0,'two ghosts cannot double-penalize one student');stepClock(g,s,deck,t+60600,positions(t+60600));ok(g.players.u0.coins===15,'still only one loss per wave');
let blue=ms.find(m=>m.color==='blue'),red=ms.find(m=>m.color==='red');g.players.u1.power={balls:3};for(let i=0;i<3;i++){const at=t+61000+i*700,pp={x:red.x+2,y:0,z:red.z,at};applyAction(g,s,deck,'u1',{op:'pick',id:'power:throw:'+red.id,seq:g.players.u1.ack+1,px:pp.x,py:pp.y,pz:pp.z,at},pp,at,Math.random,{u1:pp})}
ok(red.hp===0&&blue.hp===3&&g.players.u1.coins===15,'target-specific throws; remaining ghost continues');
stepClock(g,s,deck,t+75000,positions(t+75000));ok(!activeMonsters(g).length,'all monsters expire');
for(const [b,r] of [[0,0],[0,3],[3,0],[2,2],[1,3],[3,1]]){const a=mk({blueCount:b,redCount:r,exploreMs:90000});stepClock(a,{},deck,t+60000,positions(t+60000));const m=activeMonsters(a);ok(m.length===b+r,'configured total '+b+'+'+r);ok(m.filter(x=>x.color==='blue').length===b&&m.filter(x=>x.color==='red').length===r,'configured colors')}
ok(monsterCounts({blueCount:3,redCount:3}).blue+monsterCounts({blueCount:3,redCount:3}).red===4,'host hard cap');g=mk({monsterEnabled:false,blueCount:2,redCount:2});stepClock(g,{},deck,t+60000,positions(t+60000));ok(!activeMonsters(g).length&&!Object.values(g.encounter.items).some(i=>i.kind==='ball'),'teacher disable');
console.log(n+' Arena 3.5 settings and multi-monster assertions passed');
