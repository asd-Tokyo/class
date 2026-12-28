import assert from 'node:assert/strict';
import {initialGame,applyAction,worldSolid,worldTerrainSolid,baseLandmark,blockKey,platforms,plotOrigin,own,safeRespawn,spawnCoins,availablePads,canBuild,parseArenaCSV} from './arena-core.mjs?v=8';
import {LANDMARKS,LANDMARK_BLOCKS,TRAMPOLINES,WORLD_VERSION,riverCell,trampolineLaunch,stepTrampoline,TRAMPOLINE_RANGE,landmarkBlocks,landmarks,worldLimits,trampolines,hillHeight,riverCenter,worldArea} from './arena-world.mjs?v=8';
import fs from 'node:fs';
let n=0;const check=(ok,msg)=>{assert.ok(ok,msg);n++};
const teachers={a:{name:'0129ren',joined:0},b:{name:'0130kai',joined:1}},opts={minutes:5,batchSize:3,exploreMs:45000,expansion:true,worldVersion:1};
const g=initialGame(teachers,1000,opts),legacy=initialGame(teachers,1000,{...opts,worldVersion:0}),deck=parseArenaCSV(fs.readFileSync(new URL('./arena-sample.csv',import.meta.url),'utf8'));
check(g.worldVersion===1&&Object.keys(g.blocks).length===0&&Object.keys(g.holes).length===0,'deterministic stock world uses no initial network geometry');
check(LANDMARKS.length===5&&LANDMARK_BLOCKS.length>400,'five substantive landmarks');
for(const a of LANDMARKS)check(LANDMARK_BLOCKS.some(b=>b.area===a.id),'area has actual geometry '+a.id);
check(LANDMARK_BLOCKS.every(b=>b.x>=-24&&b.x<=23&&b.z>=-24&&b.z<=23&&b.y>=0&&b.y<=7),'world within Firebase action limits');
check(LANDMARK_BLOCKS.every(b=>!platforms.some(p=>p.x===b.x&&p.z===b.z&&p.y===b.y)),'old parkour pads not overwritten');
check(LANDMARK_BLOCKS.every(b=>Array.from({length:40},(_,i)=>i).every(i=>!own(i,b.x,b.z))),'all forty plots preserved');
check(TRAMPOLINES.length===4&&availablePads(g).length===8&&availablePads(legacy).length===4,'four new trampolines plus old pads');
check(TRAMPOLINES.every(p=>!worldSolid(g,Math.floor(p.x),0,Math.floor(p.z))&&worldTerrainSolid(g,Math.floor(p.x),-1,Math.floor(p.z))&&!canBuild(g,g.players.a,Math.floor(p.x),0,Math.floor(p.z))),'trampoline launch floors protected from obstruction');
check(worldSolid(g,1,0,-16)&&!worldSolid(g,4,0,-16)&&!worldSolid(g,4,1,-16)&&worldSolid(g,4,3,-16),'mall walk-through entrance and roof');
check(!worldSolid(g,15,0,-16)&&!worldSolid(g,15,1,-16)&&worldSolid(g,12,7,-24),'castle gateway and high turret');
check(riverCell(0,22)&&!worldTerrainSolid(g,0,-1,22)&&worldTerrainSolid(g,0,-2,22)&&worldSolid(g,0,0,22),'actual shallow river with solid bridge deck');
check(worldTerrainSolid(legacy,0,-1,22)&&!baseLandmark(legacy,0,0,22),'legacy rooms unchanged');
check(Object.keys(g.coins).length===100,'100 coins after map generation');
check(Object.values(g.coins).every(c=>!worldSolid(g,Math.floor(c.x),Math.floor(c.y),Math.floor(c.z))),'coins not embedded into stock buildings');
check(Object.values(g.coins).some(c=>c.y>2),'mountain includes elevated coins');
const req=(uid,op,x,y,z,extra={},p={x:x+.5,y:0,z:z+2.5,at:2000})=>{const at=2000+g.players[uid].ack*500;p={...p,at};return applyAction(g,{},deck,uid,{op,x,y,z,seq:g.players[uid].ack+1,at,px:p.x,py:p.y,pz:p.z,...extra},p,at)};
const b=LANDMARK_BLOCKS.find(b=>b.area==='mall'&&b.z===-16&&b.y===0&&b.x===2);const k=blockKey(b.x,b.y,b.z);
check(!!baseLandmark(g,b.x,b.y,b.z),'editable stock cube initial');
req('a','remove',b.x,b.y,b.z,{}, {x:-20,y:0,z:15,at:2000});check(!!baseLandmark(g,b.x,b.y,b.z),'cannot remotely demolish stock');
req('a','remove',b.x,b.y,b.z);check(!!g.holes[k]&&!baseLandmark(g,b.x,b.y,b.z)&&!worldSolid(g,b.x,b.y,b.z),'host accepts demolition and synchronizes sparse tombstone');
req('b','remove',b.x,b.y,b.z);check(Object.keys(g.holes).length===1,'duplicate demolition no duplicate state');
g.players.a.coins=20;
for(const id in g.coins){const c=g.coins[id];if(Math.floor(c.x)===b.x&&Math.floor(c.y)===b.y&&Math.floor(c.z)===b.z)delete g.coins[id]}
req('a','place',b.x,b.y,b.z,{type:'stone'});check(g.blocks[k]?.owner==='a'&&g.blocks[k]?.type==='stone'&&g.players.a.coins===18&&worldSolid(g,b.x,b.y,b.z),'place modification into removed landmark slot');
req('a','remove',b.x,b.y,b.z);check(!g.blocks[k]&&!!g.holes[k]&&!worldSolid(g,b.x,b.y,b.z),'remove replacement leaves stock tombstone');
const s=safeRespawn(g.holes,g.blocks,-15,-19,g);check(!Array.from({length:8},(_,y)=>worldSolid(g,Math.floor(s.x),y,Math.floor(s.z))).some(Boolean)&&worldTerrainSolid(g,Math.floor(s.x),-1,Math.floor(s.z)),'respawn avoids stock landmarks');
check(Object.keys(spawnCoins(2,g.blocks,Math.random,g.holes,g)).length===100,'next coin generation retains 100');
for(const pad of TRAMPOLINES){const launch=trampolineLaunch(pad,1,1234);let pos={x:pad.x,y:pad.y,z:pad.z},f=launch,peak=0,steps=0;while(f&&steps++<200){const next=stepTrampoline(pos,f,.016,(x,y,z)=>y<0||x< -24.7||x>24.7||z< -24.7||z>24.7||y>10);peak=Math.max(peak,next.y);pos=next;f=next.flight}check(!f&&pos.landed&&Math.abs(Math.hypot(pos.x-pad.x,pos.z-pad.z)-TRAMPOLINE_RANGE)<.01,'20 block ballistic landing '+pad.id);check(peak>5.5&&peak<5.7,'bounded apex '+pad.id)}
const tr=TRAMPOLINES[0];req('a','pick',Math.floor(tr.x),0,Math.floor(tr.z),{id:'pad:'+tr.id},{x:tr.x,y:0,z:tr.z,at:0});check(g.players.a.launch?.vx>0&&g.players.a.launch?.gravity===15,'authorized trampoline activation');
const seq=g.players.a.launch.seq;
req('a','pick',0,0,0,{id:'pad:'+TRAMPOLINES[1].id},{x:0,y:0,z:0,at:0});check(g.players.a.launch.seq===seq,'remote trampoline activation denied');
let launch=trampolineLaunch(tr,1,0),pos={x:tr.x,y:tr.y,z:tr.z},flight=launch;for(let i=0;i<200&&flight;i++){pos=stepTrampoline(pos,flight,.05,(x,y,z)=>y<0||x>-17);flight=pos.flight}check(!flight&&pos.x<=-17&&pos.y>0,'wall collision terminates flight before passing through');
console.log(n+' world assertions passed; '+LANDMARK_BLOCKS.length+' stock block cubes');

// Version 2 deterministic layout and voxel access. These geometry checks do not
// require a browser or Firebase and keep the old v1 checks above intact.
const large={worldVersion:2,holes:{}},V2=landmarkBlocks(large),areas=landmarks(large);
check(WORLD_VERSION===2&&worldLimits(large).min===-80&&worldLimits(large).max===79&&worldLimits(g).min===-25,'160×160 new world, 50×50 legacy');
check(V2.length>20000&&landmarkBlocks(g).length===587,'stock geometry generated separately per version');
for(const name of ['mall','castle']){const oldCount=LANDMARK_BLOCKS.filter(b=>b.area===name).length,newCount=V2.filter(b=>b.area===name).length;check(newCount>=10*oldCount,name+' at least tenfold scale');}
check(V2.every(b=>b.x>=-79&&b.x<=78&&b.z>=-79&&b.z<=78&&b.y>=0&&b.y<=48),'large landmarks inside editable bounds');
check(V2.every(b=>Array.from({length:40},(_,i)=>i).every(i=>!own(i,b.x,b.z))),'large world preserves central 40 plots');
check(hillHeight(-52,2)===24&&hillHeight(-77,2)===0&&hillHeight(-27,2)===0,'broad 24-block summit and gradual hill boundaries');
let steep=0;for(let x=-77;x< -27;x++)for(let z=-27;z<31;z++)steep=Math.max(steep,Math.abs(hillHeight(x,z)-hillHeight(x+1,z)),Math.abs(hillHeight(x,z)-hillHeight(x,z+1)));check(steep===1,'hill climbable via one-block steps');
check(V2.filter(b=>b.area==='mountain'&&b.y===23).length>0,'high summit is actual blocking geometry');
for(let z=-80;z<=79;z++){const c=riverCenter(z);check(riverCell(c-13,z,large)&&riverCell(c+13,z,large)&&!riverCell(c-14,z,large)&&!riverCell(c+14,z,large),'27-wide continuous river row '+z);}
check(!riverCell(20,0,large)&&!riverCell(0,0,large),'river leaves plots untouched');
const stock=(x,y,z)=>baseLandmark(large,x,y,z),top=(x,z)=>{for(let y=48;y>=0;y--)if(stock(x,y,z))return y;return -1};
for(const z of [-25,25]){
 let last=top(29,z);for(let x=30;x<=67;x++){let y=top(x,z);check(Math.abs(y-last)<=1,'bridge walkable step '+x+','+z);if(x<=66)check(stock(x,y,z)?.area==='bridge'&&!stock(x,y+1,z)&&!stock(x,y+2,z),'bridge headroom');last=y;}
 const c=riverCenter(z);check(stock(c,top(c,z),z)&&stock(c-13,top(c-13,z),z)&&stock(c+13,top(c+13,z),z),'bridge reaches both river banks');
}
check(!stock(-22,1,-24)&&!stock(-22,2,-24)&&!stock(-22,3,-24),'mall wide entrance');
check(!stock(-22,1,-40)&&!stock(-22,2,-40)&&!stock(-22,3,-40)&&!stock(-22,6,-40),'mall open atrium ground-to-roof');
check(stock(-16,6,-30)&&!stock(-16,7,-30)&&!stock(-16,8,-30),'mall usable upper floor');
check(stock(-33,1,-29)&&stock(-33,4,-32)&&stock(-33,7,-35),'mall stair rises between floors');
check(!stock(16,1,-29)&&!stock(16,2,-30)&&!stock(16,3,-29),'castle outer gate traversable');
check(!stock(16,1,-37)&&!stock(16,2,-37)&&stock(16,5,-38),'castle keep entrance and second storey');
check(stock(5,19,-55)&&stock(28,19,-32),'four tower flags rise above curtain walls');
check(trampolines(large).length===8&&trampolines(large).every(p=>!stock(Math.floor(p.x),0,Math.floor(p.z))&&!riverCell(Math.floor(p.x),Math.floor(p.z),large)),'eight unobstructed trampolines on dry ground');
check(!!worldArea(-52,2,large)&&!!worldArea(-22,-40,large)&&worldArea(48,-25,large)?.id==='bridge','version-specific public editable areas');
const removable=V2.find(b=>b.area==='mall'&&b.y===1);check(!!stock(removable.x,removable.y,removable.z),'large map stock accessible');large.holes[blockKey(removable.x,removable.y,removable.z)]={x:removable.x,y:removable.y,z:removable.z};check(!stock(removable.x,removable.y,removable.z)&&landmarkBlocks(large).length===V2.length,'sparse stock deletion tombstone without changing deterministic geometry');
console.log('All '+n+' world assertions passed; large map '+V2.length+' stock cubes');
