'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {createHash}=require('node:crypto');
const {name,version,main,devDependencies}=require('../package.json');
const {clientId}=require('./settings.cjs');

async function cachedElectron() {
  const zip='electron-v'+devDependencies.electron+'-win32-x64.zip';
  const expected=require('electron/checksums.json')[zip];
  const cache=process.env.electron_config_cache ||
    (process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA,'electron','Cache'));
  if(!cache || !expected || !fs.existsSync(cache))return;
  for(const entry of fs.readdirSync(cache,{withFileTypes:true})){
    if(!entry.isDirectory())continue;
    const dir=path.join(cache,entry.name);
    const file=path.join(dir,zip);
    if(!fs.existsSync(file))continue;
    const hash=createHash('sha256');
    for await(const chunk of fs.createReadStream(file))hash.update(chunk);
    if(hash.digest('hex')===expected)return dir;
  }
}

async function build(){
  // The macOS helpers loaded by Packager expect a default export from plist.
  // Keep the patched 5.x parser and adapt its ESM namespace during packaging.
  const hook=require('node:module').registerHooks({
    resolve(specifier,ctx,next) {
      if(specifier!=='plist')return next(specifier,ctx);
      const url=JSON.stringify(next(specifier,ctx).url);
      const code='export * as default from '+url+'; export * from '+url;
      return {url:'data:text/javascript,'+encodeURIComponent(code),shortCircuit:true};
    }
  });
  const {packager}=await import('@electron/packager');
  hook.deregister();
  const {FuseVersion,FuseV1Options:f,flipFuses}=await import('@electron/fuses');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'reback-electron-'));
  if(process.platform!=='win32'||process.arch!=='x64')throw Error('Windows x64 required');
  const identity=path.resolve('out/helper/reback-identity.exe');
  if(JSON.parse(fs.readFileSync('out/config.json','utf8')).clientId!==clientId)throw Error('Rebuild helper for chosen OAuth application');
  const identitySha256=createHash('sha256').update(fs.readFileSync(identity)).digest('hex');
  fs.writeFileSync(path.join(dir,'package.json'),JSON.stringify({name,version,main,microsoftClientId:clientId,identitySha256,productName:'Reback',author:'ReBack Client'}));
  for(const file of JSON.parse(fs.readFileSync('tools/inputs.json','utf8')).filter(f=>f.startsWith('launcher/'))){
    const dest=path.join(dir,file);
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    fs.copyFileSync(file,dest);
  }
  fs.cpSync('node_modules/adm-zip',path.join(dir,'node_modules/adm-zip'),{recursive:true});
  for(const name of ['LICENSE','PRIVACY.md','SIGNING.md','THIRD-PARTY.md','DEPENDENCIES.md']){
    fs.copyFileSync(name,path.join(dir,name));
  }
  fs.mkdirSync(path.join(dir,'public'));
  fs.mkdirSync(path.join(dir,'public','cosmetics','v2'),{recursive:true});
  for(const file of JSON.parse(fs.readFileSync('tools/inputs.json','utf8')).filter(f=>f.startsWith('public/cosmetics/v2/'))){
    const dest=path.join(dir,file);
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    fs.copyFileSync(file,dest);
  }
  fs.copyFileSync('public/news.json',path.join(dir,'public/news.json'));
  const out=path.resolve('dist');
  fs.mkdirSync(out,{recursive:true});
  // Never overwrite an existing installation or copy local profiles into the package.
  const destination=fs.mkdtempSync(path.join(out,'build-'));
  const [folder]=await packager({
    name:'Reback',dir,out:destination,platform:'win32',arch:'x64',appVersion:version,buildVersion:version,
    electronVersion:devDependencies.electron,electronZipDir:await cachedElectron(),icon:path.resolve('launcher/Reback.ico'),
    asar:true,prune:false,win32metadata:{ProductName:'Reback Launcher',FileDescription:'Reback Launcher',ProductVersion:version,FileVersion:version,LegalCopyright:'Reback Launcher contributors'}
  });
  await flipFuses(path.join(folder,'Reback.exe'),{
    version:FuseVersion.V1,[f.RunAsNode]:false,[f.EnableNodeOptionsEnvironmentVariable]:false,
    [f.EnableNodeCliInspectArguments]:false,[f.EnableEmbeddedAsarIntegrityValidation]:true,
    [f.OnlyLoadAppFromAsar]:true,[f.EnableCookieEncryption]:true,[f.GrantFileProtocolExtraPrivileges]:false
  });
  const copy=path.join(folder,'resources/reback-identity.exe');
  fs.copyFileSync(identity,copy);
  if(createHash('sha256').update(fs.readFileSync(copy)).digest('hex')!==identitySha256)throw Error('Identity binary changed');
  fs.mkdirSync('out/app',{recursive:true});
  fs.copyFileSync(path.join(folder,'Reback.exe'),'out/app/Reback.exe');
  fs.writeFileSync('out/root.txt',folder);
  console.log('Packaged '+folder);
}
build().catch(e=>{console.error(e);process.exitCode=1});
