'use strict';
const fs=require('node:fs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const read=f=>fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n');
const workflow=read('.github/workflows/launcher.yml');
const version=require('../package.json').version;

test('workflow permits only manually gated protected releases and pins all actions',()=>{
  const jobs=workflow.split(/^jobs:\n/m)[1].split(/^  (?=[a-z_]+:\n)/m).filter(Boolean);
  assert.equal(jobs.length,7);
  assert(!workflow.includes('pull_request_target'));
  assert(!workflow.includes('contents: write'));
  assert(!workflow.includes('id-token: write'));
  const actions=workflow.match(/uses: .*/g);
  assert(actions.length>8);
  assert(actions.every(ref=>/@[0-9a-f]{40}$/.test(ref)));
  assert.match(workflow,/github\.ref_protected && vars\.FOUNDATION_APPROVED == 'true'/);
  for(const job of jobs){
    if(job.startsWith('sign_')){
      assert.match(job,/environment: signpath/);
      assert.doesNotMatch(job,/uses: actions\/checkout|npm ci/);
      assert.match(job,/secrets\.SIGNPATH_API_TOKEN/);
      assert.match(job,/github-artifact-id: .*needs\.build_/);
      assert.match(job,/Get-AuthenticodeSignature/);
      assert.match(job,/TimeStamperCertificate/);
      assert.match(job,/ProductVersion/);
      assert.match(job,/EXPECTED_SIGNER/);
    }else{
      assert(!job.includes('secrets.'));
      assert(!job.includes('environment: signpath'));
    }
  }
  assert.equal((workflow.match(/uses: SignPath\//gi)||[]).length,3);
  assert(workflow.includes('name: signed-setup'));
});

test('release resources and application metadata match the signed project',()=>{
  assert.equal(require('../package-lock.json').packages[''].license,'MIT');
  assert.match(read('LICENSE'),/^MIT License/);
  assert.ok(read('tools/ms-auth/Cargo.toml').includes('version = "'+version+'"'));
  assert.ok(read('tools/ms-auth/Cargo.toml').includes('license = "MIT"'));
  for(const file of ['tools/ms-auth/build.rs','tools/package.cjs','tools/setup.nsi','tools/verify.ps1'])assert.ok(read(file).includes('Reback Launcher'),file);
  for(const file of ['README.md','SIGNING.md','PRIVACY.md','docs/SIGNPATH.md']){
    assert.ok(read(file).length>600,file);
  }
  assert.ok(read('README.md').includes('## Code signing policy'));
  assert.ok(read('docs/DOWNLOAD.html').includes('Code signing policy'));
  assert.ok(read('SIGNING.md').includes('PRIVACY.md'));
  assert.ok(read('tools/setup.nsi').includes('StrCpy $allowNetwork 0'));
  assert(!read('launcher/main.cjs').includes('.refresh(true)'));
  assert(!read('launcher/updates.cjs').includes('spawn('));
});

test('the public channel stages no installer even if the private launcher advances',async t=>{
  const {createUpdater}=require('../launcher/updates.cjs');
  const {generateKeyPairSync,sign}=require('node:crypto');
  const {publicKey,privateKey}=generateKeyPairSync('ed25519');
  const folder=fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'public-release-'));
  t.after(()=>fs.rmSync(folder,{recursive:true,force:true}));
  const next='9.0.0',part={bytes:250,sha256:'f'.repeat(64)};
  const payload=JSON.stringify({platform:'win32-x64',schema:1,channel:'stable',revision:2,
    launcher:{...part,version:next,file:'Reback-Setup-'+next+'.exe'},
    client:{...part,version:'QA',file:'Reback-Client-QA.exe'}});
  const envelope=JSON.stringify({payload,signature:sign(null,Buffer.from(payload),privateKey).toString('base64')});
  const seen=[];
  const request=async url=>{
    seen.push(url);
    return new Response(envelope);
  };
  const updater=createUpdater({root:folder,userData:folder,version,report:()=>{},quit:()=>assert.fail('replacement'),key:publicKey,request});
  assert.equal(await updater.refresh(),false);
  assert.ok(seen.length>0&&seen.every(url=>url.endsWith('stable.json')));
  assert.equal(fs.readdirSync(folder,{recursive:true}).some(n=>n.endsWith('.exe')),false);
});

test('Reward delivery follows window focus and falls back on a failed Windows toast',()=>{
  const {EventEmitter}=require('node:events');
  const {notifications}=require('../launcher/notifications.cjs');
  const delivered=[],native=[];
  const app=new EventEmitter();
  app.setAppUserModelId=()=>{};
  let focused=true,visible=true;
  const win={
    isDestroyed:()=>false,isVisible:()=>visible,isFocused:()=>focused,isMinimized:()=>false,
    hide(){visible=false},show(){visible=true},focus(){focused=true}
  };
  class Notification extends EventEmitter{
    static isSupported(){return true}
    constructor(options){super();this.options=options}
    show(){native.push(this)}
    close(){this.emit('close')}
  }
  class Tray extends EventEmitter{
    setToolTip(){}
    destroy(){}
  }
  const account={language:()=>'en',owner:()=>'sample'};
  const notices=notifications({Notification,Tray,app},win,account,(channel,payload)=>delivered.push({channel,payload}),()=>false);
  notices.reward([{kind:'coins',label:'25'}]);
  assert.equal(delivered[0].payload.body,'25 RC');
  assert.equal(native.length,0);
  focused=false;
  notices.reward([{kind:'item',label:'Example'}]);
  assert.equal(native[0].options.body,'Example');
  assert.equal(delivered.length,1);
  native[0].emit('failed');
  assert.equal(delivered[1].payload.body,'Example');
  assert.ok(notices.hide());
  notices.update({kind:'client',version:'test'});
  assert.equal(native[1].options.title,'Update available');
  native[1].emit('click');
  assert.ok(visible&&focused);
  app.emit('before-quit');
  assert.equal(notices.hide(),false);
  app.emit('will-quit');
});
