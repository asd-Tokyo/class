// Arena 3.1 – deterministic, editable public landmarks. Only removal tombstones
// and player-added blocks are transmitted; the stock map is generated locally.
export const WORLD_VERSION=1;
const key=(x,y,z)=>x+'_'+y+'_'+z;
const blocks=new Map();
const color={grass:[.31,.59,.22],rock:[.43,.46,.48],snow:[.87,.92,.94],trunk:[.54,.32,.17],leaf:[.18,.48,.23],leaf2:[.25,.62,.30],mallWall:[.83,.83,.75],glass:[.32,.68,.83],roof:[.23,.43,.64],trim:[.89,.57,.24],castle:[.56,.59,.62],brick:[.42,.45,.50],flag:[.84,.22,.20],bridge:[.58,.36,.18],rail:[.74,.54,.28]};
const platformCell=(x,z)=>[ -21,-11,-1,9,19 ].some(a=>x>=a&&x<=a+1)&&(z===-21||z===-20||z===19||z===20);
const put=(x,y,z,material,area)=>{if(x< -24||x>23||z< -24||z>23||y<0||y>7||platformCell(x,z))return;blocks.set(key(x,y,z),{x,y,z,color:color[material],area,material})};
export const LANDMARKS=[
 {id:'mountain',label:'山',short:'山',xmin:-19,xmax:-12,zmin:-24,zmax:-16,color:'#82928a'},
 {id:'forest',label:'森',short:'森',xmin:-24,xmax:-10,zmin:16,zmax:23,color:'#18572d'},
 {id:'mall',label:'ショッピングセンター',short:'SHOP',xmin:1,xmax:8,zmin:-24,zmax:-16,color:'#64b7d2'},
 {id:'castle',label:'お城',short:'CASTLE',xmin:12,xmax:18,zmin:-24,zmax:-16,color:'#b4b9c7'},
 {id:'bridge',label:'川と橋',short:'BRIDGE',xmin:-8,xmax:8,zmin:18,zmax:23,color:'#b9874d'}
];
// Mountain, stepped ring slopes, and a snowy crest. Single-block steps are climbable.
for(let x=-19;x<=-12;x++)for(let z=-24;z<=-16;z++){
 const h=Math.max(1,5-Math.max(Math.abs(x+15),Math.abs(z+20)));
 for(let y=0;y<h;y++)put(x,y,z,y===h-1?(h>=5?'snow':'grass'):'rock','mountain');
}
// Several trees with 3-high trunks and green block canopies. Keep walking spaces.
for(const [x,z] of [[-23,17],[-18,17],[-14,18],[-23,22],[-17,22],[-12,22]]){
 for(let y=0;y<3;y++)put(x,y,z,'trunk','forest');
 for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)if(dx||dz)put(x+dx,2,z+dz,(dx+dz)%2?'leaf':'leaf2','forest');
 for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)if(Math.abs(dx)+Math.abs(dz)<=1)put(x+dx,3,z+dz,'leaf','forest');
 put(x,4,z,'leaf2','forest');
}
// Shopping centre: open walk-through entrance, glass-band façade, roof and interior counters.
for(let x=1;x<=8;x++)for(let z=-24;z<=-16;z++){
 const edge=x===1||x===8||z===-24||z===-16;
 if(edge)for(let y=0;y<3;y++){
  if((z===-16||z===-24)&&x>=4&&x<=5&&y<2)continue;
  put(x,y,z,y===1?'glass':y===2&&z===-16?'trim':'mallWall','mall');
 }
 put(x,3,z,'roof','mall');
}
for(const [x,z] of [[2,-22],[3,-22],[6,-22],[7,-22],[2,-18],[7,-18]])put(x,0,z,'trim','mall');
// Castle: a gate, crenellations and four distinct towers. Interior courtyard stays open.
for(let x=12;x<=18;x++)for(let z=-24;z<=-16;z++){
 const edge=x===12||x===18||z===-24||z===-16;if(!edge)continue;
 for(let y=0;y<3;y++)if(!((z===-16||z===-24)&&x>=14&&x<=16&&y<2))put(x,y,z,y===2?'brick':'castle','castle');
 if((x+z)%2===0)put(x,3,z,'castle','castle');
}
for(const [x,z] of [[12,-24],[18,-24],[12,-16],[18,-16]]){for(let y=3;y<6;y++)put(x,y,z,'brick','castle');put(x,6,z,'castle','castle');put(x,7,z,'flag','castle')}
// Wooden bridge spans a shallow channel. Side rails and a two-block-clear central lane.
for(let x=-7;x<=7;x++)for(let z=21;z<=23;z++)put(x,0,z,'bridge','bridge');
for(let x=-5;x<=5;x++)for(const z of [21,23])put(x,1,z,'rail','bridge');
export const LANDMARK_BLOCKS=Object.freeze([...blocks.values()]);
export const isNewWorld=g=>g?.worldVersion===WORLD_VERSION;
export const riverCell=(x,z)=>x>=-5&&x<=5&&z>=18&&z<=23&&!platformCell(x,z);
export const worldArea=(x,z)=>LANDMARKS.find(a=>x>=a.xmin&&x<=a.xmax&&z>=a.zmin&&z<=a.zmax)||null;
export const baseLandmark=(g,x,y,z)=>isNewWorld(g)&&!g.holes?.[key(x,y,z)]?blocks.get(key(x,y,z)):undefined;
export const TRAMPOLINE_RANGE=20,TRAMPOLINE_GRAVITY=15,TRAMPOLINE_APEX=5.6;
export const TRAMPOLINES=Object.freeze([
 {id:'trampoline0',x:-20.5,y:0,z:-15.5,kind:'trampoline',dx:1,dz:0},
 {id:'trampoline1',x:20.5,y:0,z:-15.5,kind:'trampoline',dx:-1,dz:0},
 {id:'trampoline2',x:-20.5,y:0,z:14.5,kind:'trampoline',dx:1,dz:0},
 {id:'trampoline3',x:20.5,y:0,z:14.5,kind:'trampoline',dx:-1,dz:0}
]);
export const trampolineCell=(g,x,z)=>isNewWorld(g)&&TRAMPOLINES.some(p=>Math.floor(p.x)===x&&Math.floor(p.z)===z);
export function trampolineLaunch(p,seq,at){
 const vy=Math.sqrt(2*TRAMPOLINE_GRAVITY*TRAMPOLINE_APEX),t=2*vy/TRAMPOLINE_GRAVITY,v=TRAMPOLINE_RANGE/t;
 return {seq,at,x:p.x,y:p.y,z:p.z,vx:p.dx*v,vz:p.dz*v,vy,gravity:TRAMPOLINE_GRAVITY};
}
// Exact kinematics over small, collision-checked substeps; returns the last safe point.
// Landing or hitting any obstacle terminates ballistic horizontal momentum safely.
export function stepTrampoline(position,flight,dt,collision){
 let {x,y,z}=position,vy=flight.vy;const {vx,vz,gravity}=flight;
 const n=Math.max(1,Math.ceil(Math.hypot(vx,vy,vz)*dt/.065)),h=dt/n;
 for(let i=0;i<n;i++){
  const nx=x+vx*h,nz=z+vz*h,ny=y+vy*h-gravity*h*h/2,nv=vy-gravity*h;
  if(collision(nx,ny,nz)){
   // Find the contact point by bisection (never pass through a wall/roof/ground).
   let lo=0,hi=h;for(let j=0;j<12;j++){const t=(lo+hi)/2;if(collision(x+vx*t,y+vy*t-gravity*t*t/2,z+vz*t))hi=t;else lo=t}
   const hitX=x+vx*lo,hitY=y+vy*lo-gravity*lo*lo/2,hitZ=z+vz*lo;
   const grounded=nv<=0&&collision(hitX,hitY-.035,hitZ);
   const ceiling=nv>0&&collision(hitX,hitY+.035,hitZ);
   return {x:hitX,y:hitY,z:hitZ,vy:grounded||ceiling?0:nv,landed:grounded,flight:null};
  }
  x=nx;y=ny;z=nz;vy=nv;
 }
 return {x,y,z,vy,landed:false,flight:{...flight,vy}};
}
