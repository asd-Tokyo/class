import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {initialGame,stepClock,applyAction,FEEDBACK_MS,WRONG_FEEDBACK_MS} from './arena-core.mjs';
const read=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8');
const deck=[{type:'choice',question:'Pick',options:['a','b','c','d'],answer:'1',seconds:10},{type:'text',question:'Write',accepted:['bike','bicycle'],seconds:20},{type:'choice',question:'Final',options:['a','b','c','d'],answer:'2',seconds:30}];
let n=0;const ok=(v,m)=>{assert.ok(v,m);n++};
const t=100000;
const start=(manualReturn=false,multi=true)=>{const game=initialGame(multi?{a:{name:'aa',joined:0},b:{name:'bb',joined:1}}:{a:{name:'aa',joined:0}},t,{minutes:10,batchSize:3,exploreMs:60000,manualReturn});const sessions={};stepClock(game,sessions,deck,t+60000);return{game,sessions}};
function answer(g,s,a,when,answer,hostAt=when){const p=g.players[a],id=s[a].id;return applyAction(g,s,deck,a,{op:'answer',seq:p.ack+1,id,at:when,answer},null,hostAt)}
for(const multi of [true,false]){
 let {game:g,sessions:s}=start(false,multi);
 const first=s.a,when=first.start+2500;
 answer(g,s,'a',when,'1',when+150);
 ok(s.a.ok&&s.a.phase==='feedback'&&s.a.advanceAt===when+FEEDBACK_MS,'correct short host-side feedback');
 ok(FEEDBACK_MS===650&&WRONG_FEEDBACK_MS===1500,'fixed durations');
 let next=s.a.advanceAt;stepClock(g,s,deck,next-1);ok(s.a.phase==='feedback','correct still briefly shown');
 stepClock(g,s,deck,next);ok(s.a.phase==='question'&&s.a.type==='text'&&s.a.start===next,'correct progresses without second countdown');
 if(multi)ok(s.b.id===first.id&&s.b.phase==='question','other student independent clock');
 answer(g,s,'a',next+4000,'bicycle');
 ok(s.a.ok&&s.a.reward===30&&s.a.advanceAt===next+4000+FEEDBACK_MS,'correct text alternative and no speed bonus');
 next=s.a.advanceAt;stepClock(g,s,deck,next);
 answer(g,s,'a',next+2000,'4');
 ok(!s.a.ok&&s.a.correctText==='b'&&s.a.advanceAt===next+2000+WRONG_FEEDBACK_MS,'wrong correct answer visible, short non-countdown delay');
 let fin=s.a.advanceAt;stepClock(g,s,deck,fin);ok(!s.a&&g.players.a.nextAt===fin+60000,'last question returns to exploration');
}
{
 let {game:g,sessions:s}=start();
 let when=s.a.deadline+301;stepClock(g,s,deck,when);
 ok(s.a.timedOut&&!s.a.ok&&s.a.correctText==='a'&&s.a.advanceAt===when+WRONG_FEEDBACK_MS,'timeout displays correct answer briefly');
 stepClock(g,s,deck,s.a.advanceAt);ok(s.a.phase==='question'&&s.a.type==='text','timeout advances');
 answer(g,s,'a',s.a.start+1000,'wrong');
 ok(!s.a.ok&&s.a.correctText==='bike / bicycle','wrong text lists correct forms');
}
{
 let {game:g,sessions:s}=start(true);
 answer(g,s,'a',s.a.start+1000,'2');
 const old=s.a,when=old.advanceAt+10000;stepClock(g,s,deck,when);
 ok(s.a.phase==='feedback'&&s.a.id===old.id,'manual wait retained');
 applyAction(g,s,deck,'a',{op:'next',seq:g.players.a.ack+1,id:old.id,answer:'world',at:when+1},null,when+1);
 ok(!s.a&&g.players.a.nextAt===when+1+60000,'manual world return retained');
}
const html=read('./arena.html'),fn=html.match(/function updateQuizTimer\(v\)\{[\s\S]*?\n\}/)[0],nodes={qbar:{hidden:false,firstElementChild:{style:{width:'100%'}}},qtime:{}},net={game:{manualReturn:false},answerSubmittingId:''};let now=4000;
const c=vm.createContext({$:id=>nodes[id],net,updateWorldReturnButton:()=>{},serverNow:()=>now,clamp:(v,a,b)=>Math.max(a,Math.min(v,b))});vm.runInContext(fn,c);
const render=v=>vm.runInContext('updateQuizTimer(v)',vm.createContext({...c,v})); // shared node and net references
render({id:'q1',phase:'question',deadline:10000,seconds:10});ok(!nodes.qbar.hidden&&nodes.qbar.firstElementChild.style.width==='60%','question bar drains');
net.answerSubmittingId='q1';render({id:'q1',phase:'question',deadline:10000,seconds:10});ok(nodes.qbar.hidden&&nodes.qbar.firstElementChild.style.width==='0%','submission immediately hides bar before server response');
for(const manual of [true,false]){net.game.manualReturn=manual;render({id:'q1',phase:'feedback',advanceAt:9000,seconds:10});ok(nodes.qbar.hidden&&nodes.qbar.firstElementChild.style.width==='0%','feedback never shows new countdown');ok(nodes.qtime.textContent===(manual?'選択待ち':'採点済み'),'static result label')}
net.answerSubmittingId='';now=7000;render({id:'q2',phase:'question',deadline:27000,seconds:20});ok(!nodes.qbar.hidden&&nodes.qbar.firstElementChild.style.width==='100%','only new question starts bar');
ok(html.includes("net.answerSubmittingId=net.quiz.id;updateQuizTimer(net.quiz)")&&html.includes("updateQuizTimer(v);"),'entry request and synchronized state both invoke UI');
console.log(n+' v3.7.2 answer-phase assertions passed');
