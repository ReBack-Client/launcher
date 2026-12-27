'use strict';
const Advent=(()=>{
  const dialog=document.getElementById('advent');
  const t=(ru,en)=>Lang.current==='en'?en:ru;
  const el=(tag,cls,label)=>{
    const node=document.createElement(tag);node.className=cls;
    if(label!=null)node.textContent=label;
    return node;
  };
  function button(label,fn,cls='primary'){
    const node=el('button',cls,label);node.onclick=fn;return node;
  }
  const api=d=>window.reback.shop(d).catch(()=>({error:'offline'}));
  let serial=0,timer;
  function update(s,schedule,data){
    clearTimeout(timer);
    if(data?.active&&Array.isArray(data.days)){
      s.advent={taken:data.claims.some(c=>c.day===data.today),bonus:!!data.bonus&&data.extraPending};
      timer=setTimeout(()=>watch(s,schedule),Math.max(1000,data.remaining+500));
    }else if(data?.active===false)s.advent=null;
    else timer=setTimeout(()=>watch(s,schedule),180000);
    schedule();
  }
  async function watch(s,schedule){
    const id=++serial;
    clearTimeout(timer);
    if(!s.account){s.advent=null;return}
    if(!s.calendarOwner||s.calendarOwner!==s.account.name)s.advent=null;
    s.calendarOwner=s.account.name;
    const data=await api({action:'advent'});
    if(id===serial)update(s,schedule,data);
  }
  function open(s,logo,schedule,locker,top){
    if(dialog.open||!s.account)return;
    let data,fit,busy=false,closed=false,rollover;
    const title=el('h2','');title.id='advent-title';
    const hint=el('p','hint');
    const body=el('div','days'),foot=el('footer','');
    const status=el('span','message');status.setAttribute('role','status');
    const close=()=>{
      if(closed)return;
      closed=true;clearTimeout(rollover);fit?.close();dialog.close();dialog.replaceChildren();schedule();
    };
    const exit=button('',close,'exit');exit.ariaLabel=t('Закрыть','Close');
    dialog.oncancel=e=>{e.preventDefault();close()};
    const heading=el('div','gift-heading');dialog.replaceChildren(exit,title,hint,body,foot,heading);
    dialog.showModal();dialog.append(top(dialog,close));
    const reset=(heading,sub,cls)=>{
      fit?.close();fit=null;
      title.textContent=heading;hint.textContent=sub;
      body.className=cls;body.replaceChildren();body.scrollTop=0;
      status.textContent='';foot.replaceChildren(status);
    };
    async function load(){
      reset(t('Адвент-календарь','Advent calendar'),t('Проверяем подарки…','Checking gifts…'),'days');
      const result=await api({action:'advent',preview:true});
      if(closed)return;
      if(result?.active==null){
        hint.textContent=t('Не удалось загрузить подарки','Could not load gifts');
        foot.append(button(t('Повторить','Try again'),load));return;
      }
      update(s,schedule,result);
      if(!result.active){hint.textContent=t('Календарь завершён','The event has ended');return}
      data=result;calendar();
      rollover=setTimeout(()=>{if(!closed&&!busy)load()},Math.max(1000,data.remaining+600));
    }
    function calendar(){
      reset(t('Адвент-календарь','Advent calendar'),
        t('26 декабря — 3 января  ·  Новый подарок в 00:00 МСК','Dec 26 – Jan 3  ·  New gift at 00:00 Moscow time'),'days');
      heading.textContent=t('Подарки','Gifts')+'  ·  '+(data.dailyClaims||data.claims).length+' / '+data.days.length;
      const claims=new Map(data.claims.map(c=>[c.day,c]));
      const today=data.days.find(d=>d.day===data.today);
      const claim=claims.get(today.day);
      const choose=!today.coins;
      if(!claim)hint.textContent=choose?t('Сегодня можно выбрать один предмет из магазина в подарок.','Choose one item from the store as your gift today.'):t('Сегодня твой подарок — ','Today’s gift is ')+today.coins+' RC';
      if(data.bonus){
        title.textContent=t('Ещё один подарок','An extra gift');
        hint.textContent=claim?t('Готово! Предмет уже в гардеробе.','Your new item is in your wardrobe.'):
          t('Выбери ещё один предмет бесплатно. Награда дня сохранена.','Pick another item for free. Your daily reward is safe.');
      }else if(data.extraPending&&!claim){
        hint.textContent=t('Забери подарок дня, затем выбери ещё один предмет бесплатно.','Claim your daily gift, then choose another item for free.');
      }
      const action=choose?picker:()=>take(null);
      for(const row of data.days){
        const got=claims.has(row.day),now=row.day===today.day,miss=row.day<today.day&&!got;
        const clickable=now&&!got&&(!choose||data.items.length);
        const cell=clickable?button('',action,'day'):el('div','day');
        if(now)cell.classList.add('today');
        if(got||miss)cell.classList.add('past');
        const date=new Intl.DateTimeFormat(t('ru','en'),{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(row.day));
        const hidden=row.day>data.today;
        const mark=got?t('Получено','Claimed'):miss?t('Пропущено','Missed'):now?(data.bonus?t('Бонус','Bonus'):t('Сегодня','Today')):'';
        const top=el('div','date-line');
        top.append(el('small','',date),el('span',hidden?'lock':'flag',mark));
        cell.append(top);
        const frame=el('div','art');
        cell.append(frame);
        if(hidden){
          cell.dataset.soon=t('Скоро','Soon');cell.classList.add('locked');
          const box=el('i','gift');
          box.append(el('b',''),el('span','mystery','?'));
          frame.append(box);
          cell.ariaLabel=date+t(', подарок скрыт',', mystery gift');
          body.append(cell);
          continue;
        }
        const art=el('i',row.coins?'coin':'gift',row.coins?'RC':'');
        if(!row.coins)art.append(el('b',''));
        frame.append(art);
        const desc=row.coins?'+'+row.coins+' RC':t('Косметика','Cosmetic');
        cell.append(el('strong','',desc));
        body.append(cell);
      }
      status.textContent=claim?(claim.item?t('Предмет в гардеробе','Item in your wardrobe'):t('Получено','Claimed')+' · '+data.coins+' RC'):
        t('Подарок доступен только в свой день','Claim each gift on its day');
      if(data.bonus&&!claim)status.textContent=t('Дополнительный выбор','Bonus choice');
      if(claim&&claim.item)foot.append(button(t('В гардероб','Wardrobe'),()=>{close();locker()}));
      else if(claim)foot.append(button(t('Готово','Done'),close));
      else if(choose&&!data.items.length){
        status.textContent=t('Все доступные предметы уже в гардеробе или в заказе','All available items are owned or on order');
        foot.append(button(t('В гардероб','Wardrobe'),()=>{close();locker()}));
      }
      else foot.append(button(choose?t('Выбрать предмет','Choose item'):t('Забрать','Claim')+' '+today.coins+' RC',action));
    }
    function picker(){
      reset(t('Выбери подарок','Choose a gift'),
        t('Один предмет навсегда. После получения выбор изменить нельзя.','Pick one permanent item. Claims are final.'),'items');
      const items=new Map(data.items.map(i=>[i.id,i]));
      fit=Fitting.create({profile:s.profiles[0],items,logo,shapes:data.shapes,preview:[],saved:[],
        defaultRow:i=>[i.id,...i.colors,...['speed','size','intensity','radius','density'].map(k=>data.parameters[k][3]),0,2,1]
      },el('canvas',''));
      let selected;
      const confirm=button(t('Забрать','Claim'),()=>take(selected));
      confirm.disabled=true;
      foot.prepend(button(t('Назад','Back'),calendar,'back'));
      foot.append(confirm);
      for(const item of data.items){
        const thumb=el('canvas','');thumb.width=thumb.height=240;thumb.dataset.thumb=item.id;
        const card=button('',()=>{
          body.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
          card.setAttribute('aria-pressed','true');selected=item.id;
          status.textContent=item.name;confirm.disabled=false;
        },'item');
        card.setAttribute('aria-pressed','false');
        card.append(thumb,el('strong','',item.name));body.append(card);fit.observe(thumb);
      }
    }
    async function take(item){
      if(busy||closed)return;
      busy=true;body.inert=foot.inert=true;
      status.textContent=t('Получаем подарок…','Claiming gift…');
      const id=++serial;
      const result=await api({action:'advent-claim',day:data.today,item});
      busy=false;body.inert=foot.inert=false;
      if(id!==serial)return;
      if(result?.active){
        data=result;update(s,schedule,data);
        if(!closed&&data.extraPending&&!data.bonus){
          clearTimeout(rollover);
          await load();
          return;
        }
        if(!closed)calendar();
      }else if(closed)watch(s,schedule);
      else{
        await load();
        if(!closed&&!s.advent?.taken)status.textContent=t('Проверь доступность подарка','Check gift availability');
      }
    }
    load();
  }
  return {watch,open};
})();
