import {performance} from 'node:perf_hooks';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {initialGame,applyAction,stepClock,parseArenaCSV,worldSolid,spawnCoins} from './arena-core.mjs';
const studentCount=Number(process.env.STUDENTS||20),minutes=Number(process.env.MINUTES||10);
const members=Object.fromEntries(Array.from({length:studentCount},(_,i)=>['u'+i,{name:String(i+100).padStart(4,'0')+'test',joined:i}]));
let t=10000;let game=initialGame(members,t,{worldVersion:2,expansion:true,encounters:true,blueCount:2,redCount:2,minutes,batchSize:5,exploreMs:60000,sabotage:true});
const sessions={},deck=parseArenaCSV(fs.readFileSync(new URL('./arena-sample.csv',import.meta.url),'utf8'));
const ms=[],count=Object.keys(members).length;let claims=0,answers=0;
for(let frame=0;frame<minutes*60000/150;frame++){
 t+=150;const start=performance.now(),next=JSON.parse(JSON.stringify(game)),q=JSON.parse(JSON.stringify(sessions));
 // simultaneous virtual students' valid responses and coin pickup attempts.
 for(const [uid,p] of Object.entries(next.players)){
  const session=q[uid];let request=null,pos=null;
  if(session?.phase==='question'){const answer=deck[session.index].type==='choice'?'1':String(deck[session.index].answers?.[0]||'test');request={op:'answer',id:session.id,answer,at:t,seq:p.ack+1};answers++}
  else if(!session&&p.nextAt>t&&frame%4===0&&p.fieldRound<40){const item=Object.entries(next.coins)[0];if(item){const [id,c]=item;pos={x:c.x,y:c.y-.82,z:c.z,at:t};request={op:'pick',id,at:t,seq:p.ack+1,px:pos.x,py:pos.y,pz:pos.z};claims++}}
  if(request)applyAction(next,q,deck,uid,request,pos,t);
 }
 stepClock(next,q,deck,t,Object.fromEntries(Object.keys(next.players).map((id,i)=>[id,{x:(i%5)*2,y:0,z:Math.floor(i/5)*2,at:t}])));game=next;Object.assign(sessions,q);ms.push(performance.now()-start);
}
ms.sort((a,b)=>a-b);assert.equal(Object.keys(game.players).length,count);assert.equal(game.status,'finished');
console.log(JSON.stringify({virtualStudents:count,hostTicks:ms.length,claims,answers,medianMs:ms[Math.floor(ms.length*.5)],p95Ms:ms[Math.floor(ms.length*.95)],maxMs:ms.at(-1),note:'Local simulation: excludes live Firebase and classroom device rendering.'},null,2))
