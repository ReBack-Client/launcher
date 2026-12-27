'use strict';
const MicrosoftUI=(()=>{
  const modal=document.getElementById('microsoft'),api=window.reback;
  let state,done,step,waiting=false,generation=0,timer;
  const t=(ru,en)=>Lang.current==='en'?en:ru;
  function message(code){
    if(Object.hasOwn(Lang.authErrors,code))return Lang.t(Lang.authErrors[code]);
    return ({
      mc_conflict:t('Профиль уже привязан. Проверь выбранные аккаунты.','This profile is already linked. Check both accounts.'),
      mc_profile_mismatch:t('Выбери тот аккаунт Microsoft, который привязан к этому профилю.','Choose the Microsoft account already linked to this profile.'),
      mc_expired:t('Время подтверждения истекло. Начни вход заново.','The confirmation expired. Start again.'),
      mc_cancelled:t('Вход отменён.','Sign-in cancelled.'),
      mc_xbox:t('Проверь профиль Xbox и разрешения семейной группы.','Check your Xbox profile and family permissions.'),
      mc_reauth:t('Войди через Microsoft ещё раз для игры по лицензии.','Sign in to Microsoft again to use your license.'),
      mc_unconfigured:t('Вход через Microsoft временно выключен.','Microsoft sign-in is currently disabled.'),
      mc_forbidden:t('Проверь, есть ли у аккаунта Microsoft доступ к игре и игровой профиль.','Check that your Microsoft account has access to the game and a game profile.'),
      mc_profile:t('Не удалось подтвердить лицензию для этого аккаунта Microsoft.','Could not verify the game license for this Microsoft account.'),
      unauthorized:t('Сессия истекла. Войди в Reback заново.','Session expired. Sign in to Reback again.'),
      rate_limit:t('Слишком много попыток. Попробуй позже.','Too many attempts. Try again later.'),
      taken:t('Этот ник Reback занят. Попробуй другой.','This Reback name is taken. Try another.'),
      credentials:t('Проверь ник и пароль Reback.','Check your Reback name and password.'),
      invalid:t('Ник от 3 до 16 символов, пароль от 8 до 128.','Use a 3–16 character name and an 8–128 character password.'),
      offline:t('Нет связи с Reback. Проверь подключение.','Cannot reach Reback. Check your connection.'),
      storage:t('Не удалось сохранить вход на этом ПК.','Unable to save sign-in on this PC.'),
      busy:t('Дождись завершения текущего действия.','Wait for the current operation to finish.')
    })[code]||t('Не удалось связаться со службой входа. Попробуй ещё раз.','Unable to reach the sign-in service. Try again.');
  }
  function el(tag,cls='',label='',parent=modal){
    const node=document.createElement(tag);node.className=cls;node.textContent=label;parent.append(node);return node;
  }
  function button(label,fn,cls='',parent=modal){
    const b=el('button',cls,label,parent);b.type='button';b.onclick=fn;return b;
  }
  function notice(code){
    const note=modal.querySelector('.ms-note')||el('p','ms-note');
    note.setAttribute('role','alert');note.textContent=message(code);
  }
  function close(){
    if(waiting&&step!=='device')return;
    generation++;clearInterval(timer);waiting=false;
    void api.cancelMicrosoft();modal.close();modal.replaceChildren();
  }
  modal.oncancel=e=>{e.preventDefault();close()};
  function header(title,desc){
    clearInterval(timer);modal.replaceChildren();
    const brand=el('div','ms-brand');el('i','ms-mark','',brand);el('span','','Microsoft',brand);
    const x=button('×',close,'ms-close');x.setAttribute('aria-label',t('Закрыть','Close'));
    el('h2','',title).id='ms-title';
    if(desc)el('p','ms-desc',desc);
  }
  function head(parent,slot,selected=false){
    const canvas=el('canvas','ms-avatar','',parent);
    canvas.width=canvas.height=80;canvas.setAttribute('aria-hidden','true');
    const draw=look=>{
      const ctx=canvas.getContext('2d');
      ctx.clearRect(0,0,80,80);Character.avatar(ctx,look,0,0,80);
    };
    const active=selected&&(state.localLook||state.profiles?.[0]);
    draw(active||{look:0});
    if(active&&(state.localLook||active.skin))return;
    api.skin(slot).then(Character.decodeSkin).then(skin=>{
      if(skin&&canvas.isConnected)draw({skin});
    }).catch(()=>{ /* Keep the fallback face while offline. */ });
  }
  function profile(label,name,selected,action){
    const b=button('',action,'ms-profile'+(selected?' current':''));
    head(b,label==='Microsoft'?'microsoft':'reback',selected);
    const box=el('span','','',b);
    el('small','',label,box);el('strong','',name,box);
    el('span','ms-tick',selected?'✓':'›',b);b.setAttribute('aria-pressed',String(selected));
  }
  function menu(code){
    step='menu';
    const u=state.account,mc=u?.minecraft;
    header(u?t('Игровые профили','Game profiles'):t('Выбери аккаунт','Choose an account'),
      u?t('Баланс, покупки и настройки остаются на аккаунте Reback.','Your balance, purchases and settings stay with your Reback account.'):null);
    if(u){
      profile('Reback',u.name,!state.licensed,()=>run({action:'select',licensed:false}));
      if(mc&&state.minecraftLogin){
        profile('Microsoft',mc.name,state.licensed,()=>state.connected?run({action:'select',licensed:true}):device());
        button(t('Войти в Microsoft заново','Sign in to Microsoft again'),device,'ms-alt');
        if(mc.canUnlink)button(t('Отвязать Microsoft','Unlink Microsoft'),()=>form('unlink',mc.name),'ms-danger');
      }else if(state.minecraftLogin)button(t('Привязать Microsoft','Link Microsoft'),device,'ms-main');
    }else if(state.minecraftLogin)button(t('Войти через Microsoft','Sign in with Microsoft'),device,'ms-main');
    if(state.saved.length){
      el('small','ms-label',t('Сохранённые аккаунты','Saved accounts'));
      for(const row of state.saved){
        const line=el('div','ms-row');
        const saved=button('',()=>run({action:'switch',id:row.id}),'ms-switch',line);
        head(saved,row.id);el('span','',row.nickname,saved);
        button(t('Забыть','Forget'),()=>run({action:'forget',id:row.id}),'ms-forget',line);
      }
    }
    if(u&&state.remember)button(t('Добавить аккаунт Reback','Add Reback account'),()=>run({action:'add'}),'ms-alt');
    if(code)notice(code);
  }
  function device(){
    if(waiting)return;
    step='device';
    header(t('Вход через Microsoft','Sign in with Microsoft'),t('Запрашиваем код на сайте Microsoft…','Requesting a code from Microsoft…'));
    el('div','ms-wait');button(t('Отмена','Cancel'),close,'ms-alt');
    void run({action:'device',keep:state.remember});
  }
  api.onMicrosoft(({code,seconds})=>{
    if(!modal.open||step!=='device'||!waiting)return;
    header(t('Подтверди вход','Confirm sign-in'),t('Открой сайт Microsoft и введи код. Никому его не отправляй.','Enter this code on the Microsoft website. Never share it.'));
    el('div','ms-code',code);
    const clock=el('p','ms-clock'),until=Date.now()+seconds*1000;
    function tick(){
      const n=Math.max(0,Math.ceil((until-Date.now())/1000));
      clock.textContent=t('Код действует ещё ','Code expires in ')+Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
    }
    tick();timer=setInterval(tick,1000);
    window.addEventListener('focus',tick,{once:true});
    button(t('Открыть Microsoft ↗','Open Microsoft ↗'),()=>api.microsoftBrowser().catch(()=>notice('offline')),'ms-main');
    el('p','ms-desc',t('www.microsoft.com/link · После входа вернись сюда.','www.microsoft.com/link · Return here after signing in.'));
    button(t('Отменить','Cancel'),close,'ms-alt');
  });
  function form(action,name){
    step=action;
    const signup=action==='signup',unlink=action==='unlink',existing=action==='existing';
    const title=unlink?t('Отвязать Microsoft?','Unlink Microsoft?'):signup?t('Новый аккаунт Reback','New Reback account'):t('Привязать Microsoft','Link Microsoft');
    header(title,unlink?t('Профиль '+name+' будет отвязан. На других устройствах придётся войти в Reback заново.',
      name+' will be unlinked. Other devices will be signed out of Reback.'):
      t('Профиль Microsoft · ','Microsoft profile · ')+name+(state.account?'  →  '+state.account.name:''));
    const f=el('form');f.autocomplete='off';
    function input(label,type,length){
      const l=el('label','',label,f),field=el('input','','',l);field.type=type;
      field.required=true;field.maxLength=length;field.autocomplete='off';field.spellcheck=false;return field;
    }
    const nick=(signup||existing)&&input(t('Ник Reback','Reback name'),'text',16);
    const password=input(signup?t('Придумай пароль Reback · от 8 символов','New Reback password · 8 characters or more'):t('Пароль Reback','Reback password'),'password',256);
    const confirm=signup&&input(t('Повтори пароль Reback','Repeat Reback password'),'password',256);
    const submit=button(unlink?t('Подтвердить отвязку','Confirm unlink'):signup?t('Создать и привязать','Create and link'):t('Подтвердить привязку','Confirm link'),null,'ms-main',f);
    submit.type='submit';f.noValidate=true;
    f.onsubmit=e=>{
      e.preventDefault();
      if(waiting)return;
      if(confirm&&confirm.value!==password.value){
        const note=f.querySelector('.ms-note')||el('p','ms-note','',f);note.textContent=t('Пароли не совпадают.','Passwords do not match.');return;
      }
      f.querySelector('.ms-note')?.remove();
      const data={action,nickname:nick?nick.value.trim():undefined,password:password.value};
      password.value='';if(confirm)confirm.value='';
      void run(data);
    };
    (nick||password).focus();
  }
  async function run(data){
    if(waiting)return;
    const id=generation;
    waiting=true;
    modal.setAttribute('aria-busy','true');
    const lock=step!=='device';
    if(lock)modal.querySelectorAll('button,input').forEach(e=>e.disabled=true);
    let result;
    try{result=await api.minecraft(data)}catch{result={error:'offline'}}
    if(id!==generation)return;
    waiting=false;modal.removeAttribute('aria-busy');
    if(lock)modal.querySelectorAll('button,input').forEach(e=>e.disabled=false);
    if(result.error){
      if(step==='device'||result.error==='mc_expired'||result.error==='mc_conflict')menu(result.error);
      else notice(result.error);
      return;
    }
    if(result.step==='choose'){
      step='choose';
      header(t('Лицензия подтверждена','License verified'),t('К какому аккаунту Reback привязать ','Which Reback account should be linked to ')+result.name+'?');
      button(t('У меня есть аккаунт Reback','I have a Reback account'),()=>form('existing',result.name),'ms-main');
      button(t('Создать новый аккаунт','Create a new account'),()=>form('signup',result.name),'ms-alt');
      return;
    }
    if(result.step==='link')return form('link',result.name);
    close();await done(result);
  }
  return {open(s,direct,callback,code){
    state=s;done=callback;generation++;waiting=false;
    modal.removeAttribute('aria-busy');modal.showModal();
    if(direct)device();else menu(code);
  }};
})();
