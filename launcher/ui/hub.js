'use strict';
const Hub=(()=>{
  const stories=[];
  const modes=['access','login','signup','account','settings','signout','news','article'];
  function initial(){
    return {account:null,remember:true,read:[],story:0,origin:'home',destination:'',settings:{tray:true,notifications:true},
      form:{},feedback:'',focusNext:'',pending:false,running:false};
  }
  const user=s=>s.account;
  function open(s,m){
    s.form={};s.mode=!user(s)&&!['login','signup','access','settings'].includes(m)?'access':m;s.invalid=s.feedback=s.hover=s.focus=s.focusNext=s.notice='';
    s.draftProfile=null;s.drag=null;
    s.yaw=m==='store'?Math.PI-.33:-.465;
    if(m==='signup'||m==='login')s.focusNext='handle';
  }
  function access(s,next=''){
    s.destination=next;
    open(s,'access');
  }
  function dispatch(s,k){
    const u=user(s),m=s.mode;
    if(k==='back'){
      if(m==='login'||m==='signup')open(s,'access');
      else if(m==='settings')open(s,s.settingsOrigin||'home');
      else if(m==='signout')open(s,'account');
      else if(m==='article'&&s.origin==='news')open(s,'news');
      else open(s,'home');
      return true;
    }
    if(k==='settings'){s.settingsOrigin=m;open(s,'settings');return true}
    if(k==='account'){if(!u)access(s);else open(s,'account');return true}
    if(k==='news'){open(s,'news');return true}
    if(k==='store'){
      if(!u)access(s,'store');
      else {s.picked=s.profiles[0].cape;open(s,'store')}
      return true;
    }
    if(k==='headline'||k.startsWith('story-')){
      s.origin=s.mode;
      if(k!=='headline')s.story=Number(k.slice(6));
      const id=stories[s.story].id;
      if(!s.read.includes(id))s.read.push(id);
      open(s,'article');return true;
    }
    if(k==='prev'||k==='next'){s.story=(s.story+(k==='prev'?-1:1)+stories.length)%stories.length;return true}
    if(k==='read-all'){s.read=stories.map(t=>t.id);return true}
    if(k==='article-link'&&m==='article'){
      open(s,'home');
      return stories[s.story].target;
    }
    if((k==='auth-login'||k==='auth-signup')&&!u){
      const name=s.form.handle||'';
      open(s,k==='auth-login'?'login':'signup');
      s.form.handle=name;
      return true;
    }
    if(k==='signout'&&u){open(s,'signout');return true}
    if(k.startsWith('choose-')&&m==='store'){
      s.picked=+k.slice(7);s.yaw=Math.PI-.33;return true;
    }
    if(k==='wear'&&m==='store'){
      if(s.picked>=0&&s.picked<=3)s.profiles[0].cape=s.picked;
      open(s,'home');return true;
    }
    return false;
  }
  return {initial,user,stories,owns:(_,id)=>[0,1,2,3].includes(id),dispatch,access,open,modes};
})();
