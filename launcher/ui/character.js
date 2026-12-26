/* Local 3D preview. Angles in radians. X right, Y down, Z towards the viewer. */
const Character = (() => {
  const plus=(a,b)=>a.map((v,i)=>v+b[i]);
  const minus=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const rotateY=([x,y,z],r)=>[x*Math.cos(r)+z*Math.sin(r),y,z*Math.cos(r)-x*Math.sin(r)];
  const rotateX=([x,y,z],r)=>[x,y*Math.cos(r)-z*Math.sin(r),z*Math.cos(r)+y*Math.sin(r)];
  const rotateZ=([x,y,z],r)=>[x*Math.cos(r)-y*Math.sin(r),y*Math.cos(r)+x*Math.sin(r),z];
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const palettes=[
    ['#dc193a','#80142b','#ff4b57','#252430','#131520','#373342'],
    ['#49add2','#27648c','#91ddfc','#2b3750','#162138','#4b5e7d'],
    ['#f3d09d','#c07543','#ffe5be','#37343e','#241c2a','#514253']
  ];
  const head=[
    'hkihhkhi','hhkkiiih','irrrrrii','ihkikiih','skisshks','swbssbws','swcsscws','ssssssss'
  ];
  const sides=[
    'khhiihhh','hkhiihik','rrrrrrrr','iihhiihh','hhiihkhh','shsshihh','sskkiikh','ssshihih'
  ];
  const shirt=['DDDDDDDD','DsDDDDsD','DDLLLLDD','DWLDDLWD','DWLDDLWD','DWLDDLWD','DWLDDLLD','DLDLLDLD','DDDbbDDD','DbLLLLbD','DbbbbbbD','LLLLLLLL'];
  const capePatterns=[
    ['..........','.####.###.','..###..##.','.##..##.#.','.####.###.','.##...#.#.','.###..###.','....#.....','.....#....','..........'],
    ['..........','....##....','...#..#...','..#....#..','.#..##..#.','..#....#..','...#..#...','....##....','..........','..........'],
    ['..........','......##..','.....##...','....##....','...#####..','....###...','....##....','...##.....','..##......','..........']
  ];
  function tint(hex,v=1,hot=0){
    const c=parseInt(hex.slice(1,7),16);
    const channel=(x,m)=>Math.round(clamp(x*v+hot*m,0,255));
    return 'rgb('+channel(c>>16,1)+','+channel((c>>8)&255,.64)+','+channel(c&255,.35)+')';
  }
  function noise(x,y,f){let n=Math.sin(87.32*x+475*y+f*1135.41+42.78)*19693.5;return n-Math.floor(n);}
  function texture(s,part,face,x,y,layer){
    const [red,maroon,lred,base,dark,high]=palettes[s.look||0];
    const c={h:'#402924',k:'#2a191b',i:'#533632',r:red,s:'#f6c097',w:'#ffefdf',b:'#1e151b',c:'#402c29',D:base,L:dark,W:'#eae6ec'};
    const front=face===0,side=face===1||face===3;
    if(part==='cape'){
      if(face===2){
        if(y===15||x===0||x===9)return s.cape===2?'#5086ae':s.cape===3?'#ddb871':'#8c1329';
        if(s.cape!==1&&y>=2&&y<=11&&capePatterns[s.cape-1][y-2][x]==='#')return s.cape===2?'#97e4ff':'#ffe6ad';
        return y<2?'#151523':x%4===0?'#25202f':'#201c2b';
      }
      return s.cape===2?'#335a79':s.cape===3?'#895936':'#8c1329';
    }
    if(s.skin){
      const f=part==='head'?[0,0,8,8,8,32,0]:
        part==='body'?[16,16,8,12,4,16,32]:
        part==='armR'?[40,16,4,12,4,40,32]:part==='armL'?[32,48,4,12,4,48,48]:
        part==='legR'?[0,16,4,12,4,0,32]:[16,48,4,12,4,0,48];
      let [u,v,w,h,d]=f;
      if(part.startsWith('arm')&&s.skin.slim)w=3;
      if(layer){u=f[5];v=f[6];}
      if(s.skin.h===32){
        if(layer&&part!=='head')return '';
        if(!layer&&part.endsWith('L')){
          u=part==='legL'?0:40;v=16;
          face=face===1?3:face===3?1:face;
          x=(side?d:w)-1-x;
        }
      }
      const dx=[d,d+w,d+w+d,0,d,d+w][face];
      const px=4*((v+(face>=4?0:d)+y)*64+u+dx+x),b=s.skin.data;
      if(b[px+3]<120)return layer?'':'#281e22';
      return '#'+[b[px],b[px+1],b[px+2]].map(a=>a.toString(16).padStart(2,'0')).join('');
    }
    if(layer){
      if(part==='head'){
        if(face===4)return noise(x,y,6)>.57?c.h:c.k;
        if(face===5)return '';
        if(y===2)return (side||face===2)?(x%4===2?lred:red):(x===0||x===7?maroon:'');
        if(y<2||(front&&((y===3&&x!==3&&x!==6)||(y===4&&(x===1||x===5))))||(side&&y<4)||(!front&&!side&&y<6))
          return noise(x,y,8)>.55?c.h:c.i;
      }
      return '';
    }
    if(part==='head'){
      if(face===4)return c.h;
      if(face===5)return '#bc846d';
      if(face===2)return y===2?red:y<7?(x%3===0?c.k:c.h):'#8e5d50';
      return c[(front?head:sides)[y][face===3?7-x:x]]||c.h;
    }
    if(part==='body'){
      if(front)return c[shirt[y][x]]||base;
      return y===0?high:y===11?dark:base;
    }
    if(part.startsWith('arm')){
      if(face===4)return high;
      if(face===5)return '#cf8e68';
      if(y>=10)return y===10?'#cc8c67':'#ffcb9d';
      if(y===9)return dark;
      if((y===7||y===8)&&(x===1||x===2)&&face!==2)return y===7?red:maroon;
      if(face===2&&y===8)return maroon;
      return y<3&&side?high:base;
    }
    if(face===5)return '#bbb7c6';
    if(y>=8){
      if(y===8&&x!==0&&x!==3)return '#393747';
      if(y===9&&side)return '#acabc3';
      if(y===10&&front)return '#e2e1eb';
      return y===11?'#c9c7d7':'#fcf9ff';
    }
    return y===5&&side?'#282636':y<2?'#181623':'#222030';
  }
  const faceRects=([x,y,z])=>[
    [[-x,-y,z],[x,-y,z],[-x,y,z],[0,0,1]],
    [[x,-y,z],[x,-y,-z],[x,y,z],[1,0,0]],
    [[x,-y,-z],[-x,-y,-z],[x,y,-z],[0,0,-1]],
    [[-x,-y,-z],[-x,-y,z],[-x,y,-z],[-1,0,0]],
    [[-x,-y,-z],[x,-y,-z],[-x,-y,z],[0,-1,0]],
    [[-x,y,z],[x,y,z],[-x,y,-z],[0,1,0]]
  ];
  function makeBlocks(s,yaw){
    const list=[];
    function box(part,center,size,pivot,angles=[0,0,0],layer=false){
      const transform=p=>rotateY(rotateX(rotateZ(p,angles[2]),angles[0]),angles[1]);
      const offset=plus(transform(minus(center,pivot)),pivot);
      const project=p=>rotateX(rotateY(plus(transform(p),offset),yaw),-.092);
      const expanded=size.map(q=>(q+(layer?(part==='head'?.87:.42):0))*.5);
      const mesh=faceRects(expanded);
      const faces=[];
      mesh.forEach(([a,b,c,normal],index)=>{
        const nn=rotateX(rotateY(transform(normal),yaw),-.092);
        if(nn[2]<.001)return;
        const A=project(a),B=project(b),C=project(c);
        faces.push({A,B,C,index,nn,w:index===1||index===3?size[2]:size[0],h:index>=4?size[2]:size[1]});
      });
      list.push({part,depth:project([0,0,0])[2]+(layer?.06:0),faces,layer});
    }
    function limb(part,center,size,pivot,rot){
      box(part,center,size,pivot,rot);
      if(s.skin||part==='head')box(part,center,size,pivot,rot,true);
    }
    const stride=s.walk||0;
    if(s.cape)box('cape',[0,0,-2.62],[10,16,1],[0,-8,-2.62],[-.275,0,0]);
    limb('legR',[-2,10,0],[4,12,4],[-2,4,0],[.09+stride,0,.082]);
    limb('legL',[2,10,0],[4,12,4],[2,4,0],[-.09-stride,0,-.082]);
    limb('body',[0,-2,0],[8,12,4],[0,-2,0]);
    const arm=s.skin?.slim?3:4,ax=4.2+arm/2;
    limb('armR',[-ax,-2,0],[arm,12,4],[-ax,-7,0],[-.075-stride,0,s.wave||.176]);
    limb('armL',[ax,-2,0],[arm,12,4],[ax,-7,0],[.075+stride,0,-.176]);
    limb('head',[0,-12,0],[8,8,8],[0,-8,0],[.012,-.13,-.023]);
    return list.sort((a,b)=>a.depth-b.depth);
  }
  // Decode each skin once. All visible faces share one small texture upload
  // per pose, instead of setting a CSS colour and drawing every texel.
  const surfaces=new WeakMap();
  function prepare(ctx,s){
    let atlas=surfaces.get(ctx);
    if(!atlas){
      const sheet=document.createElement('canvas');
      sheet.width=sheet.height=128;
      const paint=sheet.getContext('2d');
      atlas={sheet,paint,image:paint.createImageData(128,128),tiles:new Map()};
      surfaces.set(ctx,atlas);
    }
    if(atlas.skin!==s.skin||atlas.look!==s.look||atlas.cape!==s.cape){
      atlas.tiles.clear();atlas.blocks=null;
      atlas.skin=s.skin;atlas.look=s.look;atlas.cape=s.cape;
    }
    if(atlas.blocks&&s.yaw===atlas.yaw&&s.walk===atlas.walk&&s.wave===atlas.wave)return atlas;
    atlas.yaw=s.yaw;atlas.walk=s.walk;atlas.wave=s.wave;
    const pixels=atlas.image.data;
    pixels.fill(0);
    let count=0;
    atlas.blocks=makeBlocks(s,s.yaw);
    for(const {part,faces,layer} of atlas.blocks)for(const face of faces){
      const {index:f,w,h,nn}=face,key=part+':'+f+':'+layer;
      let tile=atlas.tiles.get(key);
      if(!tile){
        tile=[];atlas.tiles.set(key,tile);
        for(let y=0;y<h;y++)for(let x=0;x<w;x++){
          const orig=texture(s,part,f,x,y,layer);
          if(!orig)continue;
          const rgb=parseInt(orig.slice(1,7),16);
          const shade=s.skin?1:part==='head'&&f<4&&y===4?.89:
            (part==='body'||part.startsWith('leg'))&&y<2?.78:1;
          tile.push({at:4*(y*128+x),r:rgb>>16,g:rgb>>8&255,b:rgb&255,shade,
            variation:(noise(x,y,f)-.5)*(s.skin?.025:.18)});
        }
      }
      if(!tile.length){face.empty=true;continue}
      face.tx=(count%8)*16;face.ty=Math.floor(count++/8)*16;
      const start=(face.ty*128+face.tx)*4;
      const gain=.64+.34*Math.max(0,dot(nn,[-.5,-.35,.8]))+.13*Math.max(0,dot(nn,[.88,-.25,.25]));
      const hot=Math.max(0,dot(nn,[.87,-.25,.34]))*10;
      for(const p of tile){
        const n=start+p.at,v=(gain+p.variation)*p.shade;
        pixels[n]=p.r*v+hot;pixels[n+1]=p.g*v+hot*.64;pixels[n+2]=p.b*v+hot*.35;pixels[n+3]=255;
      }
    }
    if(count)atlas.paint.putImageData(atlas.image,0,0,0,0,128,Math.ceil(count/8)*16);
    return atlas;
  }
  function facePaint(ctx,s,part,face,layer,logo,sheet){
    if(face.empty)return;
    const {A,B,C,index:f,nn,w,h}=face;
    const sunny=Math.max(0,dot(nn,[.87,-.25,.34]));
    ctx.save();ctx.transform((B[0]-A[0])/w,(B[1]-A[1])/w,(C[0]-A[0])/h,(C[1]-A[1])/h,A[0],A[1]);
    if(!layer){ctx.fillStyle='#252133';ctx.fillRect(-.01,-.01,w+.02,h+.02)}
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(sheet,face.tx,face.ty,w,h,0,0,w,h);
    if(!layer){
      const side=ctx.createLinearGradient(0,0,w,h*.15);
      side.addColorStop(0,'rgba(136,169,244,.14)');side.addColorStop(.25,'rgba(110,149,234,0)');
      side.addColorStop(.77,'rgba(12,9,24,.035)');side.addColorStop(1,'rgba(255,176,112,'+(.065+sunny*.14)+')');
      ctx.fillStyle=side;ctx.fillRect(0,0,w,h);
      if(part==='cape'&&s.cape===1&&f===2){ctx.drawImage(logo,.8,4,8.4,5.79);}
      ctx.lineWidth=.045;ctx.strokeStyle='rgba(200,218,250,.21)';ctx.strokeRect(0,0,w,h);
      ctx.fillStyle='rgba(244,239,255,.25)';ctx.fillRect(0,0,w,.045);
      ctx.fillStyle='rgba(255,213,160,.48)';ctx.fillRect(w-.05,0,.05,h);
    }
    ctx.restore();
  }
  function draw(ctx,s,logo,x,bottom,height){
    const scale=height/32.5;
    ctx.save();ctx.translate(x,bottom-16*scale);ctx.scale(scale,scale);
    ctx.save();ctx.translate(0,16);ctx.scale(1,.17);
    const shadow=ctx.createRadialGradient(0,0,1,0,0,12);
    shadow.addColorStop(0,'rgba(23,18,40,.75)');shadow.addColorStop(.55,'rgba(39,23,45,.4)');shadow.addColorStop(1,'rgba(20,21,51,0)');
    ctx.fillStyle=shadow;ctx.fillRect(-12,-12,24,24);ctx.restore();
    for (const dir of [-1,1]){
      const p=rotateX(rotateY([3*dir,16,-dir],s.yaw),-.092);
      ctx.save();ctx.translate(p[0],p[1]+.28);ctx.scale(1,.21);
      const foot=ctx.createRadialGradient(0,0,0,0,0,4.6);
      foot.addColorStop(0,'rgba(9,8,15,.7)');foot.addColorStop(1,'rgba(11,10,14,0)');
      ctx.fillStyle=foot;ctx.fillRect(-5,-5,10,10);ctx.restore();
    }
    const atlas=prepare(ctx,s);
    for(const block of atlas.blocks)for(const face of block.faces)facePaint(ctx,s,block.part,face,block.layer,logo,atlas.sheet);
    ctx.restore();
  }
  function avatar(ctx,s,x,y,n){
    ctx.save();ctx.beginPath();ctx.roundRect(x,y,n,n,n*.115);ctx.clip();ctx.translate(x,y);ctx.scale(n/8,n/8);
    for(let row=0;row<8;row++)for(let col=0;col<8;col++){
      const color=texture(s,'head',0,col,row,true)||texture(s,'head',0,col,row,false);
      ctx.fillStyle=tint(color,.96+(noise(col,row,0)-.5)*.11);ctx.fillRect(col,row,1.08,1.08);
    }
    ctx.restore();
  }
  async function decodeSkin(raw){
    if(!raw)return;
    let data=raw.rgba;
    if(raw.png){
      const bitmap=await createImageBitmap(new Blob([raw.png],{type:'image/png'}));
      try{
        if(bitmap.width!==64||![32,64].includes(bitmap.height))return;
        const layer=document.createElement('canvas');
        layer.width=64;layer.height=bitmap.height;
        const ctx=layer.getContext('2d',{willReadFrequently:true});
        ctx.drawImage(bitmap,0,0);
        data=ctx.getImageData(0,0,64,bitmap.height).data;
      }finally{bitmap.close()}
    }
    if(data&&[8192,16384].includes(data.length))return {data,h:data.length/256,slim:raw.slim};
  }
  return {draw,avatar,decodeSkin};
})();
