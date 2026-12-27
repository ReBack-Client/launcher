'use strict';
const {createHash,createPrivateKey,createPublicKey,generateKeyPairSync,randomBytes,sign}=require('node:crypto');

// A random per-installation key, independent of the account and PC hardware.
// The private part stays in the launcher main process and safeStorage only.
function installation(read,write){
  let key;
  return function proof(route,subject,now=Date.now()){
    if(!['register','installations'].includes(route))return {};
    if(!key){
      const saved=read('installation');
      try{
        if(saved?.kty==='OKP'&&saved.crv==='Ed25519')key=createPrivateKey({key:saved,format:'jwk'});
      }catch{ /* A new Windows profile needs a new key. */ }
      if(!key){
        key=generateKeyPairSync('ed25519').privateKey;
        write('installation',key.export({format:'jwk'}));
      }
    }
    const tag=createPublicKey(key).export({format:'jwk'}).x;
    const stamp=now+'.'+randomBytes(16).toString('base64url');
    const version=require('../package.json').version;
    const build=require('./bootstrap.cjs').version;
    const digest=createHash('sha256').update(subject).digest('base64url');
    const data=Buffer.from(['reback-win-1',route,tag,stamp,version,build,digest].join('\n'));
    return {'x-reback-installation':tag,'x-reback-stamp':stamp,'x-reback-app':version,
      'x-reback-build':build,'x-reback-proof':sign(null,data,key).toString('base64url')};
  };
}
module.exports={installation};
