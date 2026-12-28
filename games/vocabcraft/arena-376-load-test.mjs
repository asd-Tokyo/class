import assert from 'node:assert/strict';
import fs from 'node:fs';import vm from 'node:vm';import {performance} from 'node:perf_hooks';
const root=new URL('./',import.meta.url).pathname;
const {initialGame,stepClock,applyAction,worldSolid,worldTerrainSolid,worldLimits,plotOrigin,blockKey,parseArenaCSV,totalScore}=await import(root+'arena-core.mjs');
const host=fs.readFileSync(root+'arena-host.mjs','utf8'),deck=parseArenaCSV(fs.readFileSync(root+'arena-sample.csv','utf8'));
const ctx=vm.createContext({eq:(a,b)=>JSON.stringify(a)===JSON.stringify(b)});vm.runInContext(host.slice(host.indexOf('function diff('),host.indexOf('async function tick(')),ctx);const diff=ctx.diff;
const rng=(seed)=>()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/2**32;
const collisions=(g,x,y,z)=>{const l=worldLimits(g);if(x<l.min+.3||x>l.max+.7||z<l.min+.3||z>l.max+.7)return true;for(let i=Math.floor(x-.28);i<=Math.floor(x+.28);i++)for(let j=Math.floor(y+.002);j<=Math.floor(y+1.70-.002);j++)for(let k=Math.floor(z-.28);k<=Math.floor(z+.28);k++)if(worldSolid(g,i,j,k))return true;return false};
async function run(count,minutes=5){
 let t=10000,random=rng(777),mem=Object.fromEntries(Array.from({length:count},(_,i)=>['u'+i,{name:String(100+i).padStart(4,'0')+'test',joined:i}])),g=initialGame(mem,t,{worldVersion:2,expansion:true,encounters:true,blueCount:2,redCount:2,minutes,batchSize:5,exploreMs:60000,sabotage:true}),s={},positions={},internal={},ms=[],networkBytes=0,claims=0,accepted=0,answers=0,placements=0,caught=0,duplicates=0,invalid=0,maxAge=0,missed=0,wrong=0,timeouts=0,choiceAnswers=0,textAnswers=0,disconnects=0,rejoins=0,duels=0,claimCollisions=0,ackErrors=0;
 for(const [uid,p] of Object.entries(g.players)){const o=plotOrigin(p.plot);internal[uid]={x:o.x+2,y:0,z:o.z+5.35,heading:random()*Math.PI*2,next:t+(p.plot*400/count),lastWarp:null};positions[uid]={x:o.x+2,y:0,z:o.z+5.35,at:t}}
 const before=performance.now();
 for(let frame=0;frame<=minutes*60000/150;frame++){
  t+=150;const start=performance.now(),next=JSON.parse(JSON.stringify(g)),q=JSON.parse(JSON.stringify(s));
  // Each virtual avatar publishes actual staggered position every 400ms, even stationary.
  for(const [uid,p] of Object.entries(next.players)){
   const iv=internal[uid],cur=positions[uid],session=q[uid];const dropping=p.plot%5===0&&frame>=420&&frame<510;if(dropping){if(frame===420)disconnects++;delete positions[uid];continue}if(frame===510&&p.plot%5===0){rejoins++;positions[uid]={x:iv.x,y:iv.y,z:iv.z,at:t};iv.next=t}if(session?.timedOut&&session.phase==='feedback'&&iv.lastTimeout!==session.id){iv.lastTimeout=session.id;timeouts++}if(p.warp&&p.warp.seq!==iv.lastWarp){Object.assign(iv,{x:p.warp.x,y:p.warp.y,z:p.warp.z,lastWarp:p.warp.seq});caught++}
   if(t>=iv.next){iv.next+=400;
    if(!session&&p.nextAt>t&&!(p.effects?.freeze>t)){
     if(frame%30===0)iv.heading+=(random()-.5)*2;
     let x=iv.x+Math.cos(iv.heading)*1.6,z=iv.z+Math.sin(iv.heading)*1.6;
     if(iv.y>0)iv.y=Math.max(0,iv.y-1.2);
     if(!collisions(next,x,iv.y,z)&&worldTerrainSolid(next,Math.floor(x),-1,Math.floor(z))){iv.x=x;iv.z=z}else iv.heading+=Math.PI*.7;
    }
    positions[uid]={x:iv.x,y:iv.y,z:iv.z,hx:Math.cos(iv.heading),hz:Math.sin(iv.heading),at:t}
   }
   maxAge=Math.max(maxAge,t-positions[uid].at);
   let request=null,loc=positions[uid];
   if(session?.phase==='question'&&(p.plot+session.step+session.batch)%7!==0&&t>=session.start+1000+(p.plot%7)*440){const question=deck[session.index],bad=(p.plot+session.step)%5===0;request={op:'answer',id:session.id,answer:bad?(question.type==='choice'?String(Number(question.answer)%4+1):'incorrect'):question.type==='choice'?question.answer:question.accepted[0]};answers++;if(bad)wrong++;if(question.type==='choice')choiceAnswers++;else textAnswers++}
   else if(!session&&p.nextAt>t&&p.fieldRound<20){
    const coin=Object.entries(next.coins).find(([_,c])=>Math.hypot(c.x-loc.x,c.z-loc.z)<.80&&Math.abs(loc.y+.82-c.y)<.56);
    if(coin){request={op:'pick',id:coin[0]};claims++}
    else if(p.coins>3&&random()<.003){const o=plotOrigin(p.plot),x=o.x+Math.floor(random()*4),z=o.z+Math.floor(random()*4);if(Math.hypot(loc.x-x-.5,loc.z-z-.5)<4&&!worldSolid(next,x,0,z)){request={op:'place',x,y:0,z,type:'wood'};placements++}}
   }
   if(request){let before=Object.keys(next.coins).length,ack=p.ack;applyAction(next,q,deck,uid,{...request,at:t,seq:p.ack+1,px:loc.x,py:loc.y,pz:loc.z},{...loc,at:t},t,random,{...positions,[uid]:{...loc,at:t}});if(p.ack!==ack+1)ackErrors++;if(request.op==='pick'&&(Object.keys(next.coins).length!==before||next.generation!==g.generation))accepted++;if(frame%41===0){const coins=p.coins;applyAction(next,q,deck,uid,{...request,at:t,seq:ack+1,px:loc.x,py:loc.y,pz:loc.z},{...loc,at:t},t,random,positions);if(p.coins!==coins||p.ack!==ack+1)ackErrors++}}
  }
  // First minute: two simultaneous learners claim the same coin; only one wins.
  if(frame===20){const [id,c]=Object.entries(next.coins)[0];const p={x:c.x,y:c.y-.82,z:c.z,at:t};let rewarded=0;for(const uid of ['u1','u2']){const a=next.players[uid],before=a.picked;applyAction(next,q,deck,uid,{op:'pick',id,at:t,seq:a.ack+1,px:p.x,py:p.y,pz:p.z},p,t,random,positions);rewarded+=a.picked-before}if(rewarded!==1)ackErrors++;claimCollisions++}
  if(frame===30){const pa={x:0,y:0,z:0,at:t},pb={x:1,y:0,z:0,at:t};positions.u1=pa;positions.u2=pb;const a=next.players.u1,b=next.players.u2;applyAction(next,q,deck,'u1',{op:'pick',id:'duel:invite:u2',at:t,seq:a.ack+1,px:0,py:0,pz:0},pa,t,random,positions);const d=Object.values(next.encounter.duels).find(v=>v.a==='u1');if(d){applyAction(next,q,deck,'u2',{op:'pick',id:'duel:accept:'+d.id,at:t,seq:b.ack+1,px:1,py:0,pz:0},pb,t,random,positions);if(d.phase==='active')duels++}}
  stepClock(next,q,deck,t,positions);const updates=diff(g,next,s,q);networkBytes+=Buffer.byteLength(JSON.stringify(updates));g=next;s=q;ms.push(performance.now()-start);
  if(Object.keys(g.players).length!==count||Object.values(g.players).some(p=>!Number.isFinite(p.coins)||p.coins<0||!Number.isFinite(totalScore(p))))invalid++;
  if(new Set(Object.values(g.coins).map(c=>c.x+','+c.z)).size!==Object.keys(g.coins).length)duplicates++;if(Object.values(positions).some(v=>t-v.at>30000))missed++;
 }
 ms.sort((a,b)=>a-b);console.log(JSON.stringify({players:count,virtualMinutes:minutes,ticks:ms.length,actualWallSeconds:(performance.now()-before)/1000,medianMs:ms[Math.floor(ms.length*.5)],p95Ms:ms[Math.floor(ms.length*.95)],p99Ms:ms[Math.floor(ms.length*.99)],maxMs:ms.at(-1),ticksOver150:ms.filter(t=>t>150).length,positionMaxAge:maxAge,invalid,duplicateCoinPositions:duplicates,stalePlayerFrames:missed,answers,choiceAnswers,textAnswers,wrong,timeouts,disconnects,rejoins,duels,claimCollisions,ackErrors,claims,accepted,placements,caught,hostDiffPayloadMB:networkBytes/1e6,status:g.status}));assert.equal(g.status,'finished');assert.equal(invalid+duplicates+ackErrors,0);assert.equal(disconnects,rejoins);assert.ok(duels&&claimCollisions&&choiceAnswers&&textAnswers&&wrong&&timeouts);const rows=Object.entries(g.players).map(([uid,p])=>[uid,p.name,p.correct,p.attempts,p.coins,totalScore(p)]);assert.equal(rows.length,count);assert.ok(rows.every(r=>r[2]<=r[3]&&r[4]>=0));
}
await run(15);await run(40);
