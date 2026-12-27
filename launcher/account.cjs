'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const {apiRequest,preferredRoute,rememberFailure}=require('./api-route.cjs');
const {measure}=require('./support-log.cjs');

const validNick = s => typeof s==='string' && /^[A-Za-z0-9_]{3,16}$/.test(s);
const validToken = s => typeof s==='string' && /^[\w-]{43}$/.test(s);
const validUser = u => u && /^[\da-f-]{36}$/.test(u.id) && validNick(u.nickname);
const errors = new Set(['mc_expired','mc_conflict','mc_unavailable','balance','duplicate','unknown_order','overlap','invalid_recipient','invalid_promo','unavailable_item','stale','payments_disabled','unavailable','taken','credentials','invalid','unauthorized','rate_limit','busy','mc_denied','mc_profile','mc_unconfigured']);

function authFailure(status,error){
  if(status===403)return 'authDenied';
  if(status===429)return 'rate_limit';
  if(status===408||status===504)return 'timeout';
  if(status>=500)return 'authService';
  if(status>=400)return 'authRejected';
  const reason=error?.cause?.code||error?.code;
  if(reason==='REBACK_TIME')return 'clock';
  if(['CERT_HAS_EXPIRED','CERT_NOT_YET_VALID'].includes(reason))return 'certDate';
  if(/CERT|TLS|SSL|UNABLE_TO_VERIFY/.test(reason))return 'authTLS';
  if(error?.name==='TimeoutError'||['ETIMEDOUT','UND_ERR_CONNECT_TIMEOUT','UND_ERR_HEADERS_TIMEOUT'].includes(reason))return 'timeout';
  if(['ENOTFOUND','EAI_AGAIN'].includes(reason))return 'authDNS';
  if(['ENETUNREACH','EHOSTUNREACH','ENETDOWN','EHOSTDOWN'].includes(reason))return 'authNetwork';
  if(reason==='ECONNREFUSED')return 'authRefused';
  if(['ECONNRESET','EPIPE','UND_ERR_SOCKET'].includes(reason))return 'authReset';
  if(status||error instanceof SyntaxError||reason==='REBACK_RESPONSE')return 'authResponse';
  return 'authConnection';
}

function accounts(directory, safeStorage, devPort, invoke, onlineAllowed=true) {
  const transport=devPort?(url,options)=>fetch('http://127.0.0.1:'+devPort+url,options):apiRequest;
  const file = name => path.join(directory,name+'.bin');
  function write(name,data) {
    try {
      if (!data) { fs.rmSync(file(name),{force:true}); return true; }
      if (!safeStorage.isEncryptionAvailable()) return false;
      const bytes = safeStorage.encryptString(JSON.stringify(data));
      const tmp = file(randomUUID());
      fs.writeFileSync(tmp,bytes,{flag:'wx',mode:0o600});
      fs.renameSync(tmp,file(name));
      return true;
    } catch { return false; }
  }
  function read(name) {
    try {
      if (fs.statSync(file(name)).size>500000) return null;
      return JSON.parse(safeStorage.decryptString(fs.readFileSync(file(name))));
    } catch { return null; }
  }
  const proof=require('./installation.cjs').installation(read,write);
  const operations=new Map([['me','restore'],['login','login'],['register','register'],['minecraft','auth'],
    ['config','config'],['launch','launch'],['launch/consume','renew'],['cosmetics','wardrobe']]);
  let pulseStatus='';
  async function request(route, data, token, trace=devPort?{route:'local'}:{},link,pulseHeaders) {
    if(!onlineAllowed&&!devPort)return {error:'offline'};
    const op=operations.get(route)||(route==='online'||route.startsWith('presence/')?'presence':null);
    const done=measure(op);
    function finish(result,error){
      if(!op||op==='wardrobe'&&result==='ok')return;
      if(op==='presence'){
        const status=[result,trace.http,trace.route].join('.');
        if(pulseStatus===status)return;
        pulseStatus=status;
      }
      done(result,{...trace,error});
    }
    const auth=['register','login','minecraft','minecraft/config'].includes(route);
    const signed=route==='register'||route==='installations';
    const proofAt=now=>proof(route,route==='register'?data.nickname+(link?'\n'+link:''):token,now);
    const signal=AbortSignal.timeout(route==='minecraft'?22000:route==='config'?11000:12000);
    try {
      const response = await transport('/v1/'+route,{
        trace,
        proofAt:signed&&!devPort?proofAt:undefined,
        method:['me','minecraft/config','config','online'].includes(route)?'GET':'POST',
        redirect:'error',signal,
        headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{}),
          ...(['config','minecraft/config','minecraft','launch/consume','launch'].includes(route)||link?{'x-reback-minecraft':'1'}:{}),
          ...pulseHeaders,
          ...(link?{'x-reback-link':link}:{}),
          ...(route==='launch/consume'?{'x-reback-badges':'1'}:{}),
          ...(signed&&devPort?proofAt(Date.now()):{})},
        body:data && JSON.stringify(data)
      });
      trace.http=response.status;
      trace.phase='body';
      const result = await response.json();
      delete trace.phase;
      if (!response.ok||!result||typeof result!=='object'||Array.isArray(result)){
        const code=errors.has(result?.error)?result.error:auth?authFailure(response.status):'offline';
        finish(code);
        return {error:code};
      }
      finish('ok');
      return result;
    } catch(error) {
      if(!devPort&&trace.route&&trace.phase==='body')rememberFailure(trace.route);
      const cause=signal.aborted?signal.reason:error;
      const code=auth?authFailure(trace.http||error?.status,cause):'offline';
      finish(code,cause);return {error:code};
    }
  }

  let user=null,token=null,remembered=false;
  const profile = () => user ? 'profile-'+user.id : 'guest';
  const statsFile=()=> 'diagnostics-'+user.id;
  const shareStats=()=>!!user&&read(statsFile())?.enabled===true;
  const setStats=enabled=>!!user&&typeof enabled==='boolean'&&write(statsFile(),{enabled});
  async function reportStats(data,owner){
    if(!shareStats()||user.id!==owner||!validToken(token))return;
    await request('diagnostics',data,token);
  }
  const statsOwner=()=>shareStats()?user.id:null;
  // Only previously approved extended reports may include server names.
  const terms='beta-tech-v1';
  let supportId=null,supportEnabled=false;
  const supportOwner=()=>{
    const id=user?.id||null;
    if(supportId!==id){
      supportId=id;
      supportEnabled=!!id&&read(terms+'-'+id)?.owner===id;
    }
    return supportEnabled?id:null;
  };
  function setSupport(id,enabled){
    if(!user||user.id!==id||typeof enabled!=='boolean'||
      !write(terms+'-'+id,enabled?{owner:id,accepted:Date.now()}:null))return false;
    supportId=user.id;supportEnabled=enabled;
    return true;
  }
  const roster=()=>{const saved=read('accounts');return Array.isArray(saved)?saved.filter(row=>validUser(row)&&validToken(row.token)):[]};
  function keepAccount(yes){
    const rows=roster().filter(r=>r.id!==user.id);
    if(yes)rows.unshift({id:user.id,nickname:user.nickname,token});
    if(rows.length>10){
      for(const row of rows.splice(10)){write('microsoft-'+row.id,null);void request('logout',null,row.token)}
    }
    return write('accounts',rows.length?rows:null);
  }
  const view = () => ({user,licensed:ms.selected(),connected:ms.connected(),extendedReports:!!supportOwner(),
    saved:roster().filter(r=>r.id!==user?.id).map(({id,nickname})=>({id,nickname})),diagnostics:shareStats(),remember:user?remembered:true,preferences:user?read(profile()):null});
  const {microsoft,same}=require('./minecraft.cjs');
  const ms=microsoft({read,write,request,accept,view,invoke,current:()=>({user,token,remembered}),replace:u=>{
    if(!validUser(u)||u.id!==user?.id)throw Error('Profile mismatch');
    user=u;
  }});
  const locale = lang => ['ru','en'].includes(lang)?write('language',{lang}):false;
  function settings(){
    const prefs=read('launcher-settings');
    return {tray:prefs?.tray!==false,notifications:prefs?.notifications!==false};
  }
  function setOption(key,value){
    return ['tray','notifications'].includes(key)&&typeof value==='boolean'&&
      write('launcher-settings',{...settings(),[key]:value});
  }
  function language(){
    const saved=read('language')?.lang;
    if(saved==='uk')locale('ru');
    return saved==='en'?'en':'ru';
  }
  function remember(yes) {
    if (!user || typeof yes!=='boolean') return false;
    if(!keepAccount(yes)||!write('session',yes?{token}:null))return false;
    remembered=yes;
    return ms.save();
  }
  async function refresh() {
    if (!validToken(token)) return 'unauthorized';
    const result = await request('me',null,token);
    if (result.error==='unauthorized') {
      if(user)keepAccount(false);
      ms.reset();write('session',null); token=user=null;
      return 'unauthorized';
    }
    if (!validUser(result.user)) return result.error||'offline';
    user=result.user;
    void request('installations',null,token);
    return null;
  }
  async function startup() {
    if (!user) {
      const saved=read('session');
      if (validToken(saved?.token)) {
        token=saved.token;
        const error=await refresh();
        if (error) return {...view(),error};
        remembered=true;
        keepAccount(true);
        ms.restore();
      }
    }
    return view();
  }
  async function authenticate(mode,nickname,password,keep) {
    if (user || !['login','signup'].includes(mode) || !validNick(nickname) ||
        typeof password!=='string' || password.length>256 || typeof keep!=='boolean') return {error:'invalid'};
    const result=await request(mode==='signup'?'register':'login',{nickname,password});
    return accept(result,keep);
  }
  async function minecraft(data,notify){
    if(['switch','forget'].includes(data?.action)){
      const rows=roster(),row=rows.find(r=>r.id===data.id);
      if(!row||row.id===user?.id)return {error:'invalid'};
      const result=data.action==='switch'?await request('me',null,row.token):null;
      if(!result||result.error==='unauthorized'){
        if(!write('accounts',rows.filter(r=>r.id!==row.id))||!write('microsoft-'+row.id,null))return {error:'storage'};
        if(!result)void request('logout',null,row.token);
        return {...view(),warning:result?.error};
      }
      if(result.error||result.user?.id!==row.id)return {error:result.error||'invalid'};
      if(user)await request(remembered?'presence/leave':'logout',null,token);
      return accept({token:row.token,user:result.user},true);
    }
    if(data?.action==='add'&&user&&remembered){
      if(!write('session',null))return {error:'storage'};
      await request('presence/leave',null,token);
      ms.reset();token=user=null;remembered=false;
      return view();
    }
    return ms.handle(data,notify);
  }
  function accept(result,keep){
    if (result.error) return result;
    if (!validToken(result.token)||!validUser(result.user)) return {error:'authResponse'};
    token=result.token; user=result.user;
    ms.restore();
    void request('installations',null,token);
    remembered=false;
    const saved=remember(keep);
    return {...view(),warning:saved?undefined:'storage'};
  }
  async function logout() {
    const active=token;
    if (!user||!remember(false)) throw Error('Cannot remove session');
    ms.reset();
    token=user=null;remembered=false;
    const result=await request('logout',null,active);
    return {...view(),warning:result.error==='offline'?'networkLogout':undefined};
  }
  function save(data) {
    if (!Array.isArray(data?.players)||data.players.length>6||!Array.isArray(data.read)||data.read.length>4) return false;
    if (data.read.some(s=>typeof s!=='string'||s.length>48)) return false;
    const players=[];
    for (const p of data.players) {
      if (!validNick(p?.name)||![0,1,2].includes(p.look)||![0,1,2,3].includes(p.cape)) return false;
      if (p.rgba!==null && (typeof p.rgba!=='string'||p.rgba.length>22000)) return false;
      players.push({name:p.name,look:p.look,cape:p.cape,rgba:p.rgba});
    }
    return write(profile(),{players,read:data.read});
  }
  async function launch(){
    if(!user||!validToken(token))return {error:'unauthorized'};
    const trace={};
    const mode=await ms.prepare();
    if(mode.error)return {error:mode.error};
    const result=await request('launch',mode.data||null,token,trace);
    if(result.error==='unauthorized'){ms.reset();write('session',null);user=token=null;}
    if(!validToken(result.ticket))return {error:result.error||'offline'};
    const route=devPort?'primary':trace.route||preferredRoute();
    if((mode.profile||result.minecraft)&&!same(mode.profile,result.minecraft))return {error:'mc_profile_mismatch'};
    return {ticket:result.ticket,join:mode.join,profile:mode.profile,reserve:route!=='primary',route};
  }
  async function renewBadge(){
    const grant=await launch();
    if(!grant.ticket)return {error:'offline'};
    const reply=await request('launch/consume',null,grant.ticket);
    if((grant.profile||reply.minecraft)&&!same(grant.profile,reply.minecraft))return {error:'unauthorized'};
    if(reply.nickname!==user?.nickname||!validToken(reply.badgeToken))return {error:'unauthorized'};
    return {badgeToken:reply.badgeToken};
  }
  const cursors=new Map();
  async function presence(state,tray=false){
    const key=user?token:state!=='game'&&ms.waitingToken();
    if(!validToken(key))return request('online');
    if(!user||state==='leave')return request('presence/'+state,null,key);
    const id=user.id;
    const file='rewards-'+id;
    const saved=cursors.get(id)??read(file)?.seq;
    const after=Number.isSafeInteger(saved)&&saved>0?saved:0;
    const result=await request('presence/'+state,null,key,undefined,undefined,{
      'x-reback-rewards':String(after),...(tray?{'x-reback-tray':'1'}:{})
    });
    const rewards=[];
    if(token===key&&user?.id===id&&Array.isArray(result.rewards)){
      let seq=cursors.get(id)??after;
      for(const row of result.rewards.slice(0,10)){
        if(!Number.isSafeInteger(row?.seq)||row.seq<=seq||!['item','coins','set'].includes(row.kind)||
            typeof row.label!=='string'||!row.label.length||row.label.length>120)continue;
        rewards.push({kind:row.kind,label:row.label,...(row.advent===true?{advent:true}:{})});
        seq=row.seq;
      }
      if(rewards.length){
        cursors.set(id,seq);
        write(file,{seq});
      }
    }
    return {...result,rewards};
  }
  function cosmetics(data){
    if(!user||!validToken(token))return {error:'unauthorized'};
    return request('cosmetics',data,token);
  }
  function migrateCape(){
    const prefs=read(profile());
    if(prefs&&!read('original-'+profile()))write('original-'+profile(),prefs);
    return prefs?.players?.[0]?.cape;
  }
  return {cancelMicrosoft:ms.cancel,supportOwner,setSupport,
    postSupport:data=>user&&validToken(token)&&(data.mode==='faults'||supportOwner()===user.id)
      ?request('support-events',data,token):null,
    hasPresence:()=>!!user||!!ms.waitingToken(),renewBadge,cosmetics,migrateCape,owner:()=>user?.id,startup,authenticate,remember,logout,refresh,save,launch,minecraft,locale,presence,statsOwner,setStats,reportStats,nickname:()=>user?.nickname,
    skinProfile(slot){
      const current=slot===undefined||slot==='reback'||slot==='microsoft';
      const row=current?user:roster().find(r=>r.id===slot);
      if(!row)return;
      const licensed=slot==='microsoft'||(slot===undefined&&ms.selected());
      const name=licensed?row.minecraft?.name:row.nickname;
      if(name)return {name,id:row.id,owner:row.nickname};
    },
    language,settings,setOption,config:()=>request('config')};
}
module.exports={accounts,validNick};
