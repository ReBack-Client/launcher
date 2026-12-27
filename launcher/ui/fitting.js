'use strict';
const Fitting=(()=>{
  const tau=Math.PI*2;
  const movable=slot=>['head','face','back','wings','shield','accessory','orbit','pet','companion'].includes(slot);
  // Keep the 11-field format at rest. XYZ in skin pixels, packed in half-pixel steps.
  function placement(row){
    const n=row[11];
    if(!Number.isInteger(n)||n<0||n>=49**3)return [0,0,0];
    return [1,49,2401].map(p=>(Math.floor(n/p)%49-24)/2);
  }
  function placeItem(row,values){
    const [x,y,z]=values.map(v=>24+Math.round(2*Math.max(-12,Math.min(12,v))));
    const n=x+49*y+2401*z;
    if(n===58824)row.length=11;
    else row[11]=n;
  }
  // Keep the projected triangles from the latest preview only. Thumbnails and
  // read-only displays never register as interactive surfaces.
  const surfacesToPick=new WeakMap();
  function rememberModel(c,polys,row){
    const surface=surfacesToPick.get(c);
    if(!surface||!polys.length||c.globalAlpha<=.01)return;
    // The depth rasterizer replaces each face's three vertices with scratch
    // coordinates. Keep the original point references for pointer tests.
    surface.push({polys:polys.map(([a,b,d])=>[a,b,d]),id:row[0],local:c.getTransform().inverse()});
  }
  function directFit(node,select,stopSpin,contain=false){
    const c=node.getContext('2d'),layers=[];
    let active=null,step=1,yaw=0,bodyMask;
    const begin=(angle,unit,mask)=>{
      layers.length=0;surfacesToPick.set(c,layers);yaw=angle;step=unit;bodyMask=mask;
    };
    const skin=()=>layers.push(null);
    const locate=e=>{
      const b=node.getBoundingClientRect();
      const scale=contain?Math.min(b.width/node.width,b.height/node.height):b.width/node.width;
      const sy=contain?scale:b.height/node.height;
      const x=(e.clientX-b.left-b.width/2)/scale+node.width/2;
      const y=(e.clientY-b.top-b.height/2)/sy+node.height/2;
      for(let j=layers.length-1;j>=0;j--){
        const layer=layers[j];
        if(!layer){
          if(j&&bodyMask?.(x,y))return;
          continue;
        }
        const p=layer.local.transformPoint({x,y});
        for(const [a,b,d] of layer.polys){
          const dx=p.x-a[0],dy=p.y-a[1],bx=b[0]-a[0],by=b[1]-a[1],cx=d[0]-a[0],cy=d[1]-a[1];
          const det=bx*cy-cx*by;
          if(Math.abs(det)<1e-12)continue;
          const u=(dx*cy-dy*cx)/det,v=(dy*bx-dx*by)/det;
          if(u>=0&&v>=0&&u+v<=1)return {id:layer.id,unit:step*scale};
        }
      }
    };
    const grab=e=>{
      const hit=locate(e);
      if(!hit)return;
      const edit=select(hit.id);
      if(!edit)return;
      stopSpin();
      return {...edit,unit:hit.unit};
    };
    node.addEventListener('contextmenu',e=>e.preventDefault());
    node.addEventListener('pointerdown',e=>{
      if(active||!e.isPrimary||![0,2].includes(e.button))return;
      const hit=grab(e);
      if(!hit)return;
      active={...hit,angle:yaw,pos:placement(hit.row),x:e.clientX,y:e.clientY,depth:e.button===2,pointer:e.pointerId};
      node.setPointerCapture(e.pointerId);node.style.cursor='grabbing';
      e.preventDefault();e.stopImmediatePropagation();
    },true);
    node.addEventListener('pointermove',e=>{
      if(!active){if(!e.buttons)node.style.cursor=locate(e)?'move':'grab';return}
      if(active.pointer!==e.pointerId)return;
      const {x,y,pos:[a,b,d],angle,unit,depth,row,change}=active;
      const dx=(e.clientX-x)/unit,dy=(y-e.clientY)/unit;
      const old=row[11];
      placeItem(row,depth?[a,b,d+dy]:[a+dx*Math.cos(angle),b+dy,d+dx*Math.sin(angle)]);
      if(old!==row[11])change();
      e.stopImmediatePropagation();
    },true);
    const release=e=>{if(active?.pointer===e.pointerId){active=null;node.style.cursor='grab'}};
    for(const event of ['pointerup','pointercancel','lostpointercapture'])node.addEventListener(event,release);
    node.addEventListener('wheel',e=>{
      if(e.ctrlKey||!e.deltaY)return;
      const hit=active||grab(e);if(!hit)return;
      const {row,change}=hit;
      const value=Math.min(30,Math.max(10,Math.round(row[4]*20)-Math.sign(e.deltaY)))/20;
      if(row[4]!==value){row[4]=value;change()}
      e.preventDefault();e.stopImmediatePropagation();
    },{capture:true,passive:false});
    return {begin,skin};
  }
  const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
  const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  const mix=(a,b,k)=>a.map((v,j)=>v+(b[j]-v)*k);
  // Match guardian.rs. Geometry, finger pivots and light anchors are shared
  // by the renderer, product thumbnails, wardrobe and the game.
  function guardian(c,parts,x,y,unit,yaw,t,row,thumb,original,front,split,travel){
    const idle=1-travel;
    const polys=[],lights=[],a=rgb(row[1]),b=rgb(row[2]),co=Math.cos(yaw),si=Math.sin(yaw);
    const f=row[8]===2?.5+.5*Math.sin(t*2):0;
    const palette=[mix(a,b,row[8]===1?.22:f),mix(b,a,f)];
    let sparks=0;
    for(const part of parts){
      const {rig,pos,flex,name,positions}=part,sign=Math.sign(rig);
      if(name==='heart'||name==='star'){
        sparks++;
        if((sparks*13%30)>=row[7]*30)continue;
      }
      const tint=original||part.dye<0?part.color:palette[part.dye];
      let [ox,oy,oz]=pos,az=0,ay=0,ax=0,fold=0,bend=0,k=1;
      const {elbow}=part;
      if(sign){
        const index=Math.abs(rig)-1,phase=t*1.63+index*1.31;
        az=sign*(.054*Math.sin(phase)+.032*Math.sin(t*1.63));
        ay=sign*(.055+.135*Math.sin(phase+.91));
        ax=.055*Math.cos(phase+.42);
        if(elbow)fold=sign*(.012+.123*Math.sin(phase-.61))-ay;
        if(flex)bend=sign*.205*Math.sin(phase*1.62+flex[1]*4);
        az*=idle;
        ax=ax*idle+travel*[.34,.04,-.32][index];
        ay=ay*idle-sign*travel*[.78,.91,.82][index];
        fold=fold*idle-sign*.49*travel;
        bend=bend*idle+sign*.14*travel;
      }else if(name==='core')k=1+idle*.055*Math.sin(t*3.2);
      else{
        const phase=19*ox+7*oy;
        ox*=row[6];oy+=idle*.041*Math.sin(t*2.35+phase);oz+=idle*.03*Math.sin(t*1.7+phase);
        if(Math.abs(ox)>.22&&travel){
          const angle=-travel*.76*Math.sign(ox),c=Math.cos(angle),s=Math.sin(angle);
          [ox,oz]=[c*ox+s*oz,c*oz-s*ox];
        }
        k=name==='star'?.81+idle*.36*Math.sin(t*4.3+phase):1+idle*.1*Math.sin(t*3+phase);
      }
      const cz=Math.cos(az),sz=Math.sin(az),cy=Math.cos(ay),sy=Math.sin(ay),cf=Math.cos(bend),sf=Math.sin(bend);
      const cx=Math.cos(ax),sx=Math.sin(ax),ce=Math.cos(fold),se=Math.sin(fold);
      function project(points,j){
        let u=points[j],v=points[j+1],w=points[j+2];
        if(flex){
          const dx=u-flex[0],dy=v-flex[1];
          u=flex[0]+cf*dx-sf*dy;v=flex[1]+sf*dx+cf*dy;
        }
        if(elbow){
          const dx=u-elbow[0],dz=w-elbow[2];
          u=elbow[0]+ce*dx+se*dz;w=elbow[2]+ce*dz-se*dx;
        }
        const h=u*cy+w*sy,d=w*cy-u*sy,g=v*cx-d*sx;
        const X=ox+k*(h*cz-g*sz),Y=oy+k*(h*sz+g*cz),Z=oz+k*(d*cx+v*sx);
        const z=co*Z-si*X;
        return [co*X+si*Z,-Y+z*.065,z+Y*.065];
      }
      for(let j=0;j<positions.length;j+=9){
        const p=project(positions,j),q=project(positions,j+3),r=project(positions,j+6);
        if(!thumb&&front!==((p[2]+q[2]+r[2])/3>=split))continue;
        let color=tint;
        if(name==='shell'){
          const ux=q[0]-p[0],uy=q[1]-p[1],uz=q[2]-p[2],vx=r[0]-p[0],vy=r[1]-p[1],vz=r[2]-p[2];
          const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
          const gain=.62+.43*Math.abs((.16*nx-.48*ny+.86*nz)/(Math.hypot(nx,ny,nz)||1));
          color=tint.map(channel=>channel*gain);
        }
        polys.push([p,q,r,color]);
      }
      if(part.lights&&(co>0||name==='heart'||name==='star')){
        const ink=name==='core'?'255,125,38':name==='heart'?'255,63,90':tint.map(Math.round).join(',');
        for(const pt of part.lights){
          const p=project(pt,0);
          if(thumb||front===(p[2]>=split))lights.push([p,pt[3],pt[4],ink,name==='core']);
        }
      }
    }
    c.save();c.translate(x,y);
    if(thumb){c.scale(unit/3.15,unit/3.15);c.translate(0,.29)}
    else c.scale(unit,unit);
    if(!thumb)rememberModel(c,polys,row);
    RebackModelDepth(c,polys);
    c.globalCompositeOperation='lighter';
    for(const [[x,y],r,opacity,color,core] of lights){
      const glow=c.createRadialGradient(x,y,0,x,y,r);
      glow.addColorStop(0,'rgba('+color+','+(core?0:opacity)+')');
      if(core)glow.addColorStop(.33,'rgba('+color+','+opacity*.48+')');
      glow.addColorStop(.5,'rgba('+color+','+opacity*.25+')');
      glow.addColorStop(1,'rgba('+color+',0)');
      c.fillStyle=glow;c.fillRect(x-r,y-r,2*r,2*r);
    }
    c.restore();
  }
  function displayFrame(name,t){
    if(name.startsWith('tally')){
      // Sample readout in the store only. The client uses its own match events.
      const sample=7;
      const digit=+String(sample).padStart(3,'0')[+name[5]];
      return !!([63,6,91,79,102,109,125,7,127,111][digit]&(1<<+name[6]));
    }
    if(name.startsWith('seq'))return name==='seq'+(Math.floor(t*4)%8);
    const time=t%11,sec=Math.floor(time);
    if(name==='blast')return time>=10.35&&time<10.8;
    if(!name.startsWith('led'))return true;
    return (time<10.35||time>=10.8)&&!!(Number(name.slice(3))&(1<<sec));
  }
  const glassOrbs=new Set(["rb.gyro","rb.cinder","rb.vesper","rb.solstice","rb.saturn","rb.umbra","rb.wisp","rb.prism","rb.isle","rb.carp","rb.tnt","rb.luna","rb.c01","rb.c02","rb.c03","rb.c04","rb.c05","rb.c06","rb.c07","rb.c08","rb.c09","rb.c10","rb.z13","rb.z14","rb.z15","rb.z16","rb.z17","rb.z18","rb.e49","rb.e50","rb.e51","rb.e52","rb.e53","rb.e54","rb.e55","rb.e56","rb.e57","rb.e58","rb.e59","rb.e60","rb.dk14","rb.dk69","rb.dk70","rb.dk71","rb.dk72","rb.dk73","rb.dk74","rb.dk75","rb.dk76","rb.dk77","rb.dk78","rb.dk79","rb.dk80","rb.ec131","rb.ec132","rb.ec133","rb.ec134","rb.ec135","rb.ec136","rb.ec137","rb.ec138","rb.ec139","rb.ec140","rb.ec141","rb.ec142","rb.ec143","rb.ec144","rb.ec145","rb.ec146","rb.ec147","rb.ec148","rb.ec149","rb.ec150","rb.hv091","rb.hv092","rb.hv093","rb.hv094","rb.hv095","rb.hv096","rb.hv097","rb.hv098","rb.hv099","rb.hv100"]);
  function shape(c,parts,x,y,unit,yaw,t,row,thumb,original,width=1,project=null,layer=null){
    const orbit=typeof globalThis.RebackOrbTexture==='function'&&glassOrbs.has(row[0]);
    const core=orbit&&row[0].startsWith('rb.ec')?Number(row[0].slice(5))-131:-1;
    const polys=[],a=rgb(row[1]),b=rgb(row[2]),f=row[8]===2?.5+.5*Math.sin(t*2):0;
    const co=Math.cos(yaw),si=Math.sin(yaw);
    let minX=1e5,maxX=-1e5,minY=1e5,maxY=-1e5;
    for(const part of parts){
      if(part.level&&!thumb&&part.level>(globalThis.RebackStage?.[row[0]]??4))continue;
      if(!displayFrame(part.name,t))continue;
      const pts=part.positions,center=part.pos;
      const lens=core>=0&&part.name==='shell';
      const tile=part.etch!=null?globalThis.RebackEtching?.(part.etch):orbit?globalThis.RebackOrbTexture(lens?(original?core:22):part.name==='shine'?23:part.dye===1?21:20):null;
      const reach=part.etch!=null?[16,8,9,14,6,6,9,9,9,4][Math.floor(part.etch/10)]:lens?(core===2?1.86:core===18?1.34:1.55):3.8;
      const floatY=part.name==='float'?.03*Math.sin(t*2):part.name==='shard'?.014*Math.sin(t*2.7):part.name==='drop'?.016*Math.cos(t*4.8):0;
      const shift=part.name==='slide'?.075*Math.sin(t*1.6):0;
      const zoom=(part.name==='pulse'?.92+.08*Math.cos(t*2.4):1)*(core>=0?1.14:1);
      const tint=original&&part.name!=='box'?part.color:part.dye===0?mix(a,b,f):part.dye===1?mix(b,a,f):part.color;
      const angle=lens?.13*Math.sin(t*1.2):part.name==='silk'?.155*Math.sin(2.3*t):part.name==='hour'?-.1*t:part.name==='minute'?-1.2*t:
        part.name==='spin'?t:part.name==='reverse'?-.65*t:part.name==='pendulum'?.38*Math.sin(1.7*t):
        part.name==='shine'?.092*Math.sin(t*1.3):part.name==='crescent'?.38*Math.sin(t*1.6):part.name.startsWith('bee_')?Math.sin(t*13)*.42*(part.name==='bee_l'?-1:1):0;
      const flap=lens?0:part.name.startsWith('wing_')?Math.sin(t*2)*.23*(part.name==='wing_l'?-1:1):
        ['moon','gimbal_a','shell','pearl'].includes(part.name)?t:part.name==='gimbal_b'?-.8*t:0;
      const ca=zoom*Math.cos(angle),sa=zoom*Math.sin(angle),cf=Math.cos(flap),sf=Math.sin(flap);
      for(let j=0;j<pts.length;j+=9){
        const q=[];
        for(let i=j;i<j+9;i+=3){
          const dx=pts[i]*ca-pts[i+1]*sa,dy=pts[i]*sa+pts[i+1]*ca;
          const vx=center[0]+dx*cf+pts[i+2]*sf+shift,vy=center[1]+dy+floatY,vz=center[2]+pts[i+2]*cf-dx*sf;
          if(project){q.push(project(vx,vy,vz));continue}
          const u=(vx*co+vz*si)*width,z=(vz*co-vx*si)*width,v=-vy+z*(thumb?.34:.105);
          minX=Math.min(minX,u);minY=Math.min(minY,v);maxX=Math.max(maxX,u);maxY=Math.max(maxY,v);q.push([u,v,z+vy*(thumb?.34:.105)]);
        }
        const [[u,v,z],[u1,v1,z1],[u2,v2,z2]]=q;
        if(layer!==null && layer!==(z+z1+z2>0))continue;
        const nx=(v1-v)*(z2-z)-(z1-z)*(v2-v),ny=(z1-z)*(u2-u)-(u1-u)*(z2-z),nz=(u1-u)*(v2-v)-(v1-v)*(u2-u);
        const light=part.name==='shine'?1:.62+.42*Math.abs((-.38*nx-.58*ny+.72*nz)/(Math.hypot(nx,ny,nz)||1));
        if(tile){
          const point=(d,sign)=>39.5+Math.max(-39,Math.min(39,sign*(pts[j+d]*16)*39/reach));
          const tx=point(0,1),ty=point(1,-1);
          const uv=[tile,tx,ty,point(3,1)-tx,point(4,-1)-ty,point(6,1)-tx,point(7,-1)-ty];
          const half=Math.abs((-.41*nx-.43*ny+.8*nz)/(Math.hypot(nx,ny,nz)||1));
          const spec=73*Math.pow(half,19);
          const col=lens?(original?[255,255,255]:a.map(v=>v*1.17+20)):tint.map(v=>v*(light*1.16+.08)+spec);
          polys.push([...q,col,uv]);
        }else polys.push([...q,tint.map(n=>n*light)]);
      }
    }
    if(thumb){unit=unit/Math.max(maxX-minX,maxY-minY,.01);x-=unit*(minX+maxX)/2;y-=unit*(minY+maxY)/2}
    c.save();c.translate(x,y);c.scale(unit,unit);
    if(!thumb)rememberModel(c,polys,row);
    RebackModelDepth(c,polys);c.restore();
  }
  async function decode(file){
    if(file.size>4194304||!['image/gif','image/png'].includes(file.type))throw Error('format');
    const data=new Uint8Array(await file.arrayBuffer());
    const dv=new DataView(data.buffer),gif=file.type==='image/gif';
    const w=gif?dv.getUint16(6,true):dv.getUint32(16),h=gif?dv.getUint16(8,true):dv.getUint32(20);
    if(w>512||h>512||!w||!h||!(w*16===h*10||w===h*2))throw Error('size');
    const decoder=new ImageDecoder({data,type:file.type});
    try{
      await decoder.tracks.ready;await decoder.completed;
      const count=decoder.tracks.selectedTrack.frameCount;
      if(!count||count>120||count*w*h*4>16777216)throw Error('limit');
      const frames=new Uint8Array(count*10240),durations=[];
      const node=canvas(40,64),c=node.getContext('2d',{willReadFrequently:true});c.imageSmoothingEnabled=false;
      for(let j=0;j<count;j++){
        const {image}=await decoder.decode({frameIndex:j});
        try{
          c.clearRect(0,0,40,64);
          if(w===h*2)c.drawImage(image,w/64,w/64,10*w/64,16*w/64,0,0,40,64);
          else c.drawImage(image,0,0,40,64);
          frames.set(c.getImageData(0,0,40,64).data,j*10240);
          durations.push(Math.max(10,Math.min(60000,Math.round((image.duration||100000)/1000))));
        }finally{image.close()}
      }
      return {frames,durations};
    }finally{decoder.close()}
  }
  function create(s,node){
    const images=new Map(),clocks=new Map(),cache=new Map();
    let dead=false,anim=0,last=0,zoom=1,spin=false,yaw=-.29,drag,pose=0,armTravel=0,custom,observer;
    const picking=directFit(node,id=>s.compare?null:s.grab?.(id),()=>{spin=false});
    const sheet=async name=>{
      if(!images.has(name))images.set(name,window.reback.shop({action:'asset',name}).then(async bytes=>{
        if(dead||!bytes)return;
        const img=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
        if(dead)img.close();else return img;
      }).catch(()=>null));
      return images.get(name);
    };
    function setCustom(data){
      if(!data?.frames)return;
      const image=canvas(40*data.durations.length,64),ctx=image.getContext('2d');
      data.durations.forEach((v,i)=>ctx.putImageData(new ImageData(new Uint8ClampedArray(data.frames.buffer,data.frames.byteOffset+i*10240,10240),40,64),40*i,0));
      custom={image,times:data.durations,period:data.durations.reduce((a,b)=>a+b,0)};
    }
    async function assets(item,thumb=false){
      if(item.slot==='trail')return {};
      const layers=item.fx?.layers;
      if(layers){
        const results={};
        for(const [k,name]of Object.entries(layers)){
          if(thumb){
            const bytes=await window.reback.shop({action:'asset',name});
            if(!bytes||dead)return null;
            const f=Math.floor(item.fx.frames*.52),n=item.fx.cellPx;
            results[k]=await createImageBitmap(new Blob([bytes],{type:'image/png'}),f%item.fx.columns*n,Math.floor(f/item.fx.columns)*n,n,n);
          }else results[k]=await sheet(name);
        }
        return results;
      }
      const path=thumb&&item.texture?item.texture:item.animation?.sheet||item.texture;
      return path?{main:await sheet(path)}:{};
    }
    const ready=new Map();
    function load(i){
      if(!ready.has(i.id)){
        ready.set(i.id,null);
        assets(i).then(a=>{if(!dead)ready.set(i.id,a)}).catch(()=>{});
      }
      return ready.get(i.id);
    }
    const cut=canvas(160,160),cx=cut.getContext('2d');
    function stamp(c,img,sx,sy,w,h,x,y,width,height,row,t,tint){
      if(!img)return;
      cx.clearRect(0,0,w,h);cx.drawImage(img,sx,sy,w,h,0,0,w,h);
      if(tint||row[8]){
        const gr=cx.createLinearGradient(0,0,0,h);
        let a=row[1],b=row[2];
        if(row[8]===2)a=b='rgb('+mix(rgb(a),rgb(b),.5+.5*Math.sin(t*2)).join(',')+')';
        gr.addColorStop(0,a);gr.addColorStop(1,row[8]?b:a);
        cx.globalCompositeOperation='multiply';cx.fillStyle=gr;cx.fillRect(0,0,w,h);
        cx.globalCompositeOperation='destination-in';cx.drawImage(img,sx,sy,w,h,0,0,w,h);cx.globalCompositeOperation='source-over';
      }
      c.drawImage(cut,0,0,w,h,x,y,width,height);
    }
    // Worn items and their stationary fitting-room samples also ship with the web shop.
    // Draw the same silhouettes used by the game atlas, at preview resolution.
    function easternMark(c,type,x,y,w,h,angle,col,alpha){
      if(alpha<.002)return;
      c.save();c.globalAlpha=alpha;c.translate(x,y);c.rotate(angle);c.scale(w,h);
      c.fillStyle=c.strokeStyle=col;c.lineWidth=.11;
      const oval=(x,y,a,b)=>{c.beginPath();c.ellipse(x,y,a,b,0,0,tau);c.fill()};
      const shape=pts=>{c.beginPath();for(const p of pts)c.lineTo(...p);c.closePath();c.fill()};
      if(type==='moth'){
        for(const s of [-1,1]){
          shape([[0,0],[.55*s,-.79],[s,-.9],[.87*s,-.16],[.52*s,.1],[.8*s,.46],[.42*s,.85],[0,.2]]);
          c.fillStyle='#fffe';oval(.54*s,-.28,.13,.19);c.fillStyle=col;
        }
        c.fillStyle='white';oval(0,0,.08,.56);
      }else if(type==='spirit'){
        oval(0,-.24,.65,.69);shape([[-.65,-.27],[.65,-.27],[.56,.91],[.22,.62],[-.18,.88],[-.52,.68]]);
        c.fillStyle='#251846';oval(-.26,-.19,.1,.16);oval(.26,-.19,.1,.16);
      }else if(type==='flame'){
        c.beginPath();c.moveTo(.12,-1);c.bezierCurveTo(.12,-.33,1.34,.1,.56,.77);
        c.quadraticCurveTo(-.12,1.36,-.68,.64);c.quadraticCurveTo(-.93,.36,-.58,-.34);
        c.lineTo(-.37,.1);c.quadraticCurveTo(-.37,-.45,.12,-1);c.fill();
        c.fillStyle='#fffeed';c.scale(.48,.62);c.translate(0,.52);
        shape([[0,-1],[.64,.13],[.52,.62],[0,.91],[-.64,.52],[-.45,.07]]);
      }else if(type==='bloom'||type==='lotus'){
        for(let j=0;j<5;j++){oval(0,-.52,.32,.49);c.rotate(tau/5)}
        c.fillStyle='#fff5bc';oval(0,0,.24,.24);
      }else if(type==='fish'){
        oval(0,0,.72,.54);shape([[-.48,0],[-1,-.58],[-.9,.05],[-1,.61]]);
        c.fillStyle='#fff6df';oval(.15,-.09,.21,.37);oval(-.26,.2,.17,.19);
        c.fillStyle='#262449';oval(.45,-.16,.071,.115);
      }else if(type==='coin'){
        oval(0,0,.9,.95);c.strokeStyle='#fff7bd';c.beginPath();c.arc(0,0,.71,0,tau);c.stroke();c.fillStyle='#603525';c.fillRect(-.22,-.22,.44,.44);
      }else if(type==='lamp'){
        oval(0,0,.78,.85);c.fillStyle='#693135';c.fillRect(-.43,-.92,.86,.18);c.fillRect(-.43,.74,.86,.18);
        c.fillStyle='#fff6ad';oval(0,0,.37,.73);c.fillRect(-.07,.92,.14,.4);
        for(let j=-1;j<2;j++)c.fillRect(-.74,.34*j,1.48,.043);
      }else if(type==='bubble'){c.beginPath();c.arc(0,0,.91,0,tau);c.stroke();oval(-.48,-.4,.15,.13)}
      else if(type==='blade'){
        shape([[0,-1],[.22,-.63],[.15,.42],[-.17,.42],[-.22,-.63]]);
        c.fillStyle='#ffe798';c.fillRect(-.56,.41,1.12,.12);c.fillRect(-.1,.54,.2,.42);
        c.fillStyle='#fff';shape([[0,-1],[.21,-.63],[0,.42]]);
      }else if(type==='gem'){
        shape([[0,-1],[.62,-.23],[.48,.62],[0,1],[-.51,.7],[-.72,-.09]]);
        c.fillStyle='#ffffff99';shape([[0,-1],[.62,-.23],[0,.64]]);
      }else if(type==='star'){
        shape([[0,-1],[.21,-.18],[1,0],[.2,.19],[0,1],[-.18,.21],[-1,0],[-.18,-.21]]);
      }else{
        c.beginPath();c.moveTo(0,1);c.bezierCurveTo(-.62,.24,-1,-1,0,type==='petal'?-.62:-1);
        c.bezierCurveTo(.88,-1,.86,.5,0,1);c.fill();c.fillStyle='#fff9';shape([[0,.93],[.08,.12],[-.04,-.55]]);
        if(type==='feather')for(let j=0;j<4;j++)c.fillRect(.04,j*.19-.32,.38,.04);
      }
      c.restore();
    }
    const eclipseScores=[[0,0,"Fire"],[0,1,"Dagger"],[0,2,"Spirit"],[0,3,"Crystal"],[0,4,"Petal"],[0,5,"Moth"],[1,6,"Leaf"],[1,0,"Fire"],[1,8,"Koi"],[1,9,"Star"],[1,10,"Feather"],[1,11,"Crystal"],[2,3,"Dagger"],[2,4,"Crystal"],[2,7,"Leaf"],[2,0,"Fire"],[2,10,"Star"],[2,12,"Crystal"],[3,5,"Spirit"],[3,1,"Dagger"],[3,11,"Fire"],[3,7,"Lotus"],[3,0,"Petal"],[3,13,"Star"],[4,7,"Blossom"],[4,2,"Star"],[4,0,"Lantern"],[4,9,"Crystal"],[4,11,"Feather"],[4,5,"Spirit"],[5,4,"Moth"],[5,1,"Fire"],[5,8,"Koi"],[5,6,"Leaf"],[5,13,"Lantern"],[5,0,"Dagger"],[6,1,"Dagger"],[6,12,"Crystal"],[6,3,"Petal"],[6,11,"Coin"],[6,7,"Blossom"],[6,10,"Feather"],[7,13,"Star"],[7,3,"Feather"],[7,0,"Fire"],[7,5,"Crystal"],[7,6,"Leaf"],[7,9,"Star"],[8,14,"Moth"],[8,4,"Lantern"],[8,8,"Koi"],[8,0,"Dagger"],[8,6,"Leaf"],[8,5,"Spirit"],[9,13,"Crystal"],[9,0,"Fire"],[9,4,"Star"],[9,12,"Crystal"],[9,6,"Leaf"],[9,9,"Coin"],[10,11,"Fire"],[10,4,"Spirit"],[10,8,"Bubble"],[10,9,"Crystal"],[10,0,"Star"],[11,7,"Petal"],[11,6,"Leaf"],[11,3,"Dagger"],[11,12,"Star"],[11,10,"Feather"],[12,11,"Coin"],[12,14,"Moth"],[12,1,"Dagger"],[12,8,"Koi"],[12,2,"Fire"],[13,13,"Star"],[13,7,"Blossom"],[13,0,"Fire"],[13,5,"Spirit"],[13,10,"Feather"],[14,0,"Fire"],[14,4,"Dagger"],[14,3,"Crystal"],[14,10,"Feather"],[14,12,"Star"],[15,7,"Lotus"],[15,5,"Spirit"],[15,1,"Dagger"],[15,11,"Fire"],[15,13,"Crystal"],[16,9,"Star"],[16,2,"Dagger"],[16,5,"Petal"],[16,3,"Coin"],[16,6,"Leaf"],[17,14,"Moth"],[17,4,"Star"],[17,0,"Lantern"],[17,12,"Crystal"],[17,8,"Bubble"],[18,3,"Coin"],[18,0,"Fire"],[18,7,"Blossom"],[18,9,"Crystal"],[18,10,"Feather"],[19,11,"Lantern"],[19,2,"Star"],[19,13,"Moth"],[19,5,"Coin"],[19,14,"Spirit"],[20,0,"Fire"],[20,3,"Coin"],[20,2,"Star"],[20,12,"Crystal"],[20,6,"Leaf"],[21,1,"Dagger"],[21,8,"Bubble"],[21,4,"Star"],[21,11,"Fire"],[21,6,"Leaf"],[22,7,"Petal"],[22,10,"Feather"],[22,8,"Koi"],[22,5,"Spirit"],[22,14,"Moth"],[23,0,"Crystal"],[23,13,"Star"],[23,11,"Fire"],[23,1,"Dagger"],[23,9,"Crystal"]],eclipseMarks=[[[0,-1,0.5878,0.809],[0.5878,0.809,-0.9511,-0.309],[-0.9511,-0.309,0.9511,-0.309],[0.9511,-0.309,-0.5878,0.809],[-0.5878,0.809,0,-1]],[[0,-1,0.866,0.5],[0.866,0.5,-0.866,0.5],[-0.866,0.5,0,-1],[0,1,-0.866,-0.5],[-0.866,-0.5,0.866,-0.5],[0.866,-0.5,0,1],[0,-0.42,0.3637,-0.21],[0.3637,-0.21,0.3637,0.21],[0.3637,0.21,0,0.42],[0,0.42,-0.3637,0.21],[-0.3637,0.21,-0.3637,-0.21],[-0.3637,-0.21,0,-0.42]],[[0,-1,0.2588,-0.9659],[0.2588,-0.9659,0.5,-0.866],[0.5,-0.866,0.7071,-0.7071],[0.7071,-0.7071,0.866,-0.5],[0.866,-0.5,0.9659,-0.2588],[0.9659,-0.2588,1,0],[1,0,0.9659,0.2588],[0.9659,0.2588,0.866,0.5],[0.866,0.5,0.7071,0.7071],[0.7071,0.7071,0.5,0.866],[0.5,0.866,0.2588,0.9659],[0.2588,0.9659,0,1],[0,1,-0.2588,0.9659],[-0.2588,0.9659,-0.5,0.866],[-0.5,0.866,-0.7071,0.7071],[-0.7071,0.7071,-0.866,0.5],[-0.866,0.5,-0.9659,0.2588],[-0.9659,0.2588,-1,0],[-1,0,-0.9659,-0.2588],[-0.9659,-0.2588,-0.866,-0.5],[-0.866,-0.5,-0.7071,-0.7071],[-0.7071,-0.7071,-0.5,-0.866],[-0.5,-0.866,-0.2588,-0.9659],[-0.2588,-0.9659,0,-1],[0,1,-0.1242,0.9659],[-0.1242,0.9659,-0.24,0.866],[-0.24,0.866,-0.3394,0.7071],[-0.3394,0.7071,-0.4157,0.5],[-0.4157,0.5,-0.4636,0.2588],[-0.4636,0.2588,-0.48,0],[-0.48,0,-0.4636,-0.2588],[-0.4636,-0.2588,-0.4157,-0.5],[-0.4157,-0.5,-0.3394,-0.7071],[-0.3394,-0.7071,-0.24,-0.866],[-0.24,-0.866,-0.1242,-0.9659],[-0.1242,-0.9659,0,-1],[0,1,0.1242,0.9659],[0.1242,0.9659,0.24,0.866],[0.24,0.866,0.3394,0.7071],[0.3394,0.7071,0.4157,0.5],[0.4157,0.5,0.4636,0.2588],[0.4636,0.2588,0.48,0],[0.48,0,0.4636,-0.2588],[0.4636,-0.2588,0.4157,-0.5],[0.4157,-0.5,0.3394,-0.7071],[0.3394,-0.7071,0.24,-0.866],[0.24,-0.866,0.1242,-0.9659],[0.1242,-0.9659,0,-1]],[[-0.68,0.56,-0.94,-0.46],[-0.94,-0.46,-0.37,0.04],[-0.37,0.04,0,-0.96],[0,-0.96,0.37,0.04],[0.37,0.04,0.94,-0.46],[0.94,-0.46,0.68,0.56],[0.68,0.56,-0.68,0.56],[-0.6,0.76,0.6,0.76],[0,-0.21,0.21,0],[0.21,0,0,0.21],[0,0.21,-0.21,0],[-0.21,0,0,-0.21]],[[0,-1,0.4339,0.901],[0.4339,0.901,-0.7818,-0.6235],[-0.7818,-0.6235,0.9749,0.2225],[0.9749,0.2225,-0.9749,0.2225],[-0.9749,0.2225,0.7818,-0.6235],[0.7818,-0.6235,-0.4339,0.901],[-0.4339,0.901,0,-1],[0,-0.43,0.3362,-0.2681],[0.3362,-0.2681,0.4192,0.0957],[0.4192,0.0957,0.1866,0.3874],[0.1866,0.3874,-0.1866,0.3874],[-0.1866,0.3874,-0.4192,0.0957],[-0.4192,0.0957,-0.3362,-0.2681],[-0.3362,-0.2681,0,-0.43]],[[0,-0.58,0.2588,-0.5447],[0.2588,-0.5447,0.5,-0.4503],[0.5,-0.4503,0.7071,-0.3253],[0.7071,-0.3253,0.866,-0.2],[0.866,-0.2,0.9659,-0.0922],[0.9659,-0.0922,1,0],[1,0,0.9659,0.0922],[0.9659,0.0922,0.866,0.2],[0.866,0.2,0.7071,0.3253],[0.7071,0.3253,0.5,0.4503],[0.5,0.4503,0.2588,0.5447],[0.2588,0.5447,0,0.58],[0,0.58,-0.2588,0.5447],[-0.2588,0.5447,-0.5,0.4503],[-0.5,0.4503,-0.7071,0.3253],[-0.7071,0.3253,-0.866,0.2],[-0.866,0.2,-0.9659,0.0922],[-0.9659,0.0922,-1,0],[-1,0,-0.9659,-0.0922],[-0.9659,-0.0922,-0.866,-0.2],[-0.866,-0.2,-0.7071,-0.3253],[-0.7071,-0.3253,-0.5,-0.4503],[-0.5,-0.4503,-0.2588,-0.5447],[-0.2588,-0.5447,0,-0.58],[0,-0.34,0.17,-0.2944],[0.17,-0.2944,0.2944,-0.17],[0.2944,-0.17,0.34,0],[0.34,0,0.2944,0.17],[0.2944,0.17,0.17,0.2944],[0.17,0.2944,0,0.34],[0,0.34,-0.17,0.2944],[-0.17,0.2944,-0.2944,0.17],[-0.2944,0.17,-0.34,0],[-0.34,0,-0.2944,-0.17],[-0.2944,-0.17,-0.17,-0.2944],[-0.17,-0.2944,0,-0.34],[0,-0.28,0,0.28]],[[0,-0.99,0.126,-0.957],[0.126,-0.957,0.2316,-0.8643],[0.2316,-0.8643,0.3021,-0.7293],[0.3021,-0.7293,0.3325,-0.5759],[0.3325,-0.5759,0.3291,-0.4289],[0.3291,-0.4289,0.3077,-0.3077],[0.3077,-0.3077,0.2894,-0.222],[0.2894,-0.222,0.2944,-0.17],[0.2944,-0.17,0.337,-0.1396],[0.337,-0.1396,0.4204,-0.1126],[0.4204,-0.1126,0.536,-0.0706],[0.536,-0.0706,0.665,0],[0.665,0,0.7826,0.103],[0.7826,0.103,0.8643,0.2316],[0.8643,0.2316,0.8918,0.3694],[0.8918,0.3694,0.8574,0.495],[0.8574,0.495,0.7658,0.5876],[0.7658,0.5876,0.6327,0.6327],[0.6327,0.6327,0.4805,0.6263],[0.4805,0.6263,0.3325,0.5759],[0.3325,0.5759,0.2069,0.4995],[0.2069,0.4995,0.1126,0.4204],[0.1126,0.4204,0.0476,0.3616],[0.0476,0.3616,0,0.34],[0,0.34,-0.0476,0.3616],[-0.0476,0.3616,-0.1126,0.4204],[-0.1126,0.4204,-0.2069,0.4995],[-0.2069,0.4995,-0.3325,0.5759],[-0.3325,0.5759,-0.4805,0.6263],[-0.4805,0.6263,-0.6327,0.6327],[-0.6327,0.6327,-0.7658,0.5876],[-0.7658,0.5876,-0.8574,0.495],[-0.8574,0.495,-0.8918,0.3694],[-0.8918,0.3694,-0.8643,0.2316],[-0.8643,0.2316,-0.7826,0.103],[-0.7826,0.103,-0.665,0],[-0.665,0,-0.536,-0.0706],[-0.536,-0.0706,-0.4204,-0.1126],[-0.4204,-0.1126,-0.337,-0.1396],[-0.337,-0.1396,-0.2944,-0.17],[-0.2944,-0.17,-0.2894,-0.222],[-0.2894,-0.222,-0.3077,-0.3077],[-0.3077,-0.3077,-0.3291,-0.4289],[-0.3291,-0.4289,-0.3325,-0.5759],[-0.3325,-0.5759,-0.3021,-0.7293],[-0.3021,-0.7293,-0.2316,-0.8643],[-0.2316,-0.8643,-0.126,-0.957],[-0.126,-0.957,0,-0.99],[0,-0.47,0.407,0.235],[0.407,0.235,-0.407,0.235],[-0.407,0.235,0,-0.47]],[[0,-0.99,0.1168,-0.8872],[0.1168,-0.8872,0.1721,-0.6423],[0.1721,-0.6423,0.1665,-0.4021],[0.1665,-0.4021,0.17,-0.2944],[0.17,-0.2944,0.2649,-0.3453],[0.2649,-0.3453,0.4702,-0.4702],[0.4702,-0.4702,0.7099,-0.5447],[0.7099,-0.5447,0.8574,-0.495],[0.8574,-0.495,0.8267,-0.3424],[0.8267,-0.3424,0.6423,-0.1721],[0.6423,-0.1721,0.4315,-0.0568],[0.4315,-0.0568,0.34,0],[0.34,0,0.4315,0.0568],[0.4315,0.0568,0.6423,0.1721],[0.6423,0.1721,0.8267,0.3424],[0.8267,0.3424,0.8574,0.495],[0.8574,0.495,0.7099,0.5447],[0.7099,0.5447,0.4702,0.4702],[0.4702,0.4702,0.2649,0.3453],[0.2649,0.3453,0.17,0.2944],[0.17,0.2944,0.1665,0.4021],[0.1665,0.4021,0.1721,0.6423],[0.1721,0.6423,0.1168,0.8872],[0.1168,0.8872,0,0.99],[0,0.99,-0.1168,0.8872],[-0.1168,0.8872,-0.1721,0.6423],[-0.1721,0.6423,-0.1665,0.4021],[-0.1665,0.4021,-0.17,0.2944],[-0.17,0.2944,-0.2649,0.3453],[-0.2649,0.3453,-0.4702,0.4702],[-0.4702,0.4702,-0.7099,0.5447],[-0.7099,0.5447,-0.8574,0.495],[-0.8574,0.495,-0.8267,0.3424],[-0.8267,0.3424,-0.6423,0.1721],[-0.6423,0.1721,-0.4315,0.0568],[-0.4315,0.0568,-0.34,0],[-0.34,0,-0.4315,-0.0568],[-0.4315,-0.0568,-0.6423,-0.1721],[-0.6423,-0.1721,-0.8267,-0.3424],[-0.8267,-0.3424,-0.8574,-0.495],[-0.8574,-0.495,-0.7099,-0.5447],[-0.7099,-0.5447,-0.4702,-0.4702],[-0.4702,-0.4702,-0.2649,-0.3453],[-0.2649,-0.3453,-0.17,-0.2944],[-0.17,-0.2944,-0.1665,-0.4021],[-0.1665,-0.4021,-0.1721,-0.6423],[-0.1721,-0.6423,-0.1168,-0.8872],[-0.1168,-0.8872,0,-0.99],[0,-0.52,0.4503,0.26],[0.4503,0.26,-0.4503,0.26],[-0.4503,0.26,0,-0.52],[0,-0.52,0.4503,0.26],[0.4503,0.26,-0.4503,0.26],[-0.4503,0.26,0,-0.52],[0,0.52,-0.4503,-0.26],[-0.4503,-0.26,0.4503,-0.26],[0.4503,-0.26,0,0.52],[0,0.52,-0.4503,-0.26],[-0.4503,-0.26,0.4503,-0.26],[0.4503,-0.26,0,0.52]],[[0,-1,0.309,-0.9511],[0.309,-0.9511,0.5878,-0.809],[0.5878,-0.809,0.809,-0.5878],[0.809,-0.5878,0.9511,-0.309],[0.9511,-0.309,1,0],[1,0,0.9511,0.309],[0.9511,0.309,0.809,0.5878],[0.809,0.5878,0.5878,0.809],[0.5878,0.809,0.309,0.9511],[0.309,0.9511,0,1],[0,1,-0.309,0.9511],[-0.309,0.9511,-0.5878,0.809],[-0.5878,0.809,-0.809,0.5878],[-0.809,0.5878,-0.9511,0.309],[-0.9511,0.309,-1,0],[-1,0,-0.9511,-0.309],[-0.9511,-0.309,-0.809,-0.5878],[-0.809,-0.5878,-0.5878,-0.809],[-0.5878,-0.809,-0.309,-0.9511],[-0.309,-0.9511,0,-1],[0,1,0.1014,0.9898],[0.1014,0.9898,0.1946,0.9595],[0.1946,0.9595,0.2721,0.9096],[0.2721,0.9096,0.3275,0.8413],[0.3275,0.8413,0.3563,0.7557],[0.3563,0.7557,0.3563,0.6549],[0.3563,0.6549,0.3275,0.5406],[0.3275,0.5406,0.2721,0.4154],[0.2721,0.4154,0.1946,0.2817],[0.1946,0.2817,0.1014,0.1423],[0.1014,0.1423,0,0],[0,0,-0.1014,-0.1423],[-0.1014,-0.1423,-0.1946,-0.2817],[-0.1946,-0.2817,-0.2721,-0.4154],[-0.2721,-0.4154,-0.3275,-0.5406],[-0.3275,-0.5406,-0.3563,-0.6549],[-0.3563,-0.6549,-0.3563,-0.7557],[-0.3563,-0.7557,-0.3275,-0.8413],[-0.3275,-0.8413,-0.2721,-0.9096],[-0.2721,-0.9096,-0.1946,-0.9595],[-0.1946,-0.9595,-0.1014,-0.9898],[-0.1014,-0.9898,0,-1],[0.45,-0.46,0.5366,-0.41],[0.5366,-0.41,0.5366,-0.31],[0.5366,-0.31,0.45,-0.26],[0.45,-0.26,0.3634,-0.31],[0.3634,-0.31,0.3634,-0.41],[0.3634,-0.41,0.45,-0.46],[-0.45,0.26,-0.3634,0.31],[-0.3634,0.31,-0.3634,0.41],[-0.3634,0.41,-0.45,0.46],[-0.45,0.46,-0.5366,0.41],[-0.5366,0.41,-0.5366,0.31],[-0.5366,0.31,-0.45,0.26]],[[0,-1,0.1225,-0.2956],[0.1225,-0.2956,0.7071,-0.7071],[0.7071,-0.7071,0.2956,-0.1225],[0.2956,-0.1225,1,0],[1,0,0.2956,0.1225],[0.2956,0.1225,0.7071,0.7071],[0.7071,0.7071,0.1225,0.2956],[0.1225,0.2956,0,1],[0,1,-0.1225,0.2956],[-0.1225,0.2956,-0.7071,0.7071],[-0.7071,0.7071,-0.2956,0.1225],[-0.2956,0.1225,-1,0],[-1,0,-0.2956,-0.1225],[-0.2956,-0.1225,-0.7071,-0.7071],[-0.7071,-0.7071,-0.1225,-0.2956],[-0.1225,-0.2956,0,-1],[0,-0.62,0.62,0],[0.62,0,0,0.62],[0,0.62,-0.62,0],[-0.62,0,0,-0.62]],[[0,-1,0.1768,-0.1768],[0.1768,-0.1768,1,0],[1,0,0.1768,0.1768],[0.1768,0.1768,0,1],[0,1,-0.1768,0.1768],[-0.1768,0.1768,-1,0],[-1,0,-0.1768,-0.1768],[-0.1768,-0.1768,0,-1],[0,-0.74,0.74,0],[0.74,0,0,0.74],[0,0.74,-0.74,0],[-0.74,0,0,-0.74],[0.74,0,0,0.74],[0,0.74,-0.74,0],[-0.74,0,0,-0.74],[0,-0.74,0.74,0]],[[0,-1,0.1631,-0.6085],[0.1631,-0.6085,0.5,-0.866],[0.5,-0.866,0.4455,-0.4455],[0.4455,-0.4455,0.866,-0.5],[0.866,-0.5,0.6085,-0.1631],[0.6085,-0.1631,1,0],[1,0,0.6085,0.1631],[0.6085,0.1631,0.866,0.5],[0.866,0.5,0.4455,0.4455],[0.4455,0.4455,0.5,0.866],[0.5,0.866,0.1631,0.6085],[0.1631,0.6085,0,1],[0,1,-0.1631,0.6085],[-0.1631,0.6085,-0.5,0.866],[-0.5,0.866,-0.4455,0.4455],[-0.4455,0.4455,-0.866,0.5],[-0.866,0.5,-0.6085,0.1631],[-0.6085,0.1631,-1,0],[-1,0,-0.6085,-0.1631],[-0.6085,-0.1631,-0.866,-0.5],[-0.866,-0.5,-0.4455,-0.4455],[-0.4455,-0.4455,-0.5,-0.866],[-0.5,-0.866,-0.1631,-0.6085],[-0.1631,-0.6085,0,-1],[0,-0.43,0.1646,-0.3973],[0.1646,-0.3973,0.3041,-0.3041],[0.3041,-0.3041,0.3973,-0.1646],[0.3973,-0.1646,0.43,0],[0.43,0,0.3973,0.1646],[0.3973,0.1646,0.3041,0.3041],[0.3041,0.3041,0.1646,0.3973],[0.1646,0.3973,0,0.43],[0,0.43,-0.1646,0.3973],[-0.1646,0.3973,-0.3041,0.3041],[-0.3041,0.3041,-0.3973,0.1646],[-0.3973,0.1646,-0.43,0],[-0.43,0,-0.3973,-0.1646],[-0.3973,-0.1646,-0.3041,-0.3041],[-0.3041,-0.3041,-0.1646,-0.3973],[-0.1646,-0.3973,0,-0.43]],[[0,0,0,0.64],[0,0.64,-0.28,0.84],[-0.28,0.84,0,0.64],[0,0.64,0,1],[0,1,0,0.64],[0,0.64,0.28,0.84],[0,0,-0.5543,0.32],[-0.5543,0.32,-0.8675,0.1775],[-0.8675,0.1775,-0.5543,0.32],[-0.5543,0.32,-0.866,0.5],[-0.866,0.5,-0.5543,0.32],[-0.5543,0.32,-0.5875,0.6625],[0,0,-0.5543,-0.32],[-0.5543,-0.32,-0.5875,-0.6625],[-0.5875,-0.6625,-0.5543,-0.32],[-0.5543,-0.32,-0.866,-0.5],[-0.866,-0.5,-0.5543,-0.32],[-0.5543,-0.32,-0.8675,-0.1775],[0,0,0,-0.64],[0,-0.64,0.28,-0.84],[0.28,-0.84,0,-0.64],[0,-0.64,0,-1],[0,-1,0,-0.64],[0,-0.64,-0.28,-0.84],[0,0,0.5543,-0.32],[0.5543,-0.32,0.8675,-0.1775],[0.8675,-0.1775,0.5543,-0.32],[0.5543,-0.32,0.866,-0.5],[0.866,-0.5,0.5543,-0.32],[0.5543,-0.32,0.5875,-0.6625],[0,0,0.5543,0.32],[0.5543,0.32,0.5875,0.6625],[0.5875,0.6625,0.5543,0.32],[0.5543,0.32,0.866,0.5],[0.866,0.5,0.5543,0.32],[0.5543,0.32,0.8675,0.1775]],[[-0.43,0.88,0.04,0.04],[0.04,0.04,-0.57,0.04],[-0.57,0.04,0.45,-0.91],[0.45,-0.91,-0.02,-0.16],[-0.02,-0.16,0.58,-0.16],[0.58,-0.16,-0.43,0.88],[0,-0.93,0.8054,-0.465],[0.8054,-0.465,0.8054,0.465],[0.8054,0.465,0,0.93],[0,0.93,-0.8054,0.465],[-0.8054,0.465,-0.8054,-0.465],[-0.8054,-0.465,0,-0.93]],[[0,0,-0.57,-0.68],[-0.57,-0.68,-0.96,-0.68],[-0.96,-0.68,-0.82,-0.18],[-0.82,-0.18,-0.47,0.05],[-0.47,0.05,-0.72,0.46],[-0.72,0.46,-0.43,0.81],[-0.43,0.81,0,0],[0,0,0.57,-0.68],[0.57,-0.68,0.96,-0.68],[0.96,-0.68,0.82,-0.18],[0.82,-0.18,0.47,0.05],[0.47,0.05,0.72,0.46],[0.72,0.46,0.43,0.81],[0.43,0.81,0,0]]];
    // Eclipse emblems and paths share the game's phase, local axes and ink masks.
    function eclipse(c,i,row,u,t,front,thumb,yaw){
      const n=Number(i.id.slice(5))-1,score=eclipseScores[n];
      if(!score||!row[7])return;
      const [mode,m,part]=score,trail=mode>=20,event=mode>=14&&!trail;
      const size=thumb?1:row[4],radius=thumb?1:row[6],density=thumb?1:row[7];
      const q=thumb?.34:event&&(!row[10]||!t)?.33:t*1000/(i.period||i.ms)%1;
      const w=q*tau,dir=m%2?-1:1,turn=w*dir,top=Math.min(1,1/size);
      const fade=x=>Math.max(0,Math.min(1,x/.15,(1-x)/.15)),alpha=c.globalAlpha*(event?fade(q):1)*density;
      const a=rgb(row[1]),b=rgb(row[2]),solid=row[8]===0&&row[1]!==i.colors[0];
      const color=v=>'rgb('+mix(a,b,row[8]===2?.5-.5*Math.cos(w+tau*v):solid?0:v).join(',')+')';
      const count=3+m%5,rad=(11.2+.6*(m%4))*(event?.26+.9*(1-(1-q)**3):1);
      const rand=j=>{const x=Math.sin(125.987*j+3.4)*12918.18473;return x-Math.floor(x)};
      const type=({Koi:'fish',Fire:'flame',Star:'star',Blossom:'bloom',Crystal:'gem',Dagger:'blade',Lantern:'lamp',Spirit:'spirit',Moth:'moth'})[part]||part.toLowerCase();
      const incline=thumb?.57:.207;
      function at(theta,r,h){
        const z=Math.sin(theta-yaw)*r*radius;
        return [Math.cos(theta-yaw)*r*radius,-h+z*incline,z];
      }
      function gain([x,y,z]){
        if(!trail&&!thumb&&front!==(z>=0))return 0;
        return alpha*(thumb||trail||z<0?1:1-.81*Math.max(0,Math.min(1,(10-Math.abs(x))/4))*Math.min(1,Math.max(0,(-y-2)/6)));
      }
      function line(p,d,width,col,v){
        const strength=gain(p)*v;
        if(!strength)return;
        c.globalAlpha=strength;c.strokeStyle=col;c.lineWidth=width;
        c.beginPath();c.moveTo(p[0],p[1]);c.lineTo(d[0],d[1]);c.stroke();
      }
      function stampMark(map,r){
        for(const [x,z,x1,z1] of eclipseMarks[m]){
          const p=map(x,z),d=map(x1,z1);
          function stroke(a,b){
            if(r>6)line(a,b,.91,color(0),.19);
            line(a,b,Math.max(.18,.033*r),color(.14+.22*(x+1)),1);
          }
          // Split long pentagram edges at the character plane so the far
          // half disappears beneath the boots when the preview turns.
          if(!thumb&&p[2]*d[2]<0){
            const mid=p.map((v,k)=>v+(d[k]-v)*p[2]/(p[2]-d[2]));
            stroke(p,mid);stroke(d,mid);
          }else stroke(p,d);
        }
      }
      function flare(p,r,col,opacity,tall=1){
        const g=gain(p)*opacity;
        if(!g)return;
        c.save();c.translate(p[0],p[1]);c.scale(r,r*tall);c.globalAlpha=g;
        const ink=c.createRadialGradient(0,0,0,0,0,1);
        ink.addColorStop(0,col);ink.addColorStop(1,col.replace('rgb(','rgba(').replace(')',',0)'));
        c.fillStyle=ink;c.fillRect(-1,-1,2,2);c.restore();
      }
      function particle(p,v,r,b,j){
        const col=color(m===0?.24*r:r),amp=gain(p)*v;
        if(!amp)return;
        if(mode===5){flare(p,5.4,col,v*.32,.53);if(j%2)return}
        const s=mode===8||mode===12?1.58:mode===10||mode===13?.61:.94;
        flare(p,s*2.35,col,v*.38);
        easternMark(c,type,p[0],p[1],s,1.34*s,.46*Math.sin(w+r*tau),col,amp);
        easternMark(c,'star',p[0],p[1]-s*.69,.25,.33,0,'#fff',amp*.94);
      }
      c.save();c.lineCap='round';
      if(trail){
        if(thumb){c.translate(-61,29);c.scale(8.7,10)}
        else{c.translate(0,15.2*u);c.scale((Math.cos(yaw)<0?-1:1)*u*size,u*size)}
        const path=(p,side)=>[p*16*radius,-1.2-4*p+Math.sin(5.5*p)*1.12+side*.7,0];
        if(mode===21||mode===23)for(const side of [-1,1]){
          let last;
          for(let j=0;j<=32;j++){
            const p=j/32,wave=Math.sin(w+p*tau*(1+m%3));
            const now=path(p,mode===21?side*2.3*wave:side*(2.5+.6*wave));
            now[1]-=1+p*2+side*wave;
            if(last){line(last,now,1.3,color(0),.16*(1-p));line(last,now,.45,color(p),.97*(1-p))}
            last=now;
          }
        }
        const total=mode===20?(eclipseMarks[m].length>30?3:5):10;
        for(let j=0;j<total;j++){
          const p=(j+q)/total,v=fade(p)*(1-p*p),base=path(p,j%2?-1.85:1.85);
          if(mode===20)stampMark((x,y)=>[base[0]+2.36*x,base[1]+1.13*y,0],2.7);
          particle([base[0],base[1]-p*(mode===22?7:3)-1,0],v,rand(j+1),0,j);
        }
        c.restore();return;
      }
      const scale=thumb?u/36:u*size;
      c.translate(0,thumb?(mode===0||mode===14||mode===18?.02:.19)*u:(i.slot==='aura'?14.5:16)*u);
      c.scale(scale,scale);
      if([0,4,14,18].includes(mode)){
        const horizontal=mode!==4;
        const mark=(x,z)=>{
          const phi=turn-Math.PI/2,r=rad*Math.hypot(x,z);
          if(horizontal)return at(phi+Math.atan2(z,x),r,event?.95:-.57);
          const d=rad*radius*(x*Math.cos(phi)-z*Math.sin(phi));
          return [d*Math.cos(yaw)-7*Math.sin(yaw),-13*top-rad*radius*(x*Math.sin(phi)+z*Math.cos(phi)),-7*Math.cos(yaw)-d*Math.sin(yaw)];
        };
        stampMark((x,z)=>mark(x*.93,z*.93),rad);
        const point=(v,r)=>mark(r*Math.cos(v),r*Math.sin(v));
        for(const r of horizontal?[1,1+1.4/rad]:[1]){
          for(let j=0;j<56;j++)line(point(j*tau/56,r),point((j+1)*tau/56,r),r===1?.23:.14,color(r===1?0:1),.98);
        }
        for(let j=0;j<12;j++){
          const v=j*tau/12-2*turn,p=point(v,1.11);
          for(const d of [-1,1])line(point(v+.05*d,1.063),p,.17,color(d>0?1:0),1);
        }
      }
      if([1,2,3,7,9,15,16,19].includes(mode)){
        const strands=[1,3,16].includes(mode)?2:[2,9].includes(mode)?count+2:[15,19].includes(mode)?5:3;
        const steps=strands>4?13:29;
        for(let j=0;j<strands;j++){
          let prev;
          const ang=turn+j*tau/strands;
          for(let k=0;k<=steps;k++){
            const p=k/steps,arc=Math.sin(Math.PI*p),freq=2+m%4;
            let [theta,r,h]=mode===1?[ang+p*dir*tau*(1+freq*.12),rad+1.5*Math.cos(p*tau+turn),1+17*p]:
              mode===2?[ang+(p-.5)*.43,rad+arc*1.6,.6+arc*(7+freq+2*Math.sin(w+ang))]:
              mode===3?[ang-p*dir*4.4,rad*(1-.68*p),2+arc*freq+p*6]:
              mode===7?[ang+p*1.73,rad+.78*Math.cos(p*tau*freq),3.4+3*j+Math.cos(w+p*tau)]:
              mode===9?[ang*.25+tau*j/strands+(rand(k+11*j)-.5)*.37,rad*(.2+p),.28+arc*freq*Math.abs(Math.sin(2*w+ang))]:
              mode===15?[ang+p*2,rad*(1-.38*p),2+p*(15-6*q)]:
              mode===16?[ang+p*3.65,rad,2+15*p+2*Math.cos(w+p)]:
                [ang+p*1.14,rad*(.7+.5*p),1+18*arc*(1-.55*q)];
            const pos=at(theta,r,h*top);
            if(prev){const width=mode===9?.17:.14+.23*arc;
              line(prev,pos,width*3.9,color(0),arc*.17);
              line(prev,pos,width*1.28,color(p),.34+.62*arc)}
            prev=pos;
          }
        }
      }
      const total=mode===0||mode===4?10:[5,18,19].includes(mode)?24:mode===8||mode===12?count:[10,11,13].includes(mode)?22:14;
      for(let j=0;j<total;j++){
        const p=j/total,r=rand(j+1),b=rand(j+79),f=(q+p)%1,ang=tau*p+turn;
        const [theta,dist,lift,g]=mode===0?[ang,rad+.7,1+2.7*f,fade(f)]:
          mode===1||mode===3?[ang+turn,rad+f,1+15*f,fade(f)]:
          mode===2?[ang,rad,4+Math.sin(ang+w)*2.2,.9]:
          mode===4?[ang,rad,1+11*f,fade(f)]:
          mode===5?[ang,10+4*b,1+4*f,fade(f)]:
          mode===6||mode===11?[r*tau+.45*Math.sin(w+p),9+6*b,1+17*(1-f),fade(f)]:
          mode===7||mode===12?[ang+turn,rad,7+4*Math.sin(ang*2+w),.89]:
          mode===8?[ang,rad+1.65*Math.cos(w+ang),7.4+4.4*Math.sin(3*ang+w),1]:
          mode===9?[ang,9+6*b,1+7*f,fade(f)]:
          mode===10?[r*tau,8+5*b,1+14*f,fade(f)]:
          mode===13?[ang+f*tau,rad*(.85+.24*Math.cos(w+ang)),1+15*f,fade(f)]:
          mode===14||mode===15?[ang,rad,1.5+q*(9+b*9),1]:
          mode===16?[ang,rad,2+r*15,1]:
          mode===17?[ang,15*(1-q)+2,1+14*q,1]:
          mode===18?[ang,rad*(.65+.5*r),1+19*f,fade(f)]:
          [ang,9+6*b,1+19*(1-f),fade(f)];
        particle(at(theta,dist,lift*top),g,r,b,j);
      }
      c.restore();
    }
    function trail(c,i,row,u,t,thumb,yaw){
      if(i.id.startsWith('rb.ec'))return eclipse(c,i,row,u,t,false,thumb,yaw);
      const arc=i.id==='rb.arc',comet=i.id==='rb.comet',petal=i.id==='rb.drift',ice=i.id==='rb.flakes';
      const spark=i.id==='rb.spark',feather=i.id==='rb.quill',alpha=c.globalAlpha*row[7];
      if(!alpha)return;
      const a=rgb(row[1]),b=rgb(row[2]),phase=t*tau*1000/(i.period||i.fx?.ms||i.ms||1800);
      const ink=f=>'rgb('+mix(a,b,row[8]===2?.5+.5*Math.sin(phase+f*4):row[8]===0&&row[1]!==i.colors[0]?0:f).join(',')+')';
      const path=(p,side=0)=>[p*15.3*row[6],-1.6-3.2*p+Math.sin(5.5*p)*1.12+side*(1.05+.6*p)+(arc?.87*Math.sin(42*Math.round(36*p)+side*32+phase):0)];
      c.save();
      if(thumb){c.translate(-61,29);c.scale(8.7,10)}
      else{c.translate(0,15.2*u);c.scale((Math.cos(yaw)<0?-1:1)*u,u)}
      c.lineCap='round';c.lineJoin='round';
      if(/^rb\.e(89|9\d|100)$/.test(i.id)){
        const n=Number(i.id.slice(4)),type=['flame','petal','blade','fish','coin','leaf','lamp','gem','flame','feather','bloom','gem'][n-89];
        for(let j=0;j<6;j++){
          const travel=t*.82,p=(j+travel%1)/6,k=(j-Math.floor(travel)+65536)%16;
          const side=k%2?1:-1,r=.5+.5*Math.sin(k*37.42),d=Math.sin(phase+k);
          const [x,y]=path(p,side),z=alpha*Math.min(1,p*9)*(1-p*p),col=ink(r);
          const [w,h,a]=[[1.15,1.8-.64*p,d*.25],[1.12,.88,d*2],[1.15,2.2,side*.8],[1.9,1.12,.42*d],[.22+Math.abs(d),1.15,.1*side],[.84,1.66,side*.72+p],[1.32,1.54,d*.21],[1.72,1.28,side*.72],[1.28,1.95,side*.31],[1,2,side*(.8+d*.3)],[1.85,1.85,p*1.6],[.9,1.84,d*.31]][n-89];
          const rise=n===89?.6+p*2:n===92?1+d:n===96?0:n===99?p:p*(4+4*r)+.4*d+(n===95?.6:0);
          c.save();c.translate(x,y-rise);c.scale(row[4],row[4]);
          const fill=c.createRadialGradient(0,0,0,0,0,3.2);
          fill.addColorStop(0,col);fill.addColorStop(1,col.replace('rgb(','rgba(').replace(')',',0)'));
          c.globalAlpha=z*.52;c.fillStyle=fill;c.fillRect(-3.2,-3.2,6.4,6.4);
          easternMark(c,type,0,0,w,h,a,col,z);
          easternMark(c,'star',0,-h*.64,.47,.54,0,'#fff',z);
          if(n===91||n===96){c.globalAlpha=z;c.strokeStyle='#fff';c.lineWidth=.14;c.beginPath();c.moveTo(-2,0);c.lineTo(2,0);c.stroke()}
          c.restore();
        }
        c.restore();return;
      }
      if(/^rb\.t0[1-6]$/.test(i.id)){
        const type=Number(i.id.slice(-1)),count=type<3?11:6;
        const star=(x,y,r)=>{
          c.beginPath();
          for(let j=0;j<8;j++){
            const s=j%2?r*.27:r;
            c.lineTo(x+s*Math.cos(j*tau/8),y+s*Math.sin(j*tau/8)*1.24);
          }
          c.fill();
        };
        let last;
        for(let j=0;j<count;j++){
          const travel=t*.82,p=(j+travel%1)/count,k=(j-Math.floor(travel)+65536)%16;
          const side=k%2?1:-1,r=.5+.5*Math.sin(k*37.42),drift=Math.sin(phase+k);
          const [x,base]=path(p,side);
          const y=base-(type===3||type===5?0:type===6?1+2*r:4*p+.4*drift);
          c.save();c.globalAlpha=alpha*Math.min(1,p*9)*(1-p*p);
          c.fillStyle=c.strokeStyle=ink(r);
          if(type===6&&last){
            c.beginPath();c.moveTo(...last);c.lineTo(x,y);c.strokeStyle=ink(0);c.lineWidth=.14;c.stroke();
          }
          last=[x,y];c.translate(x,y);c.scale(row[4],row[4]);
          if(type===1){
            const s=.56+.7*r;
            c.lineWidth=.14;c.beginPath();c.arc(0,0,s,0,tau);c.stroke();
            c.strokeStyle='#fff';c.beginPath();c.arc(0,0,s*.71,3.55,4.62);c.stroke();
            c.beginPath();c.arc(.94,-1.45,.29,0,tau);c.stroke();
          }else if(type===2){
            c.rotate(side*.55+drift);c.beginPath();c.moveTo(-1.3,0);
            c.quadraticCurveTo(0,-1.53,1.3,0);c.quadraticCurveTo(0,1.44,-1.3,0);c.fill();
            c.strokeStyle='#ffffce';c.lineWidth=.08;c.beginPath();c.moveTo(-1.2,0);c.lineTo(.65,0);c.stroke();
            c.fillStyle=ink(1);star(0,-1.35,.4);
          }else if(type===3){
            const radius=1.36+p*1.72;
            for(let s=0;s<2;s++){
              c.strokeStyle=ink(s);c.lineWidth=.15;c.beginPath();c.ellipse(0,-s*.85,radius,radius*.35,0,0,tau);c.stroke();
            }
          }else if(type===4){
            c.beginPath();c.ellipse(0,0,.8,.52,-.4,0,tau);c.fill();
            c.lineWidth=.25;c.beginPath();c.moveTo(.52,0);c.lineTo(.52,-2.55);c.lineTo(1.48,-2.12);c.stroke();
          }else if(type===5){
            star(0,-1-p*4,.42);c.rotate(.18*drift);
            for(let s=-2;s<=2;s++){
              c.beginPath();c.ellipse(s*.46,-.38,.46,.96,s*.64,0,tau);c.fill();
            }
            c.fillStyle=ink(1);star(0,0,.62);
          }else{
            c.fillStyle=ink(1);star(0,0,1+.28*drift);c.fillStyle='#fff';star(0,0,.48);
          }
          c.restore();
        }
        c.restore();return;
      }
      if(!feather&&!petal&&!ice)for(const side of spark||comet?[0]:[-1,1]){
        for(let j=1;j<=36;j++){
          const p=j/36,q=(j-1)/36;
          const [x,y]=path(p,side),[px,py]=path(q,side);
          const gain=Math.min(1,p*8)*(1-p*p),w=(spark?.68:arc?.30:comet?1.58:.48)*row[4]*(1-p*.65);
          c.beginPath();c.moveTo(px,py);c.lineTo(x,y);
          c.strokeStyle=ink(p*.8+(side>0?.2:0));c.lineWidth=w*2.35;c.globalAlpha=alpha*gain*.14;c.stroke();
          c.globalAlpha=alpha*gain;c.lineWidth=w;c.stroke();
        }
      }
      const n=spark||petal||comet?21:11;
      for(let j=0;j<n;j++){
        const p=(j+(t*.95%1))/n,k=(j-Math.floor(t*.95)+65536)%16;
        const r=.5+.5*Math.sin(k*37.42),side=k%2?1:-1;
        const [x,y]=path(p,spark||feather||comet?0:side);
        c.save();c.translate(x,y+side*(.4+r*1.8)-p*(feather?4:2)+.32*Math.sin(k+phase));
        c.scale(row[4],row[4]);c.globalAlpha=alpha*Math.min(1,p*10)*(1-p*p);
        c.fillStyle=ink(r);c.beginPath();
        if(petal||comet){
          c.rotate(petal?phase*side+k:.55*Math.sin(k+phase));
          const l=petal?1.02:1.55;
          c.moveTo(0,l);c.bezierCurveTo(-1.5,0,-.52,-l,0,-l*.68);
          c.bezierCurveTo(.52,-l,1.5,0,0,l);c.fill();
          c.fillStyle=petal?'#fff5ed':'#fff6af';c.beginPath();c.arc(0,.15,.25,0,tau);c.fill();
        }else if(ice){
          c.rotate(.23*Math.cos(k+phase));c.moveTo(0,-1.47);c.lineTo(.79,0);c.lineTo(0,1.47);c.lineTo(-.79,0);c.fill();
          c.fillStyle='#edffff';c.beginPath();c.moveTo(0,-1.47);c.lineTo(.79,0);c.lineTo(0,.43);c.fill();
        }else if(feather){
          c.rotate(side*.46+.22*Math.sin(phase+k));
          c.moveTo(-1.85,.35);c.quadraticCurveTo(-.3,-1,1.8,-.25);c.quadraticCurveTo(.8,.3,.28,.31);
          c.lineTo(.38,.09);c.lineTo(-.12,.43);c.quadraticCurveTo(-1,.58,-1.85,.35);c.fill();
          c.strokeStyle='#fff';c.lineWidth=.084;c.beginPath();c.moveTo(-1.9,.45);c.lineTo(.98,-.19);c.stroke();
        }else if(arc||spark&&k%2===0){
          c.fillStyle='#fffcf1';const w=.45+r*.38;
          for(let l=0;l<8;l++){const z=l%2?w*.25:w;c.lineTo(z*Math.cos(l*tau/8),z*Math.sin(l*tau/8))}c.fill();
        }else{c.arc(0,0,.14+r*.16,0,tau);c.fill()}
        c.restore();
      }
      c.restore();
    }
    // Project the same rings and vapor layers as Paint::atmosphere. Back
    // particles pass behind the character, including while dragging the view.
    function atmosphere(c,i,row,u,t,front,thumb,yaw){
      const density=thumb?1:row[7],alpha=c.globalAlpha;
      if(!density||!alpha)return;
      const id=i.id.slice(3),size=thumb?1:row[4],radius=thumb?1:row[6];
      const w=t*tau*1000/(i.period||i.ms),q=w/tau;
      const a=rgb(row[1]),b=rgb(row[2]),solid=row[8]===0&&row[1]!==i.colors[0];
      const color=v=>'rgb('+mix(a,b,row[8]===2?.5-.5*Math.cos(w+tau*v):solid?0:v).join(',')+')';
      const full=thumb?u/34:u*size,top=Math.min(1,1/size);
      const sample=(a,r,h)=>[Math.cos(a-yaw)*r*radius,-h+.105*Math.sin(a-yaw)*r*radius,Math.sin(a-yaw)*r*radius];
      const visible=p=>thumb||front===(p[2]>=0);
      const noise=j=>{const x=Math.sin(38.013*j+3.1)*7919;return x-Math.floor(x)};
      const fade=f=>Math.max(0,Math.min(1,f*7,(1-f)*7));
      const dot=(p,r,col,g)=>{
        c.globalAlpha=alpha*g;c.fillStyle=col;
        c.beginPath();c.arc(p[0],p[1],r,0,tau);c.fill();
      };
      function haze([x,y],rx,ry,angle,col,g){
        if(g<=.001)return;
        c.save();c.globalAlpha=alpha*g;c.translate(x,y);c.rotate(angle);c.scale(rx,ry);
        const fill=c.createRadialGradient(0,0,0,0,0,1);
        fill.addColorStop(0,col);fill.addColorStop(1,col.replace('rgb(','rgba(').replace(')',',0)'));
        c.fillStyle=fill;c.fillRect(-1,-1,2,2);c.restore();
      }
      const star=([x,y],r,col,g)=>{
        c.globalAlpha=alpha*g;c.fillStyle=col;c.beginPath();
        for(let j=0;j<8;j++){
          const s=r*(j%2?.24:1);
          c.lineTo(x+s*Math.cos(j*tau/8),y+1.35*s*Math.sin(j*tau/8));
        }
        c.fill();
      };
      const line=(p,b,width,col,g)=>{
        c.globalAlpha=alpha*g;c.strokeStyle=col;c.lineWidth=width;
        c.beginPath();c.moveTo(p[0],p[1]);c.lineTo(b[0],b[1]);c.stroke();
      };
      c.save();c.translate(0,thumb?u*(id==='runes'?.05:.18):14.5*u);c.scale(full,full);
      c.lineCap='round';
      if(/^e(7[1-9]|8[0-8])$/.test(id)){
        const n=Number(id.slice(1)),count=[8,36,9,5,30,6,36,12,10,12,17,26,5,21,22,28,2,14][n-71];
        const at=(a,r,h)=>sample(a,r,top*h);
        if([74,77,78,87].includes(n))for(const j of [0,1]){
          let last;
          for(let k=0;k<=80;k++){
            const v=k/80,a=v*tau+w+j*Math.PI;
            const p=n===87?at(a,10.7+1.25*Math.sin(a*3-w),8.7+5.8*Math.sin(a*2+w+j*Math.PI)):
              n===77?at(a,9+2.2*Math.cos(a*3+w),3.2+1.6*Math.sin(a*4+w)):
              n===74?at(a,9+j*3.4,1.3+.38*Math.cos(a*5+w)):at(a,11.8-j*1.6,8.5+5*Math.sin(a+j*Math.PI));
            if(last&&visible(p)){
              const col=color(n===87?j:.5+.5*Math.sin(v*tau+w));
              line(last,p,n===87?1+.54*Math.sin(v*tau*3+w):.19,col,density*(n===87?.94:.52));
              if(n===87&&k%10===0)star(p,.46,'#fff',density);
            }last=p;
          }
        }
        for(let j=0;j<count*density&&n!==87;j++){
          const r=noise(j),s=noise(j+79),u=tau*j/count,a=u+w,f=(q+s)%1,g=fade(f),col=color(r);
          const mark=(p,type,x,y,ang=0,tint=col,gain=g)=>{
            if(visible(p))easternMark(c,type,p[0],p[1],x,y,ang,tint,alpha*gain)
          };
          if(n===71||n===83){
            const h=n===71?4+1.9*Math.sin(3*a+w):8+5*Math.sin(a+w),z=1.2+.34*Math.sin(4*w+a);
            const p=at(a,11.3,h);
            for(let k=1;k<=5;k++){
              const t=k/5,b=at(a-.65*t,11.3,h+(n===71?t*t*4:t*1.8*Math.cos(a+w)));
              if(visible(b))haze(b,z*(1.9-t),z*(1.9-t),0,col,.84-.6*t);
            }
            if(visible(p))haze(p,3.8,4.6,0,col,.68);
            mark(p,'flame',z,z*1.62,.18*Math.sin(w+a),col,1);
          }else if([72,75,82,84,86].includes(n)){
            const [type,h,b,rad,z]=n===72?['petal',20*f,a+3*f,7+7*f,.46+r*.57]:
              n===75?['leaf',18-16*f,a+1.4*Math.sin(f),10+3*s,1.1]:
              n===82?['leaf',21*(1-f),u+.18*Math.sin(3*w+s),8+5*r,.9]:
              n===84?['feather',11+6*Math.cos(a+2*w),a,12+1.5*Math.sin(w+a),1.42]:
              [j%3?'star':'bloom',18*(1-f),a+.45*Math.sin(3*w+s),9+4*r,j%3?.37:1.55];
            const p=at(b,rad,h+1);if(!visible(p))continue;
            if(n===82)line(p,[p[0],p[1]-r*2-.6],.14,col,g*.64);
            if(j%3===0)haze(p,2.4,2.4,0,col,g*.39);
            mark(p,type,z,z,n===82?.86:2*w+tau*s,n===86&&j%3?'#fff':col);
          }else if(n===73||n===88){
            const ice=n===88,h=ice?1.9+2.6*r+.75*Math.cos(2*w+a):7.2+2.2*Math.cos(w+a*3);
            const p=at(ice?u:a,11,h),z=ice?h*.96:3;if(!visible(p))continue;
            haze(p,2,4,0,col,.5);mark(p,ice?'gem':'blade',ice?1.35:1.85,z,ice?.17*Math.sin(a+w):.6*Math.cos(a),col,1);
            star([p[0],p[1]-z],.51,'#fff',Math.abs(Math.cos(w*2+s*tau)));
          }else if(n===74){
            const h=3+1.5*Math.cos(a*3+w),p=at(a,10.6,h);
            mark(p,'fish',2.4,1.27,.36*Math.sin(a+w)+(Math.sin(a-yaw)>0?Math.PI:0),col,1);
            for(let k=0;k<4;k++)mark(at(a-.31-.1*k,10.6,h+f*3+k*.55),'bubble',.28,.28,0,'#fff');
          }else if(n===76){
            let p=at(a,10,1);
            for(let k=1;k<=7;k++){
              const b=at(a+.17*Math.sin(w*5+k*4+r*tau),10.4+r,1+k*(1.4+r));
              if(visible(b)){line(p,b,.64,col,g*.56);line(p,b,.18,'#fff',g)}p=b;
            }
            if(visible(p))star(p,.84,col,g);
          }else if(n===77){
            const p=at(a,9+2.2*Math.cos(3*a+w),2+f*(4+r*6)),z=1.6-f;if(!visible(p))continue;
            haze(p,2,2.8,0,col,g*.57);mark(p,'flame',z,z*1.6,.35*Math.sin(a),color(f));star([p[0],p[1]-1.5*z],.27,'#fff',g);
          }else if(n===78){
            const p=at(a,11.8,8.5+5*Math.sin(a));if(!visible(p))continue;
            haze(p,2.5,2.5,0,col,.74);mark(p,'gem',.83,1.25,a,col,1);star(p,.55,'#fff',1);
          }else if(n===79||n===81){
            const lamp=n===79,p=at(lamp?u+.21*Math.sin(a+w):a,10+3*r,1+18*f),z=lamp?1.56:1;
            if(!visible(p))continue;
            haze(p,2.6*z,2.6*z,0,col,g*.6);
            mark(p,lamp?'lamp':'coin',lamp?z:.25+.87*Math.abs(Math.cos(w*3+s*tau)),1.17*z,.16*Math.cos(w+a));
          }else if(n===80){
            for(const l of [0,1]){
              const b=a+l*Math.PI/12,p=at(b,9.3+l*2.7,2.2+l*1.85+.75*Math.sin(w*2+b*4));
              mark(p,'lotus',1.64,2.24,.41*Math.cos(b),color(l),.86);
              if(visible(p))star([p[0],p[1]-2.5-f*2],.47,'#fff',g);
            }
          }else{
            const p=at(a,9+r*3,2+f*7);if(!visible(p))continue;
            haze(p,5+r,2.8,.22*Math.sin(a),col,g*.43);
            const z=.27+r*.37;mark([p[0],p[1]-1-s*5,p[2]],'bubble',z,z);
          }
        }
      }else if(id==='ripple'){
        // The glint and the translucent skirt share one continuous wavefront.
        // Project both sides separately so the legs occlude the receding crest.
        const water=(a,r,h)=>sample(a,r,h*top);
        for(let k=0;k<3;k++){
          const age=(q+k/3)%1,r=3.6+10.7*age*(2-age);
          const gain=fade(age)*(1-age*age)*density;
          if(gain<.002)continue;
          const node=a=>{
            const crest=(.5+.5*Math.sin(3*a-2*w+k*2.1))**3;
            const h=1.5+3.45*age+.48*Math.sin(2*a+w)+crest*(1.9-age);
            return [water(a,r,h),.23+crest*.69,.5+.46*Math.cos(a*2+w+k)];
          };
          let [p,v,s]=node(0);
          for(let j=1;j<=64;j++){
            const a=tau*j/64,[end,width,f]=node(a);
            if(thumb||front===((p[2]+end[2])>=0)){
              c.beginPath();c.moveTo(p[0],p[1]);c.lineTo(end[0],end[1]);
              c.lineTo(end[0],end[1]+2*width);c.lineTo(p[0],p[1]+2*v);c.closePath();
              c.globalAlpha=alpha*gain*.6;c.fillStyle=color((s+f)/2);c.fill();
              line(p,end,.19+.11*width,color(f),gain);
              if(width>.44)line(p,end,.13,'#fff',gain*width);
              if(j%8===0)haze(p,1.9,.8,0,color(f),gain*.44);
            }
            p=end;v=width;s=f;
          }
        }
        for(let j=0;j<18*density;j++){
          const age=(3*q+j/18)%1,a=j*tau/18+.22*Math.sin(w+j),f=noise(j);
          const p=water(a,7+5*age+1.6*f,3.2+(3+3*f)*4*age*(1-age));
          if(!visible(p))continue;
          const col=color(f),g=fade(age),r=.16+.18*f;
          haze(p,r*4,r*4,0,col,g*.48);dot(p,r,col,g);
          dot([p[0]-.07,p[1]-.08],r*.43,'#fff',g);
          if(j%3===0)star(p,.65,'#fff',g*Math.sin(Math.PI*age)**6);
        }
      }else if(/^a0[1-8]$/.test(id)||id==='y9'||id==='ya'){
        const seed=k=>{const x=Math.sin(125.987*k+3.4)*12918.18473;return x-Math.floor(x)};
        const each=(n,fn)=>{
          for(let k=0;k<n&&k<n*density;k++)fn(k,k/n,seed(k+1),seed(k+79),Math.min(1,n*density-k));
        };
        const white='rgb(255,253,250)',dark='#17213a';
        const oval=(x,y,rx,ry,col)=>{
          c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);c.fill();
        };
        const poly=(col,...v)=>{
          c.fillStyle=col;c.beginPath();for(let i=0;i<v.length;i+=2)c.lineTo(v[i],v[i+1]);c.fill();
        };
        const ring=(p,x,y,col,g)=>{
          c.globalAlpha=alpha*g;c.strokeStyle=col;c.lineWidth=.09;c.beginPath();
          c.ellipse(p[0],p[1],x,y,0,0,tau);c.stroke();
        };
        if(id==='y9'){
          each(10,(k,u,r,s,g)=>{
            const f=(2*q+r)%1,p=sample(w+tau*u+.25*Math.sin(f*tau),10+2*s,(1+17*(1-f))*top);
            if(!visible(p))return;
            const z=.59+.59*s,col=color(.5+.5*r),v=fade(f)*g;
            haze(p,z*2.15,z*2.15,0,color(.22),.34*v);
            const tip=(a,h)=>[p[0]+Math.cos(a)*h*z,p[1]-Math.sin(a)*h*z];
            for(let j=0;j<6;j++){
              const a=tau*(u+j/6)+w*(k%2?2:-2);
              line(p,tip(a,1),.14,col,v);
              for(const d of [-1,1])line(tip(a,.53),tip(a+.4*d,.83),.105,col,v);
            }
            dot(p,.19,white,v);
          });
          each(45,(k,u,r,s,g)=>{
            const f=(3*q+r)%1,p=sample(w+tau*u,8+5*s,(.36+17*(1-f))*top);
            if(visible(p))dot(p,.07+.12*s,color(.48+.5*r),g*fade(f));
          });
        }else if(id==='ya')each(5,(k,u,r,s,g)=>{
          const f=(2*q+u)%1,a=w+k*2.513274,h=8+s*6;
          const p=sample(a,11.4,(f<.3?1+(h-1)*f/.3:h)*top);
          if(!visible(p))return;
          if(f<.3){
            line(p,[p[0],p[1]+Math.min(2,f*12)],.16,color(.52),g*.8);star(p,.46,white,g);
            return;
          }
          const v=(f-.3)/.7,opacity=g*(1-v*v),z=2.8+1.6*r;
          haze(p,3,3,0,color(.4),.6*g*(1-v)**3);
          for(let j=0;j<14;j++){
            const b=j*tau/14+r*tau,R=z*(j%2?.72:1);
            const pos=t=>[p[0]+Math.cos(b)*R*t*(2-t),p[1]+(2.4*t*t-Math.sin(b)*R*t*(2-t))*top];
            const end=pos(v),col=color((k%2?.15:.52)+.4*(j%2));
            line(pos(Math.max(0,v-.17)),end,.15,col,opacity);
            dot(end,.17,col,opacity);if(j%3===0)star(end,.38,white,opacity);
          }
        });
        else if(id==='a01')each(3,(k,u,r,s,g)=>{
          for(let j=23;j>=0;j--){
            const f=j/24,a=w+u*tau-f*1.65,p=sample(a,11+Math.sin(3*a),(8+5*Math.sin(2*a))*top);
            if(!visible(p))continue;
            const v=1-f,col=color(v*v);
            haze(p,v*3.4,v*3.4,0,col,g*.46);dot(p,v*.64,col,g*v);
            if(!j)star(p,1.3,white,g);
          }
        });
        else if(id==='a04'){
          for(let arm=0;arm<3;arm++){
            let prev;
            for(let j=0;j<=56;j++){
              const v=j/56,p=sample(arm*tau/3-w+4*v,5+8*v,(.6+v*v*3)*top);
              const col=color(1-v),g=density*fade(v);
              if(visible(p)){
                if(j)line(prev,p,.16+.58*v,col,g);
                if(j%3===0)haze(p,3,1.4,0,col,.3*g);
              }
              prev=p;
            }
          }
          each(18,(k,u,r,s,g)=>{
            const f=(2*q+s)%1,p=sample(u*tau-w,12-f*5,(1+r*f*10)*top);
            if(!visible(p))return;
            c.save();c.globalAlpha=alpha*g*fade(f);c.translate(...p.slice(0,2));c.rotate(-w-u*tau);
            poly(color(f),0,-.59,.33,0,0,.59,-.33,0);c.restore();
          });
        }else if(id==='a05')each(17,(k,u,r,s,g)=>{
          for(let j=0;j<7;j++){
            const v=(2*q+r-j*.046+1)%1,p=sample(u*tau+w,10+s*2,(1+17*(1-v))*top);
            if(!visible(p))continue;
            const col=color(1-j/7),opacity=g*fade(v)*(1-j/7);
            if((k+j)%3===0)ring(p,.25,.33,col,opacity);
            else line([p[0],p[1]-.3],[p[0],p[1]+.3],.17,col,opacity);
            if(!j)haze(p,1,1,0,col,opacity);
          }
        });
        else each(({a02:10,a03:7,a06:8,a07:13,a08:5})[id],(k,u,r,s,g)=>{
          const a=w+u*tau,wave=Math.sin(3*w+tau*s),f=(q+r)%1;
          const [h,rx,ry,angle,v,opacity]={
            a02:[5+10*s+2*wave,.9+.55*Math.cos(w*14+r*tau),1.1,.4*wave,r,g],
            a03:[6+2*Math.sin(w*2+3*a),1,2.4,.16*wave,s,g],
            a06:[1+16*f,1.1,1.66,.12*wave,.25*r,g*fade(f)],
            a07:[.9+.44*wave,.9,.56,a,r,g],
            a08:[7+3*wave,1.27,1.43,.18*wave,r,g]
          }[id];
          const p=sample(a,10+2*r,h*top),col=color(v);
          if(id==='a07'){
            const leaf=sample(a+.5,11+wave,(1+15*(1-f))*top);
            if(visible(leaf)){
              c.save();c.globalAlpha=alpha*g*fade(f);c.translate(leaf[0],leaf[1]);c.rotate(-3*a);
              poly(col,0,.52,-.35,-.18,-.21,-.5,0,-.34,.24,-.49,.34,-.16);c.restore();
            }
          }else if(id!=='a03'){
            const mote=sample(a-.18-f*.4,11,(h+1+wave)*top);
            if(visible(mote))star(mote,.46,color(1),opacity*fade(f));
          }
          if(!visible(p))return;
          haze(p,rx*2.7,ry*2.3,-angle,col,opacity*.4);
          c.save();c.globalAlpha=alpha*opacity;c.translate(p[0],p[1]);c.rotate(-angle);c.scale(rx,ry);
          if(id==='a02'){
            for(const sign of [-1,1]){
              poly(dark,0,0,sign,-1,.86*sign,-.08,.56*sign,.16,.71*sign,.85,.25*sign,.65);
              poly(col,0,0,.92*sign,-.82,.73*sign,-.12,.41*sign,.11,.58*sign,.66,.23*sign,.52);
              oval(.52*sign,-.26,.105,.105,white);oval(.33*sign,.3,.085,.085,white);
            }
            oval(0,0,.08,.52,dark);
          }else if(id==='a03'){
            poly(col,0,1,-.38,.49,-.38,-.35,.38,-.35,.38,.49);
            poly(white,0,1,0,-.35,.38,-.35,.38,.49);
            poly(dark,-.12,-1,.12,-1,.12,-.48,1,-.62,.76,-.28,-.76,-.28,-1,-.62,-.12,-.48);
            oval(0,-.4,.21,.094,white);
          }else if(id==='a06'){
            poly(dark,-.68,-1,.68,-1,.68,.57,.1,.57,.16,.98,-.16,.98,-.1,.57,-.68,.57);
            oval(0,-.22,.96,.69,col);oval(0,-.22,.54,.67,color(1));oval(0,-.22,.24,.63,col);
          }else if(id==='a07'){
            for(let j=0;j<5;j++)oval(.55*Math.sin(j*tau/5),-.55*Math.cos(j*tau/5),.41,.41,col);
            oval(0,0,.3,.3,white);oval(0,0,.14,.14,dark);
          }else{
            oval(0,-.18,.89,.77,col);poly(col,-.89,-.18,.89,-.18,1,.99,.47,.66,0,.98,-.46,.65,-1,.99);
            for(const sign of [-1,1]){oval(.34*sign,-.09,.13,.21,dark);oval(.34*sign,-.17,.056,.056,white)}
            oval(-.34,-.6,.18,.09,white);
          }
          c.restore();
          if(id==='a07')ring(p,2.4*f,.45*f,color(1),(1-f)*g*.6);
          if(id==='a03')star([p[0],p[1]+2.45],.41,white,g);
        });
      }else if(id==='aurora'||id==='helix'){
        const curtain=id==='aurora';
        for(const strand of [0,Math.PI]){
          let prev;
          for(let k=0;k<=64;k++){
            const f=k/64,a=w+tau*f+strand,pulse=Math.sin(3*a+w);
            const h=(curtain?6.5+2.2*pulse:2+16*f)*top;
            const r=(curtain?4.8+1.6*Math.cos(5*a-w):.46+.27*pulse)*top;
            const p=sample(a,10.6+1.32*Math.sin(a*2-w),h);
            const col=color(.5+.5*Math.sin(2*a-w)),g=density*fade(f);
            if(prev&&visible(p)){
              if(curtain){
                const low=[p[0],p[1]+r],old=[prev[0],prev[1]+prev[3]];
                line(old,low,.23,col,g*.78);
                haze(p,1.52,r*1.35,0,col,g*.19);
                haze(low,2,2.4,0,col,g*.22);
              }else{
                line(prev,p,r*5,col,g*.1);
                line(prev,p,r*1.4,col,g*.8);
                line(prev,p,.12,'#efffff',g*.8);
              }
            }
            prev=[...p,r];
          }
        }
      }else if(id==='runes'){
        const tilt=thumb?4.4:2.1;
        const ground=(a,r,h)=>[Math.cos(a-yaw)*r*radius,Math.sin(a-yaw)*tilt*r/12-h,Math.sin(a-yaw)];
        for(const r of [9.4,12.5])for(let j=0;j<72;j++){
          const p=ground(tau*j/72,r,.65);
          if(visible(p))line(p,ground(tau*(j+1)/72,r,.65),.18,color(.3),.86*density);
        }
        for(let j=0;j<12;j++){
          const a=w+tau*j/12,p=ground(a,11,.7);
          if(!visible(p))continue;
          const col=color(.72+.28*Math.sin(3*a-w));
          const vertices=[ground(a,9.85,.7),ground(a+.072,11,.7),ground(a,12.15,.7),ground(a-.072,11,.7)];
          for(let k=0;k<4;k++)line(vertices[k],vertices[(k+1)%4],.17,col,density);
          p[1]-=2+1.1*Math.sin(w+3*a);
          star(p,.52,col,density);haze(p,1.5,1.5,0,col,.48*density);
        }
      }else if(id==='shards'){
        for(let j=0;j<15*density;j++){
          const r=noise(j),a=tau*j/15+w,h=(1.35+2.85*r+.64*Math.sin(2*w+a))*top;
          const p=sample(a,10+1.2*Math.sin(2*a),1);
          if(!visible(p))continue;
          const col=color(r),s=.9+.15*h;
          haze(p,3.1,1.55,0,col,.84);
          c.save();c.translate(p[0],p[1]-h);c.rotate(-.15*Math.cos(a));
          c.globalAlpha=alpha;c.fillStyle=col;
          c.beginPath();c.moveTo(0,-h);c.lineTo(s,0);c.lineTo(0,h);c.lineTo(-s,0);c.fill();
          c.fillStyle='#fffd';c.beginPath();c.moveTo(0,-h);c.lineTo(s,0);c.lineTo(.18,.22*h);c.fill();
          c.restore();if(j%2===0)star([p[0],p[1]-2*h-1.35],.58,'#fff',1);
        }
      }else{
        const high=id==='veil',ash=id==='ash',marsh=id==='marsh';
        for(let j=0;j<28*density;j++){
          const r=noise(j),s=noise(j+79),f=(q+s)%1,a=tau*j/28+w*(high?2:1);
          const h=high?1+12*f:ash?1+8*f*f:1.5+2.4*s+.85*Math.sin(3*a-w);
          const p=sample(a,5.4+5.9*r+Math.cos(w+tau*j/28),h*top);
          if(!visible(p))continue;
          const col=color(ash?.55*(1-f):.15+.72*s),rx=ash?3.7+f*2.7:6.9+2.15*r;
          const g=fade(f)*(high?.31:.46);
          haze(p,rx,(high||ash?4.1:2.65)*top,.19*Math.sin(w+a),col,g);
          haze([p[0]+rx*.34,p[1]+.65*Math.sin(a)],rx*.66,1.08*top,-.21*Math.cos(a),col,g*.48);
        }
        for(let j=0;j<24*density;j++){
          const r=noise(j),s=noise(j+79),f=(q*(ash?3:2)+s)%1;
          const a=tau*j/24+w+.15*Math.sin(2*w+tau*s);
          const h=ash?1+13*f:marsh?4+3*r+2*Math.sin(w+a):high?3+14*f:1+(1-f)*7;
          const p=sample(a,6.6+6.6*r,h*top);
          if(!visible(p))continue;
          const g=fade(f),col=color(.78+.22*r);
          haze(p,1.65,1.65,0,col,g*.65);
          if(ash)line(p,[p[0]+.21*Math.sin(a),p[1]-.67],.27,col,g);
          else if(marsh||j%3)dot(p,.19,col,g);
          else star(p,.52,'#fff',g);
        }
      }
      c.restore();
    }
    // Match Character.makeBlocks' left arm, then project the grip and the
    // plate with the same basis. The character uses Y down, meshes use Y up.
    function shieldPose(yaw,walk,size,slim,[dx,dy,dz]=[0,0,0]){
      const ca=Math.cos(.32),sa=Math.sin(.32),cy=Math.cos(yaw),sy=Math.sin(yaw);
      const cz=Math.cos(.176),sz=Math.sin(.176),cx=Math.cos(.075+walk),sx=Math.sin(.075+walk);
      const cp=Math.cos(.092),sp=Math.sin(.092);
      const view=(x,y,z)=>{
        const depth=z*cy-x*sy;
        return [x*cy+z*sy,y*cp+depth*sp,depth*cp-y*sp];
      };
      const arm=(x,y,z)=>{
        const down=y*cz-x*sz;
        return [x*cz+y*sz,down*cx-z*sx,down*sx+z*cx];
      };
      const project=(x,y,z)=>view(...arm(x*ca+z*sa,-y,z*ca-x*sa));
      const half=slim?1.5:2,inset=.36*size;
      const [x,y,z]=arm(half-inset+dx,9-dy,2-inset+dz);
      const palm=view(4.2+half+x,-7+y,z),normal=project(0,0,1);
      const center=palm.map((v,k)=>v+normal[k]*1.65*size);
      return {center,project,front:normal[2]>=0};
    }
    function equipment(c,i,row,u,t,front,thumb,parts,yaw,walk=0,travel=0,slim=false){
      if(i.id.startsWith('rb.ec')&&i.slot!=='orbit')return eclipse(c,i,row,u,t,front,thumb,yaw);
      if(i.slot==='aura')return atmosphere(c,i,row,u,t,front,thumb,yaw);
      if(!parts)return;
      const {slot,id}=i,co=Math.cos(yaw),si=Math.sin(yaw);
      const size=thumb?1:row[4],r=thumb?1:row[6],unit=u*size;
      const original=row[1]===i.colors[0]&&row[2]===i.colors[1]&&row[8]===0;
      const dist=Math.max(13.7*r,8.85+3.82*size);
      const shift=thumb?[0,0,0]:placement(row);
      const band=['rb.sun','rb.sea','rb.nox'].includes(id)||/^rb\.e(19|2\d|3[0-6])$/.test(id);
      if(slot==='shield'&&!thumb){
        const mount=shieldPose(yaw,walk,size,slim,shift);
        if(front!==mount.front)return;
        const [x,y]=mount.center;
        shape(c,parts,x*u,y*u,16*unit,0,t,row,false,original,1,mount.project);
        return;
      }
      const [bx,by,bz]=({
        orbit:[dist*Math.cos(t*.74),-2.8+1.08*Math.sin(1.48*t),dist*Math.sin(t*.74)],
        companion:[Math.max(11.8,12*r),-9.4+.68*Math.sin(3*t),0],
        head:[0,id==='rb.halo'?-18:band?-15.19:-15.25,0],face:[0,id==='rb.fox'?-10.35:-12.2,0],
        pet:[-12*Math.max(.82,r),16-3.36*size+.56*Math.sin(6*t),0],
        wings:[0,-5.5,-2.75],back:[0,-2,-2.75],
        accessory:[-7,1,-6*Math.sin(walk)]
      })[slot]||[0,0,0];
      const [dx,dy,dz]=shift;
      const arm=slot==='accessory'?walk:0;
      const x=bx+dx,y=by-dy*Math.cos(arm)+dz*Math.sin(arm),z=bz+dz*Math.cos(arm)+dy*Math.sin(arm);
      const depth=z*co-x*si,head=slot==='head'||slot==='face';

      if(id==='rb.guardian'){
        guardian(c,parts,thumb?0:(x*co+z*si)*u,thumb?0:(-dy+depth*.065)*u,thumb?unit*.91:16*unit,
          thumb?-.1:yaw+Math.PI,t,row,thumb,original,front,-depth/(16*size),travel);
        return;
      }
      // The wrist dial is on the front of the hand. Its centre may be behind
      // the torso plane even when the dial faces the viewer.
      const hood=id==='rb.dk09'&&!thumb;
      if(!hood&&!thumb&&front!==(slot==='head'||(slot==='face'||slot==='accessory'?co>=0:depth>=0)))return;
      if(!thumb&&slot==='face'&&co<0)return;
      const orb=slot==='orbit',screenX=x*co+z*si;
      const angle=orb?.095*Math.sin(t*.88):thumb?(slot==='back'?2.78:-.34):yaw+(slot==='wings'?Math.PI:head?-.13:0);
      // Lower companions as they pass the face, including during manual rotation.
      const near=Math.max(0,Math.min(1,(10.6-Math.abs(screenX))/5));
      const drop=slot==='companion'?near*near*(3-2*near)*7.5:0;
      const fit=band&&!thumb?.86:1;
      shape(c,parts,thumb?0:screenX*u,thumb?0:(y+drop+depth*.105)*u,thumb?unit*.81:16*unit*fit,angle,t,row,thumb,original,1/fit,null,hood?front:null);
    }
    function render(c,i,row,u,t,front,thumb=false,a={},walk=0){
      if(i.slot==='trail'){if(!front||thumb&&!i.fx)trail(c,i,row,u,t,thumb,yaw);return}
      const {slot,id,animation:seq,fx}=i;
      const co=Math.cos(yaw),si=Math.sin(yaw);
      const size=thumb?1:row[4],r=thumb?1:row[6],unit=u*size;
      const tint=row[1]!==i.colors[0]||row[2]!==i.colors[1];
      if(slot==='cape'){
        if(!thumb&&front!==(co<0))return;
        if(i.legacy){
          if(thumb){c.fillStyle=['','#211e2c','#30506a','#67442d'][i.legacy];c.fillRect(-u*.26,-u*.41,.52*u,.82*u);if(i.legacy===1)c.drawImage(s.logo,-u*.21,-u*.17,.42*u,.29*u);else{c.fillStyle=i.legacy===2?'#9ae0ff':'#ffce87';c.font='bold '+u*.4+'px RbInter';c.textAlign='center';c.fillText(i.legacy===2?'◇':'ϟ',0,.12*u)}}
          return;
        }
        let img=a?.main,idx=seq&&!thumb?Math.floor(t*1000/seq.frameMs)%seq.frames:0;
        if(id==='local.cape'&&custom){
          img=custom.image;let ms=t*1000%custom.period;idx=0;
          while(idx<custom.times.length-1&&ms>=custom.times[idx])ms-=custom.times[idx++];
        }
        if(!img)return;
        c.imageSmoothingEnabled=false;
        if(thumb){c.drawImage(img,0,0,40,64,-u*.26,-u*.41,.52*u,.82*u);return}
        const cloth=canvasCape,ctx=cloth.getContext('2d');ctx.clearRect(0,0,40,64);
        stamp(ctx,img,idx*40,0,40,64,0,0,40,64,row,t,tint);
        const width=Math.max(1,Math.abs(co)*10*u);
        for(let n=0;n<64;n++){
          const f=n/64,wind=row[9]===0?0:Math.sin(t*3-f*5)*f*(row[9]===2?1.15:.45);
          const x=-(2.53+f*3.6+wind)*u*si,y=(-8+f*15.65)*u;
          c.fillStyle='#242438';c.fillRect(x-width/2-.31*u,y,width+.62*u,u*.27+.4);
          c.drawImage(cloth,0,n,40,1,x-width/2,y,width,u*.27+.4);
        }
        return;
      }
      if(fx||seq){
        if(!thumb&&slot==='aura')c.translate(0,-1.5*u);
        if(!a)return;
        const img=fx?a[front?'front':'back']:a.main;
        if(!img||(!fx&&!front))return;
        const n=fx?.cellPx||32,count=fx?.frames||seq.frames,cols=fx?.columns||count;
        const period=fx?.ms||seq.frameMs*seq.frames;
        const elapsed=t*1000/period;
        if(!thumb&&['kill','celebration'].includes(slot)&&elapsed>=1)return;
        const f=thumb?(fx?0:6):Math.floor(elapsed*count)%count;
        const length=thumb?u*1.14:unit*(fx?40:22)*r;
        c.globalAlpha*=thumb?1:row[7];
        stamp(c,img,f%cols*n,Math.floor(f/cols)*n,n,n,-length/2,-length/2+(thumb||fx?0:slot==='aura'?12*u:0),length,length,row,t,tint);
        return;
      }
      equipment(c,i,row,u,t,front,thumb,s.shapes[id],yaw,walk,id==='rb.guardian'&&row[10]&&row[3]>0?armTravel*armTravel*(3-2*armTravel):0,s.profile?.skin?.slim);
    }
    const canvasCape=canvas(40,64);
    // The skin stays between the two animated passes. Only redraw this layer
    // when the pose, viewing angle, skin or scale actually changes.
    const layer=canvas(1,1),skin=layer.getContext('2d');
    let cached=null;
    function character(c,u,walk,wave,cape,offset,width,height){
      const profile={...s.profile,cape,yaw,walk,wave};
      if(spin||drag||walk||wave){
        Character.draw(c,profile,s.logo,0,16*u,u*32.5);
        return;
      }
      if(!cached||cached.u!==u||cached.yaw!==yaw||cached.cape!==cape||
        cached.skin!==profile.skin||cached.look!==profile.look||cached.offset!==offset||
        layer.width!==width||layer.height!==height){
        if(layer.width!==width||layer.height!==height){layer.width=width;layer.height=height}
        else skin.clearRect(0,0,width,height);
        Character.draw(skin,profile,s.logo,width/2,offset+16*u,u*32.5);
        cached={u,yaw,cape,skin:profile.skin,look:profile.look,offset};
      }
      c.drawImage(layer,-width/2,-offset);
    }
    async function thumbnail(el,i){
      if(!el.isConnected||dead)return;
      const c=el.getContext('2d');c.setTransform(el.width/160,0,0,el.height/160,el.width/2,el.height/2);
      if(cache.has(i.id)){c.drawImage(cache.get(i.id),-80,-80,160,160);return}
      const a=await assets(i,true);
      if(dead||!a)return;
      if(i.slot==='emote'){Character.avatar(c,s.profile,-46,-46,92)}
      else for(let j=0;j<(i.fx?2:1);j++)render(c,i,s.defaultRow(i),146,.43,j===1||!i.fx,true,a);
      if(i.fx)for(const bmp of Object.values(a))bmp?.close();
      cache.set(i.id,el);
    }
    let queue=Promise.resolve();
    observer=new IntersectionObserver(entries=>{
      for(const e of entries)if(e.isIntersecting){
        observer.unobserve(e.target);
        queue=queue.then(async()=>{
          if(dead||!e.target.isConnected)return;
          if(!cache.has(e.target.dataset.thumb))await new Promise(requestAnimationFrame);
          await thumbnail(e.target,s.items.get(e.target.dataset.thumb));
        }).catch(()=>{});
      }
    });
    let bounds,resize;
    if(node.isConnected){
      resize=new ResizeObserver(([entry])=>{bounds=entry.contentRect});
      resize.observe(node);
    }
    function tick(now){
      if(dead)return;
      anim=requestAnimationFrame(tick);
      const dt=Math.min(.08,(now-last)/1000);last=now;
      if(!bounds||document.hidden)return;
      const ratio=Math.min(2,devicePixelRatio);
      const width=Math.round(bounds.width*ratio),height=Math.round(bounds.height*ratio);
      if(!width||!height)return;
      if(spin)yaw+=dt*.82;
      const list=s.compare?s.saved:s.preview;
      if(!list.length&&!pose&&!spin&&!drag&&cached?.blank&&cached.yaw===yaw&&cached.zoom===zoom&&
        cached.skin===s.profile.skin&&cached.look===s.profile.look&&width===node.width&&height===node.height)return;
      if(node.width!==width||node.height!==height){node.width=width;node.height=height}
      const c=node.getContext('2d');c.clearRect(0,0,width,height);
      const arms=list.find(r=>r[0]==='rb.guardian');
      const tall=list.some(r=>s.items.get(r[0])?.slot==='head');
      const u=Math.min(height/(arms?Math.max(46,46*arms[4]):tall?45:42),width/(arms?Math.max(40,52*arms[4]):40))*zoom;
      const rows=list.map(row=>{
        let clock=clocks.get(row[0]);if(!clock){clock={t:0,v:row[3]};clocks.set(row[0],clock)}
        clock.v+=(row[3]-clock.v)*(1-Math.exp(-13*dt));
        if(row[10]&&!s.still)clock.t+=dt*clock.v;
        const i=s.items.get(row[0]);return {i,row,t:clock.t,tex:load(i)};
      });
      const time=s.still?0:now/1000;
      // Use pose mode, not the alternating sign of the player's stride.
      armTravel=!arms||s.still?0:Math.min(1,Math.max(0,armTravel+(pose?dt/.32:-dt/.52)));
      const walk=pose?Math.sin(time*(pose===1?5:10))*(pose===1?.4:.75):0;
      c.save();c.translate(width/2,height*(arms?.535:.5));
      const cosmetics=front=>{for(const r of rows){
        c.save();c.globalAlpha=r.row[5];render(c,r.i,r.row,u,r.t,front,false,r.tex,walk);c.restore();
      }};
      picking.begin(yaw,u,(x,y)=>!spin&&!pose&&!!skin.getImageData(x|0,y|0,1,1).data[3]);
      cosmetics(false);
      picking.skin();
      const wave=rows.find(v=>v.i.slot==='emote');
      const gesture=wave&&wave.row[10]&&!s.still&&wave.t>0&&wave.t<2.4?(2.45+Math.sin(wave.t*7)*.32)*Math.min(1,wave.t/.28,(2.4-wave.t)/.28)*wave.row[5]:0;
      character(c,u,walk,gesture,rows.find(v=>v.i.legacy)?.i.legacy||0,height*(arms?.535:.5),width,height);
      if(cached){cached.blank=!list.length&&!spin&&!drag&&!pose;cached.zoom=zoom}
      cosmetics(true);c.restore();
    }
    node.onpointerdown=e=>{drag=[e.clientX,yaw];spin=false;node.setPointerCapture(e.pointerId)};
    node.onpointermove=e=>{if(drag)yaw=drag[1]+(e.clientX-drag[0])*.012};
    node.onlostpointercapture=()=>drag=null;
    node.onwheel=e=>{e.preventDefault();zoom=Math.max(.7,Math.min(1.45,zoom-e.deltaY*.001))};
    node.ondblclick=()=>{yaw=-.29;zoom=1;spin=false};
    if(resize)anim=requestAnimationFrame(tick);
    return {setCustom,clearObservers:()=>observer.disconnect(),observe:el=>observer.observe(el),turn:n=>{spin=n===2?!spin:false;if(n!==2)yaw=n===3?-.63:n?Math.PI-(s.preview.some(r=>r[0]==='rb.guardian')?.04:.3):-.29},
      pose:()=>pose=(pose+1)%3,replay:id=>clocks.delete(id),resetCustom:()=>cache.delete('local.cape'),
      close(){dead=true;cancelAnimationFrame(anim);resize?.disconnect();observer.disconnect();for(const p of images.values())p.then(b=>b?.close());images.clear();cache.clear();ready.clear()}};
  }
  return {create,decode,movable,placement,placeItem};
})();
