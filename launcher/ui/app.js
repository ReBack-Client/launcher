'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const win=$('app');
  const controls=$('controls'),status=$('live'),picker=$('file');
  const s=Reback.initial();
  s.domInput=true;
  const pics={bg:new Image(),logo:new Image(),snow:new Image()};

  let active=false,keyboard=false,frame=0,skinRequest=0,px=1;

  let loadedSkin=0,allNews=[];
  async function refreshSkin(){
    const seq=++loadedSkin,profile=s.profiles[0];
    const skin=await Character.decodeSkin(await native.skin());
    if(seq!==loadedSkin||profile!==s.profiles[0])return;
    profile.skin=skin;
    if(s.mode==='edit'&&!s.changing)s.draftProfile={...profile};
    schedule();
  }
  function changeLanguage(lang){
    Lang.set(lang);

    if(!$('warning').hidden&&lastWarning)warn(...lastWarning);
    paintRelease();
    Hub.stories.splice(0,Hub.stories.length,...allNews.map(n=>({...n,...n[Lang.current]})));
    schedule();
  }
  const native=window.reback;
  const note=$('release-note'),chip=$('release-chip'),nowButton=$('release-now'),laterButton=$('release-later');
  const track=$('release-track');
  let release=null,phase='ready',collapsed=false,step='updates',percent=null,doneTimer;
  const steps={updates:'Проверяем версию…',mirror:'Подключаемся к резервному серверу…',
    files:'Проверяем файлы…',verify:'Проверяем файлы…',install:'Устанавливаем обновление…',restart:'Перезапускаем лаунчер…'};
  function showRelease(){
    const visible=!!release&&active&&!Boot.visible&&!s.running&&!s.busy&&
      (phase==='installing'||(!s.pending&&['access','home'].includes(s.mode)));
    note.hidden=!visible||collapsed;
    chip.hidden=!visible||!collapsed;
  }
  function paintRelease(){
    showRelease();
    if(!release)return;
    const launcher=release.kind==='launcher',working=phase==='installing',done=phase==='done';
    const label=Lang.t(launcher?'Лаунчер':'Игра')+' '+(launcher?'v':'')+release.version;
    const mb=Math.max(1,Math.round(release.bytes/1048576))+' '+Lang.t('МБ');
    note.dataset.phase=phase;
    $('release-title').textContent=Lang.t(working?steps[step]||(launcher?'Обновление лаунчера':'Обновление игры'):
      phase==='failed'?'Не удалось обновить':done?'Игра обновлена':'Доступно обновление');
    $('release-info').textContent=label+'  ·  '+mb+(working&&percent!==null?'  ·  '+percent+'%':'');
    $('release-hint').textContent=Lang.t(phase==='failed'?'Текущая версия доступна. Попробуй ещё раз.':
      done?'Можно играть на новой версии.':launcher?'После установки лаунчер откроется сам.':'Лаунчер останется открытым.');
    chip.querySelector('span').textContent=Lang.t('Обновить');
    chip.setAttribute('aria-label',Lang.t('Обновить')+' · '+label);
    $('release-actions').hidden=working||done;
    nowButton.textContent=Lang.t(phase==='failed'?'Повторить':'Обновить сейчас');
    laterButton.textContent=Lang.t('Позже');
    laterButton.hidden=!!release.manual;
    if(release.manual){
      $('release-hint').textContent=Lang.current==='en'?'Update the launcher manually from a verified release.':'Обнови лаунчер вручную из проверенного выпуска.';
      nowButton.textContent=Lang.current==='en'?'Got it':'Понятно';
    }
    track.hidden=!working;
    if(percent===null){
      track.removeAttribute('aria-valuenow');track.firstElementChild.style.removeProperty('transform');
    }else{
      track.setAttribute('aria-valuenow',String(percent));
      track.firstElementChild.style.transform='scaleX('+percent/100+')';
    }
  }
  function receiveRelease(next){
    if(phase==='installing'&&!next)return;
    if(next?.id===release?.id)return;
    clearTimeout(doneTimer);
    release=next;phase='ready';collapsed=false;paintRelease();
  }
  native.onRelease(receiveRelease);
  native.onReleaseProgress(event=>{
    if(phase!=='installing'||!event)return;
    percent=event.percent??null;
    step=event.stage||(percent===100?'verify':'download');
    paintRelease();
  });
  laterButton.onclick=()=>{collapsed=true;showRelease();if(keyboard)chip.focus()};
  chip.onclick=()=>{collapsed=false;showRelease();if(keyboard)nowButton.focus()};
  nowButton.onclick=async()=>{
    if(!release||s.pending||s.busy||s.running||phase==='installing'||$('microsoft').open||$('shop').open||$('advent').open)return;
    if(release.manual){collapsed=true;showRelease();return}
    const target=release;
    phase='installing';step='updates';percent=null;s.pending=true;
    $('languages').inert=true;paintRelease();schedule();
    let result;
    try{result=await native.applyRelease(target.id)}catch{result='failed'}
    if(result==='restarting')return;
    $('languages').inert=false;s.pending=false;schedule();
    if(release!==target)return;
    if(result==='installed'){
      phase='done';doneTimer=setTimeout(()=>receiveRelease(null),4000);
    }else if(result==='changed'){phase='ready';release=null}
    else phase='failed';
    paintRelease();
  };
  let warningTimer,checkTimer,lastWarning;
  $('warning-close').onclick=()=>{$('warning').hidden=true};
  function warn(message,phase){
    lastWarning=[message,phase];
    clearTimeout(warningTimer);
    const code={rejected:13,gameParent:14,gameFrame:15,gamePipe:16,gameNetwork:17,gameTicket:18,rate_limit:19,gameResponse:20,gameService:21}[phase];
    $('warning-title').textContent=Lang.t(phase==='gameNetwork'?'Нет связи с Reback':phase?'Не удалось запустить игру':'Обрати внимание');
    $('warning-code').hidden=!code;
    $('warning-code').textContent=code?'RB'+code:'';
    $('warning-close').setAttribute('aria-label',Lang.t('Закрыть'));
    $('warning-message').textContent=Lang.t(message);
    $('warning').hidden=false;
    warningTimer=setTimeout(()=>$('warning').hidden=true,code?14000:6500);
  }
  const reward=$('reward');
  const dismissReward=reward.querySelector('.reward-close'),giftButton=reward.querySelector('.reward-action');
  let rewardTimeout;
  function closeReward(){clearTimeout(rewardTimeout);reward.hidePopover()}
  function expireReward(){
    clearTimeout(rewardTimeout);
    if(reward.matches(':popover-open')&&!reward.matches(':hover,:focus-within'))
      rewardTimeout=setTimeout(closeReward,giftButton.hidden?7500:15000);
  }
  reward.onpointerenter=()=>clearTimeout(rewardTimeout);
  reward.onpointerleave=expireReward;
  reward.addEventListener('focusin',()=>clearTimeout(rewardTimeout));
  reward.addEventListener('focusout',()=>queueMicrotask(expireReward));
  dismissReward.onclick=closeReward;
  giftButton.onclick=()=>{
    if(!s.account||s.busy||s.pending||s.running)return;
    closeReward();
    if(!$('advent').open)execute('advent');
  };
  native.onReward(message=>{
    reward.dataset.kind=message.kind;
    reward.querySelector('strong').textContent=message.title;
    reward.querySelector('p').textContent=message.body;
    dismissReward.ariaLabel=Lang.t('Закрыть');
    giftButton.hidden=!message.advent;
    if(message.advent){
      giftButton.querySelector('span').textContent=Lang.current==='en'?'Open Advent':'Открыть адвент';
      if(s.account&&!$('advent').open)Advent.watch(s,schedule);
    }
    reward.showPopover();
    expireReward();
  });
  native.onOnline(total=>{
    s.online=Number.isSafeInteger(total)?total:null;schedule();
  });
  native.onVersion(id=>{s.buildId=id;schedule()});
  const cancel=$('cancel-assets');
  cancel.onclick=()=>native.cancelAssets();
  native.onProgress(event=>{
    if(event?.stage){
      Boot.show(event.stage,null,event.lang);
      return;
    }
    if(Boot.visible){
      if(event)Boot.show(event.launcher?'launcher':'client',event.percent,event.lang);
      return;
    }
    cancel.hidden=!event?.assets;
    $('upgrade').hidden=!event;
    controls.inert=$('languages').inert=!!event;
    if(!event)return;
    if(!active)Lang.set(event.lang);
    if(event.assets)cancel.textContent=Lang.t('Отмена');
    $('download').value=event.percent;
    const label=event.assets?'Загрузка ресурсов 1.8.9':event.launcher?'Обновление лаунчера':'Обновление игры';
    $('updating').textContent=Lang.t(label)+'  '+event.percent+'%';
  });
  const messages={
    ...Lang.authErrors,
    rejected:'Запусти игру через лаунчер Reback. Если он уже открыт, проверь файлы.',
    gameParent:'Windows не распознала лаунчер. Перезапусти Reback.',
    gameFrame:'Игра не получила данные запуска. Проверь файлы.',
    gamePipe:'Игра не дождалась ответа лаунчера. Нажми «Играть» ещё раз.',
    gameNetwork:'Резерв тоже недоступен. Проверь подключение и снова нажми «Играть».',
    gameTicket:'Сервер отклонил разовый вход. Нажми «Играть» ещё раз.',
    gameResponse:'Не удалось прочитать ответ Reback. Попробуй позже.',
    gameService:'Сервис входа временно недоступен. Попробуй позже.',
    mc_unconfigured:'Вход через Microsoft пока недоступен',
    mc_denied:'Не удалось войти через Microsoft',
    mc_profile:'У аккаунта Microsoft нет игрового профиля',
    credentials:'Неверный ник или пароль',
    taken:'Этот ник уже занят',
    invalid:'Проверь ник и длину пароля',
    rate_limit:'Много попыток. Попробуй позже.',
    busy:'Сервер занят. Попробуй ещё раз.',
    offline:'Нет связи с сервером Reback',
    storage:'Не удалось сохранить вход на этом ПК',
    unauthorized:'Сессия истекла. Войди снова.',
    missing:'Нет client\\Reback-Client.exe',
    assets:'Не удалось загрузить ресурсы 1.8.9. Нажми «Проверить файлы».',
    space:'Недостаточно места для ресурсов Minecraft.',
    mismatch:'Файл клиента не прошёл проверку',
    failed:'Не удалось запустить игру',
    updateFailed:'Не удалось обновить файлы',
    checked:'Клиент проверен',
    sound:'Файлы игры в порядке. Нет звуков 1.8.',
    running:'Клиент запущен',
    closed:'Игра закрыта',
    networkLogout:'Локальный выход. Сервер недоступен.'
  };
  async function bindProfile(result){
    if(s.account&&s.account.name!==result.user?.nickname)closeReward();
    const name=result.user?.nickname||'Player';
    s.offline=!!result.offline||result.error==='offline';
    s.account=result.user?{name,provider:result.user.provider,minecraft:result.user.minecraft}:null;
    s.licensed=!!result.licensed;s.connected=!!result.connected;s.saved=result.saved||[];
    const old=result.preferences?.players?.[0]?.cape;
    const cape=[1,2,3].includes(old)?old:0;
    s.profiles=[{name:s.licensed&&s.account?.minecraft?s.account.minecraft.name:name,look:0,cape}];
    s.at=0;s.changing=false;s.localLook=null;
    s.read=Hub.stories.map(t=>t.id).filter(k=>result.preferences?.read?.includes(k));
    s.story=Math.max(0,Hub.stories.findIndex(t=>!s.read.includes(t.id)));
    s.remember=result.remember!==false;
    s.diagnostics=result.diagnostics===true;
    s.reportOwner=result.user?.id;
    s.extendedReports=!!s.reportOwner&&result.extendedReports===true;
    $('extended-reports').hidden=!s.reportOwner;
    $('extended-reports').setAttribute('aria-checked',String(s.extendedReports));
    Hub.open(s,'home');
    Advent.watch(s,schedule);
    if(result.error||result.warning)s.invalid=s.notice=messages[result.error||result.warning]||'';
    await refreshSkin().catch(()=>{});
  }
  async function initialize(){
    const state=await native.startup();
    if(!Array.isArray(state?.news))throw Error('Startup unavailable');
    Boot.show('profile',null,state.language);
    s.buildId=state.clientVersion;s.launcherVersion=state.launcherVersion;
    if(state.settings)s.settings=state.settings;
    allNews=state.news;s.minecraftLogin=state.minecraftLogin;
    changeLanguage(state.language);
    Lang.bind(lang=>{changeLanguage(lang);native.locale(lang)});
    await bindProfile(state);
    Boot.show('interface');
    s.running=state.running;
    if(state.networkDisabled)warn(document.documentElement.lang==='en'
      ?'Online features are off. Run setup again to enable them.'
      :'Сетевые функции отключены. Запусти установщик повторно, чтобы включить их.');
    else if(state.updateFailed)warn(messages.updateFailed);
    native.onGame(phase=>{
      s.running=phase==='running';s.notice='';schedule();
      if(!s.running&&phase!=='closed')warn(messages[phase]||messages.failed,phase);
      if(!s.running)refreshSkin().catch(()=>{});
    });
    window.addEventListener('focus',()=>refreshSkin().catch(()=>{}));
  }
  async function persist(){
    const players=s.profiles.map(p=>({name:p.name,look:0,cape:p.cape,rgba:null}));
    if(!await native.save({players,read:s.read}))s.notice='Настройки действуют до закрытия';
  }
  function validate(){
    const {handle='',password='',confirm=''}=s.form;
    if(!Reback.valid(handle.trim()))return 'Ник · 3–16 символов, A–Z, 0–9 и _';
    if([...password].length<8||[...password].length>128||!password.trim())return 'Пароль · от 8 до 128 символов';
    if(s.mode==='signup'&&confirm!==password)return 'Пароли не совпадают';
  }
  const shop=page=>Wardrobe.open({page,top:shell.top,profile:s.localLook||s.profiles[0],logo:pics.logo,lang:Lang.current,onClose:()=>{
    native.shopClose();schedule();
  }});
  native.onStore(shop);
  $('extended-reports').onclick=async()=>{
    const button=$('extended-reports'),owner=s.reportOwner,accept=!s.extendedReports;
    if(!owner||button.disabled)return;
    button.disabled=true;
    try{
      if(!await native.option('extended-reports',{owner,accept}))throw Error();
      if(owner===s.reportOwner){
        s.extendedReports=accept;
        button.setAttribute('aria-checked',String(accept));
      }
    }catch{ $('log-status').textContent=Lang.t(messages.storage) }
    finally{button.disabled=false}
  };
  native.onDismiss(()=>{if($('shop').open)$('shop').requestClose()});
  async function execute(key){
    if(key==='min'||key==='close'){native.window(key);return}
    if(key==='support-log')return SupportLog.open();
    if(s.pending||s.busy)return;
if(key==='copy-build'){
      const copied=await native.copyBuild().catch(()=>false);
      shell.toast(copied?Lang.t('Скопировано'):Lang.t('Ошибка приложения. Попробуй ещё раз.'));
      return;
    }
    if(key==='details'||key==='about'){
      s.detailsOrigin=key==='about'?'settings':s.mode;
      s.mode='details';schedule();return;
    }
    if(s.mode==='details'&&['back','done'].includes(key)){
      s.mode=s.detailsOrigin||'home';schedule();return;
    }
    if(key==='home'){
      Hub.open(s,'home');schedule();return;
    }
    if(key==='edit'){
      Reback.action(s,'edit');
      if(s.localLook)s.draftProfile={...s.localLook};
      s.changing=false;s.pose=0;s.rotate=false;schedule();return;
    }
    if(s.mode==='edit'){
      if(key==='pose'||key==='rotate'){
        if(key==='pose')s.pose=(s.pose+1)%3;else s.rotate=!s.rotate;
        schedule();return;
      }
      if(/^look-[012]$/.test(key)){
        ++skinRequest;s.draftProfile={...s.profiles[0],look:Number(key.slice(-1)),skin:null};
        s.changing=true;s.invalid='';schedule();return;
      }
      if(key==='skin-apply'||key==='skin-live'){
        s.localLook=key==='skin-live'?null:{...s.draftProfile};
        ++skinRequest;Hub.open(s,'home');schedule();return;
      }
    }
    if(key==='article-link'){
      const target=Hub.stories[s.story]?.target;
      if(['edit','account','version','store','locker','settings','advent'].includes(target))return execute(target);
      return execute('home');
    }

    if(key==='advent')return Advent.open(s,pics.logo,schedule,()=>shop('locker'),shell.top);
    if(key==='store'||key==='locker')return shop(key);
    if(key==='file'){picker.value='';picker.click();return}
    const k=({backtop:'back',done:'back',discard:'back'})[key]||key;
    skinRequest++;
    try{
      if(k==='reconnect'&&s.mode==='access'){
        s.pending=true;schedule();
        const state=await native.startup();
        if(!Array.isArray(state?.news)){warn(messages.busy);return}
        s.buildId=state.clientVersion;
        allNews=state.news;s.minecraftLogin=state.minecraftLogin;
        changeLanguage(state.language);
        await bindProfile(state);
        if(s.offline)warn(messages.offline);
      }else if(k==='submit'&&['login','signup'].includes(s.mode)){
        s.invalid=validate()||'';
        if(s.invalid)return;
        s.pending=true;schedule();
        const dest=s.destination;
        const result=await native.authenticate(s.mode,s.form.handle.trim(),s.form.password,s.remember);
        if(result.error){s.offline=result.error==='offline';s.invalid=messages[result.error]||'Попробуй ещё раз';return}
        await bindProfile(result);
        if(result.warning)warn(messages[result.warning]);
        if(dest==='store')shop('store');
      }else if(k==='identities'||k==='minecraft'&&s.minecraftLogin&&s.mode==='access'){
        if(s.running)return;
        const dest=s.destination;
        MicrosoftUI.open(s,k==='minecraft',async result=>{
          await bindProfile(result);
          if(result.warning)warn(messages[result.warning]);
          schedule();
          if(result.user&&dest==='store')shop('store');
        });
      }else if(['tray','notifications'].includes(k)&&s.mode==='settings'){
        s.pending=true;
        const value=!s.settings[k];
        if(!await native.option(k,value)){s.invalid=messages.storage;return}
        s.settings[k]=value;s.invalid='';
      }else if(k==='diagnostics'&&s.mode==='settings'){
        s.pending=true;
        const enabled=!s.diagnostics;
        if(!await native.diagnostics(enabled)){s.invalid=messages.storage;return}
        s.diagnostics=enabled;s.invalid='';
      }else if(k==='remember'){
        if(s.account&&!await native.remember(!s.remember)){s.invalid=messages.storage;return}
        s.remember=!s.remember;s.invalid='';
      }else if(k==='confirm-out'){
        s.pending=true;schedule();
        await bindProfile(await native.logout());
      }else if(k==='play'||k==='update'){
        if(k==='play'&&!s.account){Hub.access(s,'play');return}
        if(s.running&&k==='play')return;
        s.busy=k;s.notice=k==='update'?'Проверяем файлы…':'';s.checked=false;$('warning').hidden=true;schedule();
        const result=await native.game(k,s.profiles[0].name);
        if(result==='cancelled')return;
        if(typeof result==='string'&&result.startsWith('mc_')){
          MicrosoftUI.open(s,false,async state=>{await bindProfile(state);schedule()},result);
          return;
        }
        if(result==='unauthorized'){
          await bindProfile(await native.startup());
          Hub.access(s,'play');
          s.invalid=messages.unauthorized;
        }
        if(result==='running')s.running=true;
        else if(['checked','sound'].includes(result)){
          refreshSkin().catch(()=>{});
          s.notice=messages[result];s.checked=true;
          clearTimeout(checkTimer);checkTimer=setTimeout(()=>{s.checked=false;schedule()},2200);
        }else if(result!=='unauthorized')warn(messages[result]||messages.failed);
      }else{
        Reback.action(s,k);
        if(['save','wear','read-all','headline'].includes(k)||k.startsWith('story-'))await persist();
      }
    }catch{
      s.invalid=s.notice='Ошибка приложения. Попробуй ещё раз.';
      if(s.mode==='home')warn(s.invalid);
    }finally{
      if(s.notice==='Проверяем файлы…')s.notice='';
      s.pending=false;s.busy='';schedule();
    }
  }

  function schedule(){if(!frame&&active)frame=requestAnimationFrame(draw)}
  function reflow(){
    if(!active)return;
    const aw=document.documentElement.clientWidth,ah=document.documentElement.clientHeight;
    px=Math.min(aw/1280,ah/720);win.style.width=1280*px+'px';win.style.height=720*px+'px';
    controls.style.transform='scale('+px+')';schedule();
  }
  const goBack=()=>execute(s.mode==='home'?'reset':'back');
  async function importSkin(file){
    const sequence=++skinRequest;
    let url;
    if(!file||s.mode!=='edit')return;
    try{
      if(file.size>512*1024)throw Error('PNG не больше 512 КБ');
      const sig=new Uint8Array(await file.slice(0,24).arrayBuffer());
      if(![137,80,78,71,13,10,26,10].every((v,i)=>sig[i]===v)||sig.length!==24)throw Error('Выбери скин в формате PNG');
      const header=new DataView(sig.buffer);
      const h=header.getUint32(20);
      if(header.getUint32(16)!==64||(h!==64&&h!==32))throw Error('Нужен PNG 64 × 64 или 64 × 32');
      url=URL.createObjectURL(file);
      const img=new Image();img.src=url;
      await img.decode();
      if(img.naturalWidth!==64||img.naturalHeight!==h)throw Error('Неверные размеры скина');
      const copy=document.createElement('canvas');copy.width=64;copy.height=h;
      const tc=copy.getContext('2d');tc.drawImage(img,0,0);
      if(sequence!==skinRequest||s.mode!=='edit')return;
      s.draftProfile.skin={h,data:tc.getImageData(0,0,64,h).data};
      s.changing=true;s.invalid=Reback.valid(s.draft.trim())?'':'3–16 символов · A–Z, 0–9 и _';
    }catch(err){
      if(sequence===skinRequest&&s.mode==='edit')s.invalid=err instanceof DOMException?'Не удалось открыть скин':err.message;
    }finally{if(url)URL.revokeObjectURL(url);schedule()}
  }
  picker.addEventListener('change',()=>importSkin(picker.files[0]));
  function attachModel(el){
    el.setAttribute('role','slider');el.setAttribute('aria-valuemin','0');el.setAttribute('aria-valuemax','359');
    el.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      s.drag={id:e.pointerId,x:e.clientX,angle:s.yaw};
      el.setPointerCapture(e.pointerId);schedule();
    };
    el.onpointermove=e=>{
      if(!s.drag||e.pointerId!==s.drag.id)return;
      s.yaw=s.drag.angle+(e.clientX-s.drag.x)*.012/px;schedule();
    };
    el.onpointerup=el.onlostpointercapture=el.onpointercancel=()=>{s.drag=null;schedule()};
    el.ondblclick=()=>execute('reset');
    el.onkeydown=e=>{
      const dir=({'ArrowLeft':-1,'ArrowRight':1,'ArrowUp':1,'ArrowDown':-1})[e.key];
      if(dir){s.yaw+=dir*Math.PI/12;e.preventDefault();schedule()}
      if(e.key==='Home'||e.key==='Enter'||e.key===' '){e.preventDefault();execute('reset')}
    };
  }
  const shell=Pier.mount({s,controls,execute,attachModel,importSkin,schedule,pics});
  function draw(t){
    frame=0;if(!active)return;
    shell.draw(t);
    const msg=Lang.t(s.invalid||s.feedback||s.notice||'');if(status.textContent!==msg)status.textContent=msg;
    if(Boot.visible)Boot.finish();
    showRelease();
  }
  window.addEventListener('keydown',e=>{
    if($('shop').open||$('support-log').open||$('microsoft').open||$('advent').open)return;
    keyboard=true;if(e.key==='Escape'&&!e.defaultPrevented){
      e.preventDefault();
      if(!note.hidden&&['ready','failed'].includes(phase))laterButton.click();
      else if(!cancel.hidden)cancel.click();
      else if($('upgrade').hidden)goBack();
    }
  });
  document.addEventListener('pointerdown',()=>{keyboard=false},{capture:true});
  window.addEventListener('resize',reflow);
  const fileLoad=(img,uri)=>new Promise((res,rej)=>{img.onload=res;img.onerror=rej;img.src=uri});
  Promise.all([initialize(),fileLoad(pics.bg,'lake.png'),fileLoad(pics.logo,'rb.webp'),fileLoad(pics.snow,'snow.webp'),
    document.fonts.load('400 24px RbInter'),document.fonts.load('700 28px RbInter')]).then(()=>{
    active=true;reflow();
  }).catch(Boot.fail);
})();
