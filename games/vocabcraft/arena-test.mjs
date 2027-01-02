import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {parseArenaCSV,initialGame,spawnCoins,COIN_VALUE,platforms,stepClock,applyAction,reward,buildBonus,totalScore,stickVector,beginQuestion,blockKey,sortedPlayers,plotOrigin,terrainBounds,terrainSolid,safeRespawn,positionOk,FALL_LIMIT} from './arena-core.mjs';
let tests=0;const ok=(c,m)=>{assert.ok(c,m);tests++};
const csv=fs.readFileSync(new URL('./arena-sample.csv',import.meta.url),'utf8'),deck=parseArenaCSV(csv);
ok(deck.length===15,'15 questions');ok(deck[0].seconds===10&&deck[1].seconds===20&&deck[2].seconds===30,'three durations');
assert.throws(()=>parseArenaCSV(csv.replace(',10\n',',15\n')),/time_seconds/);tests++;
assert.throws(()=>parseArenaCSV(csv.replace('time_seconds','seconds')),/time_seconds/);tests++;
let t=100000,game=initialGame({a:{name:'Alice',joined:t},b:{name:'Bob',joined:t+1}},t,{minutes:7,batchSize:3,exploreMs:45000}),S={};
ok(Object.keys(game.coins).length===100,'100 coins');let counts=Object.values(game.coins).reduce((a,c)=>(a[c.kind]=(a[c.kind]||0)+1,a),{});ok(counts.gold===20&&counts.silver===30&&counts.copper===50,'coin distribution');
ok(Object.values(game.coins).filter(c=>c.y>1).length>=20,'on top of platforms');ok(new Set(Object.values(game.coins).map(c=>c.x+','+c.z)).size===100,'unique positions');
let [id,c]=Object.entries(game.coins).find(([id,c])=>c.y<1);const act=(uid,op,fields,pos,at=t)=>applyAction(game,S,deck,uid,{op,seq:game.players[uid].ack+1,at,px:pos.x,py:pos.y,pz:pos.z,...fields},{...pos,at},at);
let p={x:c.x,y:0,z:c.z};act('a','pick',{id},p);ok(game.players.a.coins===COIN_VALUE[c.kind]&&Object.keys(game.coins).length===99,'pick shared coin');act('b','pick',{id},p);ok(game.players.b.coins===0,'double pick rejected');
let [pid,pc]=Object.entries(game.coins).find(([id,c])=>c.y>1);
act('b','pick',{id:pid},{x:pc.x,y:0,z:pc.z},t+500);ok(game.coins[pid],'platform coin needs jump');act('b','pick',{id:pid},{x:pc.x,y:1,z:pc.z},t+1000);ok(!game.coins[pid],'jump collects');
let [lastId,last]=Object.entries(game.coins).find(([id,c])=>c.y<1);game.coins={[lastId]:last};act('a','pick',{id:lastId},{x:last.x,y:0,z:last.z},t+2000);ok(game.generation===1&&Object.keys(game.coins).length===100,'respawn 100');act('b','pick',{id:lastId},{x:last.x,y:0,z:last.z},t+2100);ok(game.generation===1,'stale generation cannot claim');
const plot=plotOrigin(0),b={x:plot.x,y:0,z:plot.z,owner:'a',type:'wood'};game.blocks[blockKey(b.x,b.y,b.z)]=b;game.players.a.built=1;let pp={x:b.x+2,y:0,z:b.z+3};
game.players.b.coins=19;act('b','remove',{x:b.x,y:b.y,z:b.z},pp,t+3000);ok(game.blocks[blockKey(b.x,b.y,b.z)]&&game.players.b.coins===19,'cannot remove without 20');
game.players.b.coins=25;act('b','remove',{x:b.x,y:b.y,z:b.z},pp,t+3100);ok(!game.blocks[blockKey(b.x,b.y,b.z)]&&game.players.b.coins===5&&game.players.a.built===0,'remove exactly 20');act('a','remove',{x:b.x,y:b.y,z:b.z},pp,t+3200);ok(game.players.a.built===0,'double remove rejected');
game.players.a.coins=5;game.coins=spawnCoins(3);for(const [k,c] of Object.entries(game.coins))if(Math.floor(c.x)===b.x&&Math.floor(c.z)===b.z)delete game.coins[k];
act('a','place',{x:b.x,y:0,z:b.z,type:'wood'},pp,t+4000);ok(game.blocks[blockKey(b.x,0,b.z)]&&game.players.a.coins===4,'place own');
act('a','place',{x:b.x,y:1,z:b.z,type:'stone'},pp,t+4100);ok(game.blocks[blockKey(b.x,1,b.z)]&&game.players.a.coins===2,'adjacent build');
act('b','place',{x:b.x,y:2,z:b.z,type:'wood'},pp,t+4200);ok(!game.blocks[blockKey(b.x,2,b.z)],'foreign plot blocked');
stepClock(game,S,deck,t+44999);ok(!S.a&&!S.b,'45 second explore');
stepClock(game,S,deck,t+45000);ok(S.a.step===1&&S.b.step===1&&S.a.deadline-S.a.start===10000,'batch begins');
let first=S.a,at=t+46000;a: {act('a','answer',{id:first.id,answer:'2'},p,at);ok(S.a.phase==='feedback'&&S.a.ok&&S.a.reward===34,'correct early reward');ok(S.b.phase==='question','individual advance');ok(S.a.advanceAt===at+650,'fast feedback');}
stepClock(game,S,deck,at+4000);ok(S.a.step===2&&S.a.deadline-S.a.start===20000&&S.b.step===1,'next immediately without waiting first deadline');
act('a','answer',{id:S.a.id,answer:'wrong'},p,at+4200);ok(S.a.phase==='feedback'&&!S.a.ok&&S.a.correctText==='go','written wrong shows correct');
stepClock(game,S,deck,at+8200);ok(S.a.step===3&&S.a.deadline-S.a.start===30000,'third duration');
act('a','answer',{id:S.a.id,answer:'3'},p,at+8500);ok(S.a.ok,'choice correct');
stepClock(game,S,deck,at+12500);ok(!S.a&&game.players.a.nextAt===at+8500+650+45000,'return to exploration after 3');
ok(reward(0,10000,0)===35&&reward(0,10000,9999)===30&&reward(0,10000,2000)>reward(0,10000,8000),'monotonic speed reward');
for(let n of [4,5]){let g=initialGame({a:{name:'a',joined:0}},0,{minutes:7,batchSize:n,exploreMs:45000}),ss={};stepClock(g,ss,deck,45000);for(let step=1;step<=n;step++){let q=ss.a;ok(q.step===step,'batch '+n+' step '+step);applyAction(g,ss,deck,'a',{op:'answer',seq:g.players.a.ack+1,id:q.id,answer:'x',at:q.start+1},null,q.start+1);stepClock(g,ss,deck,q.start+4001)}ok(!ss.a,'batch '+n+' finished')}
let g=initialGame({a:{name:'a',joined:0}},0,{minutes:7,batchSize:3,exploreMs:45000}),ss={};stepClock(g,ss,deck,45000);stepClock(g,ss,deck,55301);ok(ss.a.phase==='feedback'&&ss.a.timedOut&&ss.a.correctText==='played','timeout shows answer');stepClock(g,ss,deck,g.end+1);ok(g.status==='finished'&&!ss.a,'end clears session');
// New configurable exploration and manual world-return behavior.
for (const duration of [15000,30000,45000,60000,90000]){
 let g=initialGame({a:{name:'a',joined:0}},0,{minutes:7,batchSize:3,exploreMs:duration}),ss={};
 ok(g.players.a.nextAt===duration,'exploration setting');stepClock(g,ss,deck,duration-1);ok(!ss.a,'no early quiz');stepClock(g,ss,deck,duration);ok(ss.a.step===1,'quiz begins on setting');
}
for(const manual of [false,true]){
 let g=initialGame({a:{name:'a',joined:0}},0,{minutes:7,batchSize:3,exploreMs:45000,manualReturn:manual}),ss={};
 stepClock(g,ss,deck,45000);
 for(let j=0;j<3;j++){let q=ss.a;applyAction(g,ss,deck,'a',{op:'answer',seq:g.players.a.ack+1,id:q.id,answer:'x',at:q.start+1},null,q.start+1);stepClock(g,ss,deck,q.start+4001);if(manual&&j<2){ok(ss.a.phase==='feedback'&&ss.a.step===j+1,'manual feedback after every answer');let now=q.start+1300;applyAction(g,ss,deck,'a',{op:'next',seq:g.players.a.ack+1,id:ss.a.id,at:now},null,now)}}
 if(manual){ok(ss.a?.phase==='feedback'&&ss.a.step===3,'manual final feedback remains');let now=ss.a.advanceAt+20000;stepClock(g,ss,deck,now);ok(ss.a?.phase==='feedback','manual waits for button');applyAction(g,ss,deck,'a',{op:'next',seq:g.players.a.ack+1,id:ss.a.id,at:now},null,now);ok(!ss.a&&g.players.a.nextAt===now+45000,'manual restarts full exploration')}
 else ok(!ss.a,'automatic return')
}
ok(buildBonus({buildValue:35})===30&&totalScore({earned:80,buildValue:35})===110,'bonus capped at 30');
ok(sortedPlayers({a:{earned:20,buildValue:15,correct:1},b:{earned:30,buildValue:0,correct:2}})[0][0]==='a','combined leaderboard');
ok(sortedPlayers({a:{earned:20,buildValue:15,correct:1},b:{earned:30,buildValue:0,correct:2}},'earned')[0][0]==='b','earned ranking');
let gg=initialGame({a:{name:'a',joined:0},b:{name:'b',joined:1},c:{name:'c',joined:2}},0,{minutes:7,batchSize:3,exploreMs:45000}),ss2={};
gg.players.a.coins=80;gg.players.c.coins=80;let o=plotOrigin(1);for(let j=0;j<3;j++)gg.blocks[blockKey(o.x+j,0,o.z)]={x:o.x+j,y:0,z:o.z,owner:'b',type:'gem'};
gg.players.b.built=3;gg.players.b.buildValue=9;
const po={x:o.x+1,y:0,z:o.z+2};function rm(uid,x,at){applyAction(gg,ss2,deck,uid,{op:'remove',seq:gg.players[uid].ack+1,x,y:0,z:o.z,px:po.x,py:po.y,pz:po.z,at},{...po,at},at)}
rm('a',o.x,10000);ok(gg.players.a.coins===60&&gg.players.b.buildValue===6,'removal deducts live build value');
rm('a',o.x+1,11000);ok(gg.players.a.coins===60&&!!gg.blocks[blockKey(o.x+1,0,o.z)],'attacker cooldown');
rm('c',o.x+1,12000);ok(gg.players.c.coins===80&&!!gg.blocks[blockKey(o.x+1,0,o.z)],'victim protection across attackers');
rm('a',o.x+1,18000);ok(gg.players.a.coins===40&&gg.players.b.buildValue===3,'attack available after 8s');
ok(game.players.a.quizEarned>0&&game.players.a.fieldEarned>0,'quiz and field earnings separate');
// Exiting after a question is allowed only in optional choice mode.
let exit=initialGame({a:{name:'A',joined:0},b:{name:'B',joined:1}},0,{minutes:7,batchSize:5,exploreMs:45000,manualReturn:true}),qExit={};
stepClock(exit,qExit,deck,45000);let aQ=qExit.a;
applyAction(exit,qExit,deck,'a',{op:'next',seq:1,id:aQ.id,answer:'world',at:45001},null,45001);
ok(qExit.a.phase==='question','cannot leave before answering');
applyAction(exit,qExit,deck,'a',{op:'answer',seq:2,id:aQ.id,answer:'2',at:45002},null,45002);
stepClock(exit,qExit,deck,48000);ok(qExit.a.phase==='feedback'&&qExit.a.step===1,'after first response, choice persists');
applyAction(exit,qExit,deck,'a',{op:'next',seq:3,id:aQ.id,answer:'world',at:48001},null,48001);
ok(!qExit.a&&exit.players.a.nextAt===93001,'exit resets exploration to full 45 seconds');ok(qExit.b!=null,'other student not affected');
stepClock(exit,qExit,deck,93001);ok(qExit.a.step===1&&qExit.a.index===1,'next batch resumes first unseen question');
let auto=initialGame({a:{name:'A',joined:0}},0,{minutes:7,batchSize:3,manualReturn:false,exploreMs:45000}),aq={};stepClock(auto,aq,deck,45000);applyAction(auto,aq,deck,'a',{op:'answer',seq:1,id:aq.a.id,answer:'2',at:45001},null,45001);applyAction(auto,aq,deck,'a',{op:'next',seq:2,id:aq.a.id,answer:'world',at:45002},null,45002);ok(!aq.a&&auto.players.a.nextAt===90002,'automatic mode permits immediate return');
let z=stickVector(0,0);ok(z.right===0&&z.forward===0,'stick center');
z=stickVector(3,3,45);ok(z.right===0&&z.forward===0,'deadzone');
z=stickVector(0,-45);ok(z.forward===1&&z.right===0,'stick forward');
z=stickVector(90,0);ok(z.right===1&&z.knobX===45,'stick clamp');
z=stickVector(30,30,45);ok(z.right>0&&z.forward<0&&Math.hypot(z.right,z.forward)<1,'analog diagonal');
// Shared excavation and safe sky return.
let digGame=initialGame({a:{name:'A',joined:0},b:{name:'B',joined:1}},0,{minutes:7,batchSize:3,exploreMs:45000}),digS={};
const ground={x:0,z:0},foot={x:.5,y:0,z:.5};
function dig(uid,y,at,loc=foot,x=ground.x,z=ground.z){return applyAction(digGame,digS,deck,uid,{op:'remove',seq:digGame.players[uid].ack+1,at,x,y,z,px:loc.x,py:loc.y,pz:loc.z},{...loc,at},at)}
ok(terrainBounds(0,-1,0)&&terrainBounds(0,-6,0)&&!terrainBounds(0,-7,0),'six dig layers');ok(positionOk({x:0,y:-6,z:0})&&positionOk({x:0,y:-8,z:0})&&!positionOk({x:0,y:-8.01,z:0}),'underground positions');
dig('a',-2,1000);ok(!digGame.holes[blockKey(0,-2,0)],'cannot remove buried layer directly');
dig('a',-1,1200);ok(!terrainSolid(digGame.holes,0,-1,0)&&terrainSolid(digGame.holes,0,-2,0),'surface shared hole');
dig('b',-1,1300);ok(Object.keys(digGame.holes).length===1,'no duplicate dig');
dig('a',-2,1500,{x:.5,y:-1,z:.5});ok(!terrainSolid(digGame.holes,0,-2,0),'second layer');
dig('a',-3,1800,{x:.5,y:-2,z:.5});ok(!terrainSolid(digGame.holes,0,-3,0),'third layer');
for(let depth=4;depth<=6;depth++){dig('a',-depth,1800+(depth-3)*300,{x:.5,y:1-depth,z:.5});ok(!terrainSolid(digGame.holes,0,-depth,0),'layer '+depth)}
dig('a',-7,2850,{x:.5,y:-6,z:.5});ok(!digGame.holes[blockKey(0,-7,0)],'seventh layer rejected');
dig('a',-1,3000,{x:20,y:0,z:20});ok(Object.keys(digGame.holes).length===6,'remote dig rejected');
const recover=safeRespawn(digGame.holes,digGame.blocks,.5,.5);
ok(recover.y===6&&terrainSolid(digGame.holes,Math.floor(recover.x),-1,Math.floor(recover.z)),'safe above intact ground');ok(recover.x!==.5||recover.z!==.5,'never same hole');
let mapHoles={};for(let x=-24;x<=23;x++)for(let z=-24;z<=23;z++)mapHoles[blockKey(x,-1,z)]={x,y:-1,z};let edge=safeRespawn(mapHoles,{},0,0);ok(edge.y===6&&terrainSolid(mapHoles,Math.floor(edge.x),-1,Math.floor(edge.z)),'protected perimeter fallback');
let cs=spawnCoins(9,{},Math.random,digGame.holes);ok(Object.keys(cs).length===100&&!Object.values(cs).some(c=>Math.floor(c.x)===0&&Math.floor(c.z)===0),'respawn coins avoid holes');
// Teacher-selectable start gate: no question or timer until explicit T/Start.
let gate=initialGame({a:{name:'A',joined:0},b:{name:'B',joined:1}},0,{minutes:3,batchSize:3,exploreMs:15000,quizStartMode:'key',manualReturn:true}),gs={};
ok(gate.quizStartMode==='key'&&gate.players.a.nextAt===15000,'teacher chooses T mode');
stepClock(gate,gs,deck,14999);ok(!gs.a&&!gs.b,'no pre-deadline waiting');
applyAction(gate,gs,deck,'a',{op:'next',seq:1,id:'ready1',at:14999},null,14999);ok(!gs.a,'T before deadline refused');
stepClock(gate,gs,deck,15000);ok(gs.a.phase==='ready'&&gs.b.phase==='ready'&&gate.players.a.cursor===0&&gate.players.a.nextAt===0,'ready gate has not consumed question');
stepClock(gate,gs,deck,40000);ok(gs.a.phase==='ready'&&gs.a.deadline===undefined,'waiting does not start question deadline');
let gp=Object.values(gate.coins)[0],gid=Object.keys(gate.coins)[0];
applyAction(gate,gs,deck,'a',{op:'pick',seq:2,id:gid,at:40000,px:gp.x,py:gp.y-.82,pz:gp.z},{x:gp.x,y:gp.y-.82,z:gp.z,at:40000},40000);
ok(!!gate.coins[gid]&&gate.players.a.earned===0,'coins cannot be picked while waiting');
applyAction(gate,gs,deck,'a',{op:'next',seq:3,id:'ready1',at:41000},null,41000);
ok(gs.a.phase==='question'&&gs.a.start===41000&&gs.a.deadline===51000&&gs.a.index===0&&gs.b.phase==='ready','independent T starts full timer');
applyAction(gate,gs,deck,'a',{op:'next',seq:4,id:'ready1',at:41001},null,41001);ok(gs.a.phase==='question'&&gs.a.start===41000,'duplicate T cannot restart');
applyAction(gate,gs,deck,'a',{op:'answer',seq:5,id:gs.a.id,answer:'2',at:42000},null,42000);
applyAction(gate,gs,deck,'a',{op:'next',seq:6,id:gs.a.id,answer:'world',at:43000},null,43000);
ok(!gs.a&&gate.players.a.nextAt===58000,'world return restarts selected interval');stepClock(gate,gs,deck,58000);ok(gs.a.phase==='ready'&&gs.a.id==='ready2'&&gate.players.a.cursor===1,'each new batch waits for T');
applyAction(gate,gs,deck,'a',{op:'next',seq:7,id:gs.a.id,at:59000},null,59000);ok(gs.a.phase==='question'&&gs.a.index===1&&gs.a.deadline===79000,'resumes unseen question');
stepClock(gate,gs,deck,gate.end);ok(gate.status==='finished'&&!gs.a&&!gs.b,'end clears all gates');
let automatic=initialGame({a:{name:'A',joined:0}},0,{minutes:3,batchSize:3,quizStartMode:'auto',exploreMs:15000}),ats={};stepClock(automatic,ats,deck,15000);ok(ats.a.phase==='question'&&ats.a.start===15000,'automatic mode unchanged');
// Test the actual browser event handlers against a minimal canvas/event fixture.
const html=fs.readFileSync(new URL('./arena.html',import.meta.url),'utf8'),dragCode=html.slice(html.indexOf('function lookLocked()'),html.indexOf('function lookCaptureFn()'))+html.slice(html.indexOf('function hoverLook(e)'),html.indexOf('function syncLookUI()'))+html.slice(html.indexOf('// Free pointer:'),html.indexOf('function releaseStick'));
let listeners={},turns=[],placed=0,removed=0,touchFixture=false,dragState={started:true,finished:false,show:false,mouseDrag:null,lookWanted:true},canvasFixture={addEventListener:(n,f)=>listeners[n]=f,classList:{add(){},remove(){}},setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0,right:1120,bottom:720,width:1120,height:720})},docFixture={pointerLockElement:null,querySelectorAll:()=>[]};
vm.runInNewContext(dragCode,{helpOpen:()=>false,audioPanelOpen:()=>false,liftOpen:()=>false,tryResumeCapture:()=>false,performance:{now:()=>0},window:{PointerEvent:true},cv:canvasFixture,state:dragState,document:docFixture,explorationOver:()=>false,encounterBlocked:()=>false,initSound(){},touchMode:()=>touchFixture,lookCanTurn:()=>true,toggleLook(){},clamp:(v,l,h)=>Math.max(l,Math.min(h,v)),mouse:(x,y)=>turns.push([x,y]),makeBlock:()=>placed++,removeBlock:()=>removed++,selectMat(){},$:()=>({}),lock(){}});
const mouseEvent=(x,y,button=0,buttons=1,pointerType='mouse')=>({pointerId:1,clientX:x,clientY:y,button,buttons,pointerType,preventDefault(){}});
listeners.pointermove(mouseEvent(100,100,0,0));ok(turns.length===0,'hover does not change view');
listeners.pointerdown(mouseEvent(100,100));listeners.pointermove(mouseEvent(150,120));listeners.pointerup(mouseEvent(150,120,0,0));ok(turns.length===1&&placed===0,'drag turns view without placing');
dragState.lookWanted=false;listeners.pointermove(mouseEvent(15,10,0,0));ok(turns.length===1,'released pointer does not change view');dragState.lookWanted=true;listeners.pointermove(mouseEvent(15,10,0,0));
listeners.pointerdown(mouseEvent(15,10));listeners.pointermove(mouseEvent(65,10));listeners.pointerup(mouseEvent(65,10,0,0));ok(turns.length===2,'second drag continues direction');
listeners.pointerdown(mouseEvent(40,40));listeners.pointerup(mouseEvent(40,40,0,0));ok(placed===1,'stationary left click places');
listeners.pointerdown(mouseEvent(40,40,2,2));listeners.pointerup(mouseEvent(40,40,2,0));ok(removed===1,'stationary right click removes');
touchFixture=true;listeners.pointerdown(mouseEvent(10,10,0,1,'touch'));listeners.pointermove(mouseEvent(35,20,0,1,'touch'));listeners.pointerup(mouseEvent(35,20,0,0,'touch'));ok(turns.length===3&&placed===1,'touch still drags without placing');
touchFixture=false;docFixture.pointerLockElement=canvasFixture;listeners.pointerdown(mouseEvent(40,40));ok(placed===2,'locked left click places');
console.log(tests+' assertions passed');
