let service=null;
export async function firebase(){
 if(service)return service;
 const [a,u,d,c]=await Promise.all([import('../typing-arena/firebase-app.js'),import('../typing-arena/firebase-auth.js'),import('../typing-arena/firebase-database.js'),import('../typing-arena/firebase-config.js')]);
 const app=a.initializeApp(c.config,'vocabcraft-arena-v2'),auth=u.getAuth(app),db=d.getDatabase(app);
 await auth.authStateReady();await u.setPersistence(auth,u.browserSessionPersistence);if(!auth.currentUser)await u.signInAnonymously(auth);
 let offset=0;d.onValue(d.ref(db,'.info/serverTimeOffset'),s=>offset=s.val()||0);
 service={d,db,uid:auth.currentUser.uid,now:()=>Math.floor(Date.now()+offset),base:code=>'arenaRooms/'+code};
 return service
}
export function access(f,code){
 const ref=p=>f.d.ref(f.db,f.base(code)+(p?'/'+p:''));
 return {ref,get:async p=>(await f.d.get(ref(p))).val(),set:(p,v)=>f.d.set(ref(p),v),update:(updates)=>f.d.update(ref(''),updates),watch:(p,cb,err)=>f.d.onValue(ref(p),s=>cb(s.val()),err),remove:p=>f.d.remove(ref(p))}
}
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const roomCode=()=>[...crypto.getRandomValues(new Uint8Array(12))].map(n=>alphabet[n&31]).join('');

// The classroom PIN is checked by private Firebase rules; no expected value
// or verifier is shipped in the public JavaScript.
export async function grantTeacher(f,password){
 if(!/^[0-9]{5}$/.test(password))throw Error('Invalid PIN format');
 const bytes=new TextEncoder().encode('VocabCraftArenaTeacher:'+password);
 const hash=await crypto.subtle.digest('SHA-256',bytes);
 const proof=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
 return f.d.set(f.d.ref(f.db,'arenaTeacherGrants/'+f.uid),{proof,issued:f.d.serverTimestamp()});
}
export async function revokeTeacher(f){return f.d.remove(f.d.ref(f.db,'arenaTeacherGrants/'+f.uid))}
