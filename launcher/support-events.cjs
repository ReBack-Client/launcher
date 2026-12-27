'use strict';
const {randomBytes}=require('node:crypto');
const names=new Set(('launcher.ready presence connect resolve config restore health wardrobe launch renew update.check update.stage update.file update.result assets check play integrity game.spawn game.exit game.prepare game.pipe').split(' '));
const gameplay=new Set(['menu','server','solo','badges','cosmetics']);
const states=new Set(['enter','ok','leave','timeout','dns','offline','tls','rejected','failed','missing','invalid','unavailable','limited','renew']);
const safe=s=>typeof s==='string'&&s.length<=96&&
  /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.){1,4}[a-z]{2,20}$/.test(s)&&
  !/\.(?:arpa|localhost|test|internal|local|lan|home|invalid|onion|corp|private|example)$/.test(s);
// A bounded in-memory queue is discarded on logout, profile switch or opt-out.
// No history is imported from local support reports.
const fault=/^(timeout|dns|offline|tls|rejected|failed|missing|invalid|unavailable|error|unauthorized|rate_limit|mismatch|space|updateFailed|game[A-Z]\w*|storage|corrupt|limited)$/;
function stream({owner,extended,post,launcher,build,now=Date.now}){
  const detailed=()=>!!current&&extended?.()===current;
  let current=null,queue=[],batch,timer,busy=false,retry=0;
  const reset=()=>{
    clearTimeout(timer);timer=null;queue=[];batch=null;current=owner();retry=0;
  };
  function schedule(ms){
    if(!timer&&!busy&&current&&(queue.length||batch)){
      timer=setTimeout(()=>{timer=null;void flush()},ms);
      timer.unref();
    }
  }
  async function flush(){
    if(current!==owner())reset();
    if(!current||busy)return;
    if(!batch&&queue.length)batch={batch:randomBytes(16).toString('hex'),rows:queue.splice(0,6)};
    if(!batch)return;
    const saved=batch;
    const events=saved.rows.map(({at,...event})=>({...event,age:Math.max(0,Math.floor((now()-at)/1000))})).filter(e=>e.age<=86400);
    busy=true;
    try{
      const result=events.length?await post({...(detailed()?{consent:true}:{mode:'faults'}),launcher,build:build(),batch:saved.batch,events}):{ok:true};
      if(batch===saved&&(result?.ok||result?.error==='invalid')){batch=null;retry=0}
    }catch{/* Retry transient failures without blocking the game. */}
    finally{
      busy=false;
      if(current!==owner())reset();
      schedule(batch?Math.min(120000,5000*2**Math.min(5,retry++)):3500);
    }
  }
  const last=new Map();
  function push(event){
    if(current!==owner()){reset();last.clear()}
    if(!current)return;
    if(!detailed()){
      if(!(fault.test(event.state)||event.http>=400||event.reason||event.exit))return;
      if(event.area==='menu'||event.area==='solo')return;
      if(event.area==='server')event={area:'connect',state:event.state};
    }
    const stamp=now(),key=JSON.stringify(event);
    if(last.get(event.area)?.key===key&&stamp-last.get(event.area).stamp<60000)return;
    last.set(event.area,{stamp,key});
    queue.push({...event,at:stamp});
    if(queue.length>48)queue.shift();
    schedule(3000);
  }
  function log({name,result,phase,route,http,ms,exit,reason}){
    if(!names.has(name)||!result||result==='cancelled')return;
    if(['presence','game.pipe','connect','resolve'].includes(name)&&result==='ok')return;
    push({area:name,state:result,phase,route:route==='local'?undefined:route,http,
      ms:ms<=86400000?ms:undefined,exit,reason});
  }
  function fromGame(id,line){
    if(!id||owner()!==id||typeof line!=='string'||line.length>230)return;
    try{
      const {area,state,host}=JSON.parse(line);
      if(!gameplay.has(area)||!states.has(state))return;
      push({area,state,...(area==='server'&&detailed()&&safe(host)?{host}:{})});
    }catch{/* Never forward arbitrary game output. */}
  }
  function assetError(asset,state){
    if(typeof asset==='string'&&/^[a-z0-9_-]+\/[a-z0-9_-]+\.png$/i.test(asset)&&asset.length<=80)
      push({area:'cosmetics',state,asset});
  }
  return {log,fromGame,assetError,flush,reset(){reset();last.clear()},owner};
}
module.exports={stream};
