'use strict';
const Wardrobe=(()=>{
  const icons={
    coin:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6l4 6-4 6-4-6z',
    close:'M6 6l12 12M6 18L18 6',heart:'M20 5a5 5 0 0 0-7 0l-1 1-1-1a5 5 0 0 0-7 8l8 8 8-8a5 5 0 0 0 0-8Z',
    adjust:'M3 7h3m6 0h9M3 17h9m6 0h3M12 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0M18 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
    turn:'M3 11a9 9 0 1 1 2.4 7M3 5v6h6',upload:'M12 16V3m-5 5 5-5 5 5M3 15v5h18v-5',
    check:'M4 13l5 5L20 6',back:'M20 12H4m7-7-7 7 7 7',gift:'M3 8h18v4H3zM5 12v9h14v-9M12 21V8C2 8 5-2 10 4l2 4 2-4c5-6 8 4-2 4Z',
    pose:'M9 5a3 3 0 1 0 6 0 3 3 0 1 0-6 0M3 9l9 2 9-2m-9 2v4m-5 7 5-7 5 7',
    compare:'M12 3v18M9 5H4v14h5m6-14h5v14h-5'
  };
  const make=(tag,cls='',text='')=>{
    const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;
  };
  function icon(key){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',icons[key]);svg.append(p);return svg;
  }
  function button(label,fn,cls='',symbol){
    const b=make('button',cls,label);b.type='button';b.onclick=fn;
    if(symbol)b.prepend(icon(symbol));
    return b;
  }
  function tool(label,fn,symbol,cls=''){
    const b=button('',fn,'tool '+cls,symbol);b.title=label;b.setAttribute('aria-label',label);return b;
  }
  function select(options,name,fn,value){
    const e=make('select');e.setAttribute('aria-label',name);
    for(const [v,label] of Object.entries(options))e.add(new Option(label,v));
    if(value!=null)e.value=value;
    e.onchange=()=>fn(e.value);return e;
  }
  const group=i=>['cape','wings','back'].includes(i.slot)?'back':i.slot;
  const mine='local.cape';
  const imported={id:mine,name:'Custom',slot:'cape',price:0,colors:['#FFFFFF','#FFFFFF'],access:'free',release:3,rank:0};
  const api=async d=>{try{return await window.reback.shop(d)}catch{return {error:'offline'}}};
  async function open({page,profile,logo,lang,onClose}){
    const dialog=document.getElementById('shop');
    if(dialog.open)return;
    const t=str=>{const [ru,en]=str.split('|');return lang==='en'&&en?en:ru};
    const free=t('Бесплатно|Free'),owned=t('Куплено|Owned'),wear=t('Надеть|Equip');
    const labels={
      cape:'Плащи|Capes',wings:'Крылья|Wings',head:'Головные уборы|Hats',face:'Маски|Masks',
      pet:'Питомцы|Pets',companion:'Спутники|Companions',orbit:'Орбиты|Orbits',aura:'Ауры|Auras',
      trail:'Следы|Trails',particles:'Частицы|Particles',kill:'Эффекты убийства|Kill effects',
      celebration:'Эффекты победы|Victory effects',emote:'Эмоции|Emotes',shield:'Щиты|Shields',
      back:'Рюкзаки|Backpacks',accessory:'Аксессуары|Accessories',set:'Наборы|Bundles'
    };
    let fit,closed=false,busy=false,closing=false,timer,selected,upload;
    let polling,refreshPane,reading=false,epoch=0;
    function close(){
      if(closed)return;
      if(busy){closing=true;return}
      clearInterval(polling);window.removeEventListener('focus',refresh);
      closed=true;clearTimeout(timer);fit?.close();dialog.close();dialog.replaceChildren();dialog.oncancel=null;onClose();
    }
    dialog.oncancel=e=>{e.preventDefault();close()};
    dialog.replaceChildren(make('p','loading',t('Открываем гардероб…|Loading wardrobe…')));
    dialog.showModal();
    const data=await api({action:'open'});
    if(closed)return;
    if(!data?.catalog){dialog.replaceChildren(button(t('Закрыть|Close'),close));return}
    const {catalog,shapes,prefs}=data;
    const items=new Map(catalog.items.map(i=>[i.id,i]));
    const bundles=catalog.bundles.map(b=>({...b,slot:'set',access:'paid',release:2,rank:0}));
    const s={items,shapes,profile,logo,compare:false,still:prefs.still,saved:data.active.filter(r=>items.has(r[0])),preview:[],
      defaultRow:i=>[i.id,...i.colors,...['speed','size','intensity','radius','density'].map(k=>catalog.parameters[k][3]),0,2,1]};
    const locker=t('Гардероб|Wardrobe'),store=t('Магазин|Store');
    const available=i=>i.slot==='set'?i.items.every(k=>available(items.get(k))):i.slot==='cape'||data.owned.includes(i.id);
    const favorite=i=>i.id===mine?prefs.favoriteCustom:data.favorites.includes(i.id);
    const equipped=i=>i.slot==='set'?i.items.every(k=>equipped(items.get(k))):s.saved.some(r=>r[0]===i.id);
    const price=i=>i.items?Math.round(i.items.reduce((sum,k)=>sum+(available(items.get(k))?0:price(items.get(k))),0)*(100-i.discount)/100):
      Math.round(i.price*(100-(i.discount||0))/100);
    const cost=i=>i.slot==='cape'?free:available(i)?owned:price(i)+' RC';
    const bar=make('div','shop-head'),brand=make('img'),tabs=make('div','tabs'),left=make('div','browse'),aside=make('div','detail'),
      scene=make('div','scene'),canvas=make('canvas','doll'),dock=make('div','dock'),notice=make('div','notice');
    notice.setAttribute('role','status');
    function toast(msg){
      if(closed)return;
      clearTimeout(timer);notice.textContent=msg;timer=setTimeout(()=>notice.textContent='',3600);
    }
    const fail=err=>toast(t(({unauthorized:'Войди в аккаунт для сохранения|Sign in to save',
      invalid_recipient:'Проверь ник получателя|Check recipient',
      invalid_promo:'Промокод недействителен|Invalid code',
      unavailable_item:'Уже есть в коллекции|Already owned',
      balance:'Недостаточно RC|Not enough RC',
      rate_limit:'Слишком много запросов. Попробуй позже|Too many requests. Try later',
      duplicate:'Проверь историю операций|Check your transactions',
      payments_disabled:'Оплата временно недоступна|Payments temporarily unavailable',
      stale:'Профиль обновлён. Открой гардероб заново|Reopen the wardrobe to refresh'})[err]||
      'Не удалось сохранить. Проверь подключение|Could not save. Check connection'));
    async function save(rows=s.saved,favorites=data.favorites,published=data.published,applyCustom=false,removeCape=prefs.noCape){
      if(busy)return false;
      if(data.guest){fail('unauthorized');return false}
      busy=true;epoch++;
      const result=await api({action:'save',revision:data.revision,active:rows,published,favorites,noCape:!!removeCape,...(applyCustom?upload:null)});
      busy=false;
      if(closing){close();return false}
      if(result.error){fail(result.error);return false}
      Object.assign(data,result,{prefs});Object.assign(prefs,result.prefs);paintBalance();
      s.saved=structuredClone(rows);if(applyCustom)upload=null;
      return true;
    }
    async function pref(key,on){
      const res=await api({action:'settings',[key]:on});
      if(!res?.ok){fail(res?.error);return false}
      prefs[key]=on;s.still=prefs.still;return true;
    }
    brand.src='rb.webp';brand.alt='Reback';
    const shopTab=button(store,()=>switchPage('store')),wardTab=button(locker,()=>switchPage('locker'));
    const wearingTab=button(t('На мне|Wearing'),()=>switchPage('wearing'),'wearing');
    tabs.append(shopTab,wearingTab,wardTab);
    const settings=t('Видимость|Visibility');
    const walletTitle=t('Баланс|Balance'),balance=button('',()=>wallet(),'balance');
    balance.title=walletTitle;
    function paintBalance(){
      const value=Number.isSafeInteger(data.coins)?data.coins:'—';
      balance.replaceChildren(icon('coin'),value+' RC',make('span','','+'));
      balance.setAttribute('aria-label',walletTitle+' · '+value+' RC');
    }
    paintBalance();
    bar.append(brand,tabs);
    if(!data.guest)bar.append(balance);
    bar.append(button(settings,visibility,'visibility','adjust'),tool(t('Закрыть|Close'),close,'close','exit'));
    const search=make('input'),searchBox=make('label','find'),filters=make('div','filters'),grid=make('div','cards');
    search.type='search';search.placeholder=t('Поиск по названию|Search by name');search.oninput=filter;
    searchBox.append(icon('search'),search);
    const groups=[['cape'],['wings'],['head','face','back','shield','accessory'],['companion','pet','orbit'],['aura','trail','particles','kill','celebration'],['emote'],['set']];
    const sections=make('nav','shop-sections'),sub=make('nav','shop-shelves');
    sections.setAttribute('aria-label',t('Категории|Categories'));
    sub.setAttribute('aria-label',t('Подкатегории|Subcategories'));
    const titles={companion:'Питомцы|Pets',head:'Стиль|Style',aura:'Эффекты|Effects'};
    const shortNames={companion:'Летающие|Flying',pet:'Наземные|Ground',orbit:'Сферы|Orbits',head:'На голову|Hats',kill:'Убийства|Kills',celebration:'Победы|Wins'};
    const initial=()=>page==='locker'?items.get(s.saved[0]?.[0])?.slot||'cape':'cape';
    let category=initial();
    function pick(slot){
      category=slot;search.value='';ownership.value='all';filter();
    }
    const groupButtons=groups.map(keys=>{
      const k=keys[0];
      const b=button(t(titles[k]||labels[k]),()=>pick(keys.includes(category)?category:k));
      b.dataset.section=k;return b;
    });
    sections.append(...groupButtons);
    function navigation(){
      const active=groups.findIndex(keys=>keys.includes(category)),query=!!search.value.trim();
      groupButtons.forEach((b,j)=>b.setAttribute('aria-pressed',String(!query&&j===active)));
      const keys=groups[active]||[];
      sub.hidden=query||keys.length<2;
      if(sub.hidden)return;
      if(sub.dataset.section!==keys[0]){
        sub.dataset.section=keys[0];
        sub.replaceChildren(...keys.map(k=>{
          const b=button(t(shortNames[k]||labels[k]),()=>pick(k));
          b.dataset.shelf=k;return b;
        }));
      }
      for(const b of sub.children)b.setAttribute('aria-pressed',String(b.dataset.shelf===category));
    }
    const sort=select({popular:t('Популярные|Popular'),new:t('Новинки|Newest'),low:t('Дешевле|Price ↑'),high:t('Дороже|Price ↓')},t('Сортировка|Sort'),filter);
    const ownership=select({all:t('Все предметы|All items'),free,paid:t('Платные|Paid'),owned:t('Доступные|Unlocked'),equipped:t('Надеты|Equipped'),fav:t('Избранное|Favorites')},t('Фильтр|Filter'),filter);
    const file=make('input');file.type='file';file.hidden=true;file.accept='image/png,image/gif';file.onchange=importCape;
    const add=button(t('Свой плащ|Import cape'),()=>file.click(),'import','upload');
    filters.append(searchBox,sort,ownership);bar.insertBefore(add,bar.querySelector(".visibility"));left.append(sections,sub,filters,grid,file);
    const cmp=tool(t('Сравнить с текущим|Compare to saved'),()=>{
      s.compare=!s.compare;cmp.classList.toggle('picked',s.compare);
    },'compare');
    dock.append(button(t('Спереди|Front'),()=>fit.turn(0)),button(t('Сзади|Back'),()=>fit.turn(1)),
      tool(t('Вращение|Rotate'),()=>fit.turn(2),'turn'),tool(t('Поза|Pose'),()=>fit.pose(),'pose'),cmp);
    scene.append(canvas,dock,notice);dialog.replaceChildren(bar,left,scene,aside);
    fit=Fitting.create(s,canvas);
    if(prefs.durations){
      const frames=await api({action:'custom'});
      if(closed)return;
      if(frames?.length===prefs.durations.length*10240){
        items.set(mine,imported);fit.setCustom({frames,durations:prefs.durations});
        if(prefs.custom)s.saved=[...s.saved.filter(r=>group(items.get(r[0]))!=='back'),prefs.custom];
      }
    }
    async function importCape(){
      const f=file.files[0];file.value='';if(!f||busy)return;
      try{
        const decoded=await Fitting.decode(f);if(closed)return;
        upload=decoded;items.set(mine,imported);fit.resetCustom();fit.setCustom(upload);
        if(page==='wearing')page='locker';
        search.value='';category='cape';ownership.value='all';browse();choose(imported);
      }catch{toast(t('PNG или GIF до 4 МБ, пропорции 10×16 или 2×1|PNG or GIF up to 4 MB, 10:16 or 2:1'))}
    }
    function switchPage(dest){
      if(busy)return;
      refreshPane=null;balance.classList.remove('picked');
      page=dest;pick(initial());
    }
    function filter(){
      grid.scrollTop=0;const list=browse();
      if(list.length)choose(list.find(i=>selected?.id===i.id)||list.find(i=>page==='locker'&&equipped(i))||list[0]);
      else {selected=null;s.preview=structuredClone(s.saved);aside.replaceChildren();dock.querySelector('.try')?.remove()}
    }
    function browse(){
      const wearing=page==='wearing';
      left.classList.toggle('outfit',wearing);
      wearingTab.classList.toggle('picked',wearing);
      navigation();
      shopTab.classList.toggle('picked',page==='store');wardTab.classList.toggle('picked',page==='locker');
      const list=[...items.values(),...bundles].filter(i=>wearing?!i.items&&equipped(i):(page==='store'||available(i))&&
        (!!search.value.trim()||i.slot===category)&&i.name.toLowerCase().includes(search.value.trim().toLowerCase())&&
        ({all:true,free:i.slot==='cape',paid:i.access==='paid',owned:available(i),fav:favorite(i),equipped:equipped(i)})[ownership.value]);
      sort.hidden=list.length<=1;
      list.sort((a,b)=>({popular:b.rank-a.rank,new:b.release-a.release,low:price(a)-price(b),high:price(b)-price(a)})[sort.value]);
      const prev=grid.scrollTop;
      fit.clearObservers();
      grid.replaceChildren();
      if(!list.length){aside.classList.remove('expanded')}
      if(!list.length){
        const empty=make('div','empty',wearing?t('Ничего не надето|Nothing equipped'):t('Ничего не найдено|No matching items'));
        if(wearing)empty.append(button(t('В гардероб|Open wardrobe'),()=>switchPage('locker')));
        grid.append(empty);
      }
      for(const i of list){
        const wrap=make('div','tile'),b=button('',()=>choose(i),'card'),img=make('canvas');
        wrap.style.setProperty('--glow',(i.colors?.[0]||'#F26679')+'23');
        wrap.classList.toggle('unlocked',available(i));
        wrap.dataset.id=i.id;wrap.classList.toggle('chosen',selected?.id===i.id);
        img.width=img.height=320;img.dataset.thumb=i.items?.[1]||i.id;
        b.append(img,make('strong','',i.name),make('span','cost',wearing?t(labels[i.slot]):equipped(i)?t('Надето|Equipped'):cost(i)));
        wrap.append(b);
        if(i.discount)wrap.append(make('span','discount','−'+i.discount+'%'));
        if(!i.items)wrap.append(tool(t('Избранное|Favorite'),async()=>{
          const ok=i.id===mine?await pref('favoriteCustom',!favorite(i)):
            await save(s.saved,favorite(i)?data.favorites.filter(k=>k!==i.id):[...data.favorites,i.id]);
          if(ok)browse();
        },'heart','heart'+(favorite(i)?' liked':'')));
        grid.append(wrap);fit.observe(img);
      }
      grid.scrollTop=prev;return list;
    }
    function toggle(label,checked,change){
      const row=make('label','toggle',label),input=make('input');
      input.type='checkbox';input.checked=checked;
      input.onchange=async()=>{
        input.disabled=true;
        if(await change(input.checked)===false)input.checked=!input.checked;
        input.disabled=false;
      };
      row.append(input);return row;
    }
    function pane(title,subtitle,back=false){
      refreshPane=null;balance.classList.remove('picked');
      dock.querySelector('.try')?.remove();
      const head=make('div','heading'),body=make('div','props'),footer=make('div','cta');
      aside.classList.toggle('expanded',back);
      if(back)head.append(tool(t('Назад|Back'),()=>selected?choose(selected):filter(),'back'));
      head.append(make('h2','',title));
      aside.replaceChildren(head,body,footer);
      if(subtitle)body.append(make('p','desc',subtitle));
      return {head,body,footer};
    }
    function visibility(){
      const {body}=pane(settings,'',true);
      body.append(toggle(t('Показывать мой образ другим|Share my look with others'),data.published,
        v=>save(s.saved,data.favorites,v)),make('p','desc',t('Только предметы каталога. Свой файл остаётся на устройстве.|Only catalog items are shared. Your file stays on this device.')));
      for(const [key,text] of Object.entries({
        hideOthers:'Скрыть косметику других|Hide other players’ cosmetics',hideSelf:'Скрыть свою|Hide mine',
        effectsOff:'Без эффектов|Hide effects',still:'Без анимации|Disable animations',hideF1:'Скрывать при F1|Hide with F1',
        pvp:'Режим PvP|PvP mode',off:'Отключить всю косметику|Disable all cosmetics'
      }))body.append(toggle(t(text),!!prefs[key],v=>pref(key,v)));
    }
    const waiting=t('Ждём подтверждения оплаты|Waiting for payment');
    const done=t('Оплата прошла|Payment complete');
    const topupLabel=t('Пополнить|Top up');
    async function refresh(){
      if(reading||closed||busy||document.hidden||data.guest)return;
      reading=true;const version=epoch;
      try{
        const r=await api({action:'sync'});
        if(closed||version!==epoch||busy)return;
        if(!Array.isArray(r?.owned)){
          data.coins=null;data.offline=true;data.topups=false;data.payments_enabled=false;
          paintBalance();refreshPane?.();return;
        }
        const changed=JSON.stringify(data.owned)!==JSON.stringify(r.owned);
        const increased=Number.isInteger(data.coins)&&r.coins>data.coins;
        const update=changed||data.offline||data.coins!==r.coins||data.topups!==r.topups||
          data.payments_enabled!==r.payments_enabled||String(data.pending)!==String(r.pending);
        if(!update)return;
        for(const k of ['coins','topups','payments_enabled','pending','owned'])data[k]=r[k];
        data.offline=false;paintBalance();
        if(changed){
          browse();
          if(selected&&!aside.classList.contains('expanded'))choose(selected);
        }
        refreshPane?.();
        if(increased)toast(walletTitle+' · '+data.coins+' RC');
      }finally{reading=false}
    }
    async function submit(d){
      if(busy||closed)return;
      busy=true;epoch++;
      let answer;
      try{answer=await api(d)}catch{answer={error:'offline'}}
      finally{busy=false}
      if(closing){close();return}
      if(!answer||answer.error){fail(answer?.error);refresh();return}
      if(answer.status==='pending'){
        data.pending=[...new Set([answer.id,...data.pending])];
        toast(answer.opened===false?t('Браузер не открылся. Повтори попытку|Could not open browser. Retry'):waiting);
      }else if(answer.status==='paid'){
        if(Number.isSafeInteger(answer.coins)){data.coins=answer.coins;paintBalance()}
        toast(done);
      }else toast(t('Платёж отменён|Payment cancelled'));
      return answer;
    }
    function wallet(initial=500,back){
      if(busy||data.guest)return;
      const {head,body,footer}=pane(walletTitle,'',true);
      balance.classList.add('picked');
      if(back)head.firstChild.onclick=back;
      const hero=make('div','rc-sum'),value=make('strong'),sum=make('input'),options=make('div','rc-options');
      hero.append(icon('coin'),value,make('span','','1 RC = 1 ₽'));
      sum.inputMode='numeric';sum.maxLength=4;sum.value=String(Math.min(5000,Math.max(50,initial)));
      sum.setAttribute('aria-label',t('Сумма в рублях|Amount in rubles'));
      const pending=make('div','rc-list'),history=make('div','rc-list');
      const pay=button(topupLabel,async()=>{
        if(pay.disabled||busy)return;
        pay.disabled=true;
        const r=await submit({action:'topup',request:crypto.randomUUID(),amount:Number(sum.value)});
        if(body.isConnected)draw();
        if(r?.status==='paid')refresh();
      },'primary rc-deposit');
      function input(){
        const n=Number(sum.value),valid=/^[1-9]\d{1,3}$/.test(sum.value)&&n>=50&&n<=5000;
        pay.disabled=busy||!data.topups||!valid;
        pay.textContent=!data.topups?t('Пополнение недоступно|Top-up unavailable'):valid?topupLabel+' · '+n+' ₽':'50 – 5 000 ₽';
        for(const b of options.children)b.setAttribute('aria-pressed',String(b.value===sum.value));
      }
      for(const n of [100,500,1000,5000]){
        const b=button(n+' ₽',()=>{sum.value=String(n);input()});b.value=String(n);options.append(b);
      }
      sum.oninput=input;
      body.append(hero,pending,make('h3','',t('Сумма пополнения · 50–5000 ₽|Top-up amount · 50–5000 ₽')),options,sum,
        make('h3','',t('Последние операции|Recent transactions')),history);
      footer.append(pay);
      let serial=0;
      async function draw(){
        const k=++serial;
        value.textContent=(data.coins??'—')+' RC';
        input();pending.replaceChildren();
        for(const id of data.pending||[])pending.append(button(t('Проверить оплату|Check payment')+' · '+id.slice(0,6),async()=>{
          if(busy)return;
          const answer=await submit({action:'status',id});
          if(answer?.status!=='pending')refresh();
        }));
        if(data.offline){history.textContent=t('Нет связи|Offline');return}
        const r=await api({action:'wallet'});
        if(k!==serial||!body.isConnected||!r?.ledger)return;
        history.replaceChildren();
        if(!r.ledger.length)history.append(make('p','desc',t('Операций пока нет|No transactions yet')));
        for(const row of r.ledger.slice(0,8)){
          const el=make('div','rc-row');
          el.append(make('span','',t(({grant:'Начисление|Credit',topup:'Пополнение|Top-up',spend:'Покупка|Purchase'})[row.kind]||'RC')),
            make('small','',new Date(row.created).toLocaleDateString(lang)),make('b',row.delta>0?'plus':'',(row.delta>0?'+':'')+row.delta+' RC'));
          history.append(el);
        }
      }
      refreshPane=draw;draw();
    }
    function checkout(i,gift=false,draft){
      const {body,footer}=pane(i.name,t('Навсегда, со всеми настройками|Permanent unlock with all settings'),true);
      const dest=make('input'),promo=make('input'),amount=make('h3'),state=make('p','desc'),summary=make('div','desc');
      dest.placeholder=t('Ник получателя|Recipient username');dest.maxLength=16;
      promo.placeholder=t('Промокод|Promo code');promo.maxLength=32;
      if(draft){dest.value=draft.gift;promo.value=draft.promo}
      let order,serial=0;
      function changed(){
        serial++;order=null;pay.disabled=spend.disabled=true;summary.textContent='';amount.textContent='';
        state.textContent='';spend.textContent=t('Оплатить RC|Pay with RC');
        pay.textContent=t('Оплатить в рублях|Pay in rubles');
      }
      function draw(){
        if(!order)return;
        if(!gift&&available(i)){choose(i);return}
        const short=order.amount-(data.coins??0);
        state.textContent=walletTitle+' · '+(data.coins??'—')+' RC';
        spend.disabled=busy||data.offline||data.guest||!Number.isInteger(data.coins)||(short>0&&!data.topups);
        spend.textContent=short>0?topupLabel+' · '+t('не хватает |short by ')+short+' RC':
          t('Списать |Spend ')+order.amount+' RC';
        pay.disabled=busy||!data.payments_enabled||data.offline;
        pay.textContent=t('Оплатить |Pay ')+order.amount+' ₽';
      }
      async function buy(action){
        if(!order||busy)return;
        if(action==='spend'&&order.amount>data.coins)return wallet(order.amount-data.coins,()=>checkout(i,gift,order));
        pay.disabled=spend.disabled=dest.disabled=promo.disabled=true;
        const answer=await submit({...order,action});
        dest.disabled=promo.disabled=false;
        if(!answer){draw();return}
        if(answer.status==='pending')wallet();
        else {await refresh();if(body.isConnected)choose(i)}
      }
      const spend=button('',()=>buy('spend'),'rc-spend','coin');
      const pay=button(t('Перейти к оплате|Continue to payment'),()=>buy('purchase'),'primary');
      async function quote(){
        if(busy)return;
        changed();const n=serial;
        if(gift&&!dest.value.trim())return fail('invalid_recipient');
        const req={item:i.id,gift:gift?dest.value.trim():'',promo:promo.value.trim()};
        const q=data.offline||data.guest?{error:'offline'}:await api({action:'quote',...req});
        if(n!==serial||!body.isConnected)return;
        if(q.error){
          if(data.guest||data.offline){amount.textContent=price(i)+' RC';return}
          return fail(q.error);
        }
        summary.textContent=q.items.map(k=>items.get(k)?.name).join(' · ');
        amount.textContent=q.amount+' RC  ·  '+q.amount+' ₽';
        order={...req,request:crypto.randomUUID(),amount:q.amount};draw();
      }
      dest.oninput=promo.oninput=changed;
      if(gift)body.append(dest);
      body.append(promo,button(t('Рассчитать стоимость|Check price'),quote),summary,amount);
      footer.append(state,spend,pay);refreshPane=draw;changed();if(!gift||draft)quote();
    }
    function choose(i,removed=false){
      if(busy||closed)return;
      selected=i;s.compare=false;cmp.classList.remove('picked');
      for(const c of grid.children)c.classList.toggle('chosen',c.dataset.id===i.id);
      const ids=i.items||[i.id],slots=ids.map(k=>group(items.get(k)));
      const base=()=>s.saved.filter(r=>!slots.includes(group(items.get(r[0]))));
      const rows=ids.map(k=>structuredClone(s.saved.find(r=>r[0]===k)||s.defaultRow(items.get(k))));
      const isOn=equipped(i);
      const explain={
        cape:i.id===mine?'Личный плащ хранится на этом устройстве.|Your custom cape stays on this device.':
          i.animation?'Анимированный плащ с физикой ткани|Animated cape with cloth physics':
          'Плащ с физикой ткани|Cape with cloth physics',
        wings:'Раскрываются за спиной вместо плаща|Worn on your back in place of a cape',
        kill:'Вспышка при устранении соперника|A burst when you defeat an opponent',
        celebration:'Эффект после победы|Plays after a win',head:'Скрывается под шлемом|Hidden under a helmet',
        face:'Скрывается под шлемом|Hidden under a helmet',trail:'След за персонажем в движении|Follows you as you move',
        orbit:'Вращается вокруг персонажа|Orbits your character',
        pet:'Держится рядом с ногами персонажа|Stays by your feet',
        companion:'Летает рядом с плечом|Hovers by your shoulder',
        aura:'Анимация вокруг персонажа|Surrounds your character',
        particles:'Светящиеся частицы вокруг персонажа|Glowing particles around you',
        emote:'Приветственный взмах рукой|A friendly wave',
        back:'На спине, вместо крыльев или плаща|Worn instead of wings or a cape',
        accessory:'Украшение для запястья|A wrist accessory',
        shield:'Декоративный щит без защиты|Decorative shield without protection'
      };
      const {body,footer,head}=pane(i.name,t(explain[i.slot]||labels[i.slot]));
      const status=()=>removed?t('Снято|Removed'):isOn?t('Надето|Equipped'):t('Примерка|Preview');
      const category=make('span','tag',status());
      category.classList.toggle('on',isOn);
      category.title=t(labels[i.slot]);
      head.append(category);
      const configure=()=>{
        if(removed)preview();
        aside.classList.add('expanded');category.hidden=true;
        if(isOn&&!dirty){apply.className='primary apply';apply.textContent=saveLabel;apply.disabled=true}
        const back=tool(t('К каталогу|Catalog'),()=>{
          choose(i);
        },'back','back');
        head.prepend(back);body.scrollTop=0;
      };
      const preview=()=>{
        s.compare=false;cmp.classList.remove('picked');
        removed=false;category.textContent=status();
        s.preview=[...base(),...rows];ids.forEach(k=>fit.replay(k));
        fit.turn(slots.includes('back')?1:slots.includes('shield')?3:0);
      };
      if(removed)s.preview=structuredClone(s.saved);else preview();
      const row=rows[0],actions=make('div','actions');
      if(removed||['emote','kill','celebration'].includes(i.slot)){
        const replay=button(removed?t('Примерить|Try on'):t('Повторить|Replay'),()=>{
          if(removed)choose(i);else preview();
        },'try');
        dock.append(replay);
      }
      const gift=tool(t('Подарить|Gift'),()=>checkout(i,true),'gift');
      actions.append(button(i.items?t('Состав набора|Bundle items'):t('Настроить|Customize'),configure,'edit','adjust'));if(i.access==='paid')actions.append(gift);
      const saveLabel=t('Сохранить изменения|Save changes');
      let dirty=!!(upload&&i.id===mine);
      const apply=button(isOn?(dirty?saveLabel:t('Снять|Remove')):wear,async()=>{
        if(isOn&&!dirty){
          if(aside.classList.contains('expanded'))return;
          if(!await save(base(),undefined,undefined,false,slots.includes('back')?true:prefs.noCape))return;
          if(page==='wearing'||ownership.value==='equipped')filter();
          else{browse();choose(i,true)}
          toast(t('Снято|Removed')+' · '+i.name);return;
        }
        if(!await save([...base(),...rows],undefined,undefined,i.id===mine,slots.includes('back')?false:prefs.noCape))return;
        browse();choose(i);toast(t('Образ сохранён|Look saved'));
      },isOn&&!dirty?'remove':'primary apply');
      const changed=()=>{dirty=true;s.compare=false;cmp.classList.remove('picked');s.preview=[...base(),...rows];apply.disabled=false};
      if(i.items){
        body.append(make('h3','',t('Скидка|Discount')+' '+i.discount+'%'));
        for(const k of ids)body.append(button(items.get(k).name+'  ·  '+cost(items.get(k)),()=>choose(items.get(k)),'part'));
      }else{
        const line=make('div','field'),modes=t('Цвет|Color');
        line.append(make('span','',modes));
        for(const idx of [1,2]){
          const input=make('input');input.type='color';input.value=row[idx];input.title=modes+' '+idx;
          input.oninput=()=>{row[idx]=input.value.toUpperCase();changed()};line.append(input);
        }
        body.append(line,select({0:t('Один цвет|Solid'),1:t('Градиент|Gradient'),2:t('Перелив|Shimmer')},modes,v=>{row[8]=+v;changed()},row[8]));
        if(i.slot==='cape'){
          const physics=t('Физика ткани|Cloth physics');
          body.append(make('h4','',physics),select({0:t('Жёсткая|Rigid'),1:t('Простая|Simple'),2:t('Плавная|Fluid')},physics,v=>{row[9]=+v;changed()},row[9]));
        }
        const params={speed:'Скорость|Speed',size:'Размер|Size',intensity:'Интенсивность|Intensity',radius:'Радиус|Radius',density:'Плотность|Density'};
        Object.entries(params).forEach(([key,title],n)=>{
          if(key==='size'&&i.slot==='cape'||key==='radius'&&!['orbit','pet','companion','particles','aura','trail'].includes(i.slot)||key==='density'&&!(i.fx||['particles','trail','kill'].includes(i.slot)))return;
          const [min,max,step]=catalog.parameters[key],label=make('label','slider',t(title)),range=make('input'),v=make('span');
          Object.assign(range,{type:'range',min,max,step,value:row[3+n]});
          const show=()=>{
            v.textContent=Math.round(row[3+n]*100)+'%';
            range.style.setProperty('--level',((range.value-min)/(max-min)*100)+'%');
          };
          range.oninput=()=>{row[n+3]=+range.value;show();changed()};show();
          label.append(v,range);body.append(label);
        });
        body.append(toggle(t('Анимация|Animation'),!!row[10],v=>{row[10]=+v;changed()}));
        body.append(button(t('Сбросить|Reset'),()=>{
          const def=s.defaultRow(i);
          for(const [j,color] of [...body.querySelectorAll('input[type=color]')].entries()){color.value=def[j+1];color.oninput()}
          for(const [j,sel] of [...body.querySelectorAll('select')].entries()){sel.value=def[8+j];sel.onchange()}
          for(const el of body.querySelectorAll('[type=range]')){el.value=1;el.oninput()}
          const a=body.querySelector('[type=checkbox]');if(!a.checked)a.click();
        },'reset'));
      }
      if(available(i)){
        footer.append(make('span','tag',cost(i)),actions,apply);
      }else footer.append(actions,button(t('Купить за |Buy for ')+cost(i),()=>checkout(i),'primary buy'));
    }
    if(!data.guest){
      polling=setInterval(refresh,12000);
      window.addEventListener('focus',refresh);
    }
    const list=browse();
    if(list.length)choose(list.find(i=>page==='locker'&&equipped(i))||list[0]);
  }
  return {open};
})();
