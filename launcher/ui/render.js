const Reback = (() => {
const playColor='#F21039', white='#f9faff', grey='#c4c9d6', dim='rgba(228,235,255,.25)';
const icons={
 user:'M20 21v-2a6 6 0 0 0-6-6h-4a6 6 0 0 0-6 6v2 M16 6.5a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 paper:'M5 18V4a1 1 0 0 1 1-1H20a1 1 0 0 1 1 1v14a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V8h3 M9 8h8 M9 12h8 M9 16h5',
 bag:'M4.6 6.9H19.4L21 21H3L4.6 6.9Z M8.1 9V6a3.9 3.9 0 0 1 7.8 0v3',
 minus:'M5 12H19', close:'M5 5L19 19 M19 5L5 19',edit:'M15.4 4.8 19.2 8.6M3 21l4.8-1 13-13a2 2 0 0 0 0-2.8l-1-1a2 2 0 0 0-2.8 0L4 16.2 3 21z',
 box:'M12 2 21 7 21 17 12 22 3 17 3 7 12 2z M3 7l9 5 9-5M12 12v10',
 arrow:'M9 5l7 7-7 7', down:'M5.5 9 12 15.5 18.5 9', back:'M20 12H4 M11 5l-7 7 7 7',
 play:'M4.5 3.6Q4.5 1.4 6.5 2.6L20.3 10.8Q22.2 12 20.3 13.2L6.5 21.4Q4.5 22.6 4.5 20.4Z',
 update:'M21 3V9H15 M3 21V15H9 M20.7 9a9 9 0 0 0-17.5 1M3.3 15a9 9 0 0 0 17.5-1',
 check:'M4.2 12.5 9 17.3 19.8 6.5',
 upload:'M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4M12 15V3m-5 5 5-5 5 5',
 plus:'M4 12h16M12 4v16', info:'M12 11v6 M12 7v.25 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
 spin:'M6 9c-3.1.9-4.5 2.2-4.5 4 0 2.5 4.7 4.5 10.5 4.5s10.5-2 10.5-4.5c0-1.6-1.9-3-4.5-3.9 M10.5 14l3.5 3.5-3.5 3.5',
 retry:'M4 5v6h6M4 11a8.6 8.6 0 1 1 2.5 7.5'
};
const profiles=()=>[{name:'Player',look:0,cape:0}];
function initial(){
  return {...Hub.initial(),mode:'home',profiles:profiles(),at:0,version:0,picked:1,hover:'',focus:'',yaw:-.465,progress:0,busy:'',updated:[false,false],notice:'',draft:'',changing:false,invalid:'',state:'idle'};
}
function view(s){return s.mode==='edit'?s.draftProfile:s.profiles[s.at]}
const choices=['Без плаща','Reback','Glacier Classic','Eclipse'];
const valid=name=>/^[A-Za-z0-9_]{3,16}$/.test(name);
function action(s,k){
  s.drag=null;
  s.hover=s.focus=s.notice='';
  if(k==='dismiss')k='back';
  if(k==='reset'){s.yaw=s.mode==='store'?Math.PI-.33:-.465;return}
  const hub=Hub.dispatch(s,k);
  if(hub===true)return;
  if(typeof hub==='string'){action(s,hub);return}
  if(k==='edit'){
    Hub.open(s,'edit');s.draftProfile={...s.profiles[0]};s.draft=s.draftProfile.name;
  }else if(k==='reset-skin'){s.draftProfile={...s.profiles[0]};s.changing=false;s.invalid=''}
  else if(k==='version')Hub.open(s,'version');
  else if(k==='release')Hub.open(s,'home');
}
const pathCache={};
function render(c,s,pics,W=1440,H=810){
  const controls=[];
  const compact=W/H<1.2;
  const sx=compact?Math.min(W/575,H/1000):Math.min(W/1210,H/800);
  const w=W/sx,h=H/sx,main=s.mode;
  const a=view(s),face=['store','claim'].includes(main)?{...a,cape:s.picked}:a;
  const zone=(id,x,y,w,h,label,role='button')=>{controls.push({id,x:x*sx,y:y*sx,w:w*sx,h:h*sx,label:Lang.t(label),role});return s.focus===id||s.hover===id};
  c.save();c.scale(sx,sx);c.lineJoin='round';c.lineCap='round';
  function rect(x,y,width,height,r,color){
    c.beginPath();c.roundRect(x,y,width,height,r);c.fillStyle=color;c.fill();
  }
  function text(str,x,y,size,weight=400,color=white,align='left',max=9999){
    c.fillStyle=color;c.font=weight+' '+size+'px RbInter, Arial, sans-serif';c.textAlign=align;
    const label=Lang.t(str);
    if(max<9999){
      const width=c.measureText(label).width;
      if(width>max){
        size=Math.max(14,Math.floor(size*max/width));
        c.font=weight+' '+size+'px RbInter, Arial, sans-serif';
      }
    }
    c.textBaseline='middle';c.fillText(label,x,y+size*.055,max);
  }
  function icon(id,x,y,z=24,color=white,lw=1.8,solid=false){
    const path=pathCache[id]||(pathCache[id]=new Path2D(icons[id]));
    c.save();c.translate(x-z/2,y-z/2);c.scale(z/24,z/24);
    c.strokeStyle=c.fillStyle=color;c.lineWidth=lw;
    if(solid)c.fill(path);else c.stroke(path);c.restore();
  }
  function rule(x,y,end){rect(x,y,end-x,1.3,0,dim)}
  function fade(x,y,xx,yy,steps){
    const g=c.createLinearGradient(x,y,xx,yy);
    steps.forEach(([stop,col])=>g.addColorStop(stop,col));rect(0,0,w,h,0,g);
  }
  const bg=pics.bg;
  const ww=compact?w*1.41:Math.max(w,h*1.6);
  const hh=ww*bg.height/bg.width;
  const bx=compact?(w-ww)*.55:(w-ww)*.52;
  const by=compact?0:(h-hh)*.59;
  rect(0,0,w,h,0,'#090e19');
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  c.drawImage(bg,bx,by,ww,hh);
  if(compact)fade(0,hh*.55,0,hh,[[0,'rgba(9,14,25,0)'],[1,'#090e19']]);
  else fade(0,0,w*(main==='home'?.572:.664),0,[[0,'rgba(5,9,20,.89)'],[.46,'rgba(6,10,22,.87)'],[.70,'rgba(7,11,26,.54)'],[1,'rgba(8,9,17,0)']]);
  if(main==='home'&&!compact)fade(0,h*.70,0,h,[[0,'rgba(5,9,21,0)'],[1,'rgba(5,9,21,.58)']]);
  fade(0,0,0,h*.25,[[0,'rgba(5,9,21,.42)'],[1,'rgba(5,9,21,0)']]);
  const cx=compact?w/2:Math.min(w*.758,bx+.763*ww);
  const bottom=compact?Math.min(h*.465,hh*.88):Math.min(h*.9,by+hh*.862);
  const tall=compact?bottom-104:Math.min(548,h*.673);
  const modelW=tall*.68;
  Character.draw(c,{...face,yaw:s.yaw},pics.logo,cx,bottom,tall);
  zone('model',cx-modelW*.5,bottom-tall-5,modelW,tall+20,'Повернуть персонажа','slider');
  const edge=compact?30:w*.043,top=compact?47:54;
  c.drawImage(pics.logo,edge,top-(compact?20:22),compact?56:64,compact?39:44.2);
  text('Reback Client',edge+(compact?66:79),top-2,compact?23:28,700);
  let mx=w-edge;
  if(!compact){
    ['close','min'].forEach((key,i)=>{
      const x=mx-5-i*54;
      if(zone(key,x-22,top-23,44,44,i?'Свернуть':'Закрыть'))rect(x-22,top-23,44,44,7,i?'#ffffff1d':'#eb1837');
      icon(i?'minus':'close',x,top-1,24,white,1.9);
    });mx-=115;
    rect(mx+5,top-12,1,24,0,'rgba(236,241,255,.32)');
  }
  const q=compact?Math.min(462,w-65):Math.min(456,w*.334),X=compact?(w-q)/2:Math.max(76,w*.07);
  const x=X+8,end=X+q-8,mid=X+q/2;
  const Y=compact?Math.max(h*.496,bottom+47):h*(main==='home'?.322:.31);
  function primary(id,title,y,ico,offset){
    const hot=zone(id,X,y,q,74,title);
    rect(X,y,q,74,12,hot?'#ff2547':playColor);
    if(ico)icon(ico,mid-offset,y+37,ico==='play'?28:26,white,2,ico==='play');
    text(title,mid+(ico?18:0),y+36,ico==='play'?28:23,700,white,'center');
  }
  function smallAction(id,title,y,ico,spacing=70){
    const hot=zone(id,X,y-24,q,48,title);
    if(ico)icon(ico,mid-spacing,y,23,hot?white:grey);
    text(title,mid+(ico?15:0),y,20,400,hot?white:grey,'center');
  }
  function heading(title,y){
    if(zone('back',X-10,y-24,51,48,'Назад'))rect(X-10,y-24,48,48,9,'#ffffff14');
    icon('back',x+5,y,25);text(title,x+40,y,30,700,white,'left',q-48);
  }
  const paint=section=>Panels.paint(s,{section,c,rect,text,rule,zone,icon,pics,heading,white,grey,playColor,compact,w,h,X,x,end,q,Y,mid,choices,edge,top});
  paint('nav');
  if(main==='home'){
    if(!s.busy)paint('teaser');
    const hot=!s.busy&&zone('edit',X,Y-10,q,104,'Посмотреть скин');
    if(hot)rect(X-5,Y-10,q+10,104,11,'#ffffff0d');
    Character.avatar(c,a,x,Y,84);
    text(s.licensed?'Microsoft':'Никнейм',x+108,Y+16,20,400,grey);
    text(a.name,x+107,Y+58,36,700,white,'left',q-171);
    icon('edit',end-15,Y+43,26,hot?'#ff4860':white,1.62);
    const yy=Y+138;
    c.font='700 28px RbInter, Arial, sans-serif';
    primary('play',s.busy==='play'?'Запуск…':'Играть',yy,s.busy==='play'?'':'play',c.measureText(Lang.t('Играть')).width/2+6);
    c.font='400 20px RbInter, Arial, sans-serif';
    smallAction('update','Проверить файлы',yy+121,s.checked?'check':s.busy==='update'?'spin':'update',c.measureText(Lang.t('Проверить файлы')).width/2+6);
    const vx=compact?mid-72:w-edge-144,vy=compact?yy+193:h-76;
    const over=!s.busy&&zone('version',vx,vy-24,144,48,Lang.t('Версия игры')+' 1.8.9');
    rect(vx,vy-24,144,48,11,over?'#29354af5':'#0b1122c9');
    c.beginPath();c.roundRect(vx+.5,vy-23.5,143,47,10.5);
    c.strokeStyle=over?'#ffffff70':'#ffffff29';c.lineWidth=1;c.stroke();
    icon('box',vx+26,vy,22,white,1.7);
    text('1.8.9',vx+74,vy,18,700,white,'center');
    icon('arrow',vx+121,vy,18,over?white:grey,2);
  }else if(main==='edit'){
    const y=compact?Y-4:Y-55;heading('Персонаж',y);
    Character.avatar(c,a,x,y+48,60);
    text(a.name,x+78,y+62,23,700,white,'left',q-100);
    text(s.changing?'Примерка PNG':'Скин из клиента',x+78,y+95,17,400,grey);
    rule(x,y+143,end);

    const closet=zone('locker',X,y+195,q,52,Lang.t('Гардероб'));
    icon('bag',x+13,y+220,23,closet?white:grey);text('Гардероб',x+41,y+220,19,400,closet?white:grey);
    const up=zone('file',X,y+245,q,51,'Примерить PNG');
    icon('upload',x+13,y+270,23,up?white:grey);text('Примерить PNG',x+41,y+270,19,400,up?white:grey);
    if(s.invalid)text(s.invalid,x,y+305,16,400,'#ff8793','left',q-14);
    primary('done','Готово',y+333,'check',63);
    if(s.changing)smallAction('reset-skin','Вернуть скин из игры',y+444);
  }else if(main==='version'){
    const y=Y+6;heading('Версия игры',y);
    ['1.8.9'].forEach((v,i)=>{
      const yy=y+95+98*i,hot=zone(i?'preview':'release',X,yy-40,q,85,v);
      if(hot)rect(X,yy-40,q,85,11,'#ffffff10');
      icon('box',x+15,yy,27);
      text(v,x+52,yy-12,23,700);
      if(s.buildId)text(s.buildId,end-46,yy-12,17,600,grey,'right');
      text(i?'Тестовая сборка':'Основная сборка',x+52,yy+17,17,400,grey);
      if(i===s.version)icon('check',end-18,yy,25,'#ff3450',2.4);
      rule(x,yy+49,end);
    });
    smallAction('done','Готово',y+301);
  }else if(main==='store'){
    const y=compact?Y-5:Y-50;heading('Магазин',y);
    text('Плащи',x,y+50,19,400,grey);text(Hub.user(s).name,end,y+50,17,700,white,'right',q-112);
    choices.forEach((v,i)=>{
      const cy=y+102+58*i,hot=zone('choose-'+i,X,cy-27,q,54,'Примерить · '+v);
      if(hot||s.picked===i)rect(X,cy-27,q,54,8,hot?'#ffffff21':'#ffffff12');
      if(i===0)icon('minus',x+20,cy,19,grey);
      else{
        rect(x+10,cy-15,21,30,2,['','#151520','#3c668a','#936741'][i]);
        if(i===1)c.drawImage(pics.logo,x+12,cy-8,17,12);
        else{c.save();c.translate(x+20.5,cy);c.rotate(.7854);c.strokeStyle=i===2?'#a1f0ff':'#ffe0ab';c.lineWidth=1.7;c.strokeRect(-5,-5,10,10);c.restore()}
      }
      text(v,x+55,cy,20,s.picked===i?700:400);
      if(!Hub.owns(s,i))text('Примерка',end-36,cy,15,400,grey,'right');
      if(s.picked===i)icon('check',end-14,cy,22,'#ff3657',2.5);
    });
    const owned=Hub.owns(s,s.picked);
    primary('wear',owned?'Применить':'Завершить примерку',y+330,owned?'check':'',78);
    text('Предпросмотр в лаунчере',mid,y+435,16,400,grey,'center');
  }else if(Hub.modes.includes(main))paint('mode');
  c.restore();
  if(s.focus&&!['input','handle','password','confirm'].includes(s.focus)){
    const z=controls.find(t=>t.id===s.focus);
    if(z){c.save();c.beginPath();c.roundRect(z.x-2,z.y-2,z.w+4,z.h+4,10);c.lineWidth=2;c.strokeStyle='#f8fbff';c.stroke();c.restore()}
  }
  return controls;
}
return {initial,render,valid,action};
})();
