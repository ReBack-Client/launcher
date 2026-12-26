'use strict';
const fs=require('node:fs');
const path=require('node:path');
const Zip=require('adm-zip');
const {validNick}=require('./account.cjs');

function localFile(base,parts,limit){
  let target=base;
  try {
    if(!fs.lstatSync(target).isDirectory())return;
    for(const part of parts){
      target=path.join(target,part);
      if(fs.lstatSync(target).isSymbolicLink())return;
    }
    const stat=fs.statSync(target);
    if(stat.isFile()&&stat.size<=limit)return fs.readFileSync(target);
  }catch{}
}
function selected(base,name,profile){
  if(!validNick(name))return;
  try{
    // Outfit IDs are 64-bit nanosecond timestamps. Do not round them to JS numbers.
    const data=JSON.parse(localFile(base,['interface.json'],4_194_304).toString('utf8'),
      (_,v,ctx)=>typeof v==='number'&&!Number.isSafeInteger(v)?ctx.source:v);
    const key=name.toLowerCase();
    // The game stores the outfit by ReBack owner, and online textures by game name.
    const uuid=profile?.id?.replaceAll('-','').toLowerCase();
    const owner=validNick(profile?.owner)?profile.owner.toLowerCase():key;
    const saved=/^[a-f0-9]{32}$/.test(uuid)?data.closet?.['rb_'+uuid]:undefined;
    const look=Object.keys(data.closet||{}).length ? saved??data.closet[owner]??[127,0,0] : data.look??[127,0,0];
    if(!Array.isArray(look))return;
    const [,source,arms,stamp=0]=look;
    const slim=arms===2;
    if(source===1||source===2)return {model:source===2?'alex':'steve',slim:arms===0?source===2:slim};
    let bytes;
    if(source===3 && /^\d{1,20}$/.test(String(stamp))){
      bytes=localFile(base,String(stamp)==='0'?['skin.rgba']:['closet',String(stamp)+'.rgba'],16384);
    }else if(source===0){
      const texture=JSON.parse(localFile(base,['appearance','user-'+key+'.json'],32768).toString('utf8')).SKIN;
      const hash=/^https?:\/\/textures\.minecraft\.net\/texture\/([a-f0-9]{40,64})$/i.exec(texture.url)?.[1];
      if(hash)bytes=localFile(base,['appearance',hash],16384);
      if(bytes?.length===16384)return {rgba:bytes,slim:arms===0?texture.metadata?.model==='slim':slim};
    }
    if(bytes?.length===16384)return {rgba:bytes,slim};
  }catch{}
}
function skinReader(root,appData){
  const base=path.join(root,'client');
  const defaults=new Map();
  return async (name,profile)=>{
    const choice=selected(base,name,profile)||{model:'steve',slim:false};
    if(choice.rgba)return choice;
    try{
      if(!defaults.has(choice.model)){
        const jar=await require('./assets.cjs').localGraphics(appData);
        if(!jar)return null;
        const zip=new Zip(jar);
        const entry=zip.getEntry('assets/minecraft/textures/entity/'+choice.model+'.png');
        if(!entry||entry.header.size>131072)return null;
        const png=entry.getData();
        if(png.readUInt32BE(16)!==64||![32,64].includes(png.readUInt32BE(20)))return null;
        defaults.set(choice.model,png);
      }
      return {png:defaults.get(choice.model),slim:choice.slim};
    }catch{return null;}
  };
}
module.exports={selected,skinReader};
