// Arena 3.4 — host-authoritative encounter events. No additional Firebase paths
// or client-writable game state. Existing pick/answer request channels are reused.
export const RULES=Object.freeze({freezeMs:5000,freezeCooldown:30000,monsterInterval:30000,monsterMs:15000,monsterHP:3,monsterReward:15,monsterPenalty:5,monsterSpeed:3.7,ballRange:12,ballMax:3,duelMs:15000,offerMs:8000,duelWin:15,duelOther:3,duelCooldown:30000,pairCooldown:60000,resultMs:4000,encounterCap:30});
const WORDS=['a glass of water','I like English','take a picture','go to school','read a book','play the piano','a beautiful day','see you tomorrow','my favorite food','a new idea','open the window','in the morning','have a good time','a walk in the park','listen to music','learn a new word'];
const SPOTS=[[-23,0],[-16,-17],[-9,4],[-3,-12],[4,7],[12,-17],[21,-2],[24,15],[-23,20],[-8,17],[6,20],[18,17],[-16,-23],[0,-23],[17,-23],[25,-25],[-24,-6],[24,4]];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const norm=s=>String(s??'').trim().toLowerCase().replace(/\s+/g,' ');
export const duelFor=(g,uid)=>Object.values(g?.encounter?.duels||{}).find(d=>(d.a===uid||d.b===uid)&&d.phase!=='done');
export const duelActive=(g,uid)=>duelFor(g,uid)?.phase==='active';
const canExplore=(g,s,uid,now,buffer=0)=>!!g.players[uid]&&!s[uid]&&!duelActive(g,uid)&&g.players[uid].nextAt>now+buffer;
const frozen=(p,now)=>(p?.effects?.freeze||0)>now;
const pair=(a,b)=>[a,b].sort().join('|');
const recent=(pos,now)=>pos&&Number.isFinite(pos.x)&&Number.isFinite(pos.y)&&Number.isFinite(pos.z)&&Math.abs(now-pos.at)<=5000;
function say(e,now,text){e.serial=(e.serial||0)+1;e.notice={seq:e.serial,text,until:now+4200}}
export function encountersInitial(now,settings){return settings.encounters?{freezeEnabled:settings.freezeEnabled!==false,monsterEnabled:settings.monsterEnabled!==false,duelEnabled:settings.duelEnabled!==false,nextItemAt:now,nextMonsterAt:now+RULES.monsterInterval,freezeReadyAt:0,serial:0,wave:0,duelSerial:0,items:{},duels:{},pairCooldown:{}}:null}
function spawnItems(g,e,now,walkable){
 const items=e.items??={};for(const [id,item] of Object.entries(items))if(item.until<=now)delete items[id];
 const existing=Object.values(items),types=[];
 if(e.freezeEnabled&&!existing.some(i=>i.kind==='freeze'))types.push('freeze');
 if(e.monsterEnabled)for(let i=existing.filter(v=>v.kind==='ball').length;i<8;i++)types.push('ball');
 let used=new Set(existing.map(i=>Math.floor(i.x)+','+Math.floor(i.z)));
 const start=Math.floor(now/1000)%SPOTS.length;
 for(const kind of types){for(let i=0;i<SPOTS.length;i++){const [x,z]=SPOTS[(start+i)%SPOTS.length],k=x+','+z;if(used.has(k)||!walkable(g,x,z))continue;used.add(k);e.serial++;items['i'+e.serial]={x:x+.5,y:.82,z:z+.5,kind,until:now+45000};break}}
 e.nextItemAt=now+12000;
}
function spawnMonster(g,s,e,now,positions,walkable){
 if(!e.monsterEnabled)return;
 const candidates=Object.entries(positions).filter(([uid,p])=>recent(p,now)&&canExplore(g,s,uid,now)&&!frozen(g.players[uid],now));
 if(!candidates.length){e.nextMonsterAt=now+RULES.monsterInterval;return}
 const anchor=candidates[e.wave%candidates.length][1];let loc=null;
 for(let r=11;r<=17&&!loc;r++)for(let i=0;i<8;i++){let a=i*Math.PI/4,x=Math.floor(anchor.x+Math.cos(a)*r),z=Math.floor(anchor.z+Math.sin(a)*r);if(walkable(g,x,z)){loc={x:x+.5,z:z+.5};break}}
 if(!loc){loc=SPOTS.find(([x,z])=>walkable(g,x,z));if(loc)loc={x:loc[0]+.5,z:loc[1]+.5}}
 e.nextMonsterAt=now+RULES.monsterInterval;if(!loc)return;
 e.wave=(e.wave||0)+1;e.monster={...loc,y:0,id:'m'+e.wave,start:now,until:Math.min(now+RULES.monsterMs,g.end),lastTick:now,hp:RULES.monsterHP,caught:{}};say(e,now,'青いモンスターが出現！ 逃げるか、ボールで撃退！')
}
function award(p,n){const v=Math.max(0,Math.min(n,RULES.encounterCap-(p.encounterRound||0)));p.encounterRound=(p.encounterRound||0)+v;p.coins+=v;p.earned+=v;p.fieldEarned=(p.fieldEarned||0)+v;return v}
function endDuel(g,e,d,now){
 const a=d.answers?.[d.a],b=d.answers?.[d.b];let winner='',tie=false;
 if(a&&b){if(a.at===b.at)tie=true;else winner=a.at<b.at?d.a:d.b}else if(a)winner=d.a;else if(b)winner=d.b;
 d.rewards={};const earn=(id,n)=>{const p=g.players[id],v=award(p,n);d.rewards[id]=v;p.duelEarned=(p.duelEarned||0)+v};
 if(tie){earn(d.a,8);earn(d.b,8)}else if(winner){earn(winner,RULES.duelWin);const other=winner===d.a?d.b:d.a;if(d.answers?.[other])earn(other,RULES.duelOther)}
 d.phase='done';d.winner=winner;d.tie=tie;d.until=now+RULES.resultMs;
 for(const id of [d.a,d.b])g.players[id].duelReadyAt=now+RULES.duelCooldown;
 (e.pairCooldown??={})[pair(d.a,d.b)]=now+RULES.pairCooldown;
 say(e,now,winner?g.players[winner].name+' さんがタイピング対戦に勝利！':tie?'タイピング対戦は引き分け！':'タイピング対戦終了');
}
export function tickEncounters(g,s,now,positions={},ctx={}){
 const e=g.encounter;if(!e)return false;
 const walkable=ctx.walkable||(()=>true),safe=ctx.safe||((x,z)=>({x,y:6,z}));let dirty=false;
 e.items??={};e.duels??={};e.pairCooldown??={};
 for(const [id,until] of Object.entries(e.pairCooldown))if(until<=now){delete e.pairCooldown[id];dirty=true}
 if(now>=e.nextItemAt){spawnItems(g,e,now,walkable);dirty=true}
 for(const [id,d] of Object.entries(e.duels)){
  if(d.phase==='offer'&&(now>=d.until||!canExplore(g,s,d.a,now)||!canExplore(g,s,d.b,now))){delete e.duels[id];dirty=true}
  else if(d.phase==='active'&&now>=d.deadline){endDuel(g,e,d,now);dirty=true}
  else if(d.phase==='done'&&now>=d.until){delete e.duels[id];dirty=true}
 }
 if(e.notice&&now>=e.notice.until){delete e.notice;dirty=true}
 if(now>=e.nextMonsterAt){spawnMonster(g,s,e,now,positions,walkable);dirty=true}
 const m=e.monster;
 if(m&&now>=m.until){delete e.monster;dirty=true}
 else if(m&&m.hp>0){
  const dt=Math.min(.5,Math.max(0,(now-m.lastTick)/1000));m.lastTick=now;
  const targets=Object.entries(positions).filter(([id,p])=>recent(p,now)&&canExplore(g,s,id,now)&&!frozen(g.players[id],now)&&!m.caught?.[id]&&Math.abs(p.y-m.y)<2.5).sort((a,b)=>dist(a[1],m)-dist(b[1],m));
  if(targets.length&&dt>0){const [uid,tar]=targets[0],angle=Math.atan2(tar.z-m.z,tar.x-m.x),step=Math.min(dist(tar,m),RULES.monsterSpeed*dt);
   for(const off of [0,.9,-.9,1.57,-1.57,Math.PI]){const nx=m.x+step*Math.cos(angle+off),nz=m.z+step*Math.sin(angle+off);if(walkable(g,Math.floor(nx),Math.floor(nz))){m.x=nx;m.z=nz;break}}
   for(const [id,p] of targets){if(dist(p,m)>1.1||Math.abs(p.y-m.y)>1.4)continue;m.caught??={};m.caught[id]=true;const pl=g.players[id];const lost=Math.min(RULES.monsterPenalty,pl.coins);pl.coins-=lost;const dst=safe(p.x+(p.x>=m.x?5:-5),p.z+5);pl.warp={seq:'caught'+m.id+id,x:dst.x,y:dst.y,z:dst.z};pl.feedback='モンスターに捕まった！ −'+lost+'コイン';say(e,now,pl.name+' さんがモンスターに捕まった！')}
  }dirty=true
 }
 return dirty
}
export function encounterAction(g,s,uid,req,rp,now,positions={},fail){
 const e=g.encounter;if(!e)return fail('イベントは無効です');const p=g.players[uid];e.duels??={};e.items??={};e.pairCooldown??={};const parts=String(req.id||'').split(':'),kind=parts[0],cmd=parts[1],target=parts[2];
 if(kind==='duel'&&cmd==='type'){
  const d=e.duels[target];if(!e.duelEnabled||!d||d.phase!=='active'||(d.a!==uid&&d.b!==uid)||req.at<d.start||req.at>d.deadline||d.answers?.[uid])return fail('対戦は終了しました');
  if(norm(req.answer)!==norm(d.text))return fail('もう一度、正確に入力！');
  (d.answers??={})[uid]={at:req.at};p.feedback='タイピング完了！';if(d.answers[d.a]&&d.answers[d.b])endDuel(g,e,d,now);return true;
 }
 if(!canExplore(g,s,uid,now)||frozen(p,now))return fail('探索中に使えます');
 if(kind==='power'&&cmd==='item'){
  const item=e.items[target];if(!item||item.until<=now||dist(rp,item)>1.05||Math.abs(rp.y+.82-item.y)>.7)return fail('アイテムがありません');
  p.power??={};if(item.kind==='freeze'){if(!e.freezeEnabled||p.power.freeze)return fail('フリーズは1個まで');p.power.freeze=1;p.feedback='フリーズ獲得！ Xキーまたはボタンで使える'}else{if(!e.monsterEnabled||(p.power.balls||0)>=RULES.ballMax)return fail('ボールは3個まで');p.power.balls=(p.power.balls||0)+1;p.feedback='ボール獲得！'}delete e.items[target];return true
 }
 if(kind==='power'&&cmd==='freeze'){
  if(!e.freezeEnabled||!p.power?.freeze)return fail('フリーズを拾ってください');if(e.freezeReadyAt>now)return fail('フリーズ再使用まで待ってください');
  const ids=Object.keys(g.players).filter(id=>id!==uid&&canExplore(g,s,id,now)&&!frozen(g.players[id],now));if(!ids.length)return fail('凍結できる相手がいません');
  for(const id of ids){const q=g.players[id];q.effects??={};q.effects.freeze=now+RULES.freezeMs}
  p.power.freeze=0;e.freezeReadyAt=now+RULES.freezeCooldown;say(e,now,p.name+' さんが全員を凍結させた！！');return true
 }
 if(kind==='power'&&cmd==='throw'){
  const m=e.monster;if(!e.monsterEnabled||!m||m.id!==target||m.hp<=0||now>=m.until)return fail('モンスターがいません');
  if(!p.power?.balls)return fail('ボールを拾ってください');if(dist(rp,m)>RULES.ballRange||Math.abs(rp.y-m.y)>4)return fail('モンスターに近づいて投げよう');
  if((p.lastThrowAt||0)+650>now)return fail('少し待ってください');p.lastThrowAt=now;p.power.balls--;m.hp--;m.shot={seq:++e.serial,at:now,x:rp.x,y:rp.y+1.4,z:rp.z,tx:m.x,ty:m.y+1.2,tz:m.z};
  if(m.hp===0){m.until=now+800;const awarded=award(p,RULES.monsterReward);p.monsterWins=(p.monsterWins||0)+1;say(e,now,p.name+' さんがモンスターを撃退！ +'+awarded+'コイン')}else p.feedback='命中！ 残り '+m.hp+' 回';return true
 }
 if(kind==='duel'&&cmd==='invite'){
  const other=g.players[target],pos=positions[target];if(!e.duelEnabled||target===uid||!other||!canExplore(g,s,uid,now,20000)||!canExplore(g,s,target,now,20000)||frozen(other,now)||!recent(pos,now)||dist(rp,pos)>3.1||Math.abs(rp.y-pos.y)>2)return fail('近くの仲間に近づいて対戦しよう');
  if(duelFor(g,uid)||duelFor(g,target)||(p.duelReadyAt||0)>now||(other.duelReadyAt||0)>now||(e.pairCooldown[pair(uid,target)]||0)>now)return fail('相手が対戦中、または再戦待ちです');
  const id='d'+(++e.duelSerial);e.duels[id]={id,a:uid,b:target,phase:'offer',until:now+RULES.offerMs};p.feedback='対戦を申し込みました';return true
 }
 if(kind==='duel'&&(cmd==='accept'||cmd==='decline')){
  const d=e.duels[target];if(!e.duelEnabled||!d||d.phase!=='offer'||d.b!==uid||now>=d.until)return fail('対戦の誘いは終了しました');
  if(cmd==='decline'){delete e.duels[target];g.players[d.a].duelReadyAt=now+5000;return true}
  const pos=positions[d.a];if(!canExplore(g,s,d.a,now,18000)||!canExplore(g,s,uid,now,18000)||frozen(g.players[d.a],now)||!recent(pos,now)||dist(rp,pos)>4||Math.abs(rp.y-pos.y)>2){delete e.duels[target];return fail('対戦相手が離れたか、クイズが近づきました')}
  d.phase='active';d.start=now+1200;d.deadline=Math.min(d.start+RULES.duelMs,g.end);d.text=WORDS[(e.duelSerial+Math.floor(now/1000))%WORDS.length];d.answers={};delete d.until;return true
 }
 return fail('イベント操作を確認してください')
}
