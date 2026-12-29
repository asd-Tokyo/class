import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import {initialGame,stepClock,applyAction} from './arena-core.mjs';
const html=fs.readFileSync(new URL('./arena.html',import.meta.url),'utf8'),deck=Array.from({length:5},(_,i)=>({type:'choice',question:'q'+i,options:['a','b','c','d'],answer:'1',seconds:20})),members=Object.fromEntries(Array.from({length:15},(_,i)=>['u'+i,{name:'P'+i,joined:i}]));
let count=0;const ok=(a,m)=>{assert.ok(a,m);count++};const t=100000;
for(const mode of ['auto','key'])for(const exploreMs of [0,60000])for(const manualReturn of [true,false]){
 let g=initialGame(members,t,{minutes:10,batchSize:5,quizStartMode:mode,exploreMs,manualReturn}),s={};
 const act=(u,op,id,at,answer)=>applyAction(g,s,deck,u,{op,id,at,answer,seq:g.players[u].ack+1},null,at);
 for(let i=0;i<14;i++){const u='u'+i;act(u,'next','start:b1',t+50+i);ok(s[u]?.step===1&&s[u].start===t+50+i,'individual early start');act(u,'next','start:b1',t+100+i);ok(s[u].step===1&&g.players[u].attempts===0,'duplicate T does not advance')}
 ok(!s.u14,'other player unaffected');
 act('u0','answer','b1q1',t+200,'1');act('u0','next','b1q1',t+201,'world');ok(!s.u0&&g.players.u0.correct===1,'individual return');
 act('u0','next','start:b1',t+202);ok(!s.u0,'stale T cannot restart newer set');act('u0','next','start:b2',t+203);ok(s.u0.batch===2&&s.u0.index===1,'new set without question loss');
 if(exploreMs){stepClock(g,s,deck,t+60000);if(mode==='key'){ok(s.u14.phase==='ready','key gate');act('u14','next','start:b1',t+60000);ok(s.u14.phase==='question','T starts ready state')}else{ok(s.u14.phase==='question','automatic start preserved');act('u14','next','start:b1',t+60001);ok(s.u14.step===1,'late T not duplicate')}}
}
let t2=0,pending=0,net={pending:1,demo:false,connected:true,world:{a:{batch:0}},uid:'a',game:{},quiz:null},state={started:true,finished:false},sent=[],nodes={};
const c=vm.createContext({net,state,duelActive:()=>false,helpOpen:()=>false,initSound(){},closeShop(){},clearInputs(){},$:id=>nodes[id]??={},sendAction:(op,x)=>sent.push([op,x])});
vm.runInContext(html.slice(html.indexOf('function startTest(){'),html.indexOf('function requestAnswer(')),c);
vm.runInContext('startTest()',c);ok(net.startIntent==='start:b1'&&!sent.length,'T queued after pending action');net.pending=0;net.connected=false;vm.runInContext('flushStartIntent()',c);ok(net.startIntent&&!sent.length,'offline intent kept');net.connected=true;vm.runInContext('flushStartIntent()',c);ok(sent.length===1&&sent[0][1].id==='start:b1','sends once after reconnection');vm.runInContext('flushStartIntent()',c);ok(sent.length===1,'no duplicate');
net.quiz={phase:'question'};vm.runInContext('startTest()',c);ok(sent.length===1,'no T during active answer');
ok(html.includes('mx+fx*15')&&html.includes('map.lineWidth=2.6'),'visible larger self arrow');ok(html.includes("e.code==='KeyH'")&&html.includes("e.code==='Escape'")&&html.includes('aria-controls="helpPanel"')&&html.includes('closeHelp();audio.setMode'), 'guide toggle, Escape, auto quiz hide');
console.log(count+' T shortcut, multi-user independence and guide checks passed');
