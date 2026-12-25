'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const {randomUUID,createHash}=require('node:crypto');
const {setTimeout:delay}=require('node:timers/promises');
const Zip=require('adm-zip');

// Pinned official 1.8.9 inputs. The launcher's signed releases control these URLs.
const index={
  url:'https://launchermeta.mojang.com/v1/packages/f6ad102bcaa53b1a58358f16e376d548d44933ec/1.8.json',
  size:78494,sha256:'14e3aa58cf578fd8573985ca96bf075d8be05477be988664a09446c7a76f4142'
};
const jar={
  url:'https://launcher.mojang.com/v1/objects/3870888a6c3d349d3771a3e9d16c9bf5e076b908/client.jar',
  size:8461484,sha256:'14f0d96d1a56fb4f5c3b2233d00699525893fe5ce3dcf181e7de59120595d298'
};
const pack={size:5092557,sha256:'6cd2882ce8a7bc3d3fa65ac42b6cb3292a5473abcf70cae93f3e4dfafe479293'};
function matches(data,info){
  return data.length===info.size && createHash(info.sha256?'sha256':'sha1').update(data).digest('hex')===(info.sha256||info.hash);
}
async function verified(file,info){
  try{
    const stat=await fs.lstat(file);
    if(!stat.isFile()||stat.size!==info.size)return;
    const bytes=await fs.readFile(file);
    if(matches(bytes,info))return bytes;
  }catch(e){if(e.code!=='ENOENT')throw e;}
}
async function directory(base,...parts){
  for(const part of parts){
    base=path.join(base,part);
    try{await fs.mkdir(base);}catch(e){if(e.code!=='EEXIST')throw e;}
    if(!(await fs.lstat(base)).isDirectory())throw Error('Unsafe assets folder');
  }
  return base;
}
async function save(file,bytes){
  const temp=file+'.'+randomUUID()+'.part';
  try{
    await fs.writeFile(temp,bytes,{flag:'wx'});
    await fs.rename(temp,file);
  }finally{await fs.rm(temp,{force:true});}
}
async function download(info,request,signal){
  for(let attempt=0;;attempt++){
    try{
      const response=await request(info.url,{
        signal:AbortSignal.any([signal,AbortSignal.timeout(45000)]),redirect:'error',credentials:'omit'
      });
      if(response.status!==200||!response.body){
        await response.body?.cancel();
        throw Error('Asset unavailable');
      }
      const data=Buffer.alloc(info.size);
      let offset=0;
      for await(const part of response.body){
        if(offset+part.length>info.size)throw Error('Oversized asset');
        data.set(part,offset);
        offset+=part.length;
      }
      if(offset!==info.size||!matches(data,info))throw Error('Invalid asset');
      return data;
    }catch(error){
      if(attempt>=2||signal.aborted)throw error;
      await delay(350*(attempt+1),undefined,{signal});
    }
  }
}

// Only resource entries leave memory. Fixed ZIP headers and stored entries
// make the output byte-identical across time zones and deflate versions.
function graphics(bytes){
  const archive=new Zip();
  for(const entry of new Zip(bytes).getEntries()){
    const name=entry.entryName;
    if(entry.isDirectory||!/^assets\/minecraft\/.+\.(?:json|bin|lang|fsh|vsh|txt|png|mcmeta)$/.test(name))continue;
    const out=archive.addFile(name,entry.getData());
    out.header.timeval=0x28210000;
    out.header.method=0;
    out.header.made=0x0a14;
  }
  return archive.toBuffer();
}

function requiredObjects(data){
  const entries=new Map();
  for(const [key,{hash,size}] of Object.entries(JSON.parse(data).objects)){
    if(!/^minecraft\/(?:lang\/|sounds[./])/.test(key))continue;
    if(!/^[a-f0-9]{40}$/.test(hash)||!Number.isSafeInteger(size)||size<=0||size>10485760)throw Error('Bad asset entry');
    const prefix=hash.slice(0,2);
    entries.set(hash,{hash,size,prefix,url:'https://resources.download.minecraft.net/'+prefix+'/'+hash});
  }
  return [...entries.values()];
}

async function localGraphics(appData){
  const base=path.join(appData,'.minecraft');
  return await verified(path.join(base,'versions/1.8.9/1.8.9.jar'),jar)
    ||verified(path.join(base,'assets/reback/1.8.9.zip'),pack);
}
async function ensureAssets(env,progress=()=>{},request=fetch,cancel){
  const controller=new AbortController();
  const signal=cancel?AbortSignal.any([controller.signal,cancel]):controller.signal;
  signal.throwIfAborted();
  const root=await directory(env.APPDATA,'.minecraft','assets');
  const lunar=path.join(env.USERPROFILE,'.lunarclient/shared/assets');
  const original=path.join(root,'../versions/1.8.9/1.8.9.jar');
  const graphicsFile=path.join(root,'reback/1.8.9.zip');
  const primaryIndex=path.join(root,'indexes/1.8.json');
  const localIndex=await verified(primaryIndex,index);
  const sharedIndex=!localIndex&&await verified(path.join(lunar,'indexes/1.8.json'),index);
  let percent=-1;
  function show(value){
    if(value>percent){percent=value;progress(percent);}
  }
  let assetFile=original;
  if(!await verified(original,jar)){
    assetFile=graphicsFile;
    if(!await verified(assetFile,pack)){
      show(0);
      const bytes=graphics(await download(jar,request,signal));
      if(!matches(bytes,pack))throw Error('Invalid graphics pack');
      await directory(root,'reback');
      await save(assetFile,bytes);
    }
  }
  if(!localIndex&&!sharedIndex)show(1);
  const data=localIndex||sharedIndex||await download(index,request,signal);
  const items=requiredObjects(data);
  const total=items.reduce((sum,o)=>sum+o.size,0);
  let done=0;
  const at=(base,item)=>path.join(base,'objects',item.prefix,item.hash);
  async function pool(work){
    let next=0;
    async function worker(){
      while(next<items.length&&!signal.aborted)await work(items[next++]);
    }
    const workers=Array.from({length:8},()=>worker().catch(e=>{controller.abort(e);throw e;}));
    await Promise.allSettled(workers);
    signal.throwIfAborted();
  }
  // With a complete Lunar installation the game can read that tree directly.
  if(sharedIndex){
    let complete=true;
    await pool(async item=>{if(complete&&!await verified(at(lunar,item),item))complete=false;});
    if(complete){if(percent>=0)show(100);return assetFile;}
  }
  const objects=await directory(root,'objects');
  const buckets=new Map();
  await pool(async item=>{
    if(!buckets.has(item.prefix))buckets.set(item.prefix,directory(objects,item.prefix));
    await buckets.get(item.prefix);
    const target=at(root,item);
    if(!await verified(target,item)){
      show(2+Math.floor(done/total*97));
      const bytes=await verified(at(lunar,item),item)||await download(item,request,signal);
      await save(target,bytes);
    }
    done+=item.size;
    if(percent>=0)show(2+Math.floor(done/total*97));
  });
  if(!localIndex){
    await directory(root,'indexes');
    await save(primaryIndex,data);
  }
  signal.throwIfAborted();
  if(percent>=0)show(100);
  return assetFile;
}
module.exports={ensureAssets,requiredObjects,graphics,localGraphics};
