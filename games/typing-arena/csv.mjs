import {normalizePair} from './engine.mjs?v=1.0.3';
const FILE_LIMIT=256*1024, DATA_LIMIT=100*1024;
const EN_HEADERS=new Set(["english","en","word","sentence","text","englishtext","englishword","question","英語","英単語","英文","単語","問題","問題文","英語表記"]);
const JA_HEADERS=new Set(["japanese","ja","jp","translation","meaning","hint","japanesetranslation","日本語","和訳","訳","日本語訳","意味","訳語","ヒント"]);
const headerKey=s=>s.trim().toLowerCase().replace(/[\s_\-]/g,"");
export function decodeCsv(bytes){
 if(bytes.byteLength>FILE_LIMIT)throw Error("CSVファイルは256KBまでです。");
 const a=new Uint8Array(bytes);
 if(a.length>=2&&a[0]===0xff&&a[1]===0xfe)return new TextDecoder("utf-16le",{fatal:true}).decode(a);
 if(a.length>=2&&a[0]===0xfe&&a[1]===0xff)return new TextDecoder("utf-16be",{fatal:true}).decode(a);
 try{return new TextDecoder("utf-8",{fatal:true}).decode(a)}catch{return new TextDecoder("shift_jis",{fatal:true}).decode(a)}
}
export function parseCsvCells(input){
 const s=input.replace(/^\uFEFF/,"");const rows=[];let row=[],value="",quoted=false,closed=false,begin=true,line=1,recordLine=1;
 function pushField(){row.push(value);value="";begin=true;closed=false}
 function pushRow(){pushField();if(row.some(v=>v.trim()))rows.push({row,line:recordLine});row=[];recordLine=line+1}
 for(let i=0;i<s.length;i++){const c=s[i];
  if(quoted){if(c==='"'){if(s[i+1]==='"'){value+='"';i++}else{quoted=false;closed=true}}else{value+=c;if(c==="\n"||c==="\r"&&s[i+1]!=="\n")line++}continue}
  if(c==='\r'||c==='\n'){if(c==='\r'&&s[i+1]==='\n')i++;pushRow();line++;continue}
  if(c===','){pushField();continue}
  if(closed){if(c===" "||c==="\t")continue;throw Error(line+"行目：引用符の後はカンマまたは改行にしてください。")}
  if(c==='"'){if(!begin)throw Error(line+"行目：ダブルクォートの位置が不正です。");quoted=true;begin=false;continue}
  value+=c;if(c!==" "&&c!=="\t")begin=false;
 }
 if(quoted)throw Error(recordLine+"行目：ダブルクォートが閉じていません。");
 if(value!==""||row.length||closed)pushRow();return rows;
}
export function importCsv(text){
 const records=parseCsvCells(text);if(!records.length)throw Error("CSVに問題データがありません。");
 const keys=records[0].row.map(headerKey),e=keys.findIndex(k=>EN_HEADERS.has(k)),j=keys.findIndex(k=>JA_HEADERS.has(k));
 const hasHeader=e>=0&&(keys.length===1||j>=0||keys.every(k=>EN_HEADERS.has(k)||JA_HEADERS.has(k)||["no","id","number","番号","備考","memo","category","カテゴリ"].includes(k)));
 if(hasHeader)records.shift();
 if(records.length>150)throw Error("CSVの問題は150件までです。分割してください。");
 if(!records.length)throw Error("見出し行の下に問題データを入力してください。");
 return records.map(({row,line})=>{
  if(!hasHeader&&row.length>2)throw Error(line+"行目：見出しなしのCSVは英文・日本語訳の2列以内で作成してください。");
  if(hasHeader&&row.length>keys.length)throw Error(line+"行目：見出しより列数が多くなっています。");
  return normalizePair(row[hasHeader?e:0]??"",hasHeader?(j<0?"":row[j]??""):(row[1]??""),line+"行目");
 });
}
export function asCustomText(rows){return rows.map(([en,ja])=>en+"\t"+ja).join("\n")}
export function csvText(rows){const quote=s=>'"'+s.replace(/"/g,'""')+'"';return "\uFEFFEnglish,Japanese\r\n"+rows.map(r=>r.map(quote).join(",")).join("\r\n")+"\r\n"}
const modes=["word","sentence","listen"],levels=["easy","normal","hard"],durations=[30,60,90,120];
function validateAssignment(data){
 if(!data||data.v!==1||!modes.includes(data.mode)||!levels.includes(data.level)||!durations.includes(data.duration)||!Array.isArray(data.rows)||!data.rows.length||data.rows.length>150)throw Error("課題リンクの設定が正しくありません。");
 return {v:1,mode:data.mode,level:data.level,duration:data.duration,rows:data.rows.map((v,i)=>{if(!Array.isArray(v)||v.length!==2)throw Error("課題データの形式が正しくありません。");return normalizePair(v[0],v[1],(i+1)+"件目")})}
}
function base64url(bytes){let s="";for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")}
function unbase(s){if(!/^[A-Za-z0-9_-]+$/.test(s)||s.length>140000)throw Error("課題リンクのデータが不正です。");return Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0))}
async function readLimited(stream){const reader=stream.getReader();let size=0,parts=[];try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>DATA_LIMIT){await reader.cancel();throw Error("課題データが大きすぎます。")}parts.push(value)}}finally{reader.releaseLock()}const out=new Uint8Array(size);let i=0;for(const x of parts){out.set(x,i);i+=x.length}return out}
export async function encodeAssignment(settings,rows){
 const data=validateAssignment({v:1,mode:settings.mode,level:settings.level,duration:settings.duration,rows});
 const bytes=new TextEncoder().encode(JSON.stringify(data));if(bytes.length>DATA_LIMIT)throw Error("課題データが大きすぎます。");
 if(typeof CompressionStream==="function"){const zipped=await readLimited(new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip")));if(zipped.length<bytes.length)return "g."+base64url(zipped)}
 return "p."+base64url(bytes);
}
export async function decodeAssignment(token){
 const [kind,encoded,...rest]=token.split(".");if(rest.length||!encoded||!["g","p"].includes(kind))throw Error("課題リンクの形式が正しくありません。");
 let bytes=unbase(encoded);if(kind==="g"){if(typeof DecompressionStream!=="function")throw Error("このブラウザでは圧縮課題リンクを開けません。CSVを利用してください。");bytes=await readLimited(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")))}if(bytes.length>DATA_LIMIT)throw Error("課題データが大きすぎます。");
 return validateAssignment(JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes)));
}
