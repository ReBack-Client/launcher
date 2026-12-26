'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const crypto=require('node:crypto');
const {createReadStream}=require('node:fs');
const publicKey=require('./update-key.json');
const {reserveBase,regionalBase,releaseRequest}=require('./api-route.cjs');
const {record,measure}=require('./support-log.cjs');
const bases=['https://api.reback.pro/updates/win32-x64/','https://cdn.reback.pro/updates/win32-x64/',reserveBase,regionalBase];

function readManifest(raw,key=publicKey){
  if(typeof raw!=='string'||raw.length>16384)throw Error('Invalid manifest');
  const {payload,signature}=JSON.parse(raw);
  if(typeof payload!=='string'||typeof signature!=='string'||!crypto.verify(null,Buffer.from(payload),key,Buffer.from(signature,'base64')))throw Error('Signature');
  const m=JSON.parse(payload);
  const valid=(item,max)=>item&&Number.isSafeInteger(item.bytes)&&item.bytes>0&&item.bytes<=max*1048576&&
    typeof item.sha256==='string'&&/^[a-f0-9]{64}$/.test(item.sha256);
  if(m.platform!=='win32-x64'||m.channel!=='stable'||m.schema!==1||!Number.isSafeInteger(m.revision)||m.revision<1||
    !valid(m.launcher,384)||!valid(m.client,128)||typeof m.launcher.version!=='string'||!/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(m.launcher.version)||
    typeof m.client.version!=='string'||!/^[a-zA-Z0-9_-]{1,32}$/.test(m.client.version)||
    m.launcher.file!=='Reback-Setup-'+m.launcher.version+'.exe'||m.client.file!=='Reback-Client-'+m.client.version+'.exe')throw Error('Manifest schema');
  return m;
}
function compare(a,b){
  const v=b.split('.').map(Number);
  for(const [i,n] of a.split('.').entries())if(+n!==v[i])return +n-v[i];
  return 0;
}
async function matches(file,expected){
  try{
    const stat=await fs.lstat(file);
    if(!stat.isFile()||stat.size!==expected.bytes)return false;
    const hash=crypto.createHash('sha256');
    for await(const buf of createReadStream(file))hash.update(buf);
    return hash.digest('hex')===expected.sha256;
  }catch{return false}
}
async function fromSources(action,first){
  let problem;
  for(const base of first?[first,...bases.filter(b=>b!==first)]:bases){
    try{return await action(base)}catch(e){problem=e}
  }
  throw problem;
}
async function fetchManifest(request=releaseRequest,key=publicKey,min=0,stagger=650){
  // Only small signed metadata requests overlap. A failed or slow source must
  // not spend the timeout budget of another one. Downloads remain sequential.
  const controls=bases.map(()=>new AbortController());
  async function read(index){
    const signal=AbortSignal.any([controls[index].signal,AbortSignal.timeout(10500)]);
    const response=await request(bases[index]+'stable.json',{redirect:'error',signal,cache:'no-store'});
    if(!response.ok)throw Error('Manifest offline');
    let bytes=0;
    const chunks=[];
    for await(const buf of response.body){
      if((bytes+=buf.length)>16384)throw Error('Manifest length');
      chunks.push(buf);
    }
    const raw=Buffer.concat(chunks).toString('utf8');
    const data=readManifest(raw,key);
    if(data.revision<min)throw Error('Old release');
    return {raw,data,base:bases[index]};
  }
  return new Promise((resolve,reject)=>{
    let next=0,pending=0,done=false,timer;
    function start(){
      clearTimeout(timer);
      if(done||next===bases.length)return;
      const index=next++;
      pending++;
      if(next<bases.length)timer=setTimeout(start,stagger);
      read(index).then(result=>{
        if(done)return;
        done=true;clearTimeout(timer);
        controls.forEach((c,i)=>{if(i!==index)c.abort()});
        resolve(result);
      },error=>{
        if(done)return;
        pending--;
        if(next<bases.length)start();
        else if(pending===0){done=true;reject(error)}
      });
    }
    start();
  });
}
async function download(dir,item,report,request=releaseRequest,first){
  return fromSources(async base=>{
    const tmp=path.join(dir,'.reback-'+crypto.randomUUID()+'.exe');
    const idle=new AbortController();
    const timer=setTimeout(()=>idle.abort(),18000).unref();
    let created=false;
    try{
      const signal=AbortSignal.any([AbortSignal.timeout(300000),idle.signal]);
      const response=await request(base+item.file,{redirect:'error',signal});
      timer.refresh();
      const size=response.headers.get('content-length');
      if(!response.ok||(size!==null&&Number(size)!==item.bytes))throw Error('Unexpected update length');
      const output=await fs.open(tmp,'wx',0o700);
      created=true;
      try{
        let received=0,last=0;
        for await(const chunk of response.body){
          timer.refresh();
          if((received+=chunk.length)>item.bytes)throw Error('File too large');
          await output.writeFile(chunk);
          const percent=Math.floor(received*100/item.bytes);
          if(last!==percent){report(percent);last=percent}
        }
        clearTimeout(timer);
        await output.sync();
      }finally{await output.close()}
      if(!await matches(tmp,item))throw Error('Invalid update');
      return tmp;
    }catch(error){
      if(created)await fs.unlink(tmp).catch(()=>{});
      throw error;
    }finally{clearTimeout(timer)}
  },first);
}
async function save(file,raw){
  const tmp=file+'.'+crypto.randomUUID()+'.tmp';
  await fs.writeFile(tmp,raw,{flag:'wx'});
  try{await fs.rename(tmp,file)}finally{await fs.unlink(tmp).catch(()=>{})}
}
function createUpdater({root,version,userData,report,quit,offer=()=>{},request=releaseRequest,key=publicKey,bundled=require('./bootstrap.cjs')}){
  const dir=path.join(root,'client'),exe=path.join(dir,'Reback-Client.exe');
  const receipt=path.join(root,'.reback-release.json');
  let active=bundled,local,highest=0,proposed=null,probe;
  const proposal=data=>{
    if(compare(data.launcher.version,version)>0){
      const {version:next,bytes,sha256}=data.launcher;
      return {id:'manual-'+sha256,version:next,bytes,kind:'launcher',manual:true};
    }
    const kind=data.launcher.version===version&&(data.client.sha256!==active.sha256||data.client.version!==active.version)?'client':null;
    if(!kind)return null;
    const item=data[kind];
    return {kind,version:item.version,bytes:item.bytes,id:kind+'-'+item.version+'-'+item.sha256};
  };
  function announce(next){
    if(proposed?.id===next?.id)return;
    proposed=next;offer(next);
  }
  async function loadLocal(){
    if(local)return;
    try{
      const data=readManifest(await fs.readFile(receipt,'utf8'),key);
      if(data.launcher.version===version){local=data;active=data.client;highest=Math.max(highest,data.revision)}
    }catch{ /* A first installation needs a signed manifest. */ }
  }
  // Idle checks read signed metadata only. Never let a late response undo an applied release.
  function discover(){
    if(pending)return Promise.resolve();
    if(!probe)probe=(async()=>{
      await loadLocal();
      const {data}=await fetchManifest(request,key,highest);
      if(pending||data.revision<highest)return;
      highest=data.revision;
      announce(proposal(data));
    })().catch(()=>{}).finally(()=>{probe=null});
    return probe;
  }
  async function check(startup,selected){
    const stage=name=>{
      record('update.stage',{result:name});
      if(startup||selected)report({stage:name});
    };
    stage('updates');
    const source=async(url,options)=>{
      if(url.startsWith(bases[1]))stage('mirror');
      const route=url.startsWith(regionalBase)?'regional':url.startsWith(reserveBase)?'reserve':url.startsWith(bases[1])?'cdn':'primary';
      const finished=measure(url.endsWith('stable.json')?'update.check':'update.file');
      try{
        const response=await request(url,options);
        finished(response.ok?'ok':'failed',{route,http:response.status});
        return response;
      }catch(error){
        if(options.signal?.reason?.name!=='AbortError')finished('failed',{error,route});
        throw error;
      }
    };
    await loadLocal();
    const latest=await fetchManifest(source,key,highest).catch(()=>null);
    const data=latest?.data;
    const first=[reserveBase,regionalBase].includes(latest?.base)?latest.base:undefined;
    if(data)highest=data.revision;
    if(selected){
      if(!data)throw Error('Release unavailable');
      const next=proposal(data);
      if(next?.manual)return 'failed';
      if(next?.id!==selected){announce(next);return 'changed'}
    }
    const compatible=data?.launcher.version===version;
    stage('files');
    const expected=compatible?data.client:active;
    await fs.mkdir(dir,{recursive:true});
    if(!(await fs.lstat(dir)).isDirectory())throw Error('Invalid client directory');
    if(!compatible&&!local)throw Error('A signed release for this launcher is required');
    const replaced=!await matches(exe,expected);
    if(replaced){
      report({launcher:false,percent:0});
      const tmp=await download(dir,expected,percent=>report({launcher:false,percent}),source,first);
      try{
        stage('install');
        if(compatible)await save(receipt,latest.raw);
        await fs.rename(tmp,exe);
      }finally{await fs.unlink(tmp).catch(()=>{})}
    }else if(compatible&&local?.revision!==data.revision){
      await save(receipt,latest.raw);
    }
    if(compatible){local=data;active=data.client}
    if(data)announce(proposal(data));
    return selected||replaced?'installed':data?'verified':'cached';
  }
  let pending;
  function refresh(startup=false){
    if(!pending)pending=check(startup).then(result=>{
      record('update.result',{result,build:active.version});return true;
    },error=>{record('update.result',{result:'failed',error});return false}).finally(()=>{pending=null;report(null)});
    return pending;
  }
  function apply(id){
    if(pending)return Promise.resolve('busy');
    if(!proposed||proposed.id!==id)return Promise.resolve('changed');
    pending=check(false,id).then(result=>{
      record('update.result',{result,build:active.version});return result;
    },error=>{record('update.result',{result:'failed',error});return 'failed'}).finally(()=>{pending=null;report(null)});
    return pending;
  }
  return {refresh,discover,apply,client:()=>active};
}
module.exports={readManifest,compare,matches,fetchManifest,download,createUpdater};
