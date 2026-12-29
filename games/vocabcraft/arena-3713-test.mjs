import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {initialGame,stepClock,applyAction} from './arena-core.mjs';
const html=fs.readFileSync(new URL('./arena.html',import.meta.url),'utf8');
const members=Object.fromEntries(Array.from({length:15},(_,i)=>['u'+i,{name:'Test'+i,joined:i}]));
const deck=Array.from({length:12},(_,i)=>({type:i%2?'text':'choice',question:'Q'+i,options:['yes','no','a','b'],answer:'1',accepted:['yes'],seconds:20}));
let n=0;function ok(v,m){assert.ok(v,m);n++}const base=100000;
function make(manualReturn=false,quizStartMode='auto'){return initialGame(members,base,{minutes:10,batchSize:5,exploreMs:60000,manualReturn,quizStartMode,expansion:true,encounters:true})}
function act(g,s,uid,op,id,at,answer,now=at,seq=g.players[uid].ack+1){return applyAction(g,s,deck,uid,{op,id,at,answer,seq},null,now)}
for(const manual of [false,true])for(const key of ['auto','key']){
 let g=make(manual,key),s={};stepClock(g,s,deck,160000);for(const uid of Object.keys(members)){
  if(key==='key')act(g,s,uid,'next',s[uid].id,160000);
  ok(s[uid].step===1,'initial first question');
  act(g,s,uid,'next',s[uid].id,160001,'world');ok(s[uid]?.phase==='question','first unanswered question cannot return');
  const t=160100+Number(uid.slice(1))*30;
  act(g,s,uid,'answer',s[uid].id,t,'1');
  ok(s[uid].phase==='feedback'&&g.players[uid].attempts===1,'one scored attempt');
  const id=s[uid].id;
  if(manual)act(g,s,uid,'next',id,t+1,'');
 }
 if(!manual)stepClock(g,s,deck,162000);
 for(const uid of Object.keys(members)){
  const now=174000+Number(uid.slice(1))*20;ok(s[uid].phase==='question'&&s[uid].step===2,'next pending');
  const oldSeq=g.players[uid].ack+1;
  act(g,s,uid,'next','b1q1',now-9000,'world',now,oldSeq);
  ok(!s[uid]&&g.players[uid].nextAt===now+60000,'long delayed return starts full individual exploration');
  ok(g.players[uid].resumeQuestion.index===1&&g.players[uid].attempts===1,'unanswered question carried');
  ok(!act(g,s,uid,'next','b1q1',now-9000,'world',now+1,oldSeq),'duplicate seq rejected');
  act(g,s,uid,'next','b1q1',now,'world',now+1000);
  ok(g.players[uid].nextAt===now+60000,'duplicate valid request cannot reset world timer');
 }
 const due=g.players.u0.nextAt;stepClock(g,s,deck,due);if(key==='key')act(g,s,'u0','next',s.u0.id,due);
 ok(s.u0.index===1&&s.u0.batch===2&&s.u0.step===1,'resume at new batch');
 act(g,s,'u0','next','b1q1',due+1,'world');ok(s.u0?.batch===2,'old set cannot affect new set');
 act(g,s,'u0','answer',s.u0.id,due+2,'yes');ok(g.players.u0.correct===2&&g.players.u0.attempts===2,'resumed text scores once');
}
{
 const g=make(),s={};stepClock(g,s,deck,160000);act(g,s,'u0','answer','b1q1',160100,'1');stepClock(g,s,deck,161000);
 stepClock(g,s,deck,s.u0.deadline+301);
 ok(s.u0.phase==='feedback'&&s.u0.timedOut,'time out during delayed click');
 act(g,s,'u0','next','b1q1',170000,'world',185000);ok(!s.u0&&g.players.u0.attempts===2,'late same-set request works after timeout; no repeated grade');
}
{
 let g=make(true),s={};stepClock(g,s,deck,160000);
 for(let i=0;i<5;i++){let at=s.u0.start+1;act(g,s,'u0','answer',s.u0.id,at,i%2?'yes':'1');if(i<4)act(g,s,'u0','next',s.u0.id,at+1,'');}
 act(g,s,'u0','next',s.u0.id,s.u0.start+2,'world');ok(!s.u0&&g.players.u0.attempts===5,'last question return');
}
{
 let now=100000,net={answerSubmittingId:'',pending:1,quiz:{phase:'question',id:'b1q2',previousFeedbackId:'b1q1'},game:{},demo:false,connected:true},state={finished:false},sent=[],elem={};
 const c=vm.createContext({net,state,serverNow:()=>now,$:id=>elem[id]??={},sendAction:(op,v)=>sent.push([op,v])});
 vm.runInContext(html.slice(html.indexOf('function returnEligibleId('),html.indexOf('function updateQuizTimer(')),c);
 vm.runInContext('requestWorldReturn()',c);ok(net.returnIntent==='b1q1'&&!sent.length,'queued until pending ack');
 net.quiz={phase:'feedback',id:'b1q2'};net.pending=0;net.connected=false;vm.runInContext('flushWorldReturn()',c);ok(!sent.length&&!!net.returnIntent,'reconnect preserves queued click');
 net.connected=true;vm.runInContext('flushWorldReturn()',c);ok(sent.length===1&&sent[0][1].id==='b1q1','one queued click transmitted after reconnect');
 vm.runInContext('requestWorldReturn()',c);ok(sent.length===1,'double click while sending ignored');
}
console.log(n+' v3.7.13 return and synchronization checks passed');
