'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {createUpdater,readManifest}=require('../launcher/updates.cjs');
const {generateKeyPairSync,sign,createHash}=require('node:crypto');
const version=require('../package.json').version;
const {publicKey,privateKey}=generateKeyPairSync('ed25519');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const sample=Buffer.from('test fixture, no executable');
function metadata() {
  const item={bytes:sample.length,sha256:sha(sample)};
  const payload=JSON.stringify({platform:'win32-x64',schema:1,channel:'stable',revision:1,
    launcher:{...item,version,file:'Reback-Setup-'+version+'.exe'},
    client:{...item,version:'QA',file:'Reback-Client-QA.exe'}});
  return JSON.stringify({payload,signature:sign(null,Buffer.from(payload),privateKey).toString('base64')});
}
test('fresh install requires a signed manifest and verifies bytes before use',async t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'rb-source-check-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const manifest=metadata();
  assert.throws(()=>readManifest(manifest.replace('QA','QB'),publicKey));
  assert.throws(()=>readManifest(manifest));
  const request=async url=>url.endsWith('stable.json')?new Response(manifest):new Response(sample,{headers:{'content-length':String(sample.length)}});
  const options={root,version,userData:root,report:()=>{},quit:()=>{},key:publicKey};
  const exe=path.join(root,'client','Reback-Client.exe');
  const offline=async()=>{throw Error('offline')};
  assert.equal(await createUpdater({...options,request:offline}).refresh(),false);
  assert(!fs.existsSync(exe));
  assert(await createUpdater({...options,request}).refresh());
  assert.deepEqual(fs.readFileSync(exe),sample);
  assert(await createUpdater({...options,request:offline}).refresh());
});
test('public snapshot contains only the launcher and its declared resources',()=>{
  require('node:child_process').execFileSync(process.execPath,['tools/audit.cjs'],{stdio:'inherit'});
  const {createPublicKey}=require('node:crypto');
  assert.equal(createPublicKey(require('../launcher/update-key.json')).type,'public');
  assert.equal(require('../launcher/bootstrap.cjs').sha256,null);
  assert.equal(fs.existsSync('launcher/client.json'),false);
});

test('network consent is explicit, missing or malformed flags keep the launcher offline',async t=>{
  const {onlineAllowed}=require('../launcher/consent.cjs');
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'rb-offline-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const flag=path.join(root,'online.enabled');
  assert.equal(onlineAllowed(root),false);
  for(const s of ['','enabled-v2','no','enabled-v1\n']){
    fs.writeFileSync(flag,s);assert.equal(onlineAllowed(root),false);
  }
  fs.writeFileSync(flag,'enabled-v1');
  assert.equal(onlineAllowed(root),true);
  fs.rmSync(flag);assert.equal(onlineAllowed(root),false);
  const account=require('../launcher/account.cjs').accounts(root,{},undefined,undefined,false);
  assert.deepEqual(await account.config(),{error:'offline'});
  assert.deepEqual(await account.presence('launcher'),{error:'offline'});
});
test('all signing targets use the project name and release version',()=>{
  const nsis=fs.readFileSync('tools/setup.nsi','utf8');
  assert(nsis.includes('VIAddVersionKey "ProductName" "Reback Launcher"'));
  assert(nsis.includes('VIAddVersionKey "ProductVersion" "@VERSION@"'));
  assert(nsis.indexOf('MUI_PAGE_LICENSE')<nsis.indexOf('Page custom PrivacyOptions'));
  assert(nsis.indexOf('Page custom PrivacyOptions')<nsis.indexOf('MUI_PAGE_INSTFILES'));
  assert(!nsis.includes('Reback-Client.exe'));
  assert.equal(require('../package.json').license,'MIT');
});

test('the public build contains every launcher page dependency and wardrobe texture',()=>{
  const files=new Set(require('../tools/inputs.json'));
  const entry=fs.readFileSync('launcher/ui/index.html','utf8');
  const main=fs.readFileSync('launcher/main.cjs','utf8');
  const assets=Array.from(entry.matchAll(/(?:src|href)="([\w.-]+\.(?:css|js|webp|png|ttf))"/g),m=>m[1]);
  assert(assets.includes('pier.css'));
  for(const name of assets){
    assert(files.has('launcher/ui/'+name),name);
    assert(main.includes("'"+name+"'"),name);
  }
  const catalog=require('../public/cosmetics/v2/catalog.json');
  for(const [name,meta] of Object.entries(catalog.files)){
    if(!name.endsWith('.png'))continue;
    const asset='public/cosmetics/v2/'+name;
    assert(files.has(asset),asset);
    assert.equal(sha(fs.readFileSync(asset)),meta.sha256,asset);
  }
});
