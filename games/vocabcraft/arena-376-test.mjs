import {mapField} from './arena-map-select.mjs';
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import {performance} from 'node:perf_hooks';
import * as core from './arena-core.mjs';import {validNickname} from './arena-expansion.mjs';
const html=fs.readFileSync(new URL('./arena.html',import.meta.url),'utf8'),host=fs.readFileSync(new URL('./arena-host.mjs',import.meta.url),'utf8'),hostHTML=fs.readFileSync(new URL('./arena-host.html',import.meta.url),'utf8'),csv=fs.readFileSync(new URL('./arena-sample.csv',import.meta.url),'utf8'),pub=hostHTML.includes('00000');
const {parseArenaCSV,initialGame,applyAction,stepClock,duelFor,plotOrigin,blockKey,safeRespawn,worldSolid,sortedPlayers,escapeCSV}=core;
let n=0;const ok=(a,b)=>{assert.ok(a,b);n++},throws=(fn,re)=>{assert.throws(fn,re);n++};
const deck=parseArenaCSV(csv),h='type,question,option1,option2,option3,option4,answer,time_seconds\n';
throws(()=>parseArenaCSV(''),/空/);throws(()=>parseArenaCSV(h+'text,abc,, ,,,ab"cd"ef,20'),/引用符/);throws(()=>parseArenaCSV(h+'text,"abc"x,,,,,abc,20'),/引用符/);throws(()=>parseArenaCSV(h+'text,abc,,,,,abc,20,extra'),/列数/);throws(()=>parseArenaCSV(h.replace('option4','answer')+'text,abc,,,,,abc,20'),/重複/);
const q=parseArenaCSV('\ufeff'+h+'text,"Hello, \""world\""\nagain",,,,,ok|OK,20\r\n');ok(q[0].question.includes('Hello, "world"\nagain'),'BOM comma escaped double quotes and multiline');
const members=Object.fromEntries(Array.from({length:15},(_,i)=>['u'+i,{name:pub?'Student'+i:String(100+i).padStart(4,'0')+'test',joined:i}]));
const src=host.replace(/^import .*;$/gm,'');
async function setup(){
 const els={},node=()=>({textContent:'',value:'',files:[],hidden:false,disabled:false,classList:{toggle(){}},replaceChildren(...v){this.children=v},append(...v){(this.children??=[]).push(...v)},addEventListener(){},focus(){},click(){}}),get=id=>els[id]??=node();
 for(const [id,v] of Object.entries({minutes:'5',batch:'5',explore:'60',customExplore:'',returnMode:'auto',quizStartMode:'auto',rankMode:'score',blueCount:'1',redCount:'1',monsterEnabled:'on',freezeEnabled:'on',duelEnabled:'on',shopEnabled:'on',eventsEnabled:'on',sabotage:'on'}))get(id).value=v;
 const watchers={},state={members:{},now:100000,onDisconnect:false,sealInject:null,failFinish:false,failSeal:false,failGame:false,failGameCommitted:false};let tick;
 const r={set:async(p,v)=>{state[p]=v},get:async p=>p.startsWith('members/')?state.members[p.split('/')[1]]??null:state[p]??null,update:async v=>{
  if(v['meta/open']===false&&!v.game){if(state.sealInject){Object.assign(state.members,state.sealInject);state.sealInject=null;watchers.members(state.members)}state.meta.open=false;if(state.failSeal){state.failSeal=false;throw Error('seal timeout')}}
  if(v['game/status']==='finished'&&state.failFinish){state.failFinish=false;throw Error('temporary failure')}
  if(v.game&&state.failGame){state.failGame=false;throw Error('game write failed')}
  if('meta/open' in v)state.meta.open=v['meta/open'];if(v.game){state.game=v.game;state['private/deck']=v['private/deck']}
  if(v['game/status'])state.game.status=v['game/status'];if(v.game&&state.failGameCommitted){state.failGameCommitted=false;throw Error('committed but ack lost')}
  state.update=v
 },watch:(p,cb)=>{watchers[p]=cb;cb(state[p]??{});return()=>{}},ref:()=>({}),remove:async p=>{if(p.startsWith('members/')){delete state.members[p.split('/')[1]];watchers.members(state.members)}}};
 const f={uid:'teacher',now:()=>state.now,d:{onDisconnect:()=>({remove:async()=>{state.onDisconnect=true},cancel:async()=>{}})}};
 const c=vm.createContext({...core,validNickname,document:{getElementById:get,createElement:node},window:{addEventListener(){}},fetch:async()=>({ok:true,text:async()=>csv}),firebase:async()=>f,access:()=>r,roomCode:()=> 'ABCDEFGHJKLM',grantTeacher:async()=>{},revokeTeacher:async()=>{},setInterval:fn=>{tick=fn;return 1},clearInterval:()=>{},confirm:()=>true,console});
 await vm.runInContext('(async()=>{'+src+'})()',c);
 get('teacherPassword').value='12345';await get('teacherLogin').onsubmit({preventDefault(){}});await get('create').onclick();
 return{get,state,watchers,tick:()=>tick()};
}
{
 const {get,state,watchers,tick}=await setup();state.members=Object.fromEntries(Object.entries(members).slice(0,14));watchers.members(state.members);
 const first=state.members.u0.name;state.members.dup={name:pub?first.toUpperCase():first.slice(0,4)+'Different',joined:90};watchers.members(state.members);ok(get('start').disabled&&get('startStatus').textContent.includes('重複'),'duplicate nickname or number blocks start');
 await get('roster').children.at(-1).onclick();ok(!state.members.dup&&get('count').textContent===14,'targeted removal fixes duplicate');
 state.sealInject={u14:members.u14};await get('start').onclick();ok(Object.keys(state.game.players).length===15&&Object.keys(state.members).length===15&&!state.meta.open,'participant arriving during seal included');
 ok(new Set(Object.values(state.game.players).map(x=>x.plot)).size===15,'15 unique plots');
 state.failFinish=true;get('stop').onclick();await new Promise(r=>setImmediate(r));ok(state.game.status==='playing','temporary write failure leaves status playing');
 await tick();ok(state.game.status==='finished','stop automatically retries after failed write');
}
for(const failure of ['failSeal','failGame','failGameCommitted']){
 const {get,state,watchers}=await setup();state.members=members;watchers.members(state.members);state[failure]=true;await get('start').onclick();
 if(failure==='failGameCommitted')ok(state.game.status==='playing'&&!state.meta.open&&get('start').disabled,'committed start recovered; no duplicate');
 else {ok(!state.game&&state.meta.open&&!get('start').disabled,'failed start reopens lobby');await get('start').onclick();ok(state.game.status==='playing','retry starts')}
}
let now=100000;const positions={u0:{x:0,y:0,z:0,at:now},u1:{x:1,y:0,z:0,at:now},u2:{x:2,y:0,z:0,at:now}},g=initialGame(members,now,{minutes:5,exploreMs:60000,encounters:true,expansion:true,worldVersion:2}),sessions={};
function act(game,ss,uid,op,id,at,answer,extra={},p=positions[uid]){return applyAction(game,ss,deck,uid,{op,id,seq:game.players[uid].ack+1,at,px:p?.x,py:p?.y,pz:p?.z,...(answer===undefined?{}:{answer}),...extra},p,at,Math.random,positions)}
act(g,sessions,'u0','pick','duel:invite:u1',now);const d=duelFor(g,'u0');ok(d.phase==='offer','offer');
act(g,sessions,'u2','pick','duel:invite:u0',now);ok(!duelFor(g,'u2'),'third cannot challenge offered participant');
act(g,sessions,'u1','pick','duel:accept:'+d.id,now+1);act(g,sessions,'u2','pick','duel:invite:u1',now+2);ok(d.phase==='active'&&!duelFor(g,'u2'),'third cannot challenge active participant');
const nearSrc=html.slice(html.indexOf('function nearbyDuel(){'),html.indexOf('function useFreeze(){')),nc=vm.createContext({net:{game:g,world:g.players,uid:'u2',positions},state:{x:2,y:0,z:0},serverNow:()=>now,explorationOver:()=>false,$:()=>({hidden:true}),encounterBlocked:()=>false,rawPeers:()=>[{id:'u0',x:0,y:0,z:0},{id:'u1',x:1,y:0,z:0}],duelFor,active:()=>false});vm.runInContext(nearSrc,nc);ok(vm.runInContext('nearbyDuel()===null',nc),'third client shows no invitation');
{
 const g=initialGame(members,now,{minutes:5,exploreMs:60000,worldVersion:2,expansion:true});const o=plotOrigin(0),b={x:o.x+1,y:0,z:o.z+1},pa={x:b.x+2.5,y:0,z:b.z+.5,at:now},pb={x:b.x+.5,y:0,z:b.z+.5,at:now};g.players.u0.coins=20;
 applyAction(g,{},deck,'u0',{op:'place',...b,type:'wood',seq:1,at:now,px:pa.x,py:pa.y,pz:pa.z},pa,now,Math.random,{u0:pa,u1:pb});ok(!g.blocks[blockKey(b.x,b.y,b.z)]&&g.players.u0.coins===20,'no build inside avatar');
 for(let y=0;y<=48;y++)g.blocks[blockKey(b.x,y,b.z)]={x:b.x,y,z:b.z,type:'wood',owner:'u0'};
 const state={x:pb.x,y:0,z:pb.z},collide=(x,y,z)=>{for(let yy=Math.floor(y+.002);yy<=Math.floor(y+1.698);yy++)if(worldSolid(g,Math.floor(x),yy,Math.floor(z)))return true;return false};
 const repair=html.slice(html.indexOf('if(collide(state.x,state.y,state.z)){let repaired=false;'),html.indexOf(' if(mine.warp&&',html.indexOf('if(collide(state.x,state.y,state.z)){let repaired=false;')));
 const c=vm.createContext({state,v:g,collide,worldLimits:core.worldLimits,safeRespawn,clearInputs(){},toast(){}});vm.runInContext(repair,c);ok(!collide(state.x,state.y,state.z)&&state.respawning,'full-height trap fallback');
}
{
 const src=html.slice(html.indexOf('function labelProjection('),html.indexOf('let lastLabels='));const c=vm.createContext({gl:null,state:{x:0,y:0,z:0,yaw:0},dir:()=>[0,0,-1],cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot:(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),raycast:()=>null,clamp:(v,l,h)=>Math.max(l,Math.min(h,v))});vm.runInContext(src,c);ok(vm.runInContext('labelProjection({x:0,y:0,z:-29},800,600)===null',c),'software no ghost labels');ok(vm.runInContext('labelProjection({x:0,y:0,z:-.5},800,600)?.near',c),'near label clipped above screen recovered');c.gl={};ok(vm.runInContext('!!labelProjection({x:0,y:0,z:-29},800,600)',c),'WebGL retains distance');
}
{
 const src=html.slice(html.indexOf('async function sendAction('),html.indexOf('function onlineBuild('));let reject,net={online:true,game:{},world:{a:{ack:0}},uid:'a',subs:[],pending:0},state={finished:false};const c=vm.createContext({net,state,mapField,pos:()=>({x:0,y:0,z:0}),performance:{now:()=>1000},serverNow:()=>now,fb:{d:{serverTimestamp:()=>now}},r:{update:()=>new Promise((a,b)=>reject=b)},$:()=>({}),toast(){},syncQuiz(){}});vm.runInContext(src,c);const promise=vm.runInContext("sendAction('next',{id:'old'})",c);ok(net.pending===1,'pending started');net.subs=[];net.uid='b';net.pending=7;reject(Error('old room'));await promise;ok(net.pending===7,'stale rejected promise cannot clear new room pending');
}

{
 const quizFns=html.slice(html.indexOf('function requestAnswer('),html.indexOf('function pos()'));let sent=[],net={demo:false,connected:true,pending:1,quiz:{phase:'question',id:'q1',deadline:now+5000}},nodes={choices:{children:[{}]},entry:{},typed:{querySelector:()=>({})},message:{},backToWorld:{}};const c=vm.createContext({net,serverNow:()=>now,$:id=>nodes[id],updateQuizTimer(){},sendAction:(op,v)=>sent.push([op,v]),toast(){}});vm.runInContext(quizFns,c);vm.runInContext("requestAnswer('1')",c);ok(net.answerIntent.id==='q1'&&sent.length===0,'answer queued during prior ACK');net.pending=0;vm.runInContext('flushQuizIntents()',c);ok(sent[0][0]==='answer'&&sent[0][1].id==='q1','queued answer sends once');net.pending=1;net.quiz={phase:'feedback',id:'q1'};vm.runInContext('requestNextQuestion()',c);ok(net.nextIntent==='q1','manual next queued');net.pending=0;vm.runInContext('flushQuizIntents()',c);ok(sent[1][0]==='next','next sends after prior ACK');net.pending=0;net.connected=false;net.quiz={phase:'question',id:'q2',deadline:now+5000};vm.runInContext("requestAnswer('2')",c);ok(sent.length===2&&net.answerSubmittingId!=='q2','offline answer not silently locked')
}
console.log(n+' v3.7.6 CSV, roster/15 participants, network race, three-way duel and geometry assertions passed');
