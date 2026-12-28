import assert from 'node:assert/strict';
import {steerFlight} from './arena-flight.mjs';
import {trampolineLaunch,stepTrampoline,trampolines} from './arena-world.mjs';
let n=0;function check(v,m){assert.ok(v,m);n++}
const g={worldVersion:2},pad=trampolines(g)[0],launch=trampolineLaunch(pad,1,0);
for(const angle of [Math.PI/2,-Math.PI/2,Math.PI,Math.PI*2,.42]){
 const f=steerFlight(launch,angle);
 check(Math.abs(Math.hypot(f.vx,f.vz)-Math.hypot(launch.vx,launch.vz))<1e-8,'speed is unchanged');
 check(f.vy===launch.vy&&f.gravity===launch.gravity,'unchanged vertical arc');
}
let pos={x:0,y:0,z:0},flight={...launch,x:0,z:0},elapsed=0,turn=false,steps=0;
while(flight&&steps++<200){if(elapsed>=.6&&!turn){flight=steerFlight(flight,Math.PI/2);turn=true}pos=stepTrampoline(pos,flight,.016,(x,y,z)=>y<0);flight=pos.flight;elapsed+=.016}
check(pos.landed,'lands after air steering');check(pos.x>5&&pos.z>8,'90-degree mid-flight turn follows curved path');
check(steerFlight(null,.1)===null,'no effect on grounded flight');
console.log(n+' flight steering assertions passed');
