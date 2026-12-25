'use strict';
// Accept only the fixed numeric record emitted once per second of focused gameplay.
// No log files, chat, arbitrary strings or identifiers are uploaded.
function collector(build,now=Date.now){
  const start=now();
  let buffer='',discard=false,samples=0,fps=0,frameUs=0,pings=0,ping=0;
  function read(chunk){
    for(const part of chunk.toString('utf8').split(/(?<=\n)/)){
      if(buffer.length+part.length>80)discard=true;
      if(!discard)buffer+=part;
      if(!part.endsWith('\n'))continue;
      const m=!discard&&/^RBST1 (\d{1,6}) (\d{1,8}) (\d{1,5})\r?\n$/.exec(buffer);
      discard=false;buffer='';
      if(!m||samples>=604800)continue;
      const f=+m[1],us=+m[2],ms=+m[3];
      if(!f||f>100000||!us||us>10000000||ms>60000)continue;
      samples++;fps+=f;frameUs+=us;
      if(ms){pings++;ping+=ms}
    }
  }
  function finish(status){
    const duration=Math.min(604800,Math.max(0,Math.round((now()-start)/1000)));
    return {launcher:require('../package.json').version,build,status,duration,samples,
      fps:samples?Math.round(fps/samples):0,frameUs:samples?Math.round(frameUs/samples):0,
      ping:pings?Math.round(ping/pings):0};
  }
  return {read,finish};
}
module.exports={collector};
