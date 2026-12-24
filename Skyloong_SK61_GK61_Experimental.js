// Version 0.4.0. Tested model 656801884, firmware 0x90219022.
// Protocol research: pixeltris/GK6X (MIT), konsumer/node-gk6x,
// wgwoods/gk64-python. Driver RAM commands only; no flash/profile writes.
export function Name() { return "Skyloong SK61 / GK61 (Experimental)"; }
export function VendorId() { return 0x1ea7; }
export function ProductId() { return 0x0907; }
export function Publisher() { return "Skyloong community plugin"; }
export function ImageUrl() { return "https://assets.signalrgb.com/devices/default/keyboards/tkl-keyboard-render.png"; }
export function Size() { return [32, 5]; }
export function DeviceType() { return "keyboard"; }
export function Type() { return "Hid"; }
export function Validate(e) { return e.interface === 1 && e.usage_page === 0xff00 && e.usage === 0x50; }
export function ConflictingProcesses() { return ["GK6+.exe"]; }
export function LedNames() { return LEDS.map(k => k[0]); }
export function LedPositions() { return LEDS.map(k => [k[2], k[3]]); }
export function ControllableParameters() { return [
 {property:"LightingMode", label:"Lighting Mode", type:"combobox", values:["Canvas","Forced"], default:"Canvas"},
 {property:"forcedColor", label:"Forced Color", type:"color", default:"#ff0000"},
 {property:"startupColor", label:"Startup Color", type:"color", default:"#202020",
  description:"Light shown while waiting for the active effect's first non-black frame after connection."}
]; }
const LEDS = [["Escape", 0, 0, 0], ["1", 1, 2, 0], ["2", 2, 4, 0], ["3", 3, 6, 0], ["4", 4, 8, 0], ["5", 5, 10, 0], ["6", 6, 12, 0], ["7", 7, 14, 0], ["8", 8, 16, 0], ["9", 9, 18, 0], ["0", 10, 20, 0], ["-", 11, 22, 0], ["=", 12, 24, 0], ["Backspace", 13, 25, 0], ["Tab", 14, 0, 1], ["Q", 15, 3, 1], ["W", 16, 5, 1], ["E", 17, 7, 1], ["R", 18, 9, 1], ["T", 19, 11, 1], ["Y", 20, 13, 1], ["U", 21, 15, 1], ["I", 22, 17, 1], ["O", 23, 19, 1], ["P", 24, 21, 1], ["[", 25, 23, 1], ["]", 26, 25, 1], ["|", 27, 26, 1], ["Caps Lock", 28, 0, 2], ["A", 29, 3, 2], ["S", 30, 5, 2], ["D", 31, 7, 2], ["F", 32, 9, 2], ["G", 33, 11, 2], ["H", 34, 13, 2], ["J", 35, 15, 2], ["K", 36, 17, 2], ["L", 37, 19, 2], [";", 38, 21, 2], ["'", 39, 23, 2], ["Return", 40, 25, 2], ["Left Shift", 41, 0, 3], ["Z", 42, 4, 3], ["X", 43, 6, 3], ["C", 44, 8, 3], ["V", 45, 10, 3], ["B", 46, 12, 3], ["N", 47, 14, 3], ["M", 48, 16, 3], [",", 49, 18, 3], [".", 50, 20, 3], ["/", 51, 22, 3], ["Right Shift", 52, 24, 3], ["Left Control", 53, 0, 4], ["Left GUI", 54, 2, 4], ["Left Alt", 55, 5, 4], ["Long Space", 57, 7, 4], ["Right Alt", 59, 20, 4], ["App", 60, 22, 4], ["Right Control", 61, 24, 4], ["Fn", 62, 27, 4]];
const NORMAL_KEYS=[4294967295, 33580288, 33554433, 33554434, 33554436, 33554440, 33554448, 33554464, 33554496, 4294967295, 33555456, 33555712, 33555968, 33556224, 33556480, 33556736, 33556992, 33557248, 33557504, 33557760, 33558016, 33558272, 33558528, 33558784, 33559040, 33559296, 33559552, 33559808, 33560064, 33560320, 33560576, 33560832, 33561088, 33561344, 33561600, 33561856, 33562112, 33562368, 33562624, 33562880, 33563136, 33563392, 33563648, 33563904, 33564160, 33564416, 33564672, 33564928, 33565184, 33565440, 33565696, 33565952, 33566208, 33566464, 33566720, 33566976, 33567488, 33567744, 33568000, 33568256, 33568512, 33568768, 33569024, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 33565696, 33565696, 33565696], FN_KEYS=[4294967295, 33575168, 33554433, 33554434, 33554436, 167903234, 33574656, 33575424, 33574912, 4294967295, 50331853, 33555712, 33555968, 50331829, 33554432, 50331874, 50331882, 50331881, 33572352, 33573120, 33573376, 33573632, 33573888, 33558784, 33572608, 33572864, 33554432, 33554432, 50331830, 33560320, 33560576, 33560832, 33554432, 33561344, 33561600, 33561856, 33569280, 33569536, 33569792, 33570048, 33570304, 33570560, 33570816, 33571072, 33571328, 33571584, 33564672, 33568000, 33554432, 33565440, 33565696, 33571840, 33572096, 33554432, 33554432, 33554432, 33554432, 33554432, 33568000, 33574400, 33574144, 33575424, 33569024, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 4294967295, 33565696, 33565696, 33565696];
const LIGHT_ACTIONS={"48": "toggle", "53": "previous", "54": "next", "55": "pause", "56": "dim", "57": "brighter", "26": "sync", "32": "static", "14": "breathing", "27": "rainbow"};
const STARTUP_DELAY_MS=2000, RECOVERY_DELAY_MS=1000, FRAME_INTERVAL_MS=50;
let ready=false, lastFrame=0, nextInit=0, blocked=false, lastErrorLog=0, hardwareTouched=false, awaitingFirstCanvas=true;
let heldKeys=new Set(), lightsEnabled=true, lightsPaused=false, lightProfile=0, lightBrightness=100, lastColorFrame=null;
function crc16(b) {
 let c=0xffff;
 for (let v of b) { c ^= v << 8; for(let bit=0;bit<8;bit++) c = ((c<<1) ^ ((c&0x8000)?0x1021:0)) & 0xffff; }
 return c;
}
function command(op, sub=0, payload=[], offset=0) {
 let b=new Array(64).fill(0);
 b[0]=op; b[1]=sub; b[2]=offset&255; b[3]=(offset>>8)&255; b[5]=payload.length;
 for(let i=0;i<payload.length;i++) b[8+i]=payload[i];
 let c=crc16(b); b[6]=c&255; b[7]=c>>8;
 // All commands here are idempotent RAM writes or information queries.
 // A missing reply must not permanently stop the device after hotplug.
 for(let attempt=0;attempt<2;attempt++) {
  device.write([0].concat(b),65);
  for(let i=0;i<8;i++) {
   let r=device.read([0],65);
   if(!r) continue;
   if(r.length===65 && r[0]===0) r=r.slice(1);
   if(r.length!==64) continue;
   const receivedCrc=r[6] | (r[7]<<8);
   const checked=r.slice(); checked[6]=0; checked[7]=0;
   if(crc16(checked)!==receivedCrc) continue;
   if(r[0]===0x15 && r[1]===0x04) { handleLightingReport(r); continue; }
   if(r[0]!==op || r[1]!==sub) continue;
   // 0x1A reports acceptance in byte 2. Other commands use different statuses.
   if((op===0x1a || (op===0x15 && sub===3)) && r[2]!==1) break;
   return r;
  }
 }
 throw new Error("No USB response for "+op.toString(16)+":"+sub.toString(16));
}
function handleLightingReport(report) {
 const pressed=new Set();
 for(let i=0;i<128;i++) if(report[8+(i>>3)] & (1<<(i&7))) pressed.add(i);
 if(pressed.has(0)) {
  for(let key of pressed) if(!heldKeys.has(key) && LIGHT_ACTIONS[key]) applyLightingAction(LIGHT_ACTIONS[key]);
 }
 heldKeys=pressed;
}
function applyLightingAction(action) {
 if(action==="toggle") lightsEnabled=!lightsEnabled;
 else if(action==="pause") lightsPaused=!lightsPaused;
 else if(action==="dim") lightBrightness=Math.max(0,lightBrightness-10);
 else if(action==="brighter") lightBrightness=Math.min(100,lightBrightness+10);
 else {
  const presets={sync:0,static:1,breathing:2,rainbow:3};
  if(action==="previous") lightProfile=(lightProfile+3)%4;
  else if(action==="next") lightProfile=(lightProfile+1)%4;
  else if(Object.prototype.hasOwnProperty.call(presets,action)) lightProfile=presets[action];
  lightsPaused=false; lightsEnabled=true;
 }
}
function restore() {
 if(!hardwareTouched) return;
 hardwareTouched=false;
 try { command(0x0b,1); } catch(e) { device.log(String(e)); }
}
function sendKeyTable(sub,table) {
 let bytes=[];
 for(let v of table) bytes.push(v&255,(v>>>8)&255,(v>>>16)&255,(v>>>24)&255);
 for(let i=0;i<bytes.length;i+=56) command(0x16,sub,bytes.slice(i,i+56),i);
}
function recover(e) {
 ready=false;
 nextInit=Date.now()+RECOVERY_DELAY_MS;
 if(Date.now()-lastErrorLog>5000) { device.log("USB recovery scheduled: "+e); lastErrorLog=Date.now(); }
}
function initializeHardware() {
 try {
  device.clearReadBuffer();
  let r=command(1,8);
  let model=(r[8]|r[9]<<8|r[10]<<16|r[11]<<24)>>>0;
  if(model!==656801884) { blocked=true; throw new Error("Unverified keyboard model: "+model); }
  command(0x0c);
  hardwareTouched=true;
  command(0x0b,5);
  command(0x0c);
  sendKeyTable(1,NORMAL_KEYS);
  sendKeyTable(2,FN_KEYS);
  command(0x15,3,[1]);
  command(0x17,1,[0xf0,1,20,3,0,0,0,0,0xff]);
  sendColors();
  ready=true;
  lastFrame=Date.now();
  device.log("Skyloong RAM RGB initialized; first frame sent; model "+model);
 } catch(e) { recover(e); }
}
export function Initialize() {
 ready=false; blocked=false; hardwareTouched=false; lastFrame=0;
 awaitingFirstCanvas=true;
 heldKeys=new Set(); lightsEnabled=true; lightsPaused=false; lightProfile=0; lightBrightness=100; lastColorFrame=null;
 // Initialize independently of the effect's Render loop. Some effects may
 // not produce their first frame until desktop activity occurs.
 try { device.pause(STARTUP_DELAY_MS); initializeHardware(); }
 catch(e) { recover(e); }
}
export function Render() {
 if(blocked) return;
 if(!ready) {
  if(Date.now()>=nextInit) initializeHardware();
  return;
 }
 if(Date.now()-lastFrame<FRAME_INTERVAL_MS) return;
 lastFrame=Date.now();
 try { sendColors(); } catch(e) { recover(e); }
}
function sendColors() {
  let data;
  if(lightsPaused && lastColorFrame) data=lastColorFrame.slice();
  else {
  data=new Array(528).fill(0);
  const forced=typeof LightingMode!=="undefined" && LightingMode==="Forced";
  let hasColor=false;
  for(let k of LEDS) {
   let rgb;
   if(lightProfile===1) rgb=fixedColor();
   else if(lightProfile===2) {
    const level=(1-Math.cos(Date.now()*Math.PI/1500))/2;
    rgb=fixedColor().map(v=>Math.round(v*level));
   } else if(lightProfile===3) rgb=rainbowColor(Date.now()/5000+k[2]/32);
   else rgb=forced ? fixedColor() : device.color(k[2],k[3]);
   let j=k[1]*4;
   data[j]=rgb[0]||0; data[j+1]=rgb[1]||0; data[j+2]=rgb[2]||0; data[j+3]=100;
   if(data[j] || data[j+1] || data[j+2]) hasColor=true;
  }
  if(forced || lightProfile!==0 || hasColor) awaitingFirstCanvas=false;
  else if(awaitingFirstCanvas) {
   const rgb=parseColor(typeof startupColor==="string" ? startupColor : "#202020",[32,32,32]);
   for(let k of LEDS) {
    let j=k[1]*4; data[j]=rgb[0]; data[j+1]=rgb[1]; data[j+2]=rgb[2];
   }
  }
  lastColorFrame=data.slice();
  }
  for(let k of LEDS) {
   let j=k[1]*4;
   data[j+3]=lightBrightness;
   if(!lightsEnabled) { data[j]=0; data[j+1]=0; data[j+2]=0; }
  }
  for(let i=0;i<data.length;i+=56) command(0x1a,1,data.slice(i,i+56),i);
  command(0x1a,2);
  command(0x0c);
}
function rainbowColor(phase) {
 const h=((phase%1)+1)%1*6, sector=Math.floor(h), x=255*(1-Math.abs(h%2-1));
 return [[255,x,0],[x,255,0],[0,255,x],[0,x,255],[x,0,255],[255,0,x]][sector].map(Math.round);
}
function fixedColor() {
 const value=typeof forcedColor==="string" ? forcedColor : "#ff0000";
 return parseColor(value,[255,0,0]);
}
function parseColor(value,fallback) {
 const match=/^#?([a-f0-9]{6})$/i.exec(value);
 if(!match) return fallback;
 return [0,2,4].map(i=>parseInt(match[1].slice(i,i+2),16));
}
export function Shutdown() { ready=false; blocked=true; restore(); }
