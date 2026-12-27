'use strict';
const SupportLog=(()=>{
  const $=id=>document.getElementById(id);
  const dialog=$('support-log'),view=$('log-text'),save=$('log-save'),copy=$('log-copy'),close=$('log-close');
  const message=$('log-status');
  const probe=$('log-probe');
  const labels={
    title:['Логи для поддержки','Support logs'],
    hint:['Проверь отчёт перед отправкой. В нём есть версии, время запуска и ошибки. Лаунчер сам его не отправляет.',
      'Review the report before sharing. It includes versions, launch times and errors. The launcher never sends it automatically.'],
    save:['Сохранить .txt','Save .txt'],copy:['Скопировать','Copy'],close:['Закрыть','Close'],
    probe:['Проверить связь','Test connection'],checking:['Проверяем основной и резервный серверы…','Checking both routes…'],
    primary:['Основной','Primary'],reserve:['Резерв','Backup'],unit:['мс','ms'],down:['нет ответа','unavailable'],
    cooldown:['Повтори проверку через несколько секунд.','Try again in a few seconds.'],
    loading:['Собираем логи…','Preparing logs…'],
    idle:['Без паролей, ключей входа, ника и чата.','Excludes passwords, sign-in keys, nickname and chat.'],
    failed:['Не удалось сохранить логи. Попробуй ещё раз.','Could not save logs. Try again.'],
    unavailable:['Не удалось открыть журнал. Попробуй ещё раз.','Could not open logs. Try again.'],
    exists:['Такой файл уже есть. Выбери другое имя.','That file already exists. Choose another name.'],
    extension:['Сохрани файл с расширением .txt.','Save the file with the .txt extension.'],
    copied:['Логи скопированы. Вставь их в сообщение поддержке.','Logs copied. Paste them into a message to support.'],
    saved:['Файл сохранён. Теперь его можно отправить поддержке.','File saved. You can now share it with support.'],
    busy:['Подожди, пока завершится сохранение.','Wait for the current save to finish.']
  };
  const t=k=>labels[k][document.documentElement.lang==='en'?1:0];
  const status=key=>{
    message.textContent=t(key);
    message.dataset.kind=['saved','copied'].includes(key)?'success':['idle','loading','checking','cooldown'].includes(key)?'info':'error';
  };
  function display(text){
    view.textContent=text;view.scrollTop=0;
    const bytes=new TextEncoder().encode(text).length+3;
    $('log-size').textContent=(bytes/1024).toFixed(1)+(document.documentElement.lang==='en'?' KB':' КБ');
  }
  let busy=false;
  async function open(){
    if(dialog.open||busy||$('shop')?.open)return;
    $('log-title').textContent=t('title');
    const en=document.documentElement.lang==='en';
    $('extended-reports').textContent=en?'Also share game modes and public server domains':'Также передавать режимы игры и домены публичных серверов';
    $('log-hint').textContent=$('extended-reports').hidden?t('hint'):en?
      'Only you can send this TXT file. During beta, error codes and versions are sent automatically. The ReBack owner can see these reports with your nickname for up to 7 days.':
      'TXT отправляешь только ты. В бете коды сбоев и версии отправляются автоматически. Владелец ReBack видит отчёты вместе с ником до 7 дней.';
    close.setAttribute('aria-label',t('close'));
    save.querySelector('span').textContent=t('save');
    copy.querySelector('span').textContent=t('copy');
    probe.querySelector('span').textContent=t('probe');
    view.textContent=$('log-size').textContent='';
    probe.disabled=save.disabled=copy.disabled=true;
    status('loading');dialog.showModal();
    try{
      const data=await window.reback.supportLog('preview');
      if(!dialog.open)return;
      if(!data?.text){status('unavailable');return}
      display(data.text);
      probe.disabled=save.disabled=copy.disabled=false;
      status('idle');
    }catch{status('unavailable')}
  }
  async function exportLog(action){
    if(busy||!dialog.open)return;
    busy=probe.disabled=close.disabled=copy.disabled=save.disabled=true;
    try{
      if(action==='probe')status('checking');
      const result=await window.reback.supportLog(action);
      if(result?.results){
        display(result.text);
        message.textContent=result.results.map(v=>t(v.route)+' · '+(v.ok?v.ms+' '+t('unit'):t('down'))).join('     /     ');
        message.dataset.kind=result.results.every(v=>v.ok)?'success':'error';
        return;
      }
      status(result==='cancelled'?'idle':Object.hasOwn(labels,result)?result:'failed');
    }catch{status('failed')}
    finally{busy=probe.disabled=close.disabled=copy.disabled=save.disabled=false}
  }
  copy.onclick=()=>exportLog('copy');
  probe.onclick=()=>exportLog('probe');
  save.onclick=()=>exportLog('save');
  close.onclick=()=>dialog.close();
  dialog.oncancel=e=>{if(busy)e.preventDefault()};
  dialog.onclose=()=>{
    view.textContent='';
    window.reback.supportLog('close').catch(()=>{});
  };
  $('warning-log').onclick=open;
  $('boot-log').onclick=open;
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey&&e.shiftKey&&e.code==='KeyL'){
      e.preventDefault();e.stopPropagation();void open();
    }
    if(dialog.open)e.stopPropagation();
  },true);
  return {open};
})();
