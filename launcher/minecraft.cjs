'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {spawn}=require('node:child_process');
const {createHash}=require('node:crypto');
const appId=require('../package.json').microsoftClientId;
const validName=s=>typeof s==='string'&&/^[a-zA-Z0-9_]{3,16}$/.test(s);
const validId=s=>typeof s==='string'&&/^[0-9a-f]{32}$/.test(s);
const same=(a,b)=>validId(a?.uuid)&&a.uuid===b?.uuid&&a.name===b.name&&validName(a.name);
const text=s=>typeof s==='string'&&s.length>0&&s.length<16384;
const statuses=['reauth','rate_limit','forbidden','profile_mismatch','unavailable','cancelled','expired','xbox'];
const children=new Set();
function stop(){for(const proc of children)proc.kill()}
function helper(input,notify,signal){
  return new Promise(resolve=>{
    let proc,timeout,buffer='',done=false;
    const abort=()=>end({error:'cancelled'});
    function end(result){
      if(done)return;
      done=true;
      clearTimeout(timeout);
      signal?.removeEventListener('abort',abort);
      children.delete(proc);
      if(proc&&proc.exitCode===null)proc.kill();
      resolve(result);
    }
    const fail=()=>end({error:'unavailable'});
    try{
      if(signal?.aborted)return abort();
      const {app}=require('electron');
      const exe=path.join(app.isPackaged?process.resourcesPath:path.join(process.env.LOCALAPPDATA,'RebackBuild','identity','release'),'reback-identity.exe');
      if(app.isPackaged&&createHash('sha256').update(fs.readFileSync(exe)).digest('hex')!==require('../package.json').identitySha256)return fail();
      proc=spawn(exe,[],{windowsHide:true,stdio:['pipe','pipe','ignore'],env:{SystemRoot:process.env.SystemRoot},cwd:path.dirname(exe)});
      children.add(proc);
      timeout=setTimeout(fail,input.action==='device'?1900000:input.action==='join'?13000:65000);
      signal?.addEventListener('abort',abort,{once:true});
      proc.on('error',fail).on('close',fail);
      proc.stdin.on('error',fail);
      proc.stdout.on('error',fail).setEncoding('utf8').on('data',chunk=>{
        buffer+=chunk;
        if(buffer.length>65536)return fail();
        let k;
        while(!done&&(k=buffer.indexOf('\n'))>=0){
          try{
            const row=JSON.parse(buffer.slice(0,k));
            buffer=buffer.slice(k+1);
            if(row.event==='device'&&/^[A-Z0-9-]{4,20}$/i.test(row.code)&&Number.isInteger(row.seconds))notify({code:row.code,seconds:row.seconds});
            else if(row.event==='rotated'&&text(row.refresh))notify({refresh:row.refresh});
            else if(statuses.includes(row.error))end({error:row.error});
            else if(input.action==='join'&&row.status==='ok')end({status:'ok'});
            else if(same(row,row)&&text(row.token)&&Number.isInteger(row.seconds)&&row.seconds>0)end(row);
            else fail();
          }catch{return fail()}
        }
      });
      proc.stdin.end(JSON.stringify(input));
    }catch{fail()}
  });
}
function microsoft({request,read,write,current,accept,view,replace,invoke=helper}){
  let active,pending,controller,expiry,refreshing;
  const slot=id=>'microsoft-'+id;
  const waitingToken=()=>pending?.presenceToken;
  function leave(token){
    if(token)return request('presence/leave',null,token).catch(()=>{});
  }
  function cancel(){
    controller?.abort();
    const retired=leave(waitingToken());
    pending=null;
    clearTimeout(expiry);
    return retired;
  }
  function reset(){cancel();active=null}
  function restore(){
    reset();
    const {user}=current();
    if(!user?.minecraft)return;
    const stored=read(slot(user.id));
    if(stored?.uuid===user.minecraft.uuid&&(text(stored.refresh)||stored.selected===true)){
      active={...user.minecraft,refresh:stored.refresh,selected:stored.selected===true};
    }
  }
  function save(){
    const {user,remembered}=current();
    if(!user)return false;
    return write(slot(user.id),remembered&&active&&user.minecraft?.uuid===active.uuid?
      {uuid:active.uuid,refresh:active.refresh,selected:active.selected}:null);
  }
  function select(profile,selected=true){
    active={...profile,selected};
    cancel();
    const saved=save();
    return {...view(),warning:saved?undefined:'storage'};
  }
  const selected=()=>active?.selected===true;
  const failure=code=>({error:code==='rate_limit'?code:'mc_'+(code||'unavailable')});
  async function prove(profile,session){
    const first=await request('minecraft',{action:'begin'},session);
    if(!first.op)return {error:first.error||'mc_unavailable'};
    const result=await request('minecraft',{action:'prove',op:first.op},profile.token);
    if(result.error)return result;
    if(!same(profile,result.profile||result.user?.minecraft))return {error:'mc_profile_mismatch'};
    return result;
  }
  async function device(keep,notify){
    cancel();
    const ctrl=controller=new AbortController();
    try{
      const config=await request('minecraft/config');
      if(!appId||config.clientId!==appId)return {error:config.error||'mc_unconfigured'};
      let refresh;
      const profile=await invoke({action:'device'},e=>{
        if(e.refresh)refresh=e.refresh;
        else notify({code:e.code,seconds:e.seconds});
      },ctrl.signal);
      if(ctrl.signal.aborted)return failure('cancelled');
      if(profile.error||!refresh)return failure(profile.error);
      profile.refresh=refresh;
      profile.expires=Date.now()+profile.seconds*1000;
      const {user,token}=current();
      if(user?.minecraft&&user.minecraft.uuid!==profile.uuid)return failure('profile_mismatch');
      const result=await prove(profile,user?token:null);
      if(ctrl.signal.aborted){
        leave(result.presenceToken);
        if(result.token)void request('logout',null,result.token);
        return failure('cancelled');
      }
      if(result.error)return result;
      if(result.needsAccount||result.needsLink){
        pending={profile,receipt:result.receipt,presenceToken:result.presenceToken,keep,owner:user?.id,until:Date.now()+295000};
        expiry=setTimeout(cancel,295000).unref();
        return {step:user?'link':'choose',name:profile.name};
      }
      if(user)replace(result.user);
      else {
        const accepted=accept(result,keep);
        if(accepted.error)return accepted;
      }
      return select(profile);
    }finally{if(controller===ctrl)controller=null}
  }
  async function confirm(data){
    const {user,token}=current();
    const {action,nickname,password}=data;
    if(typeof password!=='string'||[...password].length<8||[...password].length>128||!password.trim())return {error:'invalid'};
    if(action==='unlink'&&user?.minecraft?.canUnlink){
      const res=await request('minecraft',{action,password,uuid:user.minecraft.uuid},token);
      if(res.error)return res;
      reset();replace(res.user);
      return {...view(),warning:save()?undefined:'storage'};
    }
    const entry=pending;
    if(!entry||entry.until<Date.now()||entry.owner!==user?.id)return failure('expired');
    const {profile,keep}=entry;
    if(!user&&!validName(nickname))return {error:'invalid'};
    if(!user&&action==='signup'){
      if(!entry.receipt){
        const retry=await prove(profile,null);
        if(retry.token)void request('logout',null,retry.token);
        if(pending!==entry){leave(retry.presenceToken);return failure('expired')}
        if(!retry.needsAccount||!retry.receipt)return {error:retry.error||'mc_conflict'};
        leave(entry.presenceToken);
        entry.presenceToken=retry.presenceToken;
        entry.receipt=retry.receipt;
      }
      const res=await request('register',{nickname,password},null,undefined,entry.receipt);
      if(res.error){
        if(res.error==='taken'||res.error==='rate_limit')entry.receipt=null;
        return res;
      }
      if(!same(profile,res.user?.minecraft))return failure('profile_mismatch');
      const accepted=accept(res,keep);
      if(accepted.error)return accepted;
      return select(profile);
    }
    if(action!==(user?'link':'existing'))return {error:'invalid'};
    let session=token,login;
    if(!user){
      login=await request('login',{nickname,password});
      if(login.error)return login;
      session=login.token;
    }
    try{
      // Obtain a new single-use receipt for retries, tied to this exact Reback session.
      let proof;
      if(user&&entry.receipt){proof={receipt:entry.receipt};entry.receipt=null}
      else proof=await prove(profile,session);
      if(proof.error)return proof;
      if(pending!==entry)return failure('expired');
      const res=proof.receipt?await request('minecraft',{action:'link',password,receipt:proof.receipt},session):proof;
      if(res.error)return res;
      if(!same(res.user?.minecraft,profile))return failure('profile_mismatch');
      if(login){
        const accepted=accept({...login,user:res.user},keep);
        if(accepted.error)return accepted;
        login=null;
      }else replace(res.user);
      return select(profile);
    }finally{if(login?.token)void request('logout',null,login.token)}
  }
  async function handle(data,notify){
    if(data?.action==='device')return device(data.keep===true,notify);
    if(data?.action==='select'&&current().user){
      if(!data.licensed){if(active)active.selected=false;save();return view()}
      if(active?.refresh&&active.uuid===current().user.minecraft?.uuid)return select(active);
      return failure('reauth');
    }
    if(['link','unlink','signup','existing'].includes(data?.action))return confirm(data);
    return {error:'invalid'};
  }
  async function renew(p){
    if(!p.refresh)return 'reauth';
    const result=await invoke({action:'refresh',refresh:p.refresh},event=>{
      if(event.refresh&&active===p){p.refresh=event.refresh;save()}
    });
    if(active!==p)return 'profile_mismatch';
    if(result.error){
      if(result.error==='reauth'){delete p.refresh;save()}
      return result.error;
    }
    if(result.uuid!==p.uuid)return 'profile_mismatch';
    Object.assign(p,result,{expires:Date.now()+result.seconds*1000});
  }
  async function ensure(p,force=false){
    if(!force&&p.token&&p.expires>Date.now()+180000)return;
    if(!refreshing)refreshing=renew(p).finally(()=>{refreshing=null});
    return refreshing;
  }
  async function prepare(){
    if(!selected())return {};
    const p=active,{user,token}=current();
    if(!user?.minecraft||user.minecraft.uuid!==p.uuid)return failure('profile_mismatch');
    const error=await ensure(p);
    if(error)return failure(error);
    let proof=await prove(p,token);
    if(proof.error==='mc_profile'){
      const retry=await ensure(p,true);
      if(retry)return failure(retry);
      proof=await prove(p,token);
    }
    if(proof.error)return proof;
    if(!proof.launchProof||!same(p,proof.user?.minecraft))return failure('profile_mismatch');
    replace(proof.user);
    const profile={uuid:p.uuid,name:p.name};
    async function join({uuid,serverId}){
      if(active!==p||!selected()||uuid!==profile.uuid||!same(p,profile))return 'profile_mismatch';
      for(let i=0;i<2;i++){
        const error=await ensure(p,i===1);
        if(error)return error;
        if(active!==p||!same(p,profile))return 'profile_mismatch';
        const res=await invoke({action:'join',uuid,serverId,token:p.token});
        if(res.error!=='reauth'||i)return res.status||res.error;
      }
    }
    return {data:{launchProof:proof.launchProof},join,profile};
  }
  return {handle,prepare,selected,restore,cancel,reset,save,waitingToken,connected:()=>!!active?.refresh};
}
module.exports={microsoft,stop,same};
