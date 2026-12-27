import {Engine,deckFor,parseCustom,aggregate, VERSION} from './engine.mjs?v=1.0.3';
import {importCsv,decodeCsv,csvText,asCustomText,encodeAssignment,decodeAssignment} from './csv.mjs?v=1.0.3';
import {Online,configured} from './online.mjs?v=1.0.3';
const $=id=>document.getElementById(id);
const ids=["mode","level","duration","start","stop","timer","score","combo","wpm","accuracy","target","hint","card","cardLabel","cardTime","typing","gameMessage","roundStatus","replay","retry","result","resultStats","review","raceLanes","network","sound","volume","tts","onlineTag","connectionMessage","roomMessage","room","onlineSetup","teacher","members","ready","roomHint","codeText","rankList","period","metric","nickname","roomCode","create","join","leave","closeRoom","launch","groupSize","matchKind","copyRoom","lbScope","totalScore","bestWpm","totalWords","custom","customInfo","applyCustom","resetCustom","csv","csvTools","csvFile","importCsv","csvTemplate","shareAssignment","exportAssignment","assignmentStatus","shareOutput","customDetails","leagueDuration","leagueStart","leagueStatus","leaguePeriod"];
const el=Object.fromEntries(ids.map(id=>[id,$(id)]));
const STORAGE="typing-arena-v1",MAX_HISTORY=1500;
function load(){try{return JSON.parse(localStorage.getItem(STORAGE)||"{}")||{}}catch{return {}}}
let saved=load();const save=()=>{try{localStorage.setItem(STORAGE,JSON.stringify(saved))}catch{msg("この端末に成績を保存できませんでした。",true)}};
const nameDefault="Player-"+Math.floor(Math.random()*900+100);
saved.localId=saved.localId||crypto.randomUUID();saved.nickname=saved.nickname||nameDefault;saved.records=Array.isArray(saved.records)?saved.records:[];let soundOn=saved.sound!==false,custom=[];
el.nickname.value=saved.nickname;el.volume.value=saved.volume??.35;el.sound.textContent=soundOn?"🔊 効果音":"🔇 効果音";el.sound.setAttribute("aria-pressed",String(soundOn));
el.tts.checked=!!saved.tts;
if(saved.settings){for(const k of ["mode","level","duration"])if([...el[k].options].some(o=>o.value===saved.settings[k]))el[k].value=saved.settings[k]}
if(saved.customText){el.custom.value=saved.customText;try{custom=parseCustom(saved.customText);el.customInfo.textContent=custom.length+"件の課題"}catch{}}
let loadingAssignment=false,online=null,engine=null,game=null,raf=0,audioCtx=null,roomRecords=[],roster={},raceProgress={},roundQueue=null,joined=false,ready=false,starting=false,ending=false,seenRounds=new Set(),onlineInit=null,league=null,leagueFetching=false;
const settings=()=>({mode:el.mode.value,level:el.level.value,duration:Number(el.duration.value),custom});
function persistSettings(){saved.settings={mode:el.mode.value,level:el.level.value,duration:el.duration.value};save()}
function msg(t,error=false){el.gameMessage.textContent=t;el.gameMessage.classList.toggle("error",error)}
function onlineMsg(t){(joined?el.roomMessage:el.connectionMessage).textContent=t}
function unlockAudio(){try{audioCtx??=new(window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==="suspended")audioCtx.resume()}catch{}}
function tone(kind){
 if(!soundOn)return;unlockAudio();if(!audioCtx)return;const t=audioCtx.currentTime,volume=Number(el.volume.value);const seq=kind==="card"?[[740,0,.055],[1040,.055,.09]]:kind==="wrong"?[[160,0,.08]]:kind==="finish"?[[440,0,.11],[550,.11,.11],[660,.22,.2]]:kind==="count"?[[530,0,.08]]:[[300,0,.025]];
 for(const [pitch,offset,len] of seq){const osc=audioCtx.createOscillator(),gain=audioCtx.createGain();osc.type=kind==="wrong"?"triangle":"sine";osc.frequency.value=pitch;gain.gain.setValueAtTime(0,t+offset);gain.gain.linearRampToValueAtTime(.13*volume,t+offset+.008);gain.gain.exponentialRampToValueAtTime(.0001,t+offset+len);osc.connect(gain).connect(audioCtx.destination);osc.start(t+offset);osc.stop(t+offset+len+.005)}
}
function speak(text){if(!("speechSynthesis"in window)){msg("このブラウザでは読み上げを利用できません。",true);return false}const utter=new SpeechSynthesisUtterance(text);const voices=speechSynthesis.getVoices(),voice=voices.find(v=>v.lang.toLowerCase().startsWith("en-us")&&v.localService)||voices.find(v=>v.lang.toLowerCase().startsWith("en-gb")&&v.localService)||voices.find(v=>v.lang.toLowerCase().startsWith("en"));if(voice)utter.voice=voice;utter.lang=voice?.lang||"en-US";utter.rate=.95;utter.volume=Math.max(.08,Math.min(1,Number(el.volume.value)*2));utter.onerror=e=>{if(!["interrupted","canceled"].includes(e.error))msg("音声の再生に失敗しました。試聴を確認してください。",true)};speechSynthesis.cancel();speechSynthesis.speak(utter);return true}
function playCard(){if(engine&&(game.mode==="listen"||el.tts.checked))speak(engine.card[0])}
function cardText(){
 if(!engine)return;const target=engine.card[0],listen=game.mode==="listen";el.target.replaceChildren();
 if(listen){const a=document.createElement("span");a.className="good";a.textContent=target.slice(0,engine.pos);el.target.append(a,document.createTextNode("·".repeat(Math.min(target.length-engine.pos,80))));el.hint.textContent="音声を聞いて入力 "+(engine.pos)+"/"+target.length}
 else{const a=document.createElement("span"),b=document.createElement("span");a.className="good";a.textContent=target.slice(0,engine.pos);b.className="current";b.textContent=target[engine.pos]||"";el.target.append(a,b,document.createTextNode(target.slice(engine.pos+1)));el.hint.textContent=engine.card[1]||"Type the English text."}
 el.typing.value=listen?target.slice(0,engine.pos):target.slice(0,engine.pos);
}
function updateHud(now){const s=engine.snapshot(now);el.timer.textContent=Math.max(0,game.duration-(now-engine.start)/1000).toFixed(1);el.score.textContent=s.score.toLocaleString();el.combo.textContent=s.combo;el.wpm.textContent=s.wpm;el.accuracy.textContent=s.good+s.bad?s.accuracy+"%":"—";
 const left=Math.max(0,1-(now-engine.cardStart)/(engine.cardDuration*1000));const belt=el.card.parentElement;const distance=Math.max(0,belt.clientWidth-el.card.offsetWidth-56);el.card.style.transform="translateX("+Math.round(distance*left)+"px)";el.cardTime.style.width=(100*left)+"%";
 if(game.online&&now>=engine.start&&now-(game.lastProgress||0)>=650&&!game.progressBusy){const cfg=game,client=online;cfg.lastProgress=now;cfg.progressBusy=true;client.progress(cfg.id,cfg.group,s,"playing",cfg.code).catch(e=>{if(game===cfg)onlineMsg("通信中："+e.message)}).finally(()=>cfg.progressBusy=false);raceProgress[client.uid]={...s,status:"playing"};renderLanes()}
}
function setLocked(lock){for(const k of ["mode","level","duration","custom","applyCustom","resetCustom","start"])el[k].disabled=lock;el.stop.disabled=!lock;el.retry.disabled=lock;el.replay.disabled=!lock;el.typing.disabled=!lock;el.launch.disabled=lock||starting||leagueRunning();el.leagueStart.disabled=lock||starting||leagueRunning();syncAssignmentControls()}
function countdownStart(cfg,startAt){
 if(game||ending)return;unlockAudio();game=cfg;el.result.hidden=true;el.roundStatus.textContent="COUNTDOWN";el.typing.value="";setLocked(true);el.typing.disabled=true;el.replay.disabled=true;el.cardLabel.textContent="READY";el.target.textContent="3 · 2 · 1";el.hint.textContent="準備してください";el.card.style.transform="translateX(0)";
 let last=null;
 function count(){const now=cfg.online?online.now():Date.now();const secs=Math.ceil((startAt-now)/1000);if(!game||game!==cfg)return;if(secs>0){el.timer.textContent=String(secs);el.target.textContent=String(secs);if(secs!==last){tone("count");last=secs};raf=requestAnimationFrame(count);return}
 engine=new Engine({deck:cfg.deck,seed:cfg.seed,mode:cfg.mode,level:cfg.level,duration:cfg.duration,start:startAt});el.roundStatus.textContent="LIVE";el.cardLabel.textContent=cfg.online?"CLASS RACE":"TYPE TO SCORE";el.typing.disabled=false;el.replay.disabled=false;el.typing.focus();cardText();playCard();msg("入力スタート！");raf=requestAnimationFrame(loop)}
 count();
}
function launchSolo(){
 if(game||ending||loadingAssignment||joined)return;
 if(el.mode.value==="listen"&&!("speechSynthesis"in window)){msg("読み上げ機能を備えたブラウザで利用してください。",true);return}
 const s=settings();persistSettings();el.raceLanes.hidden=true;const cfg={...s,deck:deckFor(s.mode,s.level,custom),seed:crypto.getRandomValues(new Uint32Array(1))[0],online:false};countdownStart(cfg,Date.now()+3000);
}
function loop(){if(!engine||!game)return;const now=game.online?online.now():Date.now(),ev=engine.tick(now);
 if(ev==="finished"){finish(false);return}if(ev==="miss"){tone("wrong");cardText();playCard();msg("時間切れ！ 次のお題へ。",true)}updateHud(now);raf=requestAnimationFrame(loop)}
function handleKey(e){
 if(!engine||!game||e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.key==="Backspace"||e.key==="Delete"){e.preventDefault();return}
 if(e.key.length!==1)return;
 e.preventDefault();const now=game.online?online.now():Date.now();const event=engine.key(e.key,now);if(event==="ignore")return;if(event==="finished"){finish(false);return}
 if(event==="wrong"){tone("wrong");el.card.classList.add("bad");setTimeout(()=>el.card.classList.remove("bad"),140);msg("もう一度、正しいキーを入力。",true)}
 else if(event==="correctCard"){tone("card");msg("Nice! + コンボ");playCard()}
 else{tone("key");msg("その調子！")}
 cardText();updateHud(now);
}
el.typing.addEventListener("keydown",handleKey);
el.typing.addEventListener("beforeinput",e=>{e.preventDefault();if(e.inputType==="insertText"&&e.data?.length===1)handleKey({key:e.data,preventDefault(){}})});
el.typing.addEventListener("paste",e=>e.preventDefault());el.typing.addEventListener("drop",e=>e.preventDefault());
function resultRender(stats,review,aborted){
 el.result.hidden=false;el.resultStats.replaceChildren();
 for(const [label,value] of [["SCORE",stats.score.toLocaleString()],["WPM",stats.wpm],["正確性",stats.accuracy+"%"],["正解語数",stats.words]]){const d=document.createElement("div"),s=document.createElement("small"),b=document.createElement("strong");s.textContent=label;b.textContent=value;d.append(s,b);el.resultStats.append(d)}
 el.review.replaceChildren();if(aborted){el.review.textContent="中断したため成績は記録しませんでした。"}else if(review.length){const p=document.createElement("p");p.textContent="復習："+[...new Set(review)].slice(0,10).join(" / ");el.review.append(p)}else{el.review.textContent="クリア！ よくできました。"}
}
function updateLocal(){const s=aggregate(saved.records,"all")[0]||{points:0,best:0,words:0};el.totalScore.textContent=s.points.toLocaleString();el.bestWpm.textContent=s.best;el.totalWords.textContent=s.words.toLocaleString()}
function finish(aborted){
 if(!game||ending)return;ending=true;cancelAnimationFrame(raf);if(window.speechSynthesis)speechSynthesis.cancel();
 const cfg=game,previous=engine,client=online,now=cfg.online?client.now():Date.now(),name=saved.nickname;
 const stats=previous?.snapshot(now)||{score:0,wpm:0,accuracy:0,words:0,good:0,bad:0,seconds:.01,combo:0,maxCombo:0,missed:0};
 game=null;engine=null;el.roundStatus.textContent=aborted?"STOP":"FINISH";el.card.style.transform="none";el.cardLabel.textContent=aborted?"STOPPED":"RACE COMPLETE";el.target.textContent=aborted?"Try again!":"Great work!";el.hint.textContent="WPM "+stats.wpm+" · SCORE "+stats.score;el.typing.value="";setLocked(false);el.retry.disabled=joined;el.start.disabled=joined;resultRender(stats,previous?.review||[],aborted);
 if(!aborted){tone("finish");saved.records.push({...stats,timestamp:Date.now(),id:saved.localId,name});saved.records=saved.records.slice(-MAX_HISTORY);save();updateLocal();renderRanks();
  if(cfg.online){
   const sameRoom=()=>joined&&online===client&&client.code===cfg.code;
   const tournament=Boolean(cfg.leagueId);
   if(sameRoom())onlineMsg(tournament?"ラウンド終了。成績送信中。次は自動で組み替えます。":"成績送信中…。次の対戦は再度「準備OK」。");
   // 次のラウンドのタイマーと成績送信を独立させる。送信先は終了したラウンドに固定。
   const submit=()=>client.finish(cfg.id,cfg.group,stats,name,cfg.code);
   submit().catch(()=>new Promise(resolve=>setTimeout(resolve,1200)).then(submit)).then(()=>{if(sameRoom()&&!game)onlineMsg(tournament?"ラウンド成績を記録しました。大会終了まで自動で再マッチングします。":"対戦成績を記録しました。次の対戦は再度「準備OK」。")}).catch(e=>{if(sameRoom())onlineMsg("一部の対戦成績を送信できません（端末には保存済み）："+e.message)});
  }
 }
 if(cfg.online&&joined){ready=false;renderReady();if(aborted)onlineMsg("対戦から離脱しました。次のレースに参加できます。")}
 ending=false;syncAssignmentControls();msg(aborted?"プレイを中断しました。":"お疲れさまでした！");
}

function rankRows(){const rows=joined?roomRecords:saved.records;if(joined&&el.period.value==="league"&&league){const ids=new Set(league.rounds.map(r=>r.id));return rows.filter(r=>ids.has(r.round))}return rows}
function leagueRunning(){return Boolean(joined&&league&&league.endAt>(online?.now()||Date.now()))}
function handleLeague(value){const old=league?.id;league=value;if(!league){el.leaguePeriod.disabled=true;el.leaguePeriod.hidden=true;if(el.period.value==="league")el.period.value="all";el.leagueStatus.hidden=true;renderReady();renderRanks();return}el.leaguePeriod.hidden=false;el.leaguePeriod.disabled=false;if(league.id!==old)el.period.value="league";renderRanks();renderReady();tickLeague()}
async function tickLeague(){
 if(!joined||!league||!online)return;
 const now=online.now(),remaining=Math.max(0,league.endAt-Math.max(now,league.startAt)),all=league.rounds,idx=all.findIndex(r=>r.startAt+r.duration*1000>now);
 const time=Math.ceil(remaining/1000),mm=Math.floor(time/60),ss=String(time%60).padStart(2,"0");
 el.leagueStatus.hidden=false;el.leagueStatus.textContent=idx<0?"🏆 大会終了 · 今回の大会ランキング":("🏆 第 "+(idx+1)+"/"+all.length+" ラウンド · 大会残り "+mm+":"+ss);
 renderReady();
 if(idx<0||online.owner||game||ending||leagueFetching)return;
 const r=all[idx];if(seenRounds.has(r.id)||now<r.startAt-10000)return;
 if(now>r.startAt+3000){seenRounds.add(r.id);return}
 leagueFetching=true;try{const meta=await online.roundMeta(r.id);if(meta&&joined&&league?.rounds.some(v=>v.id===r.id)&&!game&&!ending)handleRound(r.id,meta)}catch(e){onlineMsg("大会データを取得できませんでした："+e.message)}finally{leagueFetching=false}
}
setInterval(tickLeague,250);
function renderRanks(){
 const data=rankRows(),metric=el.metric.value;
 const rows=aggregate(data,el.period.value).sort((a,b)=>b[metric]-a[metric]||b.points-a.points||a.name.localeCompare(b.name));el.rankList.replaceChildren();el.lbScope.textContent=joined?"クラス内":"この端末";
 if(!rows.length){const p=document.createElement("p");p.className="muted";p.textContent="まだ記録がありません。";el.rankList.append(p);return}
 rows.forEach((v,i)=>{const d=document.createElement("div"),rank=document.createElement("div"),name=document.createElement("div"),small=document.createElement("small"),strong=document.createElement("strong");d.className="rank";rank.className="rank-n";rank.textContent=String(i+1).padStart(2,"0");name.className="rank-name";name.textContent=v.name;small.textContent=v.games+"回 · "+v.best+" WPM · "+v.accuracy+"%";name.append(small);strong.textContent=metric==="accuracy"?v.accuracy+"%":Number(v[metric]).toLocaleString();d.append(rank,name,strong);el.rankList.append(d)})
}
function renderLanes(){
 if(!game?.online&&!roundQueue)return;
 const cfg=game?.online?game:roundQueue;const participants=Object.entries(cfg.assignments).filter(([id,g])=>String(g)===String(cfg.group));if(!participants.length)return;const max=Math.max(200,...participants.map(([id])=>raceProgress[id]?.score||0))*1.08;el.raceLanes.replaceChildren();el.raceLanes.hidden=false;
 for(const [id] of participants){const v=raceProgress[id]||{score:0};const lane=document.createElement("div"),name=document.createElement("span"),bar=document.createElement("div"),fill=document.createElement("div"),points=document.createElement("span");lane.className="lane"+(id===online.uid?" self":"");name.textContent=(roster[id]?.name||"Player")+(id===online.uid?" (自分)":"");bar.className="race-bar";fill.className="race-fill";fill.style.width=Math.min(100,v.score/max*100)+"%";bar.append(fill);points.textContent=v.status==="finished"?"🏁 "+v.score:v.score;lane.append(name,bar,points);el.raceLanes.append(lane)}
}
function renderMembers(){el.members.replaceChildren();for(const [id,m] of Object.entries(roster)){if(!m.online&&!m.teacher)continue;const span=document.createElement("span");span.className="member"+(m.ready?" ready":"");span.textContent=(m.teacher?"教員 ":"")+(m.ready?"✓ ":"")+m.name;el.members.append(span)}const n=Object.values(roster).filter(m=>m.ready&&m.online&&!m.teacher).length;el.roomHint.textContent="準備OK："+n+"人 / "+Object.values(roster).filter(m=>m.online&&!m.teacher).length+"人"}
function renderReady(){el.ready.textContent=ready?"準備を解除":"準備OK";el.ready.disabled=!joined||online.owner||!!game||ending||leagueRunning();el.launch.disabled=starting||!!game||leagueRunning();el.leagueStart.disabled=starting||!!game||leagueRunning();}
function showRoom(){joined=true;ready=false;el.onlineSetup.hidden=true;el.room.hidden=false;el.teacher.hidden=!online.owner;el.ready.hidden=online.owner;el.codeText.textContent=online.code;el.onlineTag.textContent="CONNECTED";el.network.textContent="クラスルーム";el.start.disabled=true;el.retry.disabled=true;renderReady();renderMembers();renderRanks();syncAssignmentControls();tickLeague();onlineMsg(online.owner?"参加者にルームコードを共有してください。":"「準備OK」を押して待ってください。")}
function resetRoomUI(){joined=false;ready=false;league=null;el.leaguePeriod.disabled=true;el.leaguePeriod.hidden=true;el.leagueStatus.hidden=true;if(el.period.value==="league")el.period.value="all";roster={};roomRecords=[];raceProgress={};roundQueue=null;el.onlineSetup.hidden=false;el.room.hidden=true;el.onlineTag.textContent=configured?"READY":"OFFLINE";el.network.textContent="個人プレイ";el.start.disabled=!!game;el.retry.disabled=!!game;el.raceLanes.hidden=true;renderRanks();syncAssignmentControls()}
function handleRound(id,meta){
 if(!joined||seenRounds.has(id))return;seenRounds.add(id);if(!meta?.assignments)return;if(meta.startAt+meta.duration*1000<=online.now())return;
 const group=meta.assignments[online.uid];if(group===undefined){if(online.owner){onlineMsg("対戦開始： "+Object.keys(meta.assignments).length+"人。成績は順次ランキングに表示します。");}else onlineMsg("準備済みの生徒が対戦中です。次回をお待ちください。");return}
 if(game||ending)return;ready=false;renderReady();const cfg={...meta,id,online:true,group,code:online.code,leagueId:league?.rounds.some(r=>r.id===id)?league.id:null};roundQueue=cfg;raceProgress={};online.watchProgress(id,group,(v)=>{raceProgress=v||{};renderLanes()});renderLanes();countdownStart(cfg,meta.startAt);roundQueue=null;onlineMsg("グループ "+group+"："+Object.keys(meta.assignments).filter(id=>meta.assignments[id]===group).length+"人で対戦。");
}
const demoLoopback=location.hostname==="127.0.0.1"&&new URLSearchParams(location.search).get("emulator")==="1";
async function getOnline(){
 if(onlineInit)return onlineInit;onlineInit=(async()=>{if(!configured&&!demoLoopback)throw Error("クラス対戦はFirebase初期設定後に利用できます。個人練習・端末内ランキングは利用可能です。");online=new Online({emulator:demoLoopback,connection:state=>{el.network.textContent=state?(joined?"クラスルーム":"接続可能"):"通信待機";el.onlineTag.textContent=state?"READY":"OFFLINE"},error:e=>onlineMsg(e.message||String(e)),members:m=>{roster=m;renderMembers();if(online?.uid&&m[online.uid]){ready=!!m[online.uid].ready;renderReady()}renderLanes()},meta:m=>{el.closeRoom.disabled=!m.open;if(!m.open)onlineMsg("新規参加は締め切りました。")},records:r=>{roomRecords=r;renderRanks()},league:handleLeague,round:handleRound,closed:()=>{if(joined){if(game)finish(true);resetRoomUI();el.connectionMessage.textContent="ルームが削除されました。"}}});await online.init();return online})().catch(e=>{onlineInit=null;throw e});return onlineInit
}
function cleanName(){const s=el.nickname.value.trim().slice(0,18);saved.nickname=s||nameDefault;el.nickname.value=saved.nickname;save();return saved.nickname}
async function connectAction(create){if(game||ending)return;el.create.disabled=el.join.disabled=true;try{unlockAudio();const client=await getOnline();const name=cleanName();if(create)await client.create(name);else await client.join(el.roomCode.value,name);showRoom();save()}catch(e){onlineMsg(e.message||"接続できませんでした。")}finally{el.create.disabled=el.join.disabled=false}}
el.start.onclick=launchSolo;el.stop.onclick=()=>finish(true);el.retry.onclick=launchSolo;el.sound.onclick=()=>{soundOn=!soundOn;saved.sound=soundOn;el.sound.textContent=soundOn?"🔊 効果音":"🔇 効果音";el.sound.setAttribute("aria-pressed",String(soundOn));if(soundOn)tone("card");save()};el.volume.oninput=()=>{saved.volume=Number(el.volume.value);save()};el.tts.onchange=()=>{saved.tts=el.tts.checked;save()};$("previewVoice").onclick=()=>speak("Let's practice English together.");el.replay.onclick=()=>{if(engine)speak(engine.card[0])};
for(const k of ["mode","level","duration"]){el[k].onchange=()=>{persistSettings();if(k==="duration")el.timer.textContent=Number(el.duration.value).toFixed(1);if(el.mode.value==="listen")el.tts.checked=true}}
function clearSharedUrl(){if(location.hash.startsWith("#assignment="))history.replaceState(null,"",location.pathname+location.search);el.shareOutput.hidden=true}
function syncAssignmentControls(){const student=joined&&!online?.owner,lock=!!game||ending||loadingAssignment;el.csvTools.hidden=student;el.assignmentStatus.hidden=student;el.customDetails.hidden=student;el.importCsv.disabled=lock||student;el.csvTemplate.disabled=lock||student;el.shareAssignment.disabled=lock||student||!custom.length;el.exportAssignment.disabled=lock||student||!custom.length;if(student)el.shareOutput.hidden=true;}
function installRows(rows,description,persist=true){
 custom=rows;el.custom.value=asCustomText(rows);el.customDetails.open=true;el.customInfo.textContent=rows.length+"件の課題を適用しました。";el.assignmentStatus.textContent=description;el.shareOutput.hidden=true;
 if(persist){clearSharedUrl();saved.customText=el.custom.value;save()}syncAssignmentControls()
}
function downloadCsv(rows,name){const blob=new Blob([csvText(rows)],{type:"text/csv;charset=utf-8"});const url=URL.createObjectURL(blob),link=document.createElement("a");link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
el.applyCustom.onclick=()=>{try{const rows=parseCustom(el.custom.value);if(!rows.length)throw Error("1行以上の課題を入力してください。");installRows(rows,"オリジナル課題 "+rows.length+"件を使用中。")}catch(e){el.customInfo.textContent=e.message}};
el.resetCustom.onclick=()=>{custom=[];saved.customText="";el.custom.value="";el.customInfo.textContent="標準課題に戻しました。";el.assignmentStatus.textContent="標準課題を使用中。";clearSharedUrl();save();syncAssignmentControls()};
el.importCsv.onclick=()=>el.csvFile.click();
el.csvFile.onchange=async()=>{const file=el.csvFile.files[0];if(!file)return;el.csvFile.value="";el.importCsv.disabled=true;try{if(file.size>256*1024)throw Error("CSVファイルは256KBまでです。");const rows=importCsv(decodeCsv(await file.arrayBuffer()));if(game||ending||joined&&!online?.owner)throw Error("ゲーム終了後、教員画面で読み込んでください。");installRows(rows,"CSV："+file.name+" ／ "+rows.length+"件を読み込みました。")}catch(e){el.assignmentStatus.textContent="読み込みエラー："+e.message+"（現在の課題は変更していません）"}finally{syncAssignmentControls()}};
el.csvTemplate.onclick=()=>downloadCsv([["library","図書館"],["Where is the station?","駅はどこですか。"],['He said, "Hello."',"彼は「こんにちは」と言った。"]],"Typing Arena 課題ひな形.csv");
el.exportAssignment.onclick=()=>{if(custom.length)downloadCsv(custom,"Typing Arena 課題.csv")};
el.shareAssignment.onclick=async()=>{try{if(!custom.length)return;const token=await encodeAssignment(settings(),custom);const url=new URL(location.pathname,location.origin);url.searchParams.set("v",VERSION);url.hash="assignment="+token;const link=url.href;if(link.length>8000){el.assignmentStatus.textContent="URLが長すぎるため「課題CSVを保存」で配布してください。";return}el.shareOutput.hidden=false;el.shareOutput.value=link;try{await navigator.clipboard.writeText(link);el.assignmentStatus.textContent="課題URLをコピーしました。生徒が開くと問題と設定が読み込まれます。"}catch{el.shareOutput.focus();el.shareOutput.select();el.assignmentStatus.textContent="下のURLをコピーして生徒に配布してください。"}}catch(e){el.assignmentStatus.textContent="課題URLの作成エラー："+e.message}};
async function loadSharedAssignment(){
 if(!location.hash.startsWith("#assignment="))return;loadingAssignment=true;el.start.disabled=true;syncAssignmentControls();
 try{const data=await decodeAssignment(location.hash.slice(12));el.mode.value=data.mode;el.level.value=data.level;el.duration.value=String(data.duration);el.timer.textContent=Number(data.duration).toFixed(1);if(data.mode==="listen")el.tts.checked=true;installRows(data.rows,"共有課題 "+data.rows.length+"件を読み込みました。個人プレイを開始できます。",false)}catch(e){el.assignmentStatus.textContent="共有課題の読み込みエラー："+e.message}finally{loadingAssignment=false;el.start.disabled=joined||!!game;syncAssignmentControls()}
}
el.create.onclick=()=>connectAction(true);el.join.onclick=()=>connectAction(false);el.ready.onclick=async()=>{try{unlockAudio();await online.setReady(!ready);onlineMsg(ready?"準備OK！開始を待っています。":"準備を解除しました。")}catch(e){onlineMsg(e.message)}};
el.launch.onclick=async()=>{starting=true;renderReady();try{await online.begin(settings(),Number(el.groupSize.value),el.matchKind.value)}catch(e){onlineMsg(e.message)}finally{starting=false;renderReady()}};
el.leagueStart.onclick=async()=>{starting=true;renderReady();try{await online.beginLeague(settings(),Number(el.groupSize.value),Number(el.leagueDuration.value));onlineMsg("大会を開始しました。生徒はラウンドごとに自動でマッチングされます。")}catch(e){onlineMsg(e.message)}finally{starting=false;renderReady()}};
el.leave.onclick=async()=>{if(game)await finish(true);await online.leave();resetRoomUI();onlineMsg("ルームから退出しました。")};
el.copyRoom.onclick=async()=>{try{await navigator.clipboard.writeText(online.code);onlineMsg("ルームコードをコピーしました。")}catch{onlineMsg("表示されているルームコードを共有してください。")}};
el.closeRoom.onclick=async()=>{try{await online.close();onlineMsg("新規参加を締め切りました。")}catch(e){onlineMsg(e.message)}};
const del=document.createElement("button");del.className="subtle full";del.textContent="ルームと成績を削除";del.onclick=async()=>{if(!confirm("このルームと全成績を削除しますか？ 元に戻せません。"))return;try{await online.deleteRoom();resetRoomUI();onlineMsg("ルームを削除しました。")}catch(e){onlineMsg(e.message)}};el.teacher.append(del);
el.period.onchange=el.metric.onchange=renderRanks;
el.csv.onclick=()=>{const data=rankRows(),rows=aggregate(data,el.period.value);const esc=v=>'"'+String(v).replace(/"/g,'""').replace(/^[=+\-@]/,"'$&")+'"';const csv="\uFEFF"+"nickname,points,correct_words,best_wpm,accuracy,games\r\n"+rows.map(r=>[r.name,r.points,r.words,r.best,r.accuracy,r.games].map(esc).join(",")).join("\r\n");const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));const link=document.createElement("a");link.href=url;link.download="Typing-Arena 成績.csv";link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
el.connectionMessage.textContent=configured?"ルームを作成するか、コードで参加してください。":"オンライン対戦にはFirebase設定が必要です。個人練習はすぐ使えます。";
el.timer.textContent=Number(el.duration.value).toFixed(1);updateLocal();renderRanks();syncAssignmentControls();if(custom.length)el.assignmentStatus.textContent="登録済み課題 "+custom.length+"件を使用中。";loadSharedAssignment();
