const Panels=(()=>{
  function paint(s,kit){
    const {c,rect,text,rule,zone,icon,pics,heading,white,grey,playColor,compact,w,h,X,x,end,q,Y,mid,choices}=kit;
    const user=Hub.user(s),mode=s.mode;
    const base=compact?Y-2:h*.5-219;
    const panelY=base+(compact?0:['access','login','signup','account','settings','news','article'].includes(mode)?0:39);
    const y=panelY;
    function fit(str,max,font){
      str=Lang.t(str);
      c.font='400 '+font+'px RbInter, Arial, sans-serif';
      if(c.measureText(str).width<=max)return str;
      let v=str;
      while(v.length>1&&c.measureText(v+'…').width>max)v=v.slice(0,-1);
      return v+'…';
    }
    function paragraph(str,yy,n=18,color=grey,max=q-15,step=25){
      str=Lang.t(str);
      c.font='400 '+n+'px RbInter, Arial, sans-serif';
      let line='';
      for(const token of str.split(' ')){
        if(line&&c.measureText(line+' '+token).width>max){
          text(line,x,yy,n,400,color);yy+=step;line=token;
        }else line+=(line?' ':'')+token;
      }
      if(line)text(line,x,yy,n,400,color);return yy;
    }
    function button(key,label,yy,primary=false,mark=''){
      label=Lang.t(label);
      const hot=zone(key,X,yy,q,56,label);
      rect(X,yy,q,56,9,primary?(hot?'#ff3657':playColor):(hot?'#364058':'#222c40'));
      const font=primary?20:19;
      if(mark){
        c.font='700 '+font+'px RbInter, Arial, sans-serif';
        const start=mid-Math.min(q-75,c.measureText(label).width)*.5-18;
        if(mark==='ms'){
          ['#f35325','#81bc06','#05a6f0','#ffba08'].forEach((color,i)=>rect(start+(i%2)*12,yy+17+Math.floor(i/2)*12,10,10,1,color));
        }else if(mark==='rb'){
          c.save();c.filter='brightness(0) invert(1)';
          c.drawImage(pics.logo,start-4,yy+19,27,19);
          c.restore();
        }
        else icon(mark,start+11,yy+28,22,white);
      }
      text(label,mid+(mark?17:0),yy+27,font,700,white,'center',q-(mark?71:30));
    }
    function link(key,label,yy){
      const o=zone(key,X,yy-21,q,42,label);
      text(label,mid,yy,18,400,o?white:'#cbd7e8','center',q-12);
    }
    function field(key,title,yy,hint){
      text(title,x,yy,16,400,grey);
      const top=yy+18,active=s.focus===key;
      rect(X,top,q,52,9,'rgba(24,33,51,.97)');
      if(active||s.invalid)rect(X+9,top+50,q-18,2,1,s.invalid?'#ff6179':'#ff2745');
      zone(key,X+13,top,q-26,51,title,'textbox');
      if(!s.form[key])text(hint,X+16,top+25,18,400,'#95a2b9','left',q-35);
      else if(!s.domInput)text(fit(s.form[key],q-39,19),X+16,top+25,19,400,white);
    }
    function alert(yy,fallback=''){
      const a=s.invalid||s.feedback||fallback;
      if(a)text(a,x,yy,16,400,s.invalid?'#ff8b9b':s.feedback?'#84eec1':grey,'left',q-16);
    }
    function note(yy,label){
      text(label,x,yy,15,400,'#b3bed1','left',q-14);
    }
    function remember(yy){
      const hot=zone('remember',X,yy-21,q,42,(s.remember?'Отключить':'Включить')+' сохранение входа');
      rect(x,yy-10,20,20,5,s.remember?playColor:'#30394d');
      if(s.remember)icon('check',x+10,yy,15,white,2.4);
      text('Запомнить вход',x+32,yy,17,400,hot?white:grey);
    }
    function art(st,ax,ay,aw,ah){
      const im=st.art==='snow'?pics.snow:pics.bg;
      c.save();c.beginPath();c.roundRect(ax,ay,aw,ah,7);c.clip();
      const f=Math.max(aw/im.width,ah/im.height);
      c.drawImage(im,ax+(aw-im.width*f)*(st.art==='snow'?.99:.5),ay+(ah-im.height*f)*.41,im.width*f,im.height*f);
      if(st.art==='skin'){
        const r=ah*.8;Character.avatar(c,s.profiles[s.at],ax+(aw-r)*.5,ay+(ah-r)*.49,r)
      }
      c.restore();
    }
    function nav(){
      if(s.busy)return;
      if(!user){
        if(mode==='access'){
          const left=w-kit.edge-(compact?58:286);
          const hot=zone('store',left,kit.top-23,compact?54:147,46,'Магазин');
          icon('bag',left+23,kit.top,23,hot?white:grey);
          if(!compact)text('Магазин',left+45,kit.top,18,600,white);
        }
        return;
      }
      const edge=kit.edge,top=kit.top;
      const unread=Hub.stories.some(t=>!s.read.includes(t.id));
      const navs=[
        ['news','paper','Новости',mode==='news'||mode==='article'],
        ['store','bag','Магазин',mode==='store'||mode==='claim'],
        ['account','user',user?user.name:'Войти',['account','login','signup','access','signout','settings'].includes(mode)]
      ];
      let right=w-edge-(compact?0:136);
      for(const [key,shape,label,selected] of navs.reverse()){
        const length=compact?57:key==='account'?(user?Math.min(225,174+Math.max(0,w-1300)*.44):119):147;
        const left=right-length;
        const hot=zone(key,left,top-23,length-5,46,key==='account'&&user?'Профиль '+label:label);
        if(hot)rect(left,top-23,length-5,46,9,'rgba(236,245,255,.115)');
        const ix=left+(compact?26:23);
        if(key==='account'&&user)Character.avatar(c,s.profiles[0],ix-13,top-13,26);
        else icon(shape,ix,top,compact?26:23,white,1.8);
        if(!compact)text(fit(label,length-55,18),ix+20,top,18,400,white);
        if(key==='news'&&unread)rect(ix+6,top-14,8,8,4,'#ff3150');
        if(selected)rect(left+14,top+21,length-32,2.7,1.35,playColor);
        right=left-8;
      }
    }
    function teaser(){
      const st=Hub.stories[s.story],ey=compact?Math.max(h-111,Y+385):h-114;
      const ex=X,ew=compact?q:Math.min(q+95,w*.45);
      const over=zone('headline',ex,ey,ew-89,79,'Читать · '+st.title);
      art(st,ex+1,ey+8,93,61);
      const ax=ex+111;
      const fresh=!s.read.includes(st.id);
      if(fresh)rect(ax,ey+19,7,7,3.5,'#ff3854');
      text(st.category+(fresh?'  ·  Новое':''),ax+(fresh?14:0),ey+22,15,400,grey);
      text(st.title,ax,ey+49,19,700,over?'#ff9aa8':white,'left',ew-207);
      for(let i=0;i<2;i++){
        const xx=ex+ew-65+42*i;
        const yes=zone(i?'next':'prev',xx-20,ey+17,40,44,i?'Следующая новость':'Предыдущая новость');
        if(yes)rect(xx-19,ey+19,38,38,19,'#ffffff25');
        c.save();c.translate(xx,ey+38);c.scale(i?1:-1,1);icon('arrow',0,0,21,yes?white:grey);c.restore();
      }
    }
    if(kit.section==='nav'){nav();return}
    if(kit.section==='teaser'){teaser();return}
    const title=(value)=>heading(value,y);
    if(mode==='access'){
      text('Вход в аккаунт',x,y,32,700,white);
      paragraph('Войди с ником и паролем Reback или создай новый аккаунт.',y+57);
      button('auth-login','Войти через Reback',y+131,true,'rb');
      button('auth-signup','Создать аккаунт',y+201,false,'user');
      if(s.minecraftLogin)button('minecraft','Войти через Microsoft',y+271,false,'ms');
      const gap=s.minecraftLogin?66:0;
      rule(x,y+296+gap,end);
      remember(y+338+gap);
      if(s.offline){
        const caption=s.pending?'Проверяем связь…':'Повторить подключение';
        const hot=zone('reconnect',X,y+366+gap,q,41,caption);
        rect(X,y+366+gap,q,41,8,hot?'#543449':'#361f33');
        text('Нет связи',x+8,y+386+gap,16,700,'#ff8b9e');
        text(caption,end-8,y+386+gap,16,700,white,'right',q-139);
      }else alert(y+385+gap,'Отключи сохранение входа на чужом ПК.');
      if(s.saved?.length)link('identities','Сохранённые аккаунты',y+429+gap);
      else if(!s.minecraftLogin)link('support-log','Логи для поддержки',y+432);
    }else if(mode==='signup'||mode==='login'){
      const sign=mode==='signup';
      title(sign?'Регистрация':'Вход через Reback');
      field('handle','Никнейм',y+60,'3–16 символов · A–Z, 0–9 и _');
      field('password','Пароль',y+155,sign?'От 8 до 128 символов':'Введи пароль');
      if(sign)field('confirm','Повтори пароль',y+250,'Введи пароль ещё раз');
      else remember(y+260);
      const offset=sign?347:307;
      alert(y+offset,sign?'Используй отдельный пароль для Reback.':'');
      button('submit',s.pending?'Подождите…':sign?'Создать аккаунт':'Войти',y+offset+28,true);
      link(sign?'auth-login':'auth-signup',sign?'Уже есть аккаунт? Войти':'Создать аккаунт',y+offset+121);
    }else if(mode==='account'&&user){
      title('Мой аккаунт');
      Character.avatar(c,s.profiles[0],x,y+69,58);
      text(user.name,x+76,y+83,23,700,white,'left',q-100);
      text('Ник в игре · '+s.profiles[0].name,x+76,y+115,16,400,grey,'left',q-97);
      rule(x,y+156,end);
      if(s.minecraftLogin||s.saved?.length){
        button('identities',s.minecraftLogin?(user.minecraft?'Игровые профили':'Привязать Microsoft'):'Сохранённые аккаунты',y+170,false,s.minecraftLogin?'ms':'user');
      }else{
        c.drawImage(pics.logo,x,y+191,31,22);
        text(user.provider==='minecraft'?'Microsoft':'Reback',x+47,y+202,20,700);
        text('Вход выполнен',end,y+202,16,400,'#84eec1','right');
      }
      remember(y+252);
      alert(y+290,s.remember?'Сессия на этом ПК действует до 14 дней.':'До закрытия лаунчера');
      button('settings','Настройки лаунчера',y+319,false);
      link('signout','Выйти из аккаунта',y+414);
    }else if(mode==='settings'&&user){
      title('Настройки лаунчера');
      const on=s.diagnostics;
      const hot=zone('diagnostics',X,y+48,q,64,on?'Выключить диагностику':'Включить диагностику');
      rect(X,y+48,q,64,10,hot?'#29354b':'#161f30');
      text('Отправлять диагностику',x+13,y+80,19,700,white,'left',q-100);
      rect(end-56,y+67,48,26,13,on?playColor:'#4b586e');
      rect(end-(on?33:53),y+70,20,20,10,white);
      paragraph('Если включить, после игры отправим версии, длительность, результат запуска, FPS, время кадра и пинг. В сводке за 30 дней нет ника и адреса сервера.',y+138,16,grey,q-12,21);
      rule(x,y+229,end);
      paragraph('Если игра не запускается, сохрани логи и передай их поддержке.',y+256,17,grey,q-10,23);
      button('support-log','Логи для поддержки',y+303,false);
      alert(y+384);
      link('done','Готово',y+425);
    }else if(mode==='signout'){
      title('Выйти из аккаунта?');
      paragraph('Чтобы снова играть, понадобится ник и пароль Reback.',y+64);
      button('confirm-out','Выйти',y+160,true);
      link('dismiss','Отмена',y+264);
      alert(y+318);

    }else if(mode==='news'){
      title('Новости');
      Hub.stories.forEach((v,i)=>{
        const yy=y+55+i*81,hover=zone('story-'+i,X,yy,q,76,v.title);
        if(hover)rect(X-3,yy,q+6,76,8,'#ffffff0e');
        art(v,x,yy+11,84,54);
        const fresh=!s.read.includes(v.id);
        if(fresh)rect(x+102,yy+20,7,7,3.5,'#ff2b4a');
        text(v.category,x+(fresh?117:102),yy+23,15,400,grey);
        text(v.title,x+102,yy+50,19,700,white,'left',q-154);
        icon('arrow',end-8,yy+38,18,grey);
      });
      if(s.read.length<Hub.stories.length)link('read-all','Отметить всё прочитанным',y+420);
      else text('Все новости прочитаны',mid,y+420,17,400,grey,'center');
    }else if(mode==='article'){
      const st=Hub.stories[s.story];title(st.category);
      art(st,X,y+39,q,113);
      text(st.title,x,y+186,25,700,white,'left',q-16);
      paragraph(st.text,y+227,17,white,q-20,23);
      button('article-link',st.link,y+384,true);
    }
  }
  return {paint};
})();
