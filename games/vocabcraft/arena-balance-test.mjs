import assert from 'node:assert/strict';
import fs from 'node:fs';
import {initialGame,applyAction,stepClock,reward,COIN_VALUE,FIELD_CAP,EXPLORE_MS,parseArenaCSV} from './arena-core.mjs';
const deck=parseArenaCSV(fs.readFileSync(new URL('./arena-sample.csv',import.meta.url),'utf8')),members={a:{name:'0001bob',joined:0},b:{name:'0002ann',joined:1}},t=100000;
let checks=0;
const ok=(v,msg)=>{assert.ok(v,msg);checks++},make=(opts={})=>initialGame(members,t,{expansion:true,worldVersion:2,...opts});
ok(EXPLORE_MS===60000,'60s default');ok(COIN_VALUE.gold===10&&COIN_VALUE.silver===5&&COIN_VALUE.copper===1,'coin values');ok(FIELD_CAP===40,'field cap');
for(const m of [1,3,5,7,10,15]){const g=make({minutes:m});ok(g.end-t===m*60000,'game length '+m);ok(g.exploreMs===(m===1?25000:60000),'default exploration '+m)}
for(const ms of [45000,60000,90000,120000,187000]){const g=make({exploreMs:ms}),s={};ok(g.exploreMs===ms,'configured '+ms);stepClock(g,s,deck,t+ms-1);ok(!s.a,'not early');stepClock(g,s,deck,t+ms);ok(s.a?.phase==='question','quiz begins at deadline')}
ok(make({minutes:3,exploreMs:300000}).exploreMs===155000,'custom interval cannot consume whole match');
const g=make({exploreMs:0}),s={};ok(g.exploreMs===0&&g.players.a.nextAt>g.end,'unlimited free mode');stepClock(g,s,deck,t+200000);ok(!s.a,'no auto quiz in free mode');
const action=(g,s,op,id,at,answer)=>applyAction(g,s,deck,'a',{op,id,seq:g.players.a.ack+1,at,answer},null,at);
action(g,s,'next','free',t+200001);ok(s.a?.phase==='question'&&s.a.index===0,'free voluntary test starts');action(g,s,'answer',s.a.id,t+200002,deck[s.a.index].answer);ok(s.a.ok&&s.a.reward>=30,'free answer');ok(s.a.advanceAt===t+200652,'brief correct feedback period');action(g,s,'next',s.a.id,t+200003,'world');ok(!s.a&&g.players.a.nextAt>g.end,'return to free world');
action(g,s,'next','free',t+201000);ok(s.a?.index===1,'resume next unseen question');stepClock(g,s,deck,g.end);ok(g.status==='finished'&&!s.a,'free game ends');
for(const time of [0,1000,2500,5000,9999,10000])ok(reward(0,10000,time)>=30&&reward(0,10000,time)<=35,'small speed bonus');
for(let i=0;i<5;i++){const m=make(),coins=Object.values(m.coins);ok(coins.length===100,'100 coins');ok(coins.filter(c=>c.kind==='gold').length===20,'20 gold');ok(coins.filter(c=>c.kind==='silver').length===30,'30 silver');ok(coins.filter(c=>c.kind==='copper').length===50,'50 copper');ok(coins.filter(c=>Math.abs(c.x)<25&&Math.abs(c.z)<25).length>=64,'central coin density');ok(coins.filter(c=>c.y>1).length>=20,'elevated coins')}
console.log(checks+' Arena 3.3 balance assertions passed');
