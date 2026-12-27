'use strict';
const fs=require('node:fs'),path=require('node:path');
const {randomUUID,createHash}=require('node:crypto');
const catalog=require('../public/cosmetics/v2/catalog.json');
const shapes=require('./shapes.json');
const blank=()=>({revision:0,active:[],favorites:[],owned:[],pending:[],published:false,payments_enabled:false});
function write(file,value){
  const tmp=file+'.'+randomUUID();
  fs.writeFileSync(tmp,Buffer.isBuffer(value)?value:JSON.stringify(value),{flag:'wx',mode:0o600});
  fs.renameSync(tmp,file);
}
function bridge(account,userData,openPayment=url=>require('electron').shell.openExternal(url)){
  // Only an authenticated response may supply a balance. Local files contain the look only.
  function cacheLook(file,state){
    const {revision,active,favorites,owned,published,catalogRevision}=state;
    write(file,{revision,active,favorites,owned,published,catalogRevision,mythic:state.mythic});
  }
  const directory=()=>path.join(userData,'cosmetics',account.owner()||'guest');
  const current=()=>{
    const dir=directory();fs.mkdirSync(dir,{recursive:true});
    const cache=path.join(dir,'state.json');
    let data;
    try{data=JSON.parse(fs.readFileSync(cache,'utf8'))}catch{}
    if(!data){
      const id=['','legacy.reback','legacy.glacier','legacy.eclipse'][account.migrateCape()];
      data={...blank(),active:id?[[id,'#FFFFFF','#FFFFFF',1,1,1,1,1,0,2,1]]:[]};
      write(cache,data);
    }
    return {dir,cache,data};
  };
  function local(dir){
    try{return JSON.parse(fs.readFileSync(path.join(dir,'visibility.json'),'utf8'))}catch{return {}}
  }
  function exportLook(dir,data){
    const prefs=local(dir),active=data.active.filter(r=>!prefs.custom||catalog.items.find(i=>i.id===r[0])?.slot!=='cape');
    if(prefs.custom)active.push(prefs.custom);
    write(path.join(dir,'active.json'),{...prefs,active,mythic:data.mythic});
  }
  async function sync(){
    const {dir,data,cache}=current();
    const owner=account.owner();
    let remote=owner?await account.cosmetics({action:'list'}):null;
    if(account.owner()!==owner)return {error:'unauthorized'};
    if(remote?.revision===0&&!data.revision&&data.active.length&&data.active.every(row=>catalog.items.some(i=>i.slot==='cape'&&i.id===row[0]))){
      const migrated=await account.cosmetics({action:'save',active:data.active,favorites:[],published:false,revision:0});
      if(!migrated.error)remote=migrated;
    }
    if(account.owner()!==owner)return {error:'unauthorized'};
    const result=remote&&!remote.error?remote:{...data,coins:null,topups:false,pending:[],payments_enabled:false,offline:true};
    if(!result.offline)cacheLook(cache,result);
    exportLook(dir,result);
    const prefs=local(dir);
    return {...result,prefs,guest:!owner};
  }
  async function handle(d){
    if(!d)return {error:'invalid'};
    if(d.action==='mythic'){
      const owner=account.owner();
      if(!owner)return {error:'unauthorized'};
      for(let j=0;j<3;j++){
        if(account.owner()!==owner)return {error:'unauthorized'};
        const res=await account.cosmetics(d).catch(()=>null);
        if(res?.mythic||res?.error==='not_equipped')return res;
        await new Promise(resolve=>setTimeout(resolve,900*(j+1)));
      }
      return {error:'offline'};
    }
    if(d.action==='advent'||d.action==='advent-claim'){
      const owner=account.owner();
      if(!owner)return {error:'unauthorized'};
      const claim=d.action==='advent-claim';
      if(claim&&(typeof d.day!=='string'||!/^\d{4}-\d\d-\d\d$/.test(d.day)||
        (d.item!=null&&!catalog.items.some(i=>i.id===d.item&&i.access==='paid'))))return {error:'invalid'};
      const data=await account.cosmetics(claim?{action:d.action,day:d.day,item:d.item}:{action:d.action});
      if(owner!==account.owner())return {error:'unauthorized'};
      if(!data.active||!Array.isArray(data.choices))return data;
      const available=new Set(data.choices);
      return {...data,items:catalog.items.filter(i=>available.has(i.id)),shapes:d.preview&&available.size?shapes:null,parameters:catalog.parameters};
    }
    if(d.action==='sync'){
      // Polling a shop must not write profile files or run first-start migration.
      const owner=account.owner();
      if(!owner)return {error:'unauthorized'};
      const state=await account.cosmetics({action:'list'});
      return account.owner()===owner?state:{error:'unauthorized'};
    }
    if(d.action==='open'){
      const state=await sync();
      if(state.error)return state;
      return {...state,catalog,shapes};
    }
    if(d.action==='asset'){
      const name=d.name;
      if(typeof name!=='string'||!Object.hasOwn(catalog.files,name)||!name.endsWith('.png'))return;
      try{
        const b=fs.readFileSync(path.join(__dirname,'../public/cosmetics/v2',name));
        if(createHash('sha256').update(b).digest('hex')===catalog.files[name].sha256)return b;
        account.assetError?.(name,'corrupt');
      }catch{account.assetError?.(name,'missing')}
      return null;
    }
    const {dir,data,cache}=current();
    if(d.action==='custom')return fs.existsSync(path.join(dir,'custom.rgba'))?fs.readFileSync(path.join(dir,'custom.rgba')):null;
    if(d.action==='settings'){
      const prefs=local(dir);
      for(const k of ['hideSelf','hideOthers','effectsOff','still','off','pvp','hideF1','noCape','favoriteCustom'])
        if(typeof d[k]==='boolean')prefs[k]=d[k];
      write(path.join(dir,'visibility.json'),prefs);exportLook(dir,data);return {ok:true,...Object.fromEntries(Object.entries(prefs).filter(([,v])=>typeof v==='boolean'))};
    }
    if(d.action==='save'){
      const {active,revision,published,favorites}=d;
      if(!Array.isArray(active)||!Array.isArray(favorites)||!account.owner())return {error:'unauthorized'};
      const prefs=local(dir);
      const custom=active.find(r=>r[0]==='local.cape');
      if(custom&&(!Array.isArray(custom)||custom.length!==11||!prefs.durations&&!d.frames))return {error:'invalid'};
      if(d.frames&&(!(d.frames instanceof Uint8Array)||!Array.isArray(d.durations)||d.durations.length>120||!d.durations.length||
        !d.durations.every(x=>Number.isSafeInteger(x)&&x>=10&&x<=60000)||d.frames.length!==d.durations.length*10240))return {error:'invalid'};
      const body=saveBody(active.filter(r=>r!==custom),revision,published,favorites);
      if(!body)return {error:'invalid'};
      const owner=account.owner();
      let result;
      for(const part of Array.isArray(body)?body:[body]){
        result=await account.cosmetics(part);
        if(account.owner()!==owner)return {error:'unauthorized'};
        if(result.error)return result;
        if(part.action==='save-part'&&result.received!==part.part)return {error:'invalid'};
      }
      if(!Array.isArray(result.active))return {error:'invalid'};
      if(d.frames){write(path.join(dir,'custom.rgba'),Buffer.from(d.frames));prefs.durations=d.durations}
      prefs.custom=custom||null;
      prefs.noCape=d.noCape===true;
      write(path.join(dir,'visibility.json'),prefs);cacheLook(cache,result);exportLook(dir,result);
      return {...result,prefs};
    }
    if(['quote','purchase','status','spend','topup','wallet'].includes(d.action)){
      const owner=account.owner();
      if(!owner)return {error:'unauthorized'};
      const {action,amount,item,promo,gift,id}=d;
      if(action==='topup'&&(!Number.isSafeInteger(amount)||amount<50||amount>5000))return {error:'invalid'};
      if(['spend','purchase'].includes(action)&&(!Number.isSafeInteger(amount)||amount<1))return {error:'invalid'};
      const request=d.request??randomUUID();
      const payload=action==='wallet'?{action}:action==='status'?{action,id}:action==='topup'?{action,amount,request}:
        {action,item,promo,gift,...(action==='quote'?{}:{amount,request})};
      const {checkout,...answer}=await account.cosmetics(payload);
      if(owner!==account.owner())return {error:'unauthorized'};
      if(['purchase','topup'].includes(action)&&answer.status==='pending'&&/^[a-f0-9]{48}$/.test(checkout)){
        try{await openPayment('https://api.reback.pro/v1/checkout/'+checkout);answer.opened=true}
        catch{answer.opened=false}
      }
      return answer;
    }
    return {error:'invalid'};
  }
  return {handle,sync,directory};
}
// Keep ordinary saves compatible. A full wardrobe can exceed the 2 KB proxy
// limit. Send stable names without the repeated namespace, never item indices.
function saveBody(active,revision,published,favorites){
  const body={action:'save',active,revision,published,favorites};
  if(Buffer.byteLength(JSON.stringify(body))<=2000)return body;
  if(active.length>catalog.items.length||favorites.length>catalog.items.length||
     !favorites.every(id=>typeof id==='string'&&/^(rb|legacy)\.[a-z0-9_-]+$/.test(id)))return;
  body.favorites=favorites.map(id=>id.replace(/^rb\./,'')).join(',');
  if(Buffer.byteLength(JSON.stringify(body))<=2000)return body;
  // Keep the order and the actual IDs when even the compact list overflows.
  const raw=Buffer.from(JSON.stringify([active,favorites]));
  if(raw.length>65536)return;
  const packed=require('node:zlib').deflateRawSync(raw).toString('base64url');
  const small={action:'save',revision,published,packed};
  if(raw.length<=16384&&Buffer.byteLength(JSON.stringify(small))<=2000)return small;
  // Keep each request below the proxy limit. Only the final save commits.
  const transfer=randomUUID(),parts=[];
  const size=Math.min(1770,Math.ceil(packed.length/2));
  for(let i=0;i<packed.length;i+=size)parts.push(packed.slice(i,i+size));
  if(parts.length>32)return;
  return parts.map((value,part)=>part===parts.length-1
    ?{...small,packed:value,transfer,part}
    :{action:'save-part',transfer,part,packed:value});
}
module.exports={bridge,saveBody};
