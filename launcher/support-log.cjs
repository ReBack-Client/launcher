'use strict';
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {randomUUID}=require('node:crypto');

// No free text, exception messages, request URLs, headers, raw child output or account data.
// The same allowlist is applied again when loading an older, encrypted journal.
const events=new Set([
  'launcher.start','launcher.quit','launcher.ready','renderer','startup','auth','login','register','restore','connect','resolve',
  'config','presence','wardrobe','launch','renew','health','update.check','update.file','update.stage','update.result',
  'assets','check','play','integrity','game.spawn','game.pipe','game.exit','game.prepare'
]);
const outcomes=new Set(('start ok error failed closed timeout invalid cancelled offline busy unavailable credentials taken unauthorized '+
  'rate_limit missing mismatch assets space sound checked updateFailed running installed restarting changed rejected '+
  'updates mirror files verify restart install account config opening ready loading failed-ui unresponsive responsive fallback cached verified '+
  'authDenied authService authRejected clock certDate authTLS authDNS authRefused authReset authResponse authNetwork authConnection '+
  'gameParent gameFrame gamePipe gameNetwork gameTicket gameResponse gameService storage corrupt limited').split(' '));
const reasons=new Set(('EACCES EPERM ENOENT ENOSPC EBUSY EPIPE ECONNRESET ECONNREFUSED ECONNABORTED ENETUNREACH EHOSTUNREACH '+
  'EAI_AGAIN ENOTFOUND ETIMEDOUT EHOSTDOWN ENETDOWN EIO UNKNOWN ERR_TLS_CERT_ALTNAME_INVALID CERT_HAS_EXPIRED '+
  'CERT_NOT_YET_VALID UNABLE_TO_VERIFY_LEAF_SIGNATURE DEPTH_ZERO_SELF_SIGNED_CERT SELF_SIGNED_CERT_IN_CHAIN '+
  'UNABLE_TO_GET_ISSUER_CERT_LOCALLY ERR_SSL_WRONG_VERSION_NUMBER ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR '+
  'UND_ERR_CONNECT_TIMEOUT UND_ERR_SOCKET UND_ERR_HEADERS_TIMEOUT ABORT_ERR TimeoutError AbortError SyntaxError').split(' '));
const routes=new Set(['primary','reserve','regional','cdn','local']);
const limit=240,age=48*3600*1000;
const valid=(s,re)=>typeof s==='string'&&re.test(s);
function sanitized(name,details,at){
  if(!events.has(name)||!Number.isSafeInteger(at))return;
  const row={at,name};
  if(outcomes.has(details.result))row.result=details.result;
  if(routes.has(details.route))row.route=details.route;
  if(['dns','tcp','tls','http','body'].includes(details.phase))row.phase=details.phase;
  if(valid(details.version,/^\d{1,5}\.\d{1,5}\.\d{1,5}$/))row.version=details.version;
  if(valid(details.build,/^[a-z][0-9][a-z]{3}[0-9]{2}$/))row.build=details.build;
  if(Number.isInteger(details.http)&&details.http>=100&&details.http<=599)row.http=details.http;
  if(Number.isSafeInteger(details.ms)&&details.ms>=0&&details.ms<2147483648)row.ms=details.ms;
  if(Number.isInteger(details.exit)&&details.exit>=-2147483648&&details.exit<=4294967295)row.exit=details.exit;
  const err=details.error;
  const reason=[details.reason,err?.code,err?.cause?.code,err?.name].find(key=>reasons.has(key));
  if(reason)row.reason=reason;
  return row;
}
function line({at,name,exit,...rest}){
  const values=Object.entries(rest).map(([k,v])=>k+'='+v);
  if(exit!=null){
    values.push('exit='+exit);
    if(name==='game.exit'&&exit>=13&&exit<=21)values.push('RB'+exit);
    else if(exit<0||exit>65535)values.push('0x'+(exit>>>0).toString(16).toUpperCase().padStart(8,'0'));
  }
  return [new Date(at).toISOString(),name,...values].join(' ');
}
function journal(directory,storage,now=Date.now){
  const file=path.join(directory,'support-log.bin');
  const recent=row=>row&&Number.isSafeInteger(row.at)&&row.at<=now()&&row.at>=now()-age;
  let rows=[],timer,dirty=false;
  try{
    const stat=fs.lstatSync(file);
    if(storage.isEncryptionAvailable()&&stat.isFile()&&stat.size<=131072){
      const old=JSON.parse(storage.decryptString(fs.readFileSync(file)));
      if(Array.isArray(old)){
        rows=old.slice(-limit).filter(recent).map(r=>sanitized(r.name,r,r.at)).filter(Boolean);
      }
    }
  }catch{ /* History is optional, including on a new Windows profile. */ }
  function flush(){
    clearTimeout(timer);timer=null;
    if(!dirty)return;
    const tmp=path.join(directory,randomUUID()+'.tmp');
    try{
      if(!storage.isEncryptionAvailable())return;
      rows=rows.filter(recent);
      const bytes=storage.encryptString(JSON.stringify(rows));
      fs.writeFileSync(tmp,bytes,{flag:'wx',mode:0o600});
      fs.renameSync(tmp,file);
      dirty=false;
    }catch{try{fs.unlinkSync(tmp)}catch{}}
  }
  function add(name,details={}){
    const row=sanitized(name,details,now());
    if(!row)return;
    rows.push(row);
    try{observer?.(row)}catch{/* Optional support sharing is best effort. */}
    if(rows.length>limit)rows.shift();
    dirty=true;
    if(!timer)timer=setTimeout(flush,450).unref();
  }
  function report(build){
    const history=rows.filter(recent);
    const start=history.findLast(r=>r.name==='launcher.start');
    const active=sanitized('launcher.ready',{build},now()).build||'unknown';
    const last=history.findLast(r=>r.name==='game.exit'||r.name==='game.spawn'||r.name==='play');
    const checks=['primary','reserve','regional'].map(route=>history.findLast(r=>r.name==='health'&&r.route===route)).filter(Boolean);
    const lines=[
      'Reback Client / Support log',
      'Created UTC   '+new Date(now()).toISOString(),
      'Launcher      '+(start?.version||require('../package.json').version),
      'Game build    '+active,
      'System        '+process.platform+' '+os.release().replace(/[^0-9.]/g,'').slice(0,24)+' '+process.arch,
      'Electron      '+(process.versions.electron||'dev'),
      '',
      'Latest game event',
      last?line(last):'No game attempts recorded',
      ...(checks.length?['','Latest manual connection checks (launcher)',...checks.map(line)]:[]),
      '',
      'Events / UTC / oldest first',
      ...history.map(line),''
    ];
    return lines.join('\r\n');
  }
  return {add,flush,report};
}
let current,observer;
function observe(callback){observer=callback}
function start(directory,storage,version,build){
  current=journal(directory,storage);
  record('launcher.start',{version,build});
  return current;
}
function record(name,details){
  try{current?.add(name,details)}catch{ /* Logging cannot block a launch. */ }
}
function measure(name){
  const since=performance.now();
  return (result,details)=>record(name,{...details,result,ms:Math.round(performance.now()-since)});
}
async function exportFile(filename,text){
  if(typeof filename!=='string'||path.extname(filename).toLowerCase()!=='.txt')return 'extension';
  try{
    await fs.promises.writeFile(filename,'\uFEFF'+text,{encoding:'utf8',mode:0o600,flag:'wx'});
    return 'saved';
  }catch(e){return e.code==='EEXIST'?'exists':'failed'}
}
// Manual and read-only. No diagnostic text or account headers are sent.
async function checkConnections(request=require('./api-route.cjs').apiRequest){
  const results=await Promise.all(['primary','reserve','regional'].map(async route=>{
    const started=performance.now();
    let result='failed',http,error;
    try{
      const response=await request('/health',{probeReserve:route==='regional'?'regional':route==='reserve',signal:AbortSignal.timeout(10500)});
      http=response.status;
      if(http===200&&(await response.json())?.ok===true)result='ok';
    }catch(e){error=e}
    const ms=Math.round(performance.now()-started);
    record('health',{route,http,ms,error,result});
    return {route,ms,ok:result==='ok'};
  }));
  const [direct,relay,regional]=results;
  const backup=regional.ok&&(!relay.ok||regional.ms<relay.ms)?regional:relay;
  return [direct,{...backup,route:'reserve'}];
}
module.exports={start,journal,record,measure,exportFile,checkConnections,observe};
