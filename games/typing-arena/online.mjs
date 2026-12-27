import {config} from './firebase-config.js?v=1.0.3';
import {groupsFor,deckFor,makeLeagueSchedule} from './engine.mjs?v=1.0.3';
export const configured=Boolean(config.apiKey&&config.projectId&&config.databaseURL);
const alphabet="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function roomId(){const bytes=crypto.getRandomValues(new Uint8Array(12));return [...bytes].map(n=>alphabet[n&31]).join("")}
export function normalizeCode(s){return s.toUpperCase().replace(/[^A-Z0-9]/g,"")}
export class Online{
 constructor(options={}){this.options=options;this.unsubs=[];this.offset=0;this.connected=false;this.code=null}
 async init(){
  if(!configured&&!this.options.emulator)throw Error("Firebaseの接続設定が必要です。");
  const [a,u,d]=await Promise.all([import("./firebase-app.js"),import("./firebase-auth.js"),import("./firebase-database.js")]);
  this.a=a;this.u=u;this.d=d;const c=this.options.emulator?{apiKey:"demo-api-key",projectId:"demo-typing-arena",databaseURL:"http://127.0.0.1:9000?ns=demo-typing-arena-default-rtdb",appId:"1:1:web:demo"}:config;
  this.app=a.initializeApp(c,"typing-arena");this.auth=u.getAuth(this.app);this.db=d.getDatabase(this.app);
  if(this.options.emulator){u.connectAuthEmulator(this.auth,"http://127.0.0.1:9099",{disableWarnings:true});d.connectDatabaseEmulator(this.db,"127.0.0.1",9000)}
  await this.auth.authStateReady();if(!this.auth.currentUser)await u.signInAnonymously(this.auth);
  this.uid=this.auth.currentUser.uid;
  d.onValue(d.ref(this.db,".info/serverTimeOffset"),s=>{this.offset=s.val()||0});d.onValue(d.ref(this.db,".info/connected"),s=>{this.connected=Boolean(s.val());this.options.connection?.(this.connected)});
 }
 now(){return Date.now()+this.offset}
 ref(s){return this.d.ref(this.db,s)}
 path(s=""){return "rooms/"+this.code+(s?"/"+s:"")}
 subscribe(path,cb){const remove=this.d.onValue(this.ref(path),s=>cb(s.val()),e=>this.options.error?.(e));this.unsubs.push(remove);return remove}
 async create(name){
  const code=roomId(),createdAt=Math.floor(this.now());
  await this.d.set(this.ref("rooms/"+code+"/meta"),{owner:this.uid,createdAt,expiresAt:createdAt+30*86400000,open:true});
  await this.join(code,name);return code;
 }
 async join(code,name){
  code=normalizeCode(code);if(!/^[A-Z2-9]{12}$/.test(code))throw Error("12桁のルームコードを入力してください。");
  const meta=(await this.d.get(this.ref("rooms/"+code+"/meta"))).val();if(!meta)throw Error("ルームが見つかりません。");
  const memberRef=this.ref("rooms/"+code+"/members/"+this.uid);let old=null;try{old=(await this.d.get(memberRef)).val()}catch{}
  if((!meta.open||meta.expiresAt<this.now())&&!old&&meta.owner!==this.uid)throw Error("このルームは参加を締め切りました。");
  if(this.code)await this.leave();
  this.code=code;this.meta=meta;this.owner=meta.owner===this.uid;
  await this.d.set(memberRef,{name,ready:false,online:true,joinedAt:Math.floor(this.now()),best:0,teacher:false});
  if(this.owner)await this.d.update(memberRef,{teacher:true});
  this.disconnect=this.d.onDisconnect(memberRef);
  await this.disconnect.update({online:false,ready:false});
  this.subscribe(this.path("meta"),x=>{if(!x){this.options.closed?.();return}this.meta=x;this.options.meta?.(x)});
  this.subscribe(this.path("members"),x=>{this.members=x||{};this.options.members?.(this.members)});
  this.subscribe(this.path("league"),v=>{this.league=v;this.options.league?.(v)});
  this.subscribe(this.path("active"),async id=>{if(!id||id===this.active)return;this.active=id;try{const r=(await this.d.get(this.ref(this.path("rounds/"+id+"/meta")))).val();if(r)this.options.round?.(id,r)}catch(e){this.options.error?.(e)}});
  this.subscribe(this.path("rounds"),x=>{const records=[];for(const [rid,round] of Object.entries(x||{})){for(const [uid,result] of Object.entries(round.results||{})){if(result&&round.meta?.assignments?.[uid]!==undefined){records.push({...result,id:uid,name:this.members?.[uid]?.name||result.name,round:rid})}}}this.records=records;this.options.records?.(records)});
  return this.code;
 }
 async setReady(ready){
  const best=Math.max(0,...(this.records||[]).filter(v=>v.id===this.uid).map(v=>v.wpm));
  await this.d.update(this.ref(this.path("members/"+this.uid)),{ready,online:true,best});
 }
 async roundMeta(id){return (await this.d.get(this.ref(this.path("rounds/"+id+"/meta")))).val()}
 async guardStart(){
  if(!this.owner)throw Error("教員だけが開始できます。");
  const league=(await this.d.get(this.ref(this.path("league")))).val();
  if(league&&league.endAt>this.now())throw Error("現在の大会が終了するまでお待ちください。");
  const active=(await this.d.get(this.ref(this.path("active")))).val();
  if(active){const current=await this.roundMeta(active);if(current&&this.now()<current.startAt+current.duration*1000+1000)throw Error("現在のレースが終了するまでお待ちください。")}
 }
 async readyPlayers(){const members=(await this.d.get(this.ref(this.path("members")))).val()||{};const players=Object.entries(members).filter(([_,m])=>m.ready&&m.online&&!m.teacher).map(([id,m])=>({id,best:m.best||0}));if(players.length<2)throw Error("準備OKの生徒が2人以上必要です。");if(players.length>40)throw Error("1大会・レースは40人までです。");return players}
 async beginLeague(settings,groupSize,minutes){
  await this.guardStart();const players=await this.readyPlayers(),seed=crypto.getRandomValues(new Uint32Array(1))[0],startAt=Math.floor(this.now()+10000);
  const deck=deckFor(settings.mode,settings.level,settings.custom),schedule=makeLeagueSchedule(minutes,startAt,players,groupSize,seed);
  const id=this.d.push(this.ref(this.path("rounds"))).key,updates={},rounds=[];
  for(const r of schedule){const rid=this.d.push(this.ref(this.path("rounds"))).key,meta={owner:this.uid,startAt:r.startAt,duration:r.duration,mode:settings.mode,level:settings.level,seed:r.seed,deck,assignments:r.assignments};updates["rounds/"+rid+"/meta"]=meta;rounds.push({id:rid,startAt:r.startAt,duration:r.duration});}
  updates.league={id,startAt,endAt:startAt+minutes*60000,minutes,rounds};updates.active=null;for(const p of players)updates["members/"+p.id+"/ready"]=false;
  await this.d.update(this.ref(this.path()),updates);return id
 }
 async begin(settings,groupSize,kind){
  await this.guardStart();const players=await this.readyPlayers();
  const seed=crypto.getRandomValues(new Uint32Array(1))[0];
  const assignments=Object.fromEntries(groupsFor(players,groupSize,kind,seed).flatMap((g,i)=>g.map(p=>[p.id,String(i+1)])));
  const id=this.d.push(this.ref(this.path("rounds"))).key;
  const meta={owner:this.uid,startAt:Math.floor(this.now()+7000),duration:settings.duration,mode:settings.mode,level:settings.level,seed,deck:deckFor(settings.mode,settings.level,settings.custom),assignments};
  const updates={};updates["rounds/"+id+"/meta"]=meta;updates.active=id;updates.league=null;for(const p of players)updates["members/"+p.id+"/ready"]=false;
  await this.d.update(this.ref(this.path()),updates);return id;
 }
 watchProgress(id,group,cb){if(this.progressUnsub)this.progressUnsub();this.progressUnsub=this.subscribe(this.path("live/"+id+"/"+group),cb)}
 async progress(id,group,stats,status="playing",code=this.code){
  if(!code)return;
  await this.d.set(this.ref("rooms/"+code+"/live/"+id+"/"+group+"/"+this.uid),{score:stats.score,wpm:stats.wpm,words:stats.words,status,updatedAt:Math.floor(this.now())});
 }
 async finish(id,group,stats,name,code=this.code){
  if(!code)throw Error("ルームを確認できません。");
  const result={...stats,name,timestamp:Math.floor(this.now())};
  const ref=this.ref("rooms/"+code+"/rounds/"+id+"/results/"+this.uid);
  const old=(await this.d.get(ref)).val();
  if(!old)await this.d.set(ref,result);
  // 成績を先に確定し、進捗の更新で失敗しても成績を失敗扱いにしない。
  try{await this.progress(id,group,stats,"finished",code)}catch{}
 }
 async close(){if(!this.owner)throw Error("教員だけが操作できます。");await this.d.update(this.ref(this.path("meta")),{open:false})}
 async deleteRoom(){if(!this.owner)throw Error("教員だけが操作できます。");const p=this.path();await this.leave();await this.d.remove(this.ref(p))}
 async leave(){
  if(this.code)try{if(this.disconnect)await this.disconnect.cancel();await this.d.update(this.ref(this.path("members/"+this.uid)),{online:false,ready:false})}catch{}
  for(const f of this.unsubs)f();this.unsubs=[];this.code=null;this.members={};this.records=[];this.active=null;this.meta=null;this.owner=false;this.progressUnsub=null;this.league=null;
 }
}
