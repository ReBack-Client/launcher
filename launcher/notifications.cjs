'use strict';
const path=require('node:path');
const {randomUUID}=require('node:crypto');

function registerWindows(app,shell){
  if(process.platform!=='win32')return;
  app.setAppUserModelId(process.execPath);
  if(!app.isPackaged)return;
  // Update only the shortcut created by this installation.
  const link=path.join(app.getPath('appData'),'Microsoft','Windows','Start Menu','Programs','Reback Client.lnk');
  try{
    const shortcut=shell.readShortcutLink(link);
    if(shortcut.target.toLowerCase()!==process.execPath.toLowerCase())return;
    const appUserModelId='Reback.Launcher';
    const toastActivatorClsid=shortcut.toastActivatorClsid||'{'+randomUUID()+'}';
    if(shortcut.appUserModelId!==appUserModelId||!shortcut.toastActivatorClsid){
      if(!shell.writeShortcutLink(link,'update',{appUserModelId,toastActivatorClsid}))return;
    }
    app.setAppUserModelId(appUserModelId);
    app.setToastActivatorCLSID(toastActivatorClsid);
  }catch{ /* Portable builds can have no Start Menu shortcut. */ }
}

function notifications({app,shell,Tray,Menu,Notification},win,account,send,isPlaying){
  const icon=path.join(__dirname,'Reback.ico');
  const pending=new Set();
  const t=(ru,en)=>account.language()==='en'?en:ru;
  let tray,exiting=false;
  registerWindows(app,shell);
  function open(){
    if(win.isDestroyed()||isPlaying())return;
    if(win.isMinimized())win.restore();
    win.show();
    win.focus();
  }
  app.on('before-quit',()=>{exiting=true});
  app.on('will-quit',()=>{
    for(const notice of pending)notice.close();
    tray?.destroy();
  });
  function hide(){
    if(exiting)return false;
    try{
      if(!tray){
        tray=new Tray(icon);
        tray.setToolTip('Reback Launcher');
        tray.on('click',open);
        tray.on('right-click',()=>tray.popUpContextMenu(Menu.buildFromTemplate([
          {label:t('Открыть Reback','Open Reback'),enabled:!isPlaying(),click:open},
          {type:'separator'},
          {label:t('Выйти','Exit'),enabled:!isPlaying(),click:()=>app.quit()}
        ])));
      }
    }catch{return false}
    win.hide();
    return true;
  }
  function show(message,fallback){
    if(exiting||win.isDestroyed())return;
    if(win.isFocused()&&win.isVisible()&&!win.isMinimized())return fallback();
    try{
      if(account.settings?.().notifications===false||!Notification.isSupported())return fallback();
      const notice=new Notification({...message,icon});
      pending.add(notice);
      const release=()=>pending.delete(notice);
      notice.once('click',()=>{open();if(message.advent&&!isPlaying())fallback()});
      notice.once('close',release);
      notice.once('failed',()=>{release();fallback()});
      notice.show();
    }catch{fallback()}
  }
  function reward(events){
    if(!events.length)return;
    const owner=account.owner();
    const labels={
      coins:t('Начислены монеты','Coins received'),
      item:t('Новая косметика','New cosmetic'),
      set:t('Новый набор','New bundle')
    };
    const gift=events.find(event=>event.advent);
    const first=gift||events[0];
    const title=gift?t('Подарок в адвенте','Advent gift'):events.length===1?labels[first.kind]:t('Новые награды','New rewards')+' · '+events.length;
    const line=event=>event.label+(event.kind==='coins'?' RC':'');
    const lines=events.filter(event=>!event.advent).map(line);
    let body=gift?t(gift.label,'We’re giving you one more cosmetic of your choice. Pick any accessory you like for free!'):lines.join(' · ');
    if(gift&&lines.length)body+='\n'+t('Другие награды','Other rewards')+' · '+lines.length;
    if(!gift&&body.length>120)body=t('Награды получены','Rewards received')+' · '+events.length;
    const message={title,body,...(gift?{advent:true}:{})};
    show(message,()=>{
      if(owner===account.owner())send('reward',{...message,kind:first.kind});
    });
  }
  function update(release){
    send('release-offer',release);
    if(!release)return;
    const product=release.kind==='launcher'?t('Лаунчер','Launcher'):t('Игра','Game');
    show({title:t('Доступно обновление','Update available'),body:product+' · '+release.version},()=>{});
  }
  return {hide,reward,update};
}
module.exports={notifications};
