'use strict';
const Pier=(()=>{
const paths={home:'M3 10L12 3 21 10V21H15V14H9V21H3Z',news:'M5 5H21V19Q21 21 19 21H4Q2 21 2 19V9H5V19M9 10H17M9 15H15',bag:'M4 7H20L22 21H2ZM8 9V6A4 4 0 0 1 16 6V9',shirt:'M8 3Q12 10 16 3L22 6 20 12 17 11V21H7V11L4 12 2 6Z',down:'M6 9L12 15 18 9',go:'M9 5L16 12 9 19',play:'M6 3L20 12 6 21Z',files:'M21 11A9 9 0 1 0 18 19M21 5V11H15M8 12L11 15 16 10',gear:'M10 2H14L15 5 18 6 21 6 23 10 20 12 21 16 18 19 15 19 14 22H10L9 19 6 18 3 18 1 14 4 12 3 8 6 5 9 5ZM15.5 12A3.5 3.5 0 1 1 8.5 12 3.5 3.5 0 1 1 15.5 12',gift:'M2 8H22V12H2ZM4 12V21H20V12M12 21V8C1 8 6 -4 12 8C18 -4 23 8 12 8',cube:'M12 2L22 7V17L12 22 2 17V7ZM2 7L12 12 22 7M12 12V22',min:'M5 12H19',x:'M5 5L19 19M19 5L5 19',help:'M3 15V11A9 9 0 0 1 21 11V17H17V11H21M3 11H7V17H3ZM20 17Q20 21 13 21'};
paths.gear='M9.3 4L10 2H14L14.7 4 17 5.3 19.2 5 21.3 8.6 20 10.3V13.7L21.3 15.4 19.2 19 17 18.7 14.7 20 14 22H10L9.3 20 7 18.7 4.8 19 2.7 15.4 4 13.7V10.3L2.7 8.6 4.8 5 7 5.3ZM15.5 12A3.5 3.5 0 1 1 8.5 12 3.5 3.5 0 1 1 15.5 12';
paths.check='M4 12L9 17 20 6';paths.files='M21 3V9H15 M3 21V15H9 M20.7 9a9 9 0 0 0-17.5 1M3.3 15a9 9 0 0 0 17.5-1';
paths.copy='M8 8H21V21H8ZM16 5V3H3V16H5';paths.swap='M3 7H21L16 2M21 17H3L8 22';paths.leave='M10 3H3V21H10M8 12H22L17 7M22 12L17 17';paths.palette='M12 2A10 10 0 1 0 12 22Q15 22 14 19T17 15Q22 15 22 11A10 10 0 0 0 12 2M7 10h1M11 6h1M16 8h1M6 15h1';paths.slides='M2 7H6M10 7H22M2 17H14M18 17H22M6 5H10V9H6ZM14 15H18V19H14Z';
const t=(ru,en)=>Lang.current==='en'?en:ru;
  const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const icon=id=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[id]+'"/></svg>';
  const sep='<div class="sep"></div>';
  const guestLook={look:0};
  const btn=(key,text,cls='',tip='',id='')=>'<button type="button" class="'+cls+'" data-key="'+key+'"'+
    (id?' id="'+id+'"':'')+(tip?' aria-label="'+esc(tip)+'" data-tip="'+esc(tip)+'"':'')+'>'+text+'</button>';
  const x=(key='back')=>btn(key,icon('x'),'exit',t('Закрыть','Close'));
  const ms='<span class="msicon"><i></i><i></i><i></i><i></i></span>';
  function mount({s,controls,execute,attachModel,importSkin,schedule,pics}){
    const root=document.createElement('div');root.id='pier';controls.append(root);
    const $=sel=>root.querySelector(sel);
    const key=k=>$('[data-key="'+k+'"]');
    let signature,timer,lastPose=0,painted;
    const toast=msg=>{
      clearTimeout(timer);
      $('#toast').textContent=msg;
      timer=setTimeout(()=>{$('#toast').textContent=''},2600);
    };
    const closeWin=()=>'<div class="row controls">'+sep+btn('min',icon('min'),'min',t('Свернуть','Minimize'))+
      btn('close',icon('x'),'quit',t('Закрыть','Close'))+'</div>';
    const remember=()=>btn('remember','<i class="tick"></i>'+t('Запомнить вход','Remember me'),'remember');
    function login(){
      const signup=s.mode==='signup';
      let body='';
      if(s.mode==='access'||s.mode==='settings'){
        body='<div><h1>'+t('Добро пожаловать','Welcome')+'</h1><small>'+t('Выбери способ входа в ReBack Client','Sign in to ReBack Client')+'</small></div>'+
          btn('auth-login','<img width="30" src="rb.webp" alt="">'+t('Войти через ReBack','Sign in with ReBack'),'primary')+
          (s.minecraftLogin?btn('minecraft',ms+t('Войти через Microsoft','Sign in with Microsoft'),'msbtn'):'')+
          (s.saved?.length?btn('identities',t('Сохранённые аккаунты','Saved accounts'),'soft'):'')+
          '<div class="divider">'+t('или','or')+'</div>'+btn('auth-signup',t('Создать аккаунт','Create account'),'soft')+remember()+
          (s.offline?btn('reconnect',t('Повторить подключение','Reconnect'),'soft'):'');
      }else{
        const input=(key,label)=>'<label>'+label+'<input autocomplete="off" spellcheck="false" maxlength="'+(key==='handle'?16:256)+'" type="'+(key==='handle'?'text':'password')+'" data-key="'+key+'"></label>';
        body='<div class="spread"><h1>'+(signup?t('Регистрация','Create account'):t('Вход через ReBack','ReBack sign-in'))+'</h1>'+x()+'</div>'+
          input('handle',t('Никнейм','Username'))+input('password',t('Пароль','Password'))+
          (signup?input('confirm',t('Повтори пароль','Repeat password')):'')+remember()+
          btn('submit',signup?t('Создать аккаунт','Create account'):t('Войти','Sign in'),'primary')+
          btn(signup?'auth-login':'auth-signup',signup?t('Уже есть аккаунт? Войти','Already registered? Sign in'):t('Создать аккаунт','Create account'),'bare');
      }
      return '<div id="gate"><div class="topbar spread"><img alt="ReBack" src="rb.webp">'+closeWin()+'</div>'+
        '<canvas class="herofigure" data-key="model" tabindex="0" aria-label="'+t('Повернуть персонажа','Rotate character')+'" width="940" height="976"></canvas><div class="welcome '+s.mode+'">'+body+'<div class="error"></div></div>'+
        '<div class="guest-links row">'+btn('settings',icon('gear'),'bare',t('Настройки','Settings'))+btn('store',icon('bag'),'bare',t('Магазин','Shop'))+'</div></div>';
    }
    function header(){
      const news=['news','article'].includes(s.mode);
      return '<header><div class="row brand"><img id="logo" alt="ReBack" src="rb.webp">'+
        btn('details','<span>v'+esc(s.launcherVersion)+icon('down')+'</span><i class="sep"></i><span><i class="led"></i><b id="population"></b></span>','stats')+
        '</div><nav class="glass">'+btn('home',icon('home')+t('Главная','Home'),news?'':'selected')+
        btn('news',icon('news')+t('Новости','News'),news?'selected':'')+btn('store',icon('bag')+t('Магазин','Shop'))+'</nav>'+closeWin()+'</header>';
    }
    function lobby(name,provider){
      const gift=s.advent?btn('advent',icon('gift')+(s.advent.taken?'':s.advent.bonus?t('Ещё подарок','Bonus gift'):t('Подарок дня','Daily gift')),s.advent.taken?'':'new',t('Адвент-календарь','Advent calendar'))+sep:'';
      return '<canvas id="model" data-key="model" tabindex="0" aria-label="'+t('Повернуть персонажа','Rotate character')+'" width="776" height="936"></canvas>'+
        btn('edit',icon('shirt'),'glass',t('Мой скин','My skin'),'skin')+btn('play','','','','launch')+
        btn('version',icon('cube')+'Minecraft 1.8.9'+icon('down'),'','','version')+
        '<footer>'+btn('account','<canvas width="88" height="88" id="avatar"></canvas><span>'+esc(name)+'<small>'+provider+'</small></span>'+icon('down'),'glass account')+
        '<aside class="glass">'+gift+btn('update',icon('files'),'','')+btn('settings',icon('gear'),'',t('Настройки','Settings'))+'</aside></footer>';
    }
    function panel(name,provider){
      const list=(key,symbol,title,cls='')=>btn(key,icon(symbol)+title+(cls?'':icon('go')),'accountrow '+cls);
      const option=(key,title,hint)=>btn(key,'<span>'+title+'<small>'+hint+'</small></span><i class="sw"></i>','option');
      let title,body,place='right',close='back';
      switch(s.mode){
        case 'account':
          place='left';title=t('Мой аккаунт','My account');
          body='<div class="profile5"><canvas width="104" height="104"></canvas><div><b>'+esc(name)+'</b><small>'+provider+(name===s.account.name?'':' · '+esc(s.account.name))+'</small></div><i class="led"></i></div>'+
            list('profile-edit','shirt',t('Мой скин','My skin'))+list('profile-settings','gear',t('Настройки','Settings'))+
            ((s.minecraftLogin||s.saved?.length)?list('identities','swap',t('Сменить аккаунт','Switch account')):'')+remember()+
            list('signout','leave',t('Выйти из аккаунта','Sign out'),'danger');break;
        case 'signout':
          place='left';title=t('Выйти из аккаунта?','Sign out?');
          body=btn('confirm-out',t('Выйти','Sign out'),'primary wide')+btn('dismiss',t('Отмена','Cancel'),'wide');break;
        case 'settings':
          title=t('Настройки','Settings');
          body='<div class="gear5">'+option('tray',t('Сворачивать в трей','Minimize to tray'),t('При закрытии окна','When closing the window'))+
            option('notifications',t('Уведомления Windows','Windows notifications'),t('О подарках и обновлениях','Gifts and updates'))+
            (s.account?option('diagnostics',t('Производительность','Performance'),t('После игры · FPS, пинг и версии','After play · FPS, ping and versions'))+
              btn('about','<span>'+t('О лаунчере','About')+'<small>v'+esc(s.launcherVersion)+'</small></span>'+icon('go'),'option'):'')+
            '</div><div class="spread">'+btn('support-log',icon('help')+t('Логи для поддержки','Support logs'))+btn('done',t('Готово','Done'))+'</div>';break;
        case 'details':
          place=s.detailsOrigin==='settings'?'right':'top';title=t('О лаунчере','About');
          body='<div class="about5"><img src="rb.webp" alt=""><div><b>ReBack</b><small>'+t('Лаунчер','Launcher')+' · v'+esc(s.launcherVersion)+'</small></div></div>'+
            [['Minecraft','1.8.9'],[t('Сборка клиента','Client build'),s.buildId],[t('Платформа','Platform'),'Windows x64']].map(([k,v])=>'<div class="detail5"><span>'+k+'</span><b>'+esc(v)+'</b></div>').join('')+
            btn('copy-build',icon('copy')+t('Скопировать для поддержки','Copy for support'),'soft infocopy')+
            (place==='right'?btn('done',t('К настройкам','Back to settings'),'wide'):'');break;
        case 'version':
          title=t('Версия игры','Game version');place='middle';
          body=btn('release',icon('cube')+'Minecraft 1.8.9'+icon('check'),'option wide');break;
        default:return '';
      }
      return '<section id="panel" class="'+place+'"><article>'+title+x(close)+'</article>'+body+'<div class="error"></div></section>';
    }
    function news(){
      const items=Hub.stories;
      const item=items[s.story]||items[0];
      const art=i=>({skin:'kestrel.webp',snow:'snow.webp'})[i.art]||'lake.png';
      return '<section id="space"><div class="sheet"><div class="spread"><h1>'+t('Новости','News')+'</h1><div class="row">'+btn('read-all',icon('check')+t('Прочитать всё','Mark all read'),'soft')+x('home')+'</div></div>'+
        (item?'<div class="newsgrid"><div class="feed">'+items.map((i,n)=>btn('story-'+n,'<img alt="" src="'+art(i)+'"><span><small>'+(!s.read.includes(i.id)?'<i class="unread"></i>':'')+esc(i.category)+'</small><b>'+esc(i.title)+'</b></span>','story'+(i===item?' picked':''))).join('')+'</div>'+
        '<div class="article"><div class="hero art-'+art(item).split('.')[0]+'"><h1>'+esc(item.title)+'</h1></div><p>'+esc(item.text)+'</p>'+
        btn('article-link',({account:t('Открыть профиль','Open profile'),edit:t('Мои скины','My skins'),version:t('Версия игры','Game version')})[item.target] || t('Открыть','Open'),'primary')+'</div></div>':'')+'</div></section>';
    }
    function skins(){
      return '<section id="space" class="skin"><canvas id="stage" data-key="model" width="1180" height="1030" tabindex="0" aria-label="'+t('Повернуть персонажа','Rotate character')+'"></canvas>'+
        '<div class="turner row">'+btn('rotate',icon('swap')+t('Повернуть','Rotate'),'soft')+btn('pose',t('Поза','Pose'),'soft')+'</div>'+
        '<div class="sheet skins"><div class="spread"><h1>'+t('Мои скины','My skins')+'</h1>'+x()+'</div><div class="skinlist">'+
        ['ReBack','Glacier','Eclipse'].map((v,n)=>btn('look-'+n,'<canvas width="260" height="260"></canvas>'+v,'soft')).join('')+'</div>'+
        btn('file',icon('shirt')+'<span>'+t('Примерить PNG','Preview PNG')+'<small>'+t('Перетащи файл сюда','Drop a file here')+' · 64×64 / 64×32</small></span>','drop')+
        '<div class="spread"><span class="muted">'+t('Локальная примерка','Local preview')+'</span>'+btn('locker',icon('shirt')+t('Гардероб','Wardrobe'),'soft')+'</div><div class="error"></div>'+
        '<div class="spread end">'+btn('skin-live',t('Сбросить','Reset'),'soft')+btn('skin-apply',t('Показать на главной','Show on home'),'primary')+'</div></div></section>';
    }
    function build(){
      const guest=!s.account,profile=s.profiles[0],name=profile.name,provider=s.licensed?'Microsoft':'ReBack';
      const focus=document.activeElement?.dataset.key;
      const panelHTML=panel(name,provider);
      root.innerHTML=(guest?login():header()+(['article','news'].includes(s.mode)?news():s.mode==='edit'?skins():lobby(name,provider)))+panelHTML+'<div role="status" id="toast"></div>';
      root.className=guest?'guest':'';
      if(key('account'))key('account').ariaLabel=t('Профиль ','Profile ')+s.account.name;
      if(key('signout'))key('signout').ariaLabel=t('Выйти из аккаунта','Sign out');
      if(guest&&panelHTML)$('#gate').inert=true;
      for(const field of root.querySelectorAll('input')){
        field.value=s.form[field.dataset.key]||'';
        field.oninput=()=>{s.form[field.dataset.key]=field.value;s.invalid='';schedule()};
        field.onkeydown=e=>{
          if(e.key!=='Enter'||e.isComposing)return;
          e.preventDefault();
          const next=field===key('handle')?key('password'):field===key('password')?key('confirm'):null;
          if(next)next.focus();else execute('submit');
        };
      }
      if(key('model'))attachModel(key('model'));
      for(const [n,c] of [...root.querySelectorAll('.skinlist canvas')].entries())Character.draw(c.getContext('2d'),{yaw:-.32,look:n},pics.logo,130,250,242);
      if(key('file')){
        const drop=key('file');
        drop.ondragover=e=>{e.preventDefault();e.dataTransfer.dropEffect='copy'};
        drop.ondrop=e=>{e.preventDefault();importSkin(e.dataTransfer.files[0])};
      }
      if(s.focusNext){key(s.focusNext)?.focus();s.focusNext=''}
      else if(focus)key(focus)?.focus({preventScroll:true});
      painted=null;
    }
    root.onclick=e=>{
      const b=e.target.closest('button');
      if(!b){if($('#panel')&&!e.target.closest('#panel'))execute('back');return}
      const k=b.dataset.key;
      if(k==='profile-edit'||k==='profile-settings')return execute(k.slice(8));
      if(k===s.mode&&['settings','account','details','version'].includes(k))return execute('back');
      if(k==='news'&&Hub.stories.length)return execute('story-'+s.story);
      return execute(k);
    };
    function draw(now){
      const sig=JSON.stringify([s.mode,Lang.current,s.account,s.buildId,s.advent,s.read,s.story,s.offline,s.saved?.length,s.minecraftLogin]);
      if(sig!==signature){signature=sig;build()}
      const model=key('model'),editing=s.mode==='edit',guest=!s.account;
      const profile=guest?guestLook:editing?s.draftProfile:s.localLook||s.profiles[0];
      if(model){
        const dt=Math.max(0,Math.min(.08,(now-lastPose)/1000));lastPose=now;
        if(s.drag)s.rotate=false;
        if(editing&&s.rotate)s.yaw+=dt*.82;
        const walk=editing&&s.pose?Math.sin(now*(s.pose===1?.005:.01))*(s.pose===1?.4:.75):0;
        if(editing&&(s.rotate||s.pose))schedule();
        if(!painted||painted.p!==profile||painted.skin!==profile.skin||painted.yaw!==s.yaw||painted.walk!==walk){
          const c=model.getContext('2d');c.clearRect(0,0,model.width,model.height);
          Character.draw(c,{...profile,yaw:s.yaw,walk},pics.logo,model.width/2,guest?940:editing?965:884,guest?885:editing?908:826);
          if(!painted||painted.p!==profile||painted.skin!==profile.skin){
            for(const face of root.querySelectorAll('#avatar,.profile5 canvas')){
              const ctx=face.getContext('2d');ctx.clearRect(0,0,face.width,face.height);
              Character.avatar(ctx,profile,0,0,face.width);
            }
          }
          model.setAttribute('aria-valuenow',String((Math.round(s.yaw*180/Math.PI)%360+360)%360));
          painted={p:profile,skin:profile.skin,yaw:s.yaw,walk};
        }
        if(editing)for(let i=0;i<3;i++)key('look-'+i).classList.toggle('picked',!profile.skin&&profile.look===i);
      }
      const error=$('#panel .error')||$('.error');
      if(error)error.textContent=Lang.t(s.invalid||s.feedback||'');
      if($('#population')){
        $('#population').textContent=(s.online??'—')+t(' онлайн',' online');
        $('.brand .led').classList.toggle('offline',s.online==null);
      }
      if(key('remember')){
        key('remember').setAttribute('role','checkbox');
        key('remember').setAttribute('aria-checked',String(s.remember));
        $('.tick').classList.toggle('yes',s.remember);$('.tick').innerHTML=s.remember?icon('check'):'';
      }
      for(const id of ['tray','notifications','diagnostics'])if(key(id)){
        const value=id==='diagnostics'?s.diagnostics:s.settings[id];
        key(id).setAttribute('role','switch');key(id).setAttribute('aria-checked',String(value));
        if(id==='diagnostics')key(id).ariaLabel=value?t('Выключить диагностику','Disable diagnostics'):t('Включить диагностику','Enable diagnostics');
        key(id).querySelector('i').classList.toggle('on',value);
      }
      for(const b of root.querySelectorAll('button,input'))b.disabled=!!(s.pending||s.busy)&&!['min','close'].includes(b.dataset.key);
      if(key('submit'))key('submit').textContent=s.pending?t('Подождите…','Please wait…'):s.mode==='login'?t('Войти','Sign in'):t('Создать аккаунт','Create account');
      if(key('play')){
        const play=key('play'),verify=key('update'),pending=s.busy==='update';
        if(play.dataset.busy!==s.busy){
          play.dataset.busy=s.busy;
          play.innerHTML=s.busy==='play'?'<i class="wait"></i>'+t('Запуск…','Starting…'):icon('play')+t('Играть','Play');
        }
        const label=Lang.t(pending?'Проверяем…':s.checked?'Клиент проверен':'Проверить файлы');
        if(verify.dataset.tip!==label){
          verify.dataset.tip=verify.ariaLabel=label;
          verify.innerHTML=pending?'':icon(s.checked?'check':'files');
          if(pending)verify.setAttribute('aria-busy','true');else verify.removeAttribute('aria-busy');
          verify.classList.toggle('success',!!s.checked);
        }
      }
    }
    function top(dialog,close,shop=false){
      const nav=document.createElement('div');
      nav.className='pier-bar';
      nav.innerHTML=header().replaceAll('data-key=', 'data-route=').replaceAll(' id="logo"','').replaceAll(' id="population"',' class="count"');
      nav.querySelector('.count').textContent=(s.online??'—')+t(' онлайн',' online');
      nav.querySelector('.led').classList.toggle('offline',s.online==null);
      for(const b of nav.querySelectorAll('nav button'))b.classList.toggle('selected',shop&&b.dataset.route==='store');
      const locale=document.createElement('button');
      locale.className='locale';locale.innerHTML=Lang.current.toUpperCase()+icon('down');
      locale.ariaLabel=t('Язык','Language');
      locale.dataset.route='language';
      nav.querySelector('.controls').prepend(locale);
      nav.onclick=e=>{
        const k=e.target.closest('button')?.dataset.route;
        if(!k)return;
        if(['min','close'].includes(k))return execute(k);
        if(shop&&k==='store')return;
        close();
        if(dialog.open)return;
        if(k==='language'){document.getElementById('lang').click();return}
        if(!s.account&&k!=='store')return;
        execute(k==='news'&&Hub.stories.length?'story-'+s.story:k);
      };
      return nav;
    }
    return {draw,toast,top};
  }
  return {mount};
})();
