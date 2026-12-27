import {parseArenaCSV,initialGame,stepClock,applyAction,sortedPlayers,totalScore,buildBonus,escapeCSV,shuffle,MAX} from './arena-core.mjs?v=7';
import {validNickname} from './arena-expansion.mjs?v=7';
import {firebase,access,roomCode} from './arena-network.mjs';
const $=id=>document.getElementById(id),say=s=>$('msg').textContent=s;
let f,r,code='',members={},positions={},requests={},game=null,sessions={},deck=[],source=[],subs=[],timer=null,busy=false,stopRequested=false,ticking=false;
const ready=fetch('arena-sample.csv').then(r=>{if(!r.ok)throw Error('サンプルCSVを取得できません');return r.text()}).then(s=>{source=parseArenaCSV(s);showDeck('標準問題')}).catch(e=>say(e.message));
const showDeck=name=>$('deckInfo').textContent=name+'：'+source.length+'問';
const copy=x=>JSON.parse(JSON.stringify(x));
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function render(){
 $('count').textContent=Object.keys(members).length;$('roster').replaceChildren(...Object.values(members).map(m=>{let el=document.createElement('span');el.textContent=m.name;return el}));
 $('start').disabled=busy||!!game||!Object.keys(members).length||!source.length;$('stop').disabled=busy||game?.status!=='playing';$('delete').disabled=busy||game?.status==='playing';$('import').disabled=busy||!!game;
 if(game){$('remaining').textContent=Object.keys(game.coins||{}).length;$('generation').textContent=game.generation;let sec=game.status==='finished'?0:Math.max(0,Math.ceil((game.end-f.now())/1000));$('time').textContent=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')}
 const rows=sortedPlayers(game?.players,game?.rankMode).map(([id,p],i)=>{const row=document.createElement('tr');for(const v of [i+1,p.name,totalScore(p),p.earned,p.quizEarned||0,p.fieldEarned||0,buildBonus(p),p.coins,p.correct+' / '+p.attempts,p.picked,p.built,p.removed,p.treasures||0,p.mined||0,p.streak||0]){let cell=document.createElement('td');cell.textContent=v;row.append(cell)}return row});$('ranks').replaceChildren(...rows)
}
function watch(p,fn){subs.push(r.watch(p,fn,e=>say('同期エラー：'+e.message)))}
async function create(){
 await ready;f=await firebase();code=roomCode();r=access(f,code);const now=f.now();await r.set('meta',{owner:f.uid,created:now,expires:now+86400000,open:true});
 $('room').hidden=false;$('code').textContent=code;$('studentLink').href='arena.html?v=7&room='+code;$('create').disabled=true;
 watch('members',v=>{members=v||{};render()});watch('positions',v=>positions=v||{});watch('requests',v=>requests=v||{});say('ルームを作成しました。');timer=setInterval(tick,150);
}
async function start(){
 const m=await r.get('members')||{};if(!Object.keys(m).length||Object.keys(m).length>MAX)throw Error('参加人数は1〜40人です。');
 if(!source.length)throw Error('問題CSVを準備してください');
 if(Object.values(m).some(v=>!validNickname(v.name)))throw Error('ニックネームを4桁の番号＋英語名（例：0129ren）にしてください。旧バージョンで参加した場合は新しいルームを作成してください。');
 deck=shuffle(source);const next=initialGame(m,f.now(),{minutes:Number($('minutes').value),batchSize:Number($('batch').value),exploreMs:Number($('explore').value)*1000,manualReturn:$('returnMode').value==='manual',quizStartMode:$('quizStartMode').value,rankMode:$('rankMode').value,expansion:true,shopEnabled:$('shopEnabled').value==='on',eventsEnabled:$('eventsEnabled').value==='on',sabotage:$('sabotage').value==='on'});
 await r.update({'meta/open':false,game:next,'private/deck':deck});game=next;members=m;sessions={};say('大会開始！');render()
}
function diff(old,next,oldS,nextS){
 const out={};for(const k of ['status','generation','lootWave','nextLoot','event','eventIndex','nextEvent'])if(!eq(old[k],next[k]))out['game/'+k]=next[k]??null;
 for(const [id,p] of Object.entries(next.players))if(!eq(old.players[id],p))out['game/players/'+id]=p;
 for(const key of ['coins','blocks','holes','loot','barriers']){let a=old[key]||{},b=next[key]||{};if(key==='coins'&&old.generation!==next.generation){out['game/coins']=b;continue}for(const id of new Set([...Object.keys(a),...Object.keys(b)]))if(!eq(a[id],b[id]))out['game/'+key+'/'+id]=b[id]??null}
 for(const id of new Set([...Object.keys(oldS),...Object.keys(nextS)]))if(!eq(oldS[id]??null,nextS[id]??null))out['sessions/'+id]=nextS[id]??null;return out
}
async function tick(){
 if(ticking||busy||!game||game.status!=='playing'){if(game&&!busy)render();return}ticking=true;
 try{let now=f.now(),next=copy(game),q=copy(sessions);next.coins??={};next.blocks??={};next.holes??={};
 // All claims ordered and applied by a single teacher queue. A coin or block can
 // only be consumed once in this authoritative snapshot.
 const list=Object.entries(requests).filter(([uid,a])=>a?.seq===next.players[uid]?.ack+1).sort((a,b)=>a[1].at-b[1].at||a[0].localeCompare(b[0]));
 for(const [uid,req] of list)applyAction(next,q,deck,uid,req,positions[uid],now,Math.random,positions);
 if(stopRequested){next.status='finished';for(const id of Object.keys(q))q[id]=null;stopRequested=false}else stepClock(next,q,deck,now);
 const updates=diff(game,next,sessions,q);if(Object.keys(updates).length){await r.update(updates);game=next;sessions=q}
 if(game.status==='finished')say('大会終了。成績CSVを保存できます。');render()
 }catch(e){say('同期エラー：'+e.message)}finally{ticking=false}
}
function run(id,fn){$(id).onclick=async()=>{if(busy)return;busy=true;$(id).disabled=true;try{await fn()}catch(e){say(e.message)}finally{busy=false;render();if(!code)$('create').disabled=false}}}
run('create',create);run('start',start);run('import',async()=>{if(game)throw Error('大会開始前に読み込んでください');const file=$('csv').files[0];if(!file||file.size>300000)throw Error('300KB以内のCSVを選択してください');source=parseArenaCSV(await file.text());showDeck(file.name);say('CSVを読み込みました')});
$('stop').onclick=()=>{stopRequested=true;$('stop').disabled=true;tick()};
$('copy').onclick=async()=>{await navigator.clipboard.writeText($('studentLink').href);say('生徒用URLをコピーしました')};
$('download').onclick=()=>{const rows=[['順位','ニックネーム','総合得点','累計獲得','クイズ獲得','探索獲得','建築点','所持','正解数','回答数','拾ったコイン数','現存建築数','相手撤去数','宝箱','鉱脈','連続正解'],...sortedPlayers(game?.players,game?.rankMode).map(([uid,p],i)=>[i+1,p.name,totalScore(p),p.earned,p.quizEarned||0,p.fieldEarned||0,buildBonus(p),p.coins,p.correct,p.attempts,p.picked,p.built,p.removed,p.treasures||0,p.mined||0,p.streak||0])];const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(row=>row.map(escapeCSV).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='VocabCraft_Arena_'+code+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)};
run('delete',async()=>{if(game?.status==='playing')throw Error('先に大会を終了してください');if(!confirm('このルームと成績データを削除しますか？'))return;await r.remove('');clearInterval(timer);for(const unsub of subs)unsub();subs=[];game=null;sessions={};requests={};positions={};members={};code='';$('room').hidden=true;say('ルームを削除しました。')});
await ready;render()
