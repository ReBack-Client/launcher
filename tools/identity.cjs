'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {clientId}=require('./settings.cjs');
function buildIdentity(){
  process.env.LAUNCHER_VERSION=require("../package.json").version;
  const source=fs.readFileSync('tools/ms-auth/Cargo.toml','utf8');
  if(!source.includes('version = "'+process.env.LAUNCHER_VERSION+'"'))throw Error('Helper and launcher versions differ');
  const target=path.resolve('target');
  require('node:child_process').execFileSync('cargo',['build','--release','--locked','--manifest-path','tools/ms-auth/Cargo.toml'],
    {stdio:'inherit',env:{...process.env,CARGO_TARGET_DIR:target,CARGO_ENCODED_RUSTFLAGS:'--remap-path-prefix='+process.env.USERPROFILE+'=build'}});
  return path.join(target,'release','reback-identity.exe');
}
if(process.platform!=='win32'||process.arch!=='x64')throw Error('Windows x64 required');
const exe=buildIdentity();
fs.mkdirSync('out/helper',{recursive:true});
fs.copyFileSync(exe,'out/helper/reback-identity.exe');
fs.writeFileSync('out/config.json',JSON.stringify({clientId}));
