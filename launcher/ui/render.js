'use strict';
const Reback=(()=>{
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
return {initial,valid,action};
})();
