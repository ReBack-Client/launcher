'use strict';
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {version}=require('../package.json');
async function compiler(){
  const root=path.resolve('.local/nsis-toolchain'),zip=path.join(root,'nsis.tar.gz');
  fs.mkdirSync(root,{recursive:true});
  if(!fs.existsSync(zip))execFileSync('curl.exe',['-fsSL','--max-time','180',
    'https://github.com/electron-userland/electron-builder-binaries/releases/download/nsis%401.2.1/nsis-bundle-3.12.tar.gz','-o',zip]);
  if(crypto.createHash('sha256').update(fs.readFileSync(zip)).digest('hex')!=='56997fdefe25e7928a1a68b4583d08b240b66cf660234053b20131a74cc082f4')throw Error('Incorrect NSIS bundle');
  const tool=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'rb-nsis-'));
  execFileSync('tar.exe',['-xf',zip,'-C',tool]);
  return path.join(tool,'nsis-bundle/windows');
}
async function setup(root,out){
  const NSISDIR=await compiler();
  const values={};
  const files=fs.readdirSync(root,{recursive:true}).filter(f=>fs.lstatSync(path.join(root,f)).isFile());
  if(files.some(f=>!/^[-a-zA-Z0-9_.\\ ]+$/.test(f)))throw Error('Unexpected package name');
  const dirs=[...new Set(files.map(f=>path.dirname(f)).filter(f=>f!=='.'))];
  const rows=fn=>files.map(fn).join('\n');
  Object.assign(values,{VERSION:version,OUTPUT:out,ICON:path.resolve('launcher/Reback.ico'),
    KEY:'$'+'{APPKEY}',IF:'$'+'{If}',NOT:'$'+'{Not}',RUN64:'$'+'{RunningX64}',END:'$'+'{EndIf}',
    PARAMS:'$'+'{GetParameters}',OPTIONS:'$'+'{GetOptions}',
    EXTRACT:'SetOutPath "$stage"\n'+rows((f,i)=>'File /oname=new'+i+' "'+path.join(root,f)+'"'),
    BACKUP:dirs.map(d=>'CreateDirectory "$INSTDIR\\'+d+'"\nIfErrors rollback').join('\n')+'\n'+
      rows((f,i)=>'IfFileExists "$INSTDIR\\'+f+'" 0 +3\nRename "$INSTDIR\\'+f+'" "$stage\\old'+i+'"\nIfErrors rollback'),
    INSTALL:rows((f,i)=>'Rename "$stage\\new'+i+'" "$INSTDIR\\'+f+'"\nIfErrors rollback\nStrCpy $installed '+(i+1)),
    UNDO:rows((f,i)=>'IntCmp $installed '+(i+1)+' 0 +2 0\nDelete "$INSTDIR\\'+f+'"\nIfFileExists "$stage\\old'+i+'" 0 +2\nRename "$stage\\old'+i+'" "$INSTDIR\\'+f+'"'),
    FORGET:rows((f,i)=>'Delete "$stage\\old'+i+'"'),
    DISCARD:rows((f,i)=>'Delete "$stage\\new'+i+'"'),
    REMOVE:rows(f=>f==='Reback.exe'?'':'Delete "$INSTDIR\\'+f+'"')+'\n'+dirs.reverse().map(d=>'RMDir "$INSTDIR\\'+d+'"').join('\n')
  });
  Object.assign(values,{PRIVACY:path.resolve('dist/privacy-installer.txt'),TEXT:'${NSD_CreateLabel}',CHECK:'${NSD_CreateCheckbox}',MARK:'${NSD_Check}',STATE:'${NSD_GetState}'});
  fs.writeFileSync(values.PRIVACY,'\ufeff'+fs.readFileSync('PRIVACY.md','utf8').replace(/\r?\n/g,'\r\n'),'utf16le');
  const script=fs.readFileSync(path.join(__dirname,'setup.nsi'),'utf8').replace(/@([A-Z0-9]+)@/g,(_,name)=>values[name]);
  const source=path.join(path.dirname(root),'installer.nsi');
  fs.writeFileSync(source,'\ufeff'+script);
  execFileSync(path.join(NSISDIR,'makensis.exe'),['/V2',source],{stdio:'inherit',env:{...process.env,NSISDIR}});
}
async function main(){
  const root=fs.realpathSync(fs.readFileSync('out/root.txt','utf8').trim());
  if(!root.startsWith(path.resolve('dist')+path.sep)||path.basename(root)!=='Reback-win32-x64')throw Error('Unexpected root');
  const helper=fs.readFileSync(path.join(root,'resources/reback-identity.exe'));
  const {extractFile}=await import('@electron/asar');
  const meta=JSON.parse(extractFile(path.join(root,'resources/app.asar'),'package.json').toString('utf8'));
  if(meta.version!==version||meta.identitySha256!==crypto.createHash('sha256').update(helper).digest('hex'))throw Error('Package integrity');
  fs.copyFileSync('out/app/Reback.exe',path.join(root,'Reback.exe'));
  for(const rel of fs.readdirSync(root,{recursive:true})){
    if(fs.lstatSync(path.join(root,rel)).isSymbolicLink()||/(^|[\\/])client([\\/]|$)|Reback-Client\.exe|\.pdb$|\.env$/i.test(rel))throw Error('Unexpected payload');
  }
  fs.mkdirSync('out/setup',{recursive:true});
  await require('./audit.cjs')();
  const targets=[path.join(root,'Reback.exe'),path.join(root,'resources/reback-identity.exe')];
  for(const exe of targets) {
    execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',
      "$v=(Get-Item -LiteralPath $env:REBACK_META_FILE).VersionInfo;"+
      "if($v.ProductName -cne 'Reback Launcher' -or $v.ProductVersion -ne $env:REBACK_META_VERSION -or $v.FileVersion -ne $env:REBACK_META_VERSION){throw 'Mismatched product name or version'}"],
      {stdio:'inherit',env:{...process.env,REBACK_META_FILE:exe,REBACK_META_VERSION:version}});
  }
  await setup(root,path.resolve('out/setup/Reback-Setup-'+version+'.exe'));
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
