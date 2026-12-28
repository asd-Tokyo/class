import fs from 'node:fs';import assert from 'node:assert/strict';import vm from 'node:vm';
import * as core from './arena-core.mjs';import {validNickname} from './arena-expansion.mjs';
const html=fs.readFileSync(new URL('./arena-host.html',import.meta.url),'utf8'),src=fs.readFileSync(new URL('./arena-host.mjs',import.meta.url),'utf8').replace(/^import .*;$/gm,''),csv=fs.readFileSync(new URL('./arena-sample.csv',import.meta.url),'utf8'),pub=html.includes('00000'),name=pub?'BlueFox':'0129ren';
const options=[...html.match(/<select id="minutes">([\s\S]*?)<\/select>/)[1].matchAll(/<option([^>]*)>(\d+)<\/option>/g)];assert.deepEqual(options.map(m=>+m[2]),[5,7,10,15,20,25]);assert.equal(options.find(m=>m[1].includes('selected'))[2],'10');let n=2;
function ok(v,m){assert.ok(v,m);n++}
async function setup(){
 const els={},node=()=>({textContent:'',value:'',files:[],hidden:false,disabled:false,classList:{toggle(){}},replaceChildren(){},append(){},addEventListener(){},focus(){},click(){}});
 const get=id=>els[id]??=node();
 for(const [id,v] of Object.entries({minutes:'10',batch:'5',explore:'60',customExplore:'',returnMode:'auto',quizStartMode:'auto',rankMode:'score',blueCount:'1',redCount:'1',monsterEnabled:'on',freezeEnabled:'on',duelEnabled:'on',shopEnabled:'on',eventsEnabled:'on',sabotage:'on'}))get(id).value=v;
 const watchers={},state={members:{},update:null,onDisconnect:false};
 const r={set:async(p,v)=>{state[p]=v},get:async p=>state[p],update:async v=>{state.update=v},watch:(p,cb)=>{watchers[p]=cb;cb(state[p]??{});return()=>{}},ref:()=>({}),remove:async()=>{}};
 const f={uid:'teacher',now:()=>100000,d:{onDisconnect:()=>({remove:async()=>{state.onDisconnect=true},cancel:async()=>{}})}};
 const context=vm.createContext({...core,validNickname,document:{getElementById:get,createElement:node},window:{addEventListener(){}},fetch:async()=>({ok:true,text:async()=>csv}),firebase:async()=>f,access:()=>r,roomCode:()=> 'ABCDEFGHJKLM',grantTeacher:async()=>{},revokeTeacher:async()=>{},setInterval:()=>1,clearInterval:()=>{},confirm:()=>true,console});
 await vm.runInContext('(async()=>{'+src+'})()',context);
 return{get,state,watchers};
}
for(const minutes of [5,7,10,15,20,25]){
 const {get,state,watchers}=await setup();
 ok(get('start').disabled&&get('startStatus').textContent.includes('パスワード'),'locked gate');
 get('teacherPassword').value='12345';await get('teacherLogin').onsubmit({preventDefault(){}});ok(get('start').disabled&&get('startStatus').textContent.includes('ルーム'),'room required');
 await get('create').onclick();ok(state.meta.open&&get('start').disabled&&get('startStatus').textContent.includes('参加者0人'),'room created but participant needed');
 if(pub)ok(state.onDisconnect,'public room cleanup unchanged');
 get('csv').files=[{name:'invalid.csv',size:20,text:async()=> 'bad,header\ninvalid,item'}];await get('import').onclick();ok(get('deckInfo').textContent.includes('失敗'),'bad import error');
 state.members={student:{name,joined:1}};watchers.members(state.members);ok(get('start').disabled&&get('startStatus').textContent.includes('CSV'),'invalid CSV still blocks with member');
 await get('useStandard').onclick();ok(!get('start').disabled&&get('deckInfo').textContent.includes('標準問題'),'standard recovery activates');
 get('csv').files=[{name:'valid.csv',size:csv.length,text:async()=>csv}];await get('import').onclick();ok(!get('start').disabled&&get('deckInfo').textContent.includes('valid.csv'),'valid CSV + member activates');
 get('minutes').value=String(minutes);await get('start').onclick();ok(state.update['meta/open']===false&&state.update.game.end-state.update.game.start===minutes*60000,'host starts correct duration');ok(get('start').disabled,'cannot start twice');
}
console.log(n+' teacher entry integration assertions passed (real UI handlers, mock Firebase).');
