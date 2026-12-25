'use strict';
const Boot=(()=>{
  const $=id=>document.getElementById(id);
  const el=$('boot'),step=$('boot-step'),note=$('boot-note'),meter=$('boot-meter'),track=$('boot-track');
  const retry=$('boot-retry'),bar=track.firstElementChild;
  const labels={
    opening:['Запускаем лаунчер…','Starting launcher…'],
    updates:['Проверяем обновления…','Checking for updates…'],
    mirror:['Подключаемся к резервному серверу…','Connecting to backup server…'],
    files:['Проверяем файлы игры…','Checking game files…'],
    launcher:['Загружаем лаунчер','Downloading launcher'],
    client:['Загружаем клиент','Downloading client'],
    verify:['Проверяем загрузку…','Verifying download…'],
    install:['Устанавливаем обновление…','Installing update…'],
    restart:['Перезапускаем лаунчер…','Restarting launcher…'],
    account:['Проверяем вход…','Checking sign-in…'],
    config:['Загружаем новости и настройки…','Loading news and settings…'],
    profile:['Загружаем профиль…','Loading profile…'],
    interface:['Готовим интерфейс…','Preparing the interface…'],
    slow:['Это занимает больше времени, чем обычно. Можно свернуть окно.','This is taking longer than usual. You can minimize this window.'],
    network:['Ждём ответ сервера. Проверь подключение к интернету.','Waiting for the server. Check your internet connection.'],
    error:['Не удалось запустить лаунчер','Could not start the launcher'],
    help:['Повтори попытку. Если ошибка останется, обратись в поддержку на reback.pro.','Try again. If the problem persists, contact support at reback.pro.'],
    again:['Повторить','Try again'],
    min:['Свернуть','Minimize'],
    close:['Закрыть','Close']
  };
  let index=0,stage='opening',last=performance.now(),percent=null,finished=false,failed=false;
  const t=key=>labels[key][index];
  $('boot-min').onclick=()=>window.reback.window('min');
  $('boot-close').onclick=()=>window.reback.window('close');
  retry.onclick=()=>window.reback.window('retry-startup');
  function tick(){
    if(failed||finished)return;
    const seconds=Math.floor((performance.now()-last)/1000);
    if(percent===null)meter.textContent=seconds>=2?Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):'';
    if(seconds>=7)note.textContent=t(['account','config','updates','mirror','launcher','client'].includes(stage)?'network':'slow');
    if(seconds>=25&&!['restart','install'].includes(stage))retry.hidden=false;
  }
  const timer=setInterval(tick,500);
  function show(next,value=null,lang){
    if(failed||finished||!Object.hasOwn(labels,next))return;
    if(lang){
      index=lang==='en'?1:0;
      document.documentElement.lang=['ru','en'][index];
      $('boot-min').setAttribute('aria-label',t('min'));$('boot-close').setAttribute('aria-label',t('close'));
      retry.textContent=t('again');
    }
    if(next!==stage||value!==percent){
      last=performance.now();note.textContent='';meter.textContent='';retry.hidden=true;
    }
    stage=next;percent=value;
    if(step.textContent!==t(stage))step.textContent=t(stage);
    if(value===null){
      track.removeAttribute('aria-valuenow');bar.style.removeProperty('transform');
    }else{
      const n=Math.max(0,Math.min(100,value));
      meter.textContent=n+'%';track.setAttribute('aria-valuenow',String(n));
      bar.style.transform='scaleX('+n/100+')';
    }
  }
  function fail(){
    if(finished||failed)return;
    failed=true;clearInterval(timer);
    window.reback.supportLog('boot-failed').catch(()=>{});
    step.textContent=t('error');note.textContent=t('help');meter.textContent='';track.hidden=true;
    retry.hidden=false;retry.focus();
  }
  function finish(){
    if(failed||finished)return;
    finished=true;clearInterval(timer);el.hidden=true;$('app').inert=false;
    window.removeEventListener('error',fail);
  }
  window.addEventListener('error',fail);
  return {show,finish,fail,get visible(){return !finished}};
})();
