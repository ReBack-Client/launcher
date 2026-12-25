'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const inputs = require('./inputs.json');
const digest = data => createHash('sha256').update(data).digest('hex');
const game = /(?:^|\/)(?:client|crates|server|website|deploy|\.local|node_modules\/\.cache)(?:\/|$)|Reback-Client.*\.exe$|\.(?:jar|class|pdb|map|dll\.bak|sqlite|pem|dpapi|exe\.config)$/i;

function auditSources() {
  const forbidden = [
    /-----BEGIN [^\n]*PRIVATE KEY-----/,
    /(?:gh[pousr]_|github_pat_|AKIA|sk_live_|xox[baprs]-)[a-zA-Z0-9_-]{12,}/,
    /\b\d{7,14}:[\w-]{30,}\b/,
    /https?:\/\/[^/\s]+@/i,
    /[a-z]:[\\/]users[\\/]|\/home\/[a-z\d]+\/|ssh-ed25519 /i,
    /\b(?:\d{1,3}\.){3}\d{1,3}\b/g,
    /\b[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}\b/i
  ];
  for (const file of inputs) {
    assert(!path.isAbsolute(file) && !file.includes('..') && !game.test(file), file);
    const stat = fs.lstatSync(file);
    assert(stat.isFile() && !stat.isSymbolicLink() && stat.size>8, file);
    if (file === 'tools/audit.cjs') continue;
    const bytes = fs.readFileSync(file);
    const contents = bytes.toString('utf8').replaceAll('127.0.0.1','');
    for (const pattern of (bytes.includes(0)?forbidden.slice(0,4):forbidden)) {
      pattern.lastIndex = 0;
      if (pattern.test(contents)) throw Error('Review possible sensitive data in '+file);
    }
    if (/\.(js|cjs|html|css|json|rs|nsi|toml|lock|md|yml|ps1)$/.test(file)) {
      assert(!bytes.includes(0),file);
    }
  }
  for(const [name,dep] of Object.entries(require('../package-lock.json').packages)) {
    if(name) assert(dep.integrity && dep.resolved?.startsWith('https://registry.npmjs.org/'),name);
  }
  for(const f of fs.readdirSync('launcher',{recursive:true})){
    if(fs.lstatSync(path.join('launcher',f)).isFile())assert(inputs.includes('launcher/'+f.replaceAll('\\','/')),f);
  }
  console.log('Checked',inputs.length,'source files and npm registry lock');
}

async function auditPackage() {
  const {listPackage,extractFile} = await import('@electron/asar');
  const folder=fs.readFileSync('out/root.txt','utf8').trim();
  const archive=path.join(folder,'resources/app.asar');
  const expected=new Set(['Reback.exe','resources','resources/app.asar','resources/reback-identity.exe']);
  const runtime = /^(?:locales(?:\/[a-zA-Z0-9_-]+\.pak)?|(?:chrome_100_percent|chrome_200_percent|resources)\.pak|(?:d3dcompiler_47|dxcompiler|dxil|electron_wer|ffmpeg|vk_swiftshader|vulkan-1)\.dll|icudtl\.dat|LICENSE|LICENSES.chromium.html|(?:snapshot_blob|v8_context_snapshot)\.bin|version|vk_swiftshader_icd.json)$/;
  for(const f of fs.readdirSync(folder,{recursive:true})){
    const name=f.replaceAll('\\','/');
    assert((expected.has(name)||runtime.test(name))&&!game.test(name)&&!fs.lstatSync(path.join(folder,f)).isSymbolicLink(),name);
  }
  const sources=new Set(['LICENSE','PRIVACY.md','SIGNING.md','THIRD-PARTY.md','DEPENDENCIES.md',...inputs.filter(f=>f.startsWith('launcher/')||f.startsWith('public/'))]);
  for(const entry of listPackage(archive)){
    const key=entry.replaceAll('\\','/').replace(/^\/+/,'');
    if(!key||key==='package.json'||key==='node_modules'||key.startsWith('node_modules/adm-zip/')||key==='node_modules/adm-zip')continue;
    assert(!game.test(key)&&!/\.(exe|bin|map|dll|zip|rs|pfx|db)$/i.test(key),key);
    if(sources.delete(key))assert.equal(digest(extractFile(archive,path.normalize(key))),digest(fs.readFileSync(key)),key);
    else assert(inputs.some(f=>f.startsWith(key+'/')),key);
  }
  assert.equal(sources.size,0,'Missing launcher files: '+[...sources].join(', '));
  const pkg=JSON.parse(extractFile(archive,'package.json').toString('utf8'));
  assert.equal(pkg.identitySha256,digest(fs.readFileSync(path.join(folder,'resources/reback-identity.exe'))));
  assert.equal(pkg.version,require('../package.json').version);
  console.log('Launcher package verified, no game payload');
}
auditSources();
if(require.main!==module)module.exports=auditPackage;
else if(process.argv.includes('--package'))auditPackage().catch(e=>{console.error(e.message);process.exitCode=1});
