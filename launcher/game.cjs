'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {spawn} = require('node:child_process');
const {createHash} = require('node:crypto');
const {validNick} = require('./account.cjs');
const {record,measure}=require('./support-log.cjs');

// The ticket and shop share the anonymous parent/child pipes. No renderer
// navigation, service credentials or arbitrary URLs cross this boundary.
function bindShop(proc,handle,join,tech){
  const seen=new Set(),recent=[];
  let joining=false;
  async function connect(line){
    let frame;
    try{frame=JSON.parse(line.slice(8))}catch{return}
    const id=frame?.request;
    if(typeof id!=='string'||!/^[a-f0-9]{32}$/.test(id)||seen.has(id))return;
    if(seen.size>=128)seen.delete(seen.values().next().value);
    seen.add(id);
    let status='profile_mismatch';
    while(recent[0]<Date.now()-60000)recent.shift();
    if(join&&Object.keys(frame).sort().join(',')==='request,serverId,uuid'&&
       typeof frame.uuid==='string'&&/^[a-f0-9]{32}$/.test(frame.uuid)&&
       typeof frame.serverId==='string'&&/^-?[a-f0-9]{1,40}$/.test(frame.serverId)){
      if(joining||recent.length>=20)status='rate_limit';
      else{
        joining=true;
        recent.push(Date.now());
        try{status=await join({uuid:frame.uuid,serverId:frame.serverId})}
        catch{status='unavailable'}
        finally{joining=false}
      }
    }
    if(!['ok','reauth','unavailable','forbidden','profile_mismatch','rate_limit'].includes(status))status='unavailable';
    if(proc.stdin.writable)proc.stdin.write('RBJOIN1 '+JSON.stringify({request:id,status})+'\n');
  }
  let buffer='',discard=false,busy=false;
  async function request(line){
    if(line.startsWith('RBMYTH1 ')){
      try{
        const {items,count}=JSON.parse(line.slice(8));
        if(!Array.isArray(items)||!Number.isInteger(count)||count<1||count>4)return;
        const event={action:'mythic',items,count,request:require('node:crypto').randomUUID()};
        await handle(event);
      }catch{}
      return;
    }
    if(line.startsWith('RBTECH1 ')){tech?.(line.slice(8));return}
    if(line.startsWith('RBJOIN1 '))return connect(line);
    if(busy||!line.startsWith('RBSHOP1 '))return;
    busy=true;
    let reply={error:'invalid'};
    try{
      const data=JSON.parse(line.slice(8));
      if(['open','sync','save','settings','quote','purchase','status','wallet','topup','spend','import','renew'].includes(data?.action)){
        if(['purchase','spend','topup'].includes(data.action))data.request=require('node:crypto').randomUUID();
        delete data.frames;delete data.durations;
        const {catalog,shapes,checkout,...result}=await handle(data);
        reply=result;
      }
    }catch{reply={error:'offline'}}
    finally{
      busy=false;
      const frame=JSON.stringify(reply);
      if(proc.stdin.writable)proc.stdin.write((Buffer.byteLength(frame)<65528?frame:'{"error":"invalid"}')+'\n');
    }
  }
  proc.stdout.setEncoding('utf8');
  proc.stdout.on('data',chunk=>{
    const parts=chunk.split('\n');
    for(let i=0;i<parts.length;i++){
      if(buffer.length+parts[i].length>65536)discard=true;
      if(!discard)buffer+=parts[i];
      if(i+1<parts.length){
        if(!discard)void request(buffer.trimEnd());
        buffer='';discard=false;
      }
    }
  });
}

async function inspect(root, env, manifest) {
  const cwd = path.join(root,'client');
  const file = path.join(cwd,'Reback-Client.exe');
  try {
    if (!fs.lstatSync(cwd).isDirectory() || !fs.lstatSync(file).isFile()) return 'mismatch';
    const hash=createHash('sha256');
    if (fs.statSync(file).size!==manifest.bytes) return 'mismatch';
    for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
    if (hash.digest('hex')!==manifest.sha256) return 'mismatch';
  } catch {return 'missing';}
  const minecraft=path.join(env.APPDATA,'.minecraft');
  if (!fs.existsSync(manifest.assetFile||path.join(minecraft,'versions/1.8.9/1.8.9.jar'))) return 'assets';
  const sound=[minecraft,path.join(env.USERPROFILE,'.lunarclient/shared')].some(base=>
    fs.existsSync(path.join(base,'assets/indexes/1.8.json')) && fs.existsSync(path.join(base,'assets/objects')));
  return {cwd,file,sound};
}

// Matches Failure in tools/launch_gate.rs. Keep the existing opt-in diagnostic
// schema coarse. Detailed reasons only appear in the local launcher UI.
const exitReasons=new Map([[13,'rejected'],[14,'gameParent'],[15,'gameFrame'],
  [16,'gamePipe'],[17,'gameNetwork'],[18,'gameTicket'],[19,'rate_limit'],
  [20,'gameResponse'],[21,'gameService']]);
function gameStatus(code){return code===0?'closed':exitReasons.get(code)||'failed'}
function gameController(root, account, notify, prepare=async()=>require('./bootstrap.cjs')) {
  let child=null, busy=false;
  async function execute(command,nickname) {
    if (!['play','update'].includes(command)||!validNick(nickname)) return 'invalid';
    if (child) return 'running';
    if (busy) return 'busy';
    busy=true;
    try {
      const prepareDone=measure('game.prepare');
      const build=await prepare(command);
      prepareDone(!build?'updateFailed':typeof build==='string'?build:'ok',{build:build?.version});
      if(!build)return 'updateFailed';
      if(typeof build==='string')return build;
      const inspected=measure('integrity');
      const result=await inspect(root,process.env,build);
      inspected(typeof result==='string'?result:'ok',{build:build.version});
      if (typeof result==='string') return result;
      if (command==='update') return result.sound?'checked':'sound';
      // Do not spend a short-lived ticket on a slow disk or antivirus scan.
      const {ticket,reserve,route,error,join}=await account.launch();
      if(!ticket)return error||'unauthorized';
      if(join&&!build.gameShop)return 'mc_unavailable';
      const owner=account.statsOwner?.();
      const session=owner?require('./diagnostics.cjs').collector(build.version):null;
      const env={};
      const supportId=account.owner?.();
      if(supportId&&build.gameShop)env.REBACK_SUPPORT_EVENTS='1';
      if(reserve)env.REBACK_RESERVE=route==='regional'?'regional':'1';
      if(build.gameShop)env.REBACK_SHOP='1';
      if(build.wear)env.REBACK_WEAR=build.wear;
      if(build.assetFile)env.MC189_JAR=build.assetFile;
      if(session)env.REBACK_STATS='1';
      for (const name of ['APPDATA','LOCALAPPDATA','USERPROFILE','SystemRoot','WINDIR','TEMP','TMP','ProgramFiles','ProgramFiles(x86)','PATH','SystemDrive','USERNAME','COMSPEC','PATHEXT','ProgramData']) {
        if (process.env[name]) env[name]=process.env[name];
      }
      return await new Promise(resolve=>{
        const spawned=measure('game.spawn');
        const exited=measure('game.exit');
        const proc=spawn(result.file,[],{cwd:result.cwd,env,stdio:['pipe',session||build.gameShop?'pipe':'ignore','ignore'],shell:false});
        child=proc;
        if(session)proc.stdout.on('data',session.read);
        if(build.gameShop)bindShop(proc,build.gameShop,join,supportId?line=>account.gameEvent?.(supportId,line):null);
        proc.stdin.on('error',error=>record('game.pipe',{result:'error',error}));
        proc.once('spawn',()=>{
          const id=build.version;
          const frame=['RB1',process.pid,proc.pid,id,ticket].join(' ');
          const written=error=>{if(!error)record('game.pipe',{result:'ok'})};
          if(build.gameShop)proc.stdin.write(frame+'\n',written);
          else proc.stdin.end(frame,written);
          spawned('ok',{route:route||(reserve?'reserve':'primary'),build:id});
          notify('running');
          resolve('running');
        });
        proc.once('error',error=>{spawned('failed',{error});if(child===proc)child=null;notify('failed');resolve('failed')});
        proc.once('close',code=>{
          if(child!==proc)return;
          const status=gameStatus(code);
          exited(status,{exit:code,build:build.version});
          child=null;
          if(session)void account.reportStats(session.finish(exitReasons.has(code)?'rejected':status),owner).catch(()=>{});
          notify(status);
        });
      });
    } catch(error) {record('game.prepare',{result:'failed',error});return 'failed';}
    finally {busy=false;}
  }
  return {execute,running:()=>!!child};
}
module.exports={inspect,gameController,bindShop,gameStatus};
