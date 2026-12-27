export const VERSION="1.0.3";
const WORDS=[
["school","学校"],["friend","友達"],["library","図書館"],["teacher","先生"],["water","水"],["morning","朝"],["people","人々"],["music","音楽"],["study","勉強する"],["family","家族"],["happy","幸せな"],["animal","動物"],["window","窓"],["city","都市"],["travel","旅行する"],["picture","写真"],["weather","天気"],["minute","分"],["lunch","昼食"],["bus","バス"],["shop","店"],["train","電車"],["answer","答え"],["question","質問"],["listen","聞く"],["speak","話す"],["read","読む"],["write","書く"],["start","始める"],["finish","終える"],["borrow","借りる"],["prepare","準備する"],["visitor","訪問者"],["festival","祭り"],["sandwich","サンドイッチ"],["customer","客"],["passenger","乗客"],["choose","選ぶ"],["different","異なる"],["important","重要な"],["practice","練習する"],["information","情報"],["comfortable","快適な"],["experience","経験"],["pronunciation","発音"],["understand","理解する"],["conversation","会話"],["interesting","興味深い"],["remember","覚えている"],["together","一緒に"],["vegetable","野菜"],["restaurant","レストラン"],["environment","環境"]];
const SENTENCES=[
["I like music.","私は音楽が好きです。"],["Where is the station?","駅はどこですか。"],["I go to school by bus.","私はバスで学校へ行きます。"],["What time is it?","何時ですか。"],["She has a dog.","彼女は犬を飼っています。"],["Open the window, please.","窓を開けてください。"],["I want some water.","水が欲しいです。"],["He works at a shop.","彼はお店で働いています。"],["Do you play tennis?","テニスをしますか。"],["Let's go to the library.","図書館へ行きましょう。"],["My sister likes books.","私の姉は本が好きです。"],["We have lunch at noon.","私たちは正午に昼食をとります。"],["How many books do you have?","本を何冊持っていますか。"],["The train leaves at three fifteen.","電車は3時15分に出発します。"],["I went to the park yesterday.","昨日、公園に行きました。"],["My friend is waiting for me.","友達が私を待っています。"],["We are going to make sandwiches.","サンドイッチを作る予定です。"],["Please tell me how to get there.","そこへの行き方を教えてください。"],["I found a book about animals.","動物についての本を見つけました。"],["How long does it take to get there?","そこへ行くのにどれくらいかかりますか。"],["We decided to try something new.","新しいことに挑戦することにしました。"],["I think this plan is better than that one.","こちらの計画の方がよいと思います。"],["Because it was raining, we stayed at home.","雨が降っていたので家にいました。"],["The woman showed us where the books were.","その女性は本の場所を教えてくれました。"],["They want to know what happened yesterday.","彼らは昨日何が起きたか知りたいのです。"],["If you practice every day, you will improve.","毎日練習すれば上達します。"],["I hope many people will visit our school festival.","多くの人が学校祭に来てくれるといいです。"],["Could you tell me which bus goes to the museum?","どのバスが博物館へ行くか教えてください。"]];
export function normalizePair(en,ja="",label="課題"){
 if(typeof en!=="string"||typeof ja!=="string")throw Error(label+"：英文と訳は文字列で指定してください。");
 const target=en.trim().replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/\s+/g," ");
 const hint=ja.trim().replace(/\s+/g," ");
 if(!target||target.length>150||!/^[\x20-\x7E]+$/.test(target)||!/[A-Za-z]/.test(target))throw Error(label+"：英数字・半角記号で150文字以内の英文を指定してください。");
 if(hint.length>150)throw Error(label+"：日本語訳は150文字以内にしてください。");
 return [target,hint];
}
export function parseCustom(text){
 const rows=text.split(/\r?\n/).filter(s=>s.trim());
 if(rows.length>150)throw Error("課題は150行までです。");
 return rows.map((row,i)=>{const d=row.includes("\t")?"\t":"|",pos=row.indexOf(d);return normalizePair(pos<0?row:row.slice(0,pos),pos<0?"":row.slice(pos+1),(i+1)+"行目")});
}
export function deckFor(mode,level,custom=[]){
 if(custom.length)return custom.map(a=>[...a]);
 const words=mode==="word";const data=words?WORDS:SENTENCES;
 const bounds=words?{easy:[0,30],normal:[10,47],hard:[29,data.length]}:{easy:[0,13],normal:[6,23],hard:[15,data.length]};
 const [lo,hi]=bounds[level]||bounds.easy;return data.slice(lo,hi).map(a=>[...a]);
}
export function rand(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296}}
export function shuffled(list,random){const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[j],a[i]]=[a[i],a[j]]}return a}
export function groupsFor(members,max,kind,seed){const random=rand(seed);let people=[...members];if(kind==="balanced")people.sort((a,b)=>a.best-b.best||a.id.localeCompare(b.id));else people=shuffled(people,random);if(people.length<2)return [];if(max>=people.length)return [people];const count=Math.min(Math.ceil(people.length/max),Math.floor(people.length/2)),base=Math.floor(people.length/count),extra=people.length%count;let i=0;return Array.from({length:count},(_,g)=>people.slice(i,i+=base+(g<extra?1:0)))}
export function stat(score,good,bad,words,elapsed,combo,maxCombo,missed){
 return {score,good,bad,words,seconds:Math.max(.01,elapsed),wpm:Math.round(good/5/(Math.max(.01,elapsed)/60)*10)/10,accuracy:good+bad?Math.round(good/(good+bad)*1000)/10:0,combo,maxCombo,missed}
}
export class Engine{
 constructor({deck,seed,mode,level,duration,start}){this.deck=deck;this.random=rand(seed);this.mode=mode;this.level=level;this.duration=duration;this.start=start;this.score=0;this.good=0;this.bad=0;this.words=0;this.combo=0;this.maxCombo=0;this.missed=0;this.pos=0;this.review=[];this.queue=[];this.finished=false;this.next(start)}
 next(now){if(!this.queue.length)this.queue=shuffled(this.deck,this.random);this.card=this.queue.pop();this.pos=0;this.cardStart=now;const base={easy:7,normal:5.5,hard:4.5}[this.level]||7;this.cardDuration=Math.max(base,this.card[0].length*(this.mode==="word"?.68:.39)+3)+(this.mode==="listen"?4:0);this.cardMiss=false}
 tick(now){if(this.finished)return "finished";if(now>=this.start+this.duration*1000){if(this.pos>0)this.review.push(this.card[0]);this.finished=true;return "finished"}if(now>=this.cardStart+this.cardDuration*1000){this.missed++;this.combo=0;this.review.push(this.card[0]);this.next(now);return "miss"}return "live"}
 key(key,now){if(this.finished||now<this.start)return "ignore";const ev=this.tick(now);if(ev==="finished")return "finished";if(key===this.card[0][this.pos]){this.pos++;this.good++;if(this.pos===this.card[0].length){const n=this.card[0].split(/\s+/).length;this.words+=n;this.combo++;this.maxCombo=Math.max(this.combo,this.maxCombo);this.score+=this.card[0].length*10+Math.min(this.combo-1,10)*5;this.next(now);return "correctCard"}return "correct"}else{this.bad++;this.combo=0;this.cardMiss=true;return "wrong"}}
 snapshot(now){const elapsed=Math.max(.01,Math.min(this.duration,(now-this.start)/1000));return stat(this.score,this.good,this.bad,this.words,elapsed,this.combo,this.maxCombo,this.missed)}
}
export function aggregate(rows,period,now=Date.now()){
 const day=new Date(now);day.setHours(0,0,0,0);const week=new Date(day);week.setDate(week.getDate()-((week.getDay()+6)%7));const from=period==="today"?day.getTime():period==="week"?week.getTime():0;const map=new Map();
 for(const r of rows){if(r.timestamp<from)continue;const id=r.id;if(!map.has(id))map.set(id,{id,name:r.name,points:0,words:0,best:0,accuracy:0,good:0,bad:0,games:0});const a=map.get(id);a.name=r.name;a.points+=r.score;a.words+=r.words;a.best=Math.max(a.best,r.wpm);a.good+=r.good;a.bad+=r.bad;a.games++;}
 return [...map.values()].map(a=>({...a,accuracy:a.good+a.bad?Math.round(a.good/(a.good+a.bad)*1000)/10:0}));
}
export const LEAGUE_MINUTES=[1,2,3,5,7];
export function makeLeagueSchedule(minutes,startAt,players,groupSize,seed){
 if(!LEAGUE_MINUTES.includes(minutes)||players.length<2||players.length>40)throw Error("大会の時間または人数が不正です。");
 const seconds=minutes*60,gap=4,count=Math.ceil(seconds/35),play=seconds-gap*(count-1),base=Math.floor(play/count),extra=play%count;
 const random=rand(seed);let cursor=startAt,previous=new Set(),all=[];
 const pairSet=groups=>new Set(groups.flatMap(g=>g.flatMap((p,i)=>g.slice(i+1).map(q=>[p.id,q.id].sort().join(":")))));
 for(let i=0;i<count;i++){let chosen=null,chosenPairs=null,overlap=Infinity;for(let n=0;n<16;n++){const gs=groupsFor(players,groupSize,"random",Math.floor(random()*4294967296)),pairs=pairSet(gs),repeats=[...pairs].filter(p=>previous.has(p)).length;if(repeats<overlap){chosen=gs;chosenPairs=pairs;overlap=repeats}if(!repeats)break}previous=chosenPairs;const duration=base+(i<extra?1:0);const assignments=Object.fromEntries(chosen.flatMap((g,k)=>g.map(p=>[p.id,String(k+1)])));all.push({startAt:cursor,duration,seed:Math.floor(random()*4294967296),assignments});cursor+=(duration+gap)*1000}
 return all;
}
