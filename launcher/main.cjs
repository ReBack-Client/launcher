'use strict';
const {app,BrowserWindow,ipcMain,safeStorage,protocol,session,net,screen} = require('electron');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const fs = require('node:fs');
const {accounts} = require('./account.cjs');
const {gameController} = require('./game.cjs');
const support=require('./support-log.cjs');
const {record,measure}=support;
const news = require('../public/news.json');

const entry='reback://launcher/index.html';
const port=!app.isPackaged && Number(process.env.REBACK_DEV_PORT);
const local=Number.isInteger(port)&&port>=1024&&port<65536;
const root=app.isPackaged?path.dirname(process.execPath):path.resolve(__dirname,'..');
const onlineAllowed=app.isPackaged&&require('./consent.cjs').onlineAllowed(root);
const userData=path.join(process.env.LOCALAPPDATA,'Reback',local?'dev-'+port:'launcher');
app.setPath('userData',userData);
protocol.registerSchemesAsPrivileged([{scheme:'reback',privileges:{standard:true,secure:true,supportFetchAPI:true}}]);
let win,playing=false;
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance',()=>{
    if(!win || win.isDestroyed() || playing)return;
    if(win.isMinimized())win.restore();
    win.show();win.focus();
  });
  app.whenReady().then(start);
}
app.on('window-all-closed',()=>app.quit());

function start() {
  fs.mkdirSync(userData,{recursive:true});
  const history=support.start(userData,safeStorage,app.getVersion(),require('./bootstrap.cjs').version);
  app.once('will-quit',()=>{record('launcher.quit');history.flush()});
  const account=accounts(userData,safeStorage,local?port:null,undefined,onlineAllowed);
  const send=(channel,data)=>{if(win&&!win.isDestroyed())win.webContents.send(channel,data)};
  let liveInstall=false,notices;
  const updater=onlineAllowed?require('./updates.cjs').createUpdater({
    root,userData,version:app.getVersion(),quit:()=>app.quit(),
    offer:release=>notices.update(release),
    report:event=>send(liveInstall?'release-progress':'progress',event?{...event,lang:account.language()}:null)
  }):null;
  const currentBuild=()=>updater?.client()||require('./bootstrap.cjs');
  const events=require('./support-events.cjs').stream({owner:account.owner,extended:account.supportOwner,post:account.postSupport,
    launcher:app.getVersion(),build:()=>currentBuild().version});
  support.observe(events.log);
  account.gameEvent=events.fromGame;
  account.assetError=events.assetError;
  let pulse=Promise.resolve(),quitting=false,checkedStartup=false;
  const updateOnline=()=>{
    pulse=pulse.then(async()=>{
      if(quitting)return;
      const {total,rewards}=await account.presence(playing?'game':'launcher',!playing&&!win.isVisible());
      if(rewards?.length&&!quitting)notices.reward(rewards);
      send('online',Number.isSafeInteger(total)&&total>=0?total:null);
    }).catch(()=>send('online',null));
  };
  const timer=setInterval(updateOnline,20000);
  let lastCheck=0;
  const checkRelease=(force=false)=>{
    if(!updater||!checkedStartup||operation||playing||quitting||liveInstall||game.running())return;
    if(!force&&Date.now()-lastCheck<30000)return;
    lastCheck=Date.now();
    void updater.discover();
  };
  const watchRelease=setInterval(checkRelease,120000);
  app.once('will-quit',()=>clearInterval(watchRelease));
  app.on('before-quit',e=>{
    if(quitting||playing||!account.hasPresence())return;
    e.preventDefault();quitting=true;
    clearInterval(timer);
    Promise.race([pulse.then(()=>account.presence('leave')),new Promise(ok=>setTimeout(ok,1200))])
      .finally(()=>app.quit());
  });
  const store=require('./cosmetics.cjs').bridge(account,userData);
  let preparedCape;
  async function gameShop(data){
    if(!playing)return {error:'offline'};
    if(data.action==='renew')return account.renewBadge();
    if(data.action==='import'){
      const {filePaths,canceled}=await require('electron').dialog.showOpenDialog({
        properties:['openFile'],filters:[{name:'PNG / GIF',extensions:['png','gif']}]
      });
      if(canceled||!playing)return {error:'cancelled'};
      try{
        const file=filePaths[0],stat=fs.lstatSync(file);
        if(!stat.isFile()||stat.size>4194304)return {error:'format'};
        const encoded=fs.readFileSync(file).toString('base64');
        const type=path.extname(file).toLowerCase()==='.gif'?'image/gif':'image/png';
        // Same sandboxed decoder, frame budget and layout as the launcher.
        // Only base64 bytes and a fixed MIME type are passed to it.
        const decoded=await win.webContents.executeJavaScript(
          "Fitting.decode(new Blob([Uint8Array.from(atob('"+encoded+"'),c=>c.charCodeAt(0))],{type:'"+type+"'}))"
        );
        if(!playing||!decoded?.frames?.length||decoded.frames.length>1228800)return {error:'format'};
        preparedCape={frames:Buffer.from(decoded.frames),durations:decoded.durations};
        fs.writeFileSync(path.join(store.directory(),'preview.rgba'),preparedCape.frames,{mode:0o600});
        return {durations:preparedCape.durations};
      }catch{return {error:'format'}}
    }
    const imported=data.action==='save'&&data.imported===true;
    if(imported&&!preparedCape)return {error:'format'};
    const result=await store.handle(imported?{...data,...preparedCape}:data);
    if(!result.error&&imported)preparedCape=null;
    return result;
  }
  let resourceDownload;
  const game=gameController(root,account,state=>{
    playing=state==='running';
    if(!playing)preparedCape=null;
    send('state',state);
    if(win&&!win.isDestroyed()){
      if(playing)win.hide();
      else if(!quitting){if(win.isMinimized())win.restore();win.show();win.focus()}
    }
    updateOnline();
    if(!playing)checkRelease(true);
  },async command=>{
    if(!onlineAllowed&&!local)return 'offline';
    if(!account.nickname())return 'unauthorized';
    if(updater){
      const ok=await updater.refresh();
      if(!ok&&command==='update')return null;
      send('version',currentBuild().version);
    }
    const wear=store.directory();
    if(command==='play')await store.sync().catch(()=>{});
    if(local)return {...currentBuild(),wear,gameShop};
    resourceDownload=new AbortController();
    record('assets',{result:'start'});
    const finished=measure('assets');
    try{
      const assetFile=await require('./assets.cjs').ensureAssets(process.env,
        percent=>send('progress',{assets:true,percent,lang:account.language()}),fetch,resourceDownload.signal);
      finished('ok');
      return {...currentBuild(),assetFile,wear,gameShop};
    }catch(error){
      finished(resourceDownload.signal.aborted?'cancelled':'failed',{error});
      if(resourceDownload.signal.aborted)return 'cancelled';
      return error.code==='ENOSPC'?'space':'assets';
    }finally{resourceDownload=null;send('progress',null);}
  });
  const partition=session.fromPartition('reback-ui',{cache:false});
  partition.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
  partition.setPermissionCheckHandler(()=>false);
  partition.on('will-download',event=>event.preventDefault());
  const files=new Map(['index.html','style.css','pier.css','lake.png','winter.webp','kestrel.webp','bold.ttf','regular.ttf','background.png','snow.webp','rb.webp',
    'microsoft.js','microsoft.css','boot.js','boot.css','support.js','support.css','shop.js','shop.css','model-depth.js','fitting.js',
    'character.js','hub.js','panels.js','render.js','app.js','language.js','advent.js','advent.css'].map(name=>[
      'reback://launcher/'+name,pathToFileURL(path.join(__dirname,'ui',name)).href
    ]));
  partition.protocol.handle('reback',req=>{
    const url=files.get(req.url);
    return url?net.fetch(url):new Response('',{status:404});
  });
  const size=screen.getPrimaryDisplay().workAreaSize;
  const units=Math.floor(Math.min(90,size.width*.95/16,size.height*.95/9));
  win=new BrowserWindow({
    width:units*16,height:units*9,minWidth:800,minHeight:450,
    frame:false,maximizable:false,show:false,backgroundColor:'#080b13',title:'Reback Client',
    icon:path.join(__dirname,'Reback.ico'),
    webPreferences:{
      session:partition,preload:path.join(__dirname,'preload.cjs'),
      contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true,
      devTools:!app.isPackaged,webviewTag:false,spellcheck:false
    }
  });
  notices=require('./notifications.cjs').notifications(require('electron'),win,account,send,()=>playing);
  win.on('show',()=>{if(checkedStartup)updateOnline()});
  win.setAspectRatio(16/9);
  win.removeMenu();
  const wc=win.webContents;
  wc.on('render-process-gone',(_,details)=>record('renderer',{result:'failed',exit:details.exitCode}));
  wc.on('did-fail-load',()=>record('renderer',{result:'failed-ui'}));
  win.on('unresponsive',()=>record('renderer',{result:'unresponsive'}));
  win.on('responsive',()=>record('renderer',{result:'responsive'}));
  wc.setWindowOpenHandler(()=>({action:'deny'}));
  for (const name of ['will-navigate','will-frame-navigate','will-attach-webview']) {
    wc.on(name,e=>e.preventDefault());
  }
  let operation=false;
  function bind(channel,fn,exclusive=false) {
    ipcMain.handle(channel,async (e,...args)=>{
      if(win.isDestroyed()||e.sender!==wc||!e.senderFrame||e.senderFrame!==wc.mainFrame||e.senderFrame.url!==entry)throw Error('Forbidden');
      if(!onlineAllowed&&!local&&['minecraft','microsoft','microsoft-browser','minecraft-browser','authenticate','shop','logout','game','release-apply'].includes(channel))return {error:'offline'};
      if(exclusive&&operation)return {error:'busy'};
      if(exclusive)operation=true;
      try{return await fn(...args)}
      catch(error){record('renderer',{result:'error',error});throw error}
      finally{if(exclusive)operation=false;}
    });
  }
  // The trusted main process owns the snapshot, clipboard payload and destination.
  // Saving stays available even when a startup or download operation is pending.
  let snapshot='',saving=false,nextProbe=0;
  bind('support-log',async action=>{
    if(action==='boot-failed'){record('startup',{result:'failed-ui'});return}
    if(saving)return 'busy';
    if(action==='preview'){
      snapshot=history.report(currentBuild().version);
      return {text:snapshot};
    }
    if(action==='close'){snapshot='';return}
    if(!snapshot)return 'failed';
    const {clipboard,dialog}=require('electron');
    try{
      if(action==='probe'){
        if(!onlineAllowed&&!local)return 'offline';
        if(performance.now()<nextProbe)return 'cooldown';
        saving=true;nextProbe=performance.now()+8000;
        const request=local?(route,opt)=>fetch('http://127.0.0.1:'+port+route,{signal:opt.signal}):undefined;
        const results=await support.checkConnections(request);
        snapshot=history.report(currentBuild().version);
        return {text:snapshot,results};
      }
      if(action==='copy'){clipboard.writeText(snapshot);return 'copied'}
      if(action!=='save')return 'failed';
      saving=true;
      const english=account.language()==='en';
      const stamp=new Date().toISOString().slice(0,19).replaceAll(':','-');
      const {filePath,canceled}=await dialog.showSaveDialog(win,{
        title:english?'Save support log':'Сохранить логи для поддержки',
        defaultPath:'Reback-Logs-'+stamp+'.txt',
        filters:[{name:english?'Text file':'Текстовый файл',extensions:['txt']}]
      });
      if(canceled||!filePath)return 'cancelled';
      return await support.exportFile(filePath,snapshot);
    }catch{return 'failed'}
    finally{saving=false}
  });
  const readSkin=onlineAllowed||local?require('./skin.cjs').skinReader(root,process.env.APPDATA):()=>null;
  bind('startup',async()=>{
    if(!onlineAllowed&&!local){
      return {news,minecraftLogin:false,language:account.language(),offline:true,user:null,saved:[],
        running:false,clientVersion:currentBuild().version,networkDisabled:true,settings:account.settings()};
    }
    const finish=measure('launcher.ready');
    record('startup',{result:'start'});
    const stage=name=>{record('startup',{result:name});send('progress',{stage:name,lang:account.language()})};
    let hasConfig=false;
    const loading=account.config().then(value=>{hasConfig=true;return value});
    let updateFailed=false;
    // Fetch the separate game only on a user-initiated action.
    checkedStartup=true;
    stage('account');
    const state=await account.startup();
    if(!hasConfig)stage('config');
    const config=await loading;
    updateOnline();
    const offline=state.error==='offline'||(!state.user&&config.error==='offline');
    finish(offline?'offline':updateFailed?'updateFailed':'ok',{build:currentBuild().version});
    return {...state,offline,news:config.news?.length?config.news:news,updateFailed,running:game.running(),clientVersion:currentBuild().version,
      settings:account.settings(),language:account.language(),minecraftLogin:!!require('../package.json').microsoftClientId && config.minecraftLogin===true};
  },true);
  win.on('focus',()=>checkRelease());
  require('electron').powerMonitor.on('resume',()=>checkRelease());
  bind('release-apply',async id=>{
    if(!updater||!checkedStartup||playing||game.running()||quitting||liveInstall||typeof id!=='string')return 'busy';
    liveInstall=true;
    try{
      const state=await updater.apply(id);
      if(state==='installed')send('version',currentBuild().version);
      return state;
    }finally{if(!quitting)liveInstall=false}
  },true);
  bind('locale',account.locale);
  bind('shop',d=>store.handle(d));
  bind('shop-close',()=>{if(playing)win.hide()});
  bind('skin',slot=>{
    const profile=account.skinProfile(slot);
    return readSkin(profile?.name,profile);
  });
  const withOnline=fn=>async(...args)=>{const result=await fn(...args);if(!result.error)updateOnline();return result};
  let deviceUntil=0;
  app.once('will-quit',()=>{account.cancelMicrosoft();require('./minecraft.cjs').stop()});
  bind('minecraft-cancel',async()=>{
    deviceUntil=0;
    const retired=account.cancelMicrosoft();
    if(retired){await retired;updateOnline()}
  });
  bind('minecraft-browser',async()=>{
    if(Date.now()>=deviceUntil)return false;
    await require('electron').shell.openExternal('https://www.microsoft.com/link');
    return true;
  });
  bind('minecraft',withOnline(async data=>{
    if(game.running()||playing)return {error:'busy'};
    try{return await account.minecraft(data,event=>{
      deviceUntil=Date.now()+event.seconds*1000;
      send('minecraft-code',event);
    })}finally{deviceUntil=0}
  }),true);
  bind('authenticate',withOnline(account.authenticate),true);
  bind('remember',v=>!operation&&!game.running()&&account.remember(v));
  bind('diagnostics',value=>!game.running() && account.setStats(value));
  bind('launcher-option',v=>{
    if(v?.key!=='extended-reports')return account.setOption(v?.key,v?.value);
    if(operation||game.running()||!account.setSupport(v.value?.owner,v.value?.accept))return false;
    events.reset();
    if(v.value.accept)events.log({name:'launcher.ready',result:'ok'});
    return true;
  });
  bind('logout',withOnline(()=>game.running()?{error:'busy'}:account.logout()),true);
  bind('copy-build',()=>{require('electron').clipboard.writeText('ReBack '+app.getVersion()+' · Minecraft 1.8.9 · '+currentBuild().version+' · Windows x64');return true});
  bind('save',account.save);
  bind('game',async(command,name)=>{
    if(command!=='play'&&command!=='update')return 'invalid';
    const event=command==='play'?'play':'check';
    const done=measure(event);
    record(event,{result:'start',build:currentBuild().version});
    const result=await game.execute(command,name);
    done(result,{build:currentBuild().version});
    return result;
  },true);
  bind('cancel-assets',()=>resourceDownload?.abort());
  bind('window',action=>{
    if(action==='retry-startup'&&!quitting&&!game.running()){
      if(liveInstall)return;
      if(operation&&app.isPackaged){app.relaunch();app.quit();return}
      if(!operation){checkedStartup=false;wc.reloadIgnoringCache()}
      return;
    }
    if(action==='min')win.minimize();
    if(action==='close')win.close();
  });
  win.on('close',event=>{
    if(game.running()){event.preventDefault();send('shop-dismiss');win.hide();return}
    if((onlineAllowed||local)&&account.settings().tray&&notices.hide()){
      event.preventDefault();
      if(checkedStartup)updateOnline();
      return;
    }
    resourceDownload?.abort();
  });
  win.once('ready-to-show',()=>win.show());
  win.loadURL(entry);
}
