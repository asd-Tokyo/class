import assert from 'node:assert/strict';
import fs from 'node:fs';
import {initialGame,applyAction,stepClock,parseArenaCSV,reward,duelActive} from './arena-core.mjs';
import {RULES,duelFor} from './arena-encounters.mjs';
const deck=parseArenaCSV(fs.readFileSync(new URL('./arena-sample.csv',import.meta.url),'utf8')),members={aa:{name:'0001ren',joined:0},bb:{name:'0002kai',joined:1},cc:{name:'0003mai',joined:2}},t=100000;
let n=0;const ok=(c,m)=>{assert.ok(c,m);n++};const start=(extra={})=>initialGame(members,t,{minutes:5,batchSize:3,exploreMs:90000,worldVersion:2,expansion:true,encounters:true,...extra});
let g=start(),s={},p={aa:{x:0.5,y:0,z:.5},bb:{x:1.5,y:0,z:.5},cc:{x:2.5,y:0,z:.5}};
const atPos=(at)=>Object.fromEntries(Object.entries(p).map(([k,v])=>[k,{...v,at}]));
function act(uid,id,at,op='pick',answer){const pos=atPos(at);return applyAction(g,s,deck,uid,{op,id,seq:g.players[uid].ack+1,at,px:pos[uid].x,py:pos[uid].y,pz:pos[uid].z,...(answer!==undefined?{answer}:{})},pos[uid],at,Math.random,pos)}
stepClock(g,s,deck,t,atPos(t));
ok(Object.values(g.encounter.items).filter(v=>v.kind==='freeze').length===1,'one freeze pickup');ok(Object.values(g.encounter.items).filter(v=>v.kind==='ball').length===8,'8 balls spawn');
const [fid,f]=Object.entries(g.encounter.items).find(([id,i])=>i.kind==='freeze');p.aa={x:f.x,y:0,z:f.z};act('aa','power:item:'+fid,t+10);ok(g.players.aa.power.freeze===1&&!g.encounter.items[fid],'freeze item inventory');
s.cc={phase:'ready',readyAt:t,id:'ready1'};act('aa','power:freeze',t+20);ok(g.players.bb.effects.freeze===t+5020&&!g.players.cc.effects.freeze&&!g.players.aa.effects.freeze,'freeze excludes self and quiz gate');ok(g.encounter.notice.text.includes('0001ren'),'announcement includes player');ok(g.encounter.freezeReadyAt===t+30020,'global cooldown');
let gold=Object.entries(g.coins).find(([,v])=>v.y<1);p.bb={x:gold[1].x,y:0,z:gold[1].z};act('bb',gold[0],t+100);ok(!!g.coins[gold[0]],'frozen player cannot acquire coin');act('bb',gold[0],t+5021);ok(!g.coins[gold[0]],'freeze expires');
g.players.aa.power.freeze=1;act('aa','power:freeze',t+6000);ok(g.players.aa.power.freeze===1,'cooldown does not consume item');
g=start();s={};p={aa:{x:0.5,y:0,z:.5},bb:{x:1.5,y:0,z:.5},cc:{x:2.5,y:0,z:.5}};
stepClock(g,s,deck,t+29999,atPos(t+29999));ok(!g.encounter.monster,'not early');stepClock(g,s,deck,t+30000,atPos(t+30000));let m=g.encounter.monster;ok(m.hp===3&&m.until===t+45000,'30s spawn, 15s activity, 3 hp');let oldX=m.x,oldZ=m.z;stepClock(g,s,deck,t+30300,atPos(t+30300));ok(m.x!==oldX||m.z!==oldZ,'monster pursues');g.players.aa.coins=12;p.aa={x:m.x,y:0,z:m.z};stepClock(g,s,deck,t+30600,atPos(t+30600));ok(g.players.aa.coins===7&&m.caught.aa&&g.players.aa.warp.y===6,'catch costs 5+safe respawn');stepClock(g,s,deck,t+30900,atPos(t+30900));ok(g.players.aa.coins===7,'cannot penalize same student twice per wave');
p.bb={x:m.x+4,y:0,z:m.z};g.players.bb.power={balls:3};for(let i=0;i<3;i++){act('bb','power:throw:'+m.id,t+31000+i*700);ok(m.hp===2-i,'ball hit '+i)}
ok(g.players.bb.coins===15&&g.players.bb.power.balls===0&&m.hp===0,'three balls earn 15');act('bb','power:throw:'+m.id,t+33200);ok(g.players.bb.coins===15,'no duplicate prize');stepClock(g,s,deck,t+34500,atPos(t+34500));ok(!g.encounter.monster,'defeated monster disappears');
g=start();s={};p={aa:{x:.5,y:0,z:.5},bb:{x:1.5,y:0,z:.5},cc:{x:2.5,y:0,z:.5}};
act('aa','duel:invite:bb',t+100);let d=duelFor(g,'aa');ok(d?.phase==='offer'&&d.b==='bb','nearby invitation');act('cc','duel:accept:'+d.id,t+101);ok(d.phase==='offer','third person cannot accept');act('bb','duel:accept:'+d.id,t+102);ok(d.phase==='active'&&duelActive(g,'aa')&&duelActive(g,'bb'),'both consent');ok(d.deadline-d.start===15000,'15s duel');act('aa','free',d.start-10,'next');ok(!s.aa&&duelActive(g,'aa'),'quiz request cannot interrupt a duel');
act('aa','duel:type:'+d.id,d.start-5,'answer',d.text);ok(!d.answers.aa,'cannot answer before start');act('aa','duel:type:'+d.id,d.start+100,'answer','wrong');ok(!d.answers.aa,'incorrect answer does not score');act('aa','duel:type:'+d.id,d.start+5500,'answer',d.text.toUpperCase());ok(d.answers.aa&&d.phase==='active','first valid typing submission');act('bb','duel:type:'+d.id,d.start+6500,'answer',d.text);ok(d.phase==='done'&&d.winner==='aa','fastest wins');ok(g.players.aa.coins===15&&g.players.bb.coins===3,'winner 15 second 3');ok(!duelActive(g,'aa'),'movement resumes');act('aa','duel:invite:bb',d.start+7000);ok(Object.values(g.encounter.duels).length===1,'repeat cooldown');
g=start();s={};act('aa','duel:invite:bb',t+100);d=duelFor(g,'aa');act('bb','duel:decline:'+d.id,t+101);ok(!duelFor(g,'aa'),'decline safe');
g=start({freezeEnabled:false,monsterEnabled:false,duelEnabled:false});s={};stepClock(g,s,deck,t+30000,atPos(t+30000));ok(!g.encounter.monster&&!Object.keys(g.encounter.items).length,'teacher off options');
g=start();s={};g.players.aa.encounterRound=29;act('aa','duel:invite:bb',t+100);d=duelFor(g,'aa');act('bb','duel:accept:'+d.id,t+102);act('aa','duel:type:'+d.id,d.start+1,'answer',d.text);const before= g.players.aa.coins;stepClock(g,s,deck,d.deadline,atPos(d.deadline));ok(g.players.aa.coins-before===1&&g.players.aa.encounterRound===30,'encounter cap avoids reward farming');
ok(reward(0,10000,9999)===30&&RULES.duelWin===15&&RULES.monsterReward===15,'quiz economy priority');
console.log(n+' encounter assertions passed')
