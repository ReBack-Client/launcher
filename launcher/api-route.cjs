'use strict';
const tls=require('node:tls');
const https=require('node:https');
const {Readable}=require('node:stream');
const {measure,record}=require('./support-log.cjs');
const dns=require('node:dns');
const api='api.reback.pro';
const edge='reserve-ru.reback.pro';
const edgePort=9443;
let lastRoute='primary',preferUntil=0;
const preferredRoute=()=>Date.now()<preferUntil?lastRoute:'primary';
const preferReserve=()=>preferredRoute()!=='primary';
const superseded=Symbol('another TLS socket won');
const timeoutError=()=>Object.assign(Error('Connect timeout'),{code:'ETIMEDOUT'});

// Use DNS and verify TLS for the selected public hostname.
async function addressFor(reserve,signal,lookup=dns.promises.lookup,limit=1800){
  signal?.throwIfAborted();
  const name=reserve?edge:api,route=reserve?'reserve':'primary';
  const finished=measure('resolve');
  let timer,abort;
  try{
    const deadline=new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(timeoutError()),limit);
      abort=()=>reject(signal.reason);
      signal?.addEventListener('abort',abort,{once:true});
    });
    const resolved=await Promise.race([lookup(name,{family:4}),deadline]);
    return resolved.address;
  }catch(error){
    signal?.throwIfAborted();
    finished('failed',{route,error,phase:'dns'});
    throw error;
  }finally{clearTimeout(timer);signal?.removeEventListener('abort',abort)}
}

// Select a verified TLS connection before writing any HTTP bytes. Never replay
// a post (especially payment, registration or launch) after sending the body.
async function dial(route,signal,trace={}){
  const regional=route==='regional',reserve=route==='reserve';
  const hostname=regional?edge:api;
  trace.phase='dns';
  const address=regional?edge:await addressFor(reserve,signal);
  signal?.throwIfAborted();
  trace.phase='tcp';
  return new Promise((resolve,reject)=>{
    const socket=tls.connect({host:address,port:regional?9444:reserve?edgePort:443,
      servername:hostname,rejectUnauthorized:true,ALPNProtocols:['http/1.1'],
      checkServerIdentity:(_,cert)=>tls.checkServerIdentity(hostname,cert),signal});
    const timeout=setTimeout(()=>socket.destroy(timeoutError()),6000);
    const fail=err=>{clearTimeout(timeout);reject(err)};
    socket.once('error',fail);
    socket.once('connect',()=>{trace.phase='tls'});
    socket.once('secureConnect',()=>{
      clearTimeout(timeout);
      if(!socket.authorized){socket.destroy();reject(Error('Certificate'));return}
      trace.phase='ready';
      // Keep the once listener during the hand-off. A simultaneous abort
      // can otherwise deliver an unhandled socket error before request().
      resolve(socket);
    });
  });
}
// Race only connection setup and public health checks. Neither bearer tokens
// nor credentials nor an application POST are sent to the losing sockets.
async function selectRoute(order,signal,connect,delay=450){
  signal?.throwIfAborted();
  if(!order.length)throw Error('Missing API route');
  return new Promise((resolve,reject)=>{
    const controllers=order.map(()=>new AbortController());
    let done=false,next=0,pending=0,timer;
    function stop(keep,reason){
      done=true;clearTimeout(timer);signal?.removeEventListener('abort',cancel);
      controllers.forEach((c,i)=>{if(i!==keep)c.abort(reason)});
    }
    function cancel(){stop(-1,signal.reason);reject(signal.reason)}
    async function launch(){
      clearTimeout(timer);
      if(done||next>=order.length)return;
      const i=next++,route=order[i];
      pending++;
      if(next<order.length)timer=setTimeout(launch,delay);
      try{
        const socket=await connect(route,controllers[i].signal);
        if(done){socket.destroy?.();return}
        stop(i,superseded);
        resolve({socket,route});
      }catch(error){
        pending--;
        if(done)return;
        if(next<order.length)void launch();
        else if(pending===0){stop(-1,superseded);reject(error)}
      }
    }
    signal?.addEventListener('abort',cancel,{once:true});
    void launch();
  });
}

function send(socket,route,path,{signal,method='GET',headers={},body}){
  const hostname=route==='regional'?edge:api;
  const agent=new https.Agent({keepAlive:false});
  agent.createConnection=()=>socket;
  return new Promise((resolve,reject)=>{
    const request=https.request({hostname,agent,path,method,signal,
      headers:{...headers,host:route==='regional'?edge+':9444':api,'accept-encoding':'identity',
        ...(body!=null?{'content-length':Buffer.byteLength(body)}:{})}},response=>{
      const status=response.statusCode;
      if(status>=300&&status<400){response.destroy();reject(Error('Redirect'));return}
      const stream=method==='HEAD'||[204,205].includes(status)?null:Readable.toWeb(response);
      if(!stream)response.resume();
      resolve(new Response(stream,{status,headers:response.headers}));
    });
    request.once('error',reject);
    request.end(body??undefined);
  });
}

// A successful TLS negotiation alone does not establish that HTTP works.
// Probe a cold path without credentials. A short lease avoids an extra
// round trip for every heartbeat. Never replay a failed business request.
const healthy=new Map();
// Sample only our authenticated, uncached health response. Never use a PC
// clock offset across restarts, a sleep/wake clock jump or different routes.
const samples=new Map();
function serverTime(route){
  const sample=samples.get(route);
  if(!sample)return;
  const elapsed=performance.now()-sample.tick;
  if(elapsed>=60000||Math.abs(Date.now()-sample.wall-elapsed)>5000)return;
  return Math.floor(sample.utc+elapsed);
}
const clockError=()=>Object.assign(Error('Missing server time'),{code:'REBACK_TIME'});
async function connect(route,signal,probe=false,needsTime=false){
  const done=measure('connect'),trace={};
  let socket;
  try{
    socket=await dial(route,signal,trace);
    if(probe&&(!(healthy.get(route)>Date.now())||(needsTime&&!serverTime(route)))){
      trace.phase='http';
      const check=AbortSignal.any([signal,AbortSignal.timeout(3200)]);
      const res=await send(socket,route,'/health',{signal:check,headers:{'cache-control':'no-cache'}});
      if(!res.ok)throw Object.assign(Error('Health status'),{status:res.status});
      if((await res.json())?.ok!==true)throw Object.assign(Error('Invalid health response'),{code:'REBACK_RESPONSE'});
      const date=res.headers.get('date'),utc=Date.parse(date);
      if(Number.isFinite(utc)&&new Date(utc).toUTCString()===date&&Number(res.headers.get('age'))===0){
        samples.set(route,{utc,tick:performance.now(),wall:Date.now()});
      }else if(needsTime)throw clockError();
      healthy.set(route,Date.now()+60000);
      signal.throwIfAborted();
      socket=await dial(route,signal,trace);
    }
    return socket;
  }catch(error){
    socket?.destroy();
    if(signal?.reason!==superseded&&signal?.reason?.name!=='AbortError'){
      healthy.delete(route);
      done('failed',{route,phase:trace.phase,error});
    }
    throw error;
  }
}
function rememberFailure(route){
  healthy.delete(route);
  if(preferredRoute()===route){
    lastRoute=route==='regional'?'primary':'regional';
    preferUntil=Date.now()+15000;
  }
}
async function apiRequest(path,options={},edgeOnly=false){
  if(!/^\/(?:v1\/|updates\/win32-x64\/|health$)/.test(path))throw Error('API path');
  const {signal}=options,started=performance.now();
  const probe=path==='/health'&&[true,false,'regional'].includes(options.probeReserve);
  const fixed=edgeOnly||probe||path.startsWith('/updates/');
  const target=edgeOnly||options.probeReserve;
  const fixedRoute=target==='regional'?'regional':target===true?'reserve':'primary';
  const first=preferredRoute();
  const order=[first,...['primary','reserve','regional'].filter(r=>r!==first)];
  const {socket,route}=fixed?{socket:await connect(fixedRoute,signal),route:fixedRoute}:
    await selectRoute(order,signal,(r,s)=>connect(r,s,true,!!options.proofAt));
  if(options.trace){options.trace.route=route;options.trace.phase='http'}
  if(['/v1/launch','/v1/login','/v1/register','/health'].includes(path))record('connect',{route,result:'ok',ms:Math.round(performance.now()-started)});
  try{
    signal?.throwIfAborted();
    // Generate the nonce and signature only for the winning connection.
    if(options.proofAt){
      const stamp=serverTime(route);
      if(!stamp)throw clockError();
      options={...options,headers:{...options.headers,...options.proofAt(stamp)}};
    }
    const res=await send(socket,route,path,options);
    if(!fixed){
      if(res.status>=500)rememberFailure(route);
      else {lastRoute=route;preferUntil=Date.now()+120000;healthy.set(route,Date.now()+60000)}
    }
    return res;
  }catch(e){if(!fixed)rememberFailure(route);socket.destroy();throw e}
}
const reserveBase='https://'+edge+':'+edgePort+'/updates/win32-x64/';
const regionalBase='https://'+edge+':9444/updates/win32-x64/';
function releaseRequest(url,options){
  if(url.startsWith(regionalBase))return apiRequest(new URL(url).pathname,options,'regional');
  if(url.startsWith(reserveBase))return apiRequest(new URL(url).pathname,options,true);
  if(url.startsWith('https://api.reback.pro/updates/win32-x64/'))return apiRequest(new URL(url).pathname,options);
  return fetch(url,options);
}
module.exports={apiRequest,preferReserve,preferredRoute,rememberFailure,selectRoute,releaseRequest,reserveBase,regionalBase,addressFor};
