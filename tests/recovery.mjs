import fs from 'node:fs';
import assert from 'node:assert/strict';
let now=10000, current=[], dropCommit=false, withReportId=true;
let writes=[], logs=[];
Date.now=()=>now;
globalThis.device={
 clearReadBuffer(){},
 write(p){ current=p; writes.push(p); },
 read(){
  if(dropCommit && current[1]===0x1a && current[2]===2) return [];
  const r=new Array(64).fill(0); r[0]=current[1];r[1]=current[2];r[2]=1;
  if(r[0]===1 && r[1]===8) r.splice(8,4,0x5c,0x00,0x26,0x27);
  return withReportId ? [0,...r] : r;
 },
 color(){return [10,20,30];},log(s){logs.push(s);}
};
const src=fs.readFileSync('Skyloong_SK61_GK61_Experimental.js','utf8');
const p=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
p.Initialize();p.Render();assert.equal(writes.length,0,'USB settle delay');
now+=751;p.Render();assert.ok(logs.some(s=>s.includes('initialized')));
now+=51;p.Render();assert.ok(writes.some(p=>p[1]===0x1a && p[2]===2));
dropCommit=true;now+=51;p.Render();
assert.ok(logs.some(s=>s.includes('recovery scheduled')));
const n=writes.length;now+=500;p.Render();assert.equal(writes.length,n,'recovery backoff');
dropCommit=false;withReportId=false;now+=501;p.Render();
assert.equal(logs.filter(s=>s.includes('initialized')).length,2,'reinitialized after frame failure');
now+=51;p.Render();
p.Shutdown();const end=writes.length;now+=1000;p.Render();assert.equal(writes.length,end);
p.Initialize();now+=751;p.Render();
assert.equal(logs.filter(s=>s.includes('initialized')).length,3,'new connection initializes again');
console.log('PASS: startup delay, transient USB failure, retries, backoff, both report formats, shutdown/reconnect');
