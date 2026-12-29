import {Wllama} from './wllama.mjs';
let engine=null, init=null, busy=false;
const root=new URL('./',import.meta.url);
// The redistributable 105MB model is fetched directly from the model repository and cached by wllama.
const MODEL_URL='https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF/resolve/main/SmolLM2-135M-Instruct-Q4_K_M.gguf';
export const modelName='SmolLM2-135M-Instruct Q4_K_M';
export async function load(progress=()=>{}){
 if(engine?.isModelLoaded())return;
 if(init)return init;
 init=(async()=>{
  const e=new Wllama({'single-thread/wllama.wasm':new URL('single-thread.wasm',root).href,'multi-thread/wllama.wasm':new URL('multi-thread.wasm',root).href},{suppressNativeLog:true,allowOffline:true});
  try{
   await e.loadModelFromUrl(MODEL_URL,{n_threads:crossOriginIsolated?Math.min(4,Math.max(1,Math.floor((navigator.hardwareConcurrency||2)/2))):1,n_ctx:512,n_batch:64,seed:497,progressCallback:({loaded,total})=>progress(total?Math.min(95,Math.floor(95*loaded/total)):0)});progress(100);
   engine=e;
  }catch(err){try{await e.exit()}catch{}throw err}
 })();
 try{await init}finally{init=null}
}
export function ready(){return !!engine?.isModelLoaded()}
export async function choose({persona,context,utterance,options},signal){
 if(!ready()||busy)throw Error('AI not ready or busy');
 busy=true;
 try{
  // Constrain the actual locally sampled LLM output to admissible NPC utterances.
  const grammar='root ::= '+options.map((_,i)=>JSON.stringify(String(i+1))).join(' | ');
  const prompt='<|im_start|>user\n'+persona+'. '+context.slice(0,100)+'\nTraveller: '+utterance.replace(/[<>|]/g,'').slice(0,140)+'\nBest reply?\n'+options.map((o,i)=>(i+1)+': '+o).join('\n')+'\nAnswer with the number.<|im_end|>\n<|im_start|>assistant\n';
  const start=performance.now();
  const token=(await engine.createCompletion(prompt,{nPredict:1,sampling:{temp:.35,top_k:20,grammar},abortSignal:signal,useCache:false})).trim();
  const out=options[Number(token)-1];
  return {out,ms:Math.round(performance.now()-start),valid:/^[1-9]$/.test(token)&&typeof out==='string',token};
 }finally{busy=false}
}
